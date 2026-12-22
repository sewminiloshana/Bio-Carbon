// Check the actual source pixels after object-fit cropping, not just <img> width.
const fs=require('node:fs'),path=require('node:path');
const puppeteer=require(path.join(process.env.TEMP,'bcf-performance-tools/node_modules/puppeteer-core'));
const out=path.join(__dirname,'../checks/feedstock-quality');fs.mkdirSync(out,{recursive:true});
const origin=process.env.QA_ORIGIN||'http://127.0.0.1:4174';
const targets=[{route:'/',selector:'.cause-photo img',name:'large-photo'},
 {route:'/',selector:'.technology-step:first-child img',name:'feedstock-circle'},
 {route:'/technology/',selector:'.tech-stage:first-child img',name:'technology-stage'}];
async function loadImage(page,selector){
 await page.$eval(selector,img=>{img.loading='eager';img.scrollIntoView({block:'center',behavior:'instant'});});
 await page.waitForFunction(selector=>{const img=document.querySelector(selector);return img.complete&&img.naturalWidth>0;},{timeout:60000},selector);
 await page.$eval(selector,async img=>{await img.decode();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
}
async function details(page,selector){return page.$eval(selector,img=>{
 const rect=img.getBoundingClientRect(),width=Number(img.currentSrc.match(/-(\d+)\.(avif|webp)/)?.[1]);
 const originalWidth=Number(img.getAttribute('width')),originalHeight=Number(img.getAttribute('height'));
 const required=Math.max(rect.width,rect.height*originalWidth/originalHeight)*devicePixelRatio;
 const timing=performance.getEntriesByName(img.currentSrc).at(-1);
 return {src:img.currentSrc,sizes:img.sizes,pixels:width,required:Math.round(required),originalWidth,
  rect:{width:Math.round(rect.width),height:Math.round(rect.height)},bytes:timing?.encodedBodySize,durationMs:Math.round(timing?.duration||0)};
});}
(async()=>{
 const browser=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--no-first-run'],userDataDir:path.join(process.env.TEMP,'bcf-feedstock-quality-qa')});
 const results=[],failures=[];const check=(ok,name,detail)=>{results.push({name,passed:!!ok,detail});if(!ok)failures.push(name);};
 try{
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  // Stable fast network information isolates responsive selection from Save-Data.
  await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'connection',{value:{saveData:false,effectiveType:'4g',downlink:10,addEventListener(){}},configurable:true}));
  const baseline={};await page.setViewport({width:1920,height:1000,deviceScaleFactor:1});
  for(const target of targets){
   if(!fs.existsSync(path.join(out,'before',target.route==='/'?'home.html':'technology.html')))continue;
   await page.goto(origin+'/checks/feedstock-quality/before/'+(target.route==='/'?'home':'technology')+'.html',{waitUntil:'load'});await loadImage(page,target.selector);
   baseline[target.name]=await details(page,target.selector);await (await page.$(target.selector)).screenshot({path:path.join(out,target.name+'-before.png')});
  }
  for(const width of [320,390,768,1024,1440,1920])for(const density of [1,2]){
   await page.setViewport({width,height:1000,deviceScaleFactor:density});
   for(const target of targets){
    await page.goto(origin+target.route,{waitUntil:'load'});await loadImage(page,target.selector);const item=await details(page,target.selector);
    check(item.pixels>=Math.min(item.required,item.originalWidth)*.95,`${target.name}: sufficient pixels at ${width}px / ${density}x`,item);
    if(width===1920&&density===1){
     if(baseline[target.name])check(JSON.stringify(item.rect)===JSON.stringify(baseline[target.name].rect)&&item.pixels>baseline[target.name].pixels,`${target.name}: sharper source with unchanged layout`,{before:baseline[target.name],after:item});
     await (await page.$(target.selector)).screenshot({path:path.join(out,target.name+'-after.png')});
    }
   }
  }
  for(const target of targets){
   const slow=await browser.newPage();await slow.setCacheEnabled(false);await slow.setViewport({width:390,height:844,deviceScaleFactor:2});
   await slow.evaluateOnNewDocument(()=>{
    const connection=new EventTarget();Object.assign(connection,{saveData:true,effectiveType:'2g',downlink:.28});
    Object.defineProperty(navigator,'connection',{value:connection,configurable:true});
   });
   const cdp=await slow.createCDPSession();await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:200,downloadThroughput:35*1024,uploadThroughput:15*1024});
   await slow.goto(origin+target.route,{waitUntil:'domcontentloaded',timeout:60000});await loadImage(slow,target.selector);const compact=await details(slow,target.selector);
   check(compact.pixels===(target.name==='large-photo'?768:480)&&compact.bytes>0&&compact.bytes<60000,target.name+': loaded successfully on throttled 2G',compact);
   // Recovering connectivity should restore the normal sharp responsive source.
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
   await slow.evaluate(()=>{Object.assign(navigator.connection,{saveData:false,effectiveType:'4g',downlink:10});navigator.connection.dispatchEvent(new Event('change'));});
   await slow.waitForFunction(selector=>document.querySelector(selector).srcset.includes(','),{},target.selector);await loadImage(slow,target.selector);
   const restored=await details(slow,target.selector);check(restored.pixels>=Math.min(restored.required,restored.originalWidth)*.95,target.name+': returns to sharp images when connection improves',restored);await slow.close();
  }
  check(errors.length===0,'No page script errors',errors);
 }finally{await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,failures},null,2));}
 console.log(JSON.stringify({checks:results.length,failures},null,2));if(failures.length)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1});
