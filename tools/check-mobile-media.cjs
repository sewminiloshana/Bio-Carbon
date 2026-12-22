// High-density images and paused video frames driven only by circle dragging.
const fs=require('node:fs'),path=require('node:path');
const puppeteer=require(path.join(process.env.TEMP,'bcf-performance-tools/node_modules/puppeteer-core'));
const out=path.join(__dirname,'../checks/mobile-media');fs.mkdirSync(out,{recursive:true});
const origin=process.env.QA_ORIGIN||'http://127.0.0.1:4174',routes=['','about','technology','products','projects','partnerships','contact','privacy'];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const results=[],failures=[];const check=(ok,name,detail)=>{results.push({name,passed:!!ok,detail});if(!ok)failures.push(name);};
async function phone(browser,connection={saveData:false,effectiveType:'3g',downlink:.6}){
 const page=await browser.newPage();await page.setViewport({width:390,height:844,deviceScaleFactor:3,isMobile:true,hasTouch:true});
 await page.evaluateOnNewDocument(value=>{const connection=new EventTarget();Object.assign(connection,value);Object.defineProperty(navigator,'connection',{value:connection,configurable:true});},connection);
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);return page;
}
async function videoState(page){return page.$eval('#circular-process',root=>{const video=root.circularProcess.video;return {time:video.currentTime,paused:video.paused,seeking:video.seeking,frames:video.getVideoPlaybackQuality?.().totalVideoFrames||video.webkitDecodedFrameCount||0,ready:video.readyState,quality:video.dataset.quality,progress:Number(root.dataset.progress),timeline:root.querySelector('.process-time').textContent,src:video.currentSrc,buffered:video.buffered.length?video.buffered.end(video.buffered.length-1):0,duration:video.duration};});}
async function dragTo(page,progress){
 await page.$eval('.process-orbit',e=>e.scrollIntoView({block:'center',behavior:'instant'}));
 const client=await page.createCDPSession(),ring=await page.$eval('.process-orbit',e=>{const r=e.getBoundingClientRect(),m=e.querySelector('.process-marker').getBoundingClientRect();return {x:m.x+m.width/2,y:m.y+m.height/2,cx:r.x+r.width/2,cy:r.y+r.height/2,radius:r.width*.433333,progress:Number(e.closest('section').dataset.progress)};});
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ring.x,y:ring.y,id:1}]});
 for(let i=1;i<=10;i++){const p=ring.progress+(progress-ring.progress)*i/10,angle=(-90+p*360)*Math.PI/180;await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ring.cx+ring.radius*Math.cos(angle),y:ring.cy+ring.radius*Math.sin(angle),id:1}]});await delay(35);}
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await client.detach();
 await page.waitForFunction(progress=>{const v=document.querySelector('#circular-process video');return v.readyState>=2&&!v.seeking&&v.paused&&Math.abs(v.currentTime-v.duration*progress)<.15&&(v.getVideoPlaybackQuality?.().totalVideoFrames||v.webkitDecodedFrameCount||0)>0;},{timeout:60000},progress);
 return videoState(page);
}
async function holds(page,name){const before=await videoState(page);await delay(800);const after=await videoState(page);check(after.paused&&Math.abs(after.time-before.time)<.025&&after.progress===before.progress,name,{before,after});}
(async()=>{
 const browser=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--no-first-run'],userDataDir:path.join(process.env.TEMP,'bcf-mobile-media-qa')});
 try{
  const page=await phone(browser),errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const route of routes){
   await page.goto(origin+'/'+(route?route+'/':''),{waitUntil:'load'});
   await page.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
   const quality=await page.evaluate(()=>{
    const undersized=[],sourceLimited=[];
    for(const img of document.images){const r=img.getBoundingClientRect(),s=getComputedStyle(img);if(!r.width||!r.height||s.visibility==='hidden'||img.closest('[hidden],[inert],[aria-hidden="true"]'))continue;
     const pixels=Number(img.currentSrc.match(/-(\d+)\.(avif|webp)/)?.[1]);if(!pixels)continue;
     const original=Number(img.getAttribute('width')),height=Number(img.getAttribute('height')),ratio=original/height;
     const required=(s.objectFit==='contain'?Math.min(r.width,r.height*ratio):Math.max(r.width,r.height*ratio))*devicePixelRatio;
     const item={src:img.currentSrc,pixels,required:Math.round(required),original};
     if(required>original*1.1)sourceLimited.push(item);
     if(pixels<Math.min(required,original)*.9)undersized.push(item);
    }
    return {undersized,sourceLimited,compact:document.documentElement.classList.contains('media-save-data'),overflow:document.documentElement.scrollWidth>innerWidth+1,hero:document.querySelector('.hero')&&getComputedStyle(document.querySelector('.hero')).backgroundImage};
   });
   check(!quality.undersized.length&&!quality.compact&&!quality.overflow,'Sharp 3x images on ordinary mobile 3G: /'+route,quality);
   if(!route)check(/-1920\./.test(quality.hero),'High-density mobile hero uses the detailed source',quality.hero);
  }
  await page.goto(origin,{waitUntil:'load'});
  check(await page.evaluate(()=>!document.querySelector('.process-play-toggle')&&!document.querySelector('#circular-process video').autoplay&&!document.querySelector('#circular-process video').controls),'Original drag-only UI has no Play control or autoplay');
  const forward=await dragTo(page,.3);check(Math.abs(forward.progress-.3)<.01&&forward.paused,'Touch drag decodes the matching paused frame',forward);check(forward.quality==='480','Normal mobile dragging uses the sharpest available video source',forward);await holds(page,'Video and circle stay still after release');
  const reverse=await dragTo(page,.1);check(reverse.frames>forward.frames&&reverse.time<forward.time&&reverse.paused,'Reverse dragging decodes earlier frames',reverse);await holds(page,'Reversed frame stays still after release');
  const format=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');check(reverse.timeline===format(reverse.progress*reverse.duration)+' / '+format(reverse.duration),'Circle and timeline describe the same selected frame',reverse);
  await page.screenshot({path:path.join(out,'mobile-process.png')});
  const manual=await phone(browser);await manual.evaluateOnNewDocument(()=>{window.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};});await manual.goto(origin,{waitUntil:'load'});const forced=await dragTo(manual,.2);check(forced.paused&&forced.frames>0,'First drag loads and seeks even when lazy observers do not fire',forced);await manual.close();
  const ios=await phone(browser);await ios.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1',configurable:true}));await ios.goto(origin,{waitUntil:'load'});const primed=await dragTo(ios,.25);check(primed.paused&&primed.frames>0,'iOS decoder preparation ends on the requested paused frame',primed);await holds(ios,'iOS preparation never continues playing after release');await ios.close();
  const slow=await phone(browser,{saveData:true,effectiveType:'2g',downlink:.28});const network=await slow.createCDPSession();await network.send('Network.enable');await network.send('Network.setCacheDisabled',{cacheDisabled:true});await network.send('Network.emulateNetworkConditions',{offline:false,latency:200,downloadThroughput:35*1024,uploadThroughput:15*1024});
  await slow.goto(origin,{waitUntil:'domcontentloaded',timeout:60000});await slow.waitForSelector('.process-marker');const selected=await dragTo(slow,.18);check(selected.quality==='240'&&selected.paused,'Throttled 2G drag loads a matching lightweight frame',selected);await holds(slow,'Slow-network release does not start playback');await slow.close();
  check(!errors.length,'No mobile script errors',errors);
 }finally{await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,failures},null,2));}
 console.log(JSON.stringify({checks:results.length,failures},null,2));if(failures.length)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1});
