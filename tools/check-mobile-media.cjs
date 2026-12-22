// High-density mobile image selection and actual decoded video playback.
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
async function videoState(page){return page.$eval('#circular-process',root=>{const video=root.circularProcess.video;return {time:video.currentTime,paused:video.paused,frames:video.getVideoPlaybackQuality?.().totalVideoFrames||video.webkitDecodedFrameCount||0,ready:video.readyState,quality:video.dataset.quality,progress:Number(root.dataset.progress),status:root.querySelector('.process-video-status').textContent,src:video.currentSrc,buffered:video.buffered.length?video.buffered.end(video.buffered.length-1):0,duration:video.duration};});}
async function moving(page,seconds=.4){const before=await videoState(page);await page.waitForFunction(({time,frames,seconds})=>{const v=document.querySelector('#circular-process video');return !v.paused&&v.currentTime>time+seconds&&(v.getVideoPlaybackQuality?.().totalVideoFrames||v.webkitDecodedFrameCount||0)>frames+2;},{timeout:45000},{time:before.time,frames:before.frames,seconds});return {before,after:await videoState(page)};}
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
  await page.goto(origin,{waitUntil:'load'});await page.$eval('.process-orbit',e=>e.scrollIntoView({block:'center',behavior:'instant'}));await page.tap('.process-play-toggle');
  const started=await moving(page);check(started.after.frames>started.before.frames&&started.after.time>started.before.time,'Play button advances real decoded video frames',started);
  await page.tap('.process-play-toggle');const paused=await videoState(page);await delay(650);const still=await videoState(page);check(still.paused&&Math.abs(still.time-paused.time)<.08,'Pause button stops the video',{paused,still});
  const client=await page.createCDPSession();const ring=await page.$eval('.process-orbit',e=>{const r=e.getBoundingClientRect(),m=e.querySelector('.process-marker').getBoundingClientRect(),p=Number(e.closest('section').dataset.progress);return {x:m.x+m.width/2,y:m.y+m.height/2,cx:r.x+r.width/2,cy:r.y+r.height/2,radius:r.width*.433333,progress:p};});
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ring.x,y:ring.y,id:1}]});
  for(let i=1;i<=8;i++){const progress=ring.progress+(.3-ring.progress)*i/8,angle=(-90+progress*360)*Math.PI/180;await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ring.cx+ring.radius*Math.cos(angle),y:ring.cy+ring.radius*Math.sin(angle),id:1}]});await delay(30);}
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const dragged=await moving(page);check(dragged.after.progress>.27&&dragged.after.progress<.4&&!dragged.after.paused,'Touch drag seeks and continues playing real frames',dragged);
  await page.tap('.process-play-toggle');await page.$eval('.process-orbit',e=>{const v=e.querySelector('video');window.originalPlay=v.play;v.play=()=>Promise.reject(new DOMException('Gesture required','NotAllowedError'));});
  await page.tap('.process-play-toggle');await page.waitForFunction(()=>document.querySelector('.process-video-status').textContent.includes('Tap Play'));check((await videoState(page)).paused,'Blocked mobile playback offers a Play retry');
  await page.$eval('.process-orbit video',v=>v.play=window.originalPlay);await page.tap('.process-play-toggle');const retried=await moving(page);check(!retried.after.paused,'A direct tap retries blocked playback successfully',retried);
  await page.tap('.process-play-toggle');await page.screenshot({path:path.join(out,'mobile-process.png')});
  // A user gesture must start playback even if a lazy observer never fires.
  const manual=await phone(browser);await manual.evaluateOnNewDocument(()=>{window.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};});await manual.goto(origin,{waitUntil:'load'});await manual.$eval('.process-orbit',e=>e.scrollIntoView({block:'center',behavior:'instant'}));await manual.tap('.process-play-toggle');const forced=await moving(manual);check(forced.after.frames>2,'Play starts even when lazy-loading observers do not fire',forced);await manual.close();
  const slow=await phone(browser,{saveData:true,effectiveType:'2g',downlink:.28});const network=await slow.createCDPSession();await network.send('Network.enable');await network.send('Network.setCacheDisabled',{cacheDisabled:true});await network.send('Network.emulateNetworkConditions',{offline:false,latency:200,downloadThroughput:35*1024,uploadThroughput:15*1024});
  await slow.goto(origin,{waitUntil:'domcontentloaded',timeout:60000});await slow.waitForSelector('.process-play-toggle');await slow.$eval('.process-orbit',e=>e.scrollIntoView({block:'center',behavior:'instant'}));await slow.tap('.process-play-toggle');const streamed=await moving(slow,1);check(streamed.after.quality==='240'&&!streamed.after.paused&&streamed.after.buffered<streamed.after.duration-1,'Throttled 2G streams the light video before full download',streamed);await slow.close();
  check(!errors.length,'No mobile script errors',errors);
 }finally{await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,failures},null,2));}
 console.log(JSON.stringify({checks:results.length,failures},null,2));if(failures.length)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1});
