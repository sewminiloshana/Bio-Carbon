// Verify only the requested banner replacements and their connection variants.
const fs=require('node:fs'),path=require('node:path');
const puppeteer=require(path.join(process.env.TEMP,'bcf-performance-tools/node_modules/puppeteer-core'));
const out=path.join(__dirname,'../checks/banner-update');fs.mkdirSync(out,{recursive:true});
const origin=process.env.QA_ORIGIN||'http://127.0.0.1:4174';
const cases=[
 {route:'products',image:'products-conversation-banner.png',hero:'products-hero-scene.png'},
 {route:'projects',image:'Sri Lankan Resource Recovery Partnership.png',hero:'project.png'},
 {route:'partnerships',image:'Sri Lankan partners discuss recovered materials.png',hero:'partnerships-meeting.png'}
];
(async()=>{
 const browser=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--no-first-run'],userDataDir:path.join(process.env.TEMP,'bcf-banner-update-qa')});
 const results=[],failures=[],errors=[];const check=(ok,name,detail)=>{results.push({name,passed:!!ok,detail});if(!ok)failures.push(name);};
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  for(const width of [320,390,768,1024,1440,1920]){
   await page.setViewport({width,height:900,deviceScaleFactor:1});
   for(const item of cases){
    await page.goto(origin+'/'+item.route+'/',{waitUntil:'load'});
    await page.$eval('.conversation-photo-banner',section=>{section.scrollIntoView({block:'start',behavior:'instant'});section.querySelector('img').loading='eager';});
    await page.waitForFunction(()=>{const i=document.querySelector('.conversation-photo-banner img');return i.complete&&i.naturalWidth>0;});
    await page.$eval('.conversation-photo-banner img',async img=>{await img.decode();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    const state=await page.evaluate(()=>{
     const section=document.querySelector('.conversation-photo-banner'),img=section.querySelector('img'),button=section.querySelector('.button');
     const rect=section.getBoundingClientRect(),image=img.getBoundingClientRect(),action=button.getBoundingClientRect();
     return {overflow:document.documentElement.scrollWidth>innerWidth+1,gap:document.querySelector('footer').getBoundingClientRect().top-rect.bottom,
      original:img.dataset.original,src:img.currentSrc,hero:document.querySelector('main>section:first-child img').dataset.original,
      fit:getComputedStyle(img).objectFit,position:getComputedStyle(img).objectPosition,imageHeight:image.height,
      actionInside:action.left>=rect.left&&action.right<=rect.right&&action.bottom<=rect.bottom,
      separatePhoto:innerWidth>760||image.top>=action.bottom,
      renditions:[...img.closest('picture').querySelectorAll('source')].map(s=>({type:s.type,set:s.srcset}))};
    });
    check(!state.overflow&&Math.abs(state.gap)<1&&state.actionInside&&state.separatePhoto&&state.original.endsWith(item.image)&&state.hero.endsWith(item.hero),`${item.route}: framing, requested image, preserved hero, footer at ${width}px`,state);
    if(width===390||width===1440)await page.screenshot({path:path.join(out,item.route+'-'+width+'.png')});
   }
  }
  for(const item of cases){
   const slow=await browser.newPage();await slow.setViewport({width:390,height:844,deviceScaleFactor:2});
   await slow.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true,effectiveType:'2g',downlink:.3,addEventListener(){}},configurable:true}));
   const cdp=await slow.createCDPSession();await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:200,downloadThroughput:35*1024,uploadThroughput:15*1024});
   await slow.goto(origin+'/'+item.route+'/',{waitUntil:'domcontentloaded',timeout:60000});
   await slow.$eval('.conversation-photo-banner',section=>{section.scrollIntoView({block:'start',behavior:'instant'});section.querySelector('img').loading='eager';});
   await slow.waitForFunction(()=>{const img=document.querySelector('.conversation-photo-banner img');return img.complete&&img.naturalWidth>0;},{timeout:60000});
   const compact=await slow.$eval('.conversation-photo-banner img',img=>img.currentSrc);check(/-768\./.test(compact),item.route+': throttled 2G loads compact image on a 2x screen',compact);await slow.close();
  }
  await page.setViewport({width:1920,height:1080,deviceScaleFactor:2});await page.goto(origin+'/products/',{waitUntil:'load'});await page.$eval('.conversation-photo-banner img',img=>{img.loading='eager';img.scrollIntoView({behavior:'instant'});});await page.waitForFunction(()=>document.querySelector('.conversation-photo-banner img').complete);
  const sharp=await page.$eval('.conversation-photo-banner img',img=>({src:img.currentSrc,width:img.naturalWidth}));check(/-2172\./.test(sharp.src)&&sharp.width>0,'Desktop high-density display gets the largest rendition',sharp);
  await page.setJavaScriptEnabled(false);await page.goto(origin+'/projects/',{waitUntil:'load'});await page.$eval('.conversation-photo-banner img',img=>img.scrollIntoView({behavior:'instant'}));await page.waitForFunction(()=>{const img=document.querySelector('.conversation-photo-banner img');return img.complete&&img.naturalWidth>0;});check(true,'Native responsive image remains visible without JavaScript');
  check(errors.length===0,'No page script errors',errors);
 }finally{await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,failures},null,2));}
 console.log(JSON.stringify({checks:results.length,failures},null,2));if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
