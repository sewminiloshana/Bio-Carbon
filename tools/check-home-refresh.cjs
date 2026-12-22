// Focused regression checks for the closing sections and responsive image recovery.
const fs=require('node:fs'),path=require('node:path');
const puppeteer=require(path.join(process.env.TEMP,'bcf-performance-tools/node_modules/puppeteer-core'));
const out=path.join(__dirname,'../checks/home-refresh');fs.mkdirSync(out,{recursive:true});
const origin=process.env.QA_ORIGIN||'http://127.0.0.1:4174';
(async()=>{
 const browser=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--no-first-run'],userDataDir:path.join(process.env.TEMP,'bcf-home-refresh-qa')});
 const results=[],failures=[];const check=(ok,name,detail)=>{results.push({name,passed:!!ok,detail});if(!ok)failures.push(name);};
 try{
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  for(const width of [320,390,768,1440,1920]){
   await page.setViewport({width,height:1000,deviceScaleFactor:1});
   for(const route of ['/','/about/','/technology/','/products/','/projects/','/partnerships/','/contact/','/privacy/']){
    await page.goto(origin+route,{waitUntil:'load'});
    const layout=await page.evaluate(()=>{
     const last=document.querySelector('main').lastElementChild,footer=document.querySelector('footer');
     const section=document.querySelector('.home-partnership');
     return {overflow:document.documentElement.scrollWidth>innerWidth+1,gap:footer.getBoundingClientRect().top-last.getBoundingClientRect().bottom,background:section&&getComputedStyle(section).backgroundImage};
    });
    check(!layout.overflow&&Math.abs(layout.gap)<1&&(!layout.background||layout.background==='none'),`Joined footer, no overflow or partnership photo: ${width} ${route}`,layout);
   }
  }
  await page.setViewport({width:1440,height:1050,deviceScaleFactor:1});await page.goto(origin,{waitUntil:'load'});
  await page.evaluate(()=>{document.querySelector('.home-partnership').scrollIntoView({block:'start',behavior:'instant'});document.querySelector('#contact img').loading='eager';});
  await page.waitForFunction(()=>{const img=document.querySelector('#contact img');return img.complete&&img.naturalWidth>0;});
  const banner=await page.$eval('#contact img',img=>({current:img.currentSrc,sizes:img.sizes,width:img.getBoundingClientRect().width}));
  check(/-(1915|1920)\./.test(banner.current),'Desktop banner uses full-width rendition',banner);
  await page.screenshot({path:path.join(out,'desktop.png')});
  await page.setViewport({width:390,height:1000,deviceScaleFactor:1});await page.goto(origin,{waitUntil:'load'});await page.evaluate(()=>{document.querySelector('.home-partnership').scrollIntoView({block:'start',behavior:'instant'});document.querySelector('#contact img').loading='eager';});await page.waitForFunction(()=>{const img=document.querySelector('#contact img');return img.complete&&img.naturalWidth>0;});await page.screenshot({path:path.join(out,'mobile.png')});await page.evaluate(()=>document.querySelector('footer').scrollIntoView({block:'center',behavior:'instant'}));await page.screenshot({path:path.join(out,'mobile-footer.png')});
  // Force AVIF failure: the browser should recover with WebP before a large PNG.
  const fallback=await browser.newPage();await fallback.setCacheEnabled(false);await fallback.setRequestInterception(true);
  fallback.on('request',request=>request.url().includes('project-')&&request.url().endsWith('.avif')?request.abort():request.continue());
  await fallback.goto(origin,{waitUntil:'load'});await fallback.evaluate(()=>{document.querySelector('#contact').scrollIntoView({behavior:'instant'});document.querySelector('#contact img').loading='eager';});
  await fallback.waitForFunction(()=>{const i=document.querySelector('#contact img');return i.complete&&i.naturalWidth>0;});
  const recovered=await fallback.$eval('#contact img',img=>({src:img.currentSrc,step:img.dataset.fallbackStep}));check(recovered.src.endsWith('.webp')&&recovered.step==='1','Failed AVIF recovers with WebP',recovered);
  // Block both optimized formats: retain a working original image as last resort.
  await fallback.removeAllListeners('request');fallback.on('request',request=>/project-.*\.(avif|webp)$/.test(request.url())?request.abort():request.continue());
  await fallback.reload({waitUntil:'load'});await fallback.evaluate(()=>{document.querySelector('#contact').scrollIntoView({behavior:'instant'});document.querySelector('#contact img').loading='eager';});
  await fallback.waitForFunction(()=>{const i=document.querySelector('#contact img');return i.complete&&i.naturalWidth>0;});
  const original=await fallback.$eval('#contact img',img=>({src:img.currentSrc,step:img.dataset.fallbackStep}));check(original.src.endsWith('project.png')&&original.step==='3','Failed optimized images recover with original',original);
  // A real throttled link plus Save-Data must choose compact native pictures.
  const slow=await browser.newPage();await slow.setViewport({width:390,height:844,deviceScaleFactor:2});
  await slow.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true,effectiveType:'2g',downlink:.3,addEventListener(){}},configurable:true}));
  const cdp=await slow.createCDPSession();await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:50*1024,uploadThroughput:20*1024});
  await slow.goto(origin,{waitUntil:'domcontentloaded',timeout:60000});
  await slow.evaluate(()=>{document.querySelector('#contact').scrollIntoView({behavior:'instant'});document.querySelector('#contact img').loading='eager';});
  await slow.waitForFunction(()=>{const i=document.querySelector('#contact img');return i.complete&&i.naturalWidth>0;},{timeout:60000});
  const compact=await slow.$eval('#contact img',img=>({src:img.currentSrc,srcset:img.srcset}));check(/-768\./.test(compact.src),'Throttled 2G / Save-Data banner loads compact 768px image',compact);
  // Nested pages must retain local image fallback paths.
  await page.goto(origin+'/about/',{waitUntil:'load'});const nested=await page.$$eval('img[data-original]',images=>images.every(img=>img.dataset.original.startsWith('../')&&img.dataset.smallSrc.startsWith('../')));check(nested,'Nested-page image recovery uses document-relative URLs');
  check(!errors.length,'No page JavaScript errors',errors);
 }finally{await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,failures},null,2));}
 console.log(JSON.stringify({checks:results.length,failures},null,2));if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
