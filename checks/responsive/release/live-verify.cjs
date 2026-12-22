// Deployment smoke test: published bytes, image renditions and live layouts.
const fs=require('node:fs'),path=require('node:path');
const puppeteer=require(path.join(process.env.TEMP,'bcf-performance-tools/node_modules/puppeteer-core'));
const root=path.resolve(__dirname,'../../..'),origin='https://bio-carbon-mu.vercel.app';
const routes=['','about','technology','products','projects','partnerships','contact','privacy'];
const results=[],failures=[];
const check=(passed,name,detail)=>{results.push({name,passed:!!passed,detail});if(!passed)failures.push(name);};
const normalize=html=>html.replace(/\r\n/g,'\n').trim();
(async()=>{
 for(const route of routes){
  const response=await fetch(origin+'/'+(route?route+'/':''));const html=await response.text();
  const expected=fs.readFileSync(path.join(root,route,'index.html'),'utf8');
  check(response.status===200&&normalize(html)===normalize(expected),'Published HTML matches reviewed build: /'+route,{status:response.status});
 }
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'content/media-manifest.json')));
 const sources=['assets/products-conversation-banner.png','assets/Sri Lankan Resource Recovery Partnership.png','assets/Sri Lankan partners discuss recovered materials.png','assets/technology-feedstock.png','assets/privacy-leaves.png'];
 const files=sources.flatMap(source=>[source,...manifest.images[source].variants.flatMap(v=>[v.avif,v.webp])]);
 const docs=routes.map(route=>fs.readFileSync(path.join(root,route,'index.html'),'utf8')).join('\n');
 files.push(...new Set([...docs.matchAll(/(?:src|href)="(?:\.\.\/|\.\/)(assets\/optimized\/site(?:-home)?-[a-f0-9]+\.(?:css|js))"/g)].map(m=>m[1])));
 const processVideo=manifest.videos['assets/Create-a-SINGLE-15-second-premium-indust.mp4'];files.push(...processVideo.variants.map(v=>v.src));
 let next=0;await Promise.all(Array.from({length:6},async()=>{while(next<files.length){const file=files[next++],response=await fetch(origin+'/'+encodeURI(file),{method:'HEAD'});check(response.status===200,'Live asset: '+file,{status:response.status,type:response.headers.get('content-type')});}}));
 const missing=await fetch(origin+'/not-a-real-bcf-page');check(missing.status===404,'Unknown production route returns 404',{status:missing.status});
 const range=await fetch(origin+'/'+processVideo.variants[0].src,{headers:{Range:'bytes=0-1023'}});check(range.status===206&&(await range.arrayBuffer()).byteLength===1024,'Live process video supports streaming byte ranges',{status:range.status});
 const browser=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--no-first-run'],userDataDir:path.join(process.env.TEMP,'bcf-live-production-qa')});
 try{
  const page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  for(const width of [390,834,1440])for(const route of ['','products','projects','partnerships']){
   await page.setViewport({width,height:900,deviceScaleFactor:1});await page.goto(origin+'/'+(route?route+'/':''),{waitUntil:'load'});
   await page.$eval('main>section:last-child',section=>section.scrollIntoView({block:'center',behavior:'instant'}));
   const layout=await page.evaluate(()=>{const last=document.querySelector('main').lastElementChild;return {overflow:document.documentElement.scrollWidth>innerWidth+1,gap:document.querySelector('footer').getBoundingClientRect().top-last.getBoundingClientRect().bottom,broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.currentSrc)};});
   check(!layout.overflow&&Math.abs(layout.gap)<1&&!layout.broken.length,'Live layout '+width+'px: /'+route,layout);
  }
  await page.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});await page.goto(origin,{waitUntil:'load'});await page.tap('.menu');
  check(await page.$eval('.menu',button=>button.getAttribute('aria-expanded')==='true'),'Live mobile menu opens with touch');
  await page.keyboard.press('Escape');check(await page.$eval('#navigation',nav=>nav.inert),'Live mobile menu closes with Escape');
  await page.$eval('.process-orbit',orbit=>orbit.scrollIntoView({block:'center',behavior:'instant'}));await page.tap('.process-play-toggle');
  await page.waitForFunction(()=>{const video=document.querySelector('#circular-process video');return !video.paused&&video.currentTime>.4&&(video.getVideoPlaybackQuality?.().totalVideoFrames||0)>3;},{timeout:45000});
  check(true,'Live mobile Play advances real decoded frames');await page.tap('.process-play-toggle');check(await page.$eval('#circular-process video',video=>video.paused),'Live mobile Pause stops playback');
  check(!errors.length,'No live page script errors',errors);
 }finally{await browser.close();}
 fs.writeFileSync(path.join(__dirname,'production-results.json'),JSON.stringify({origin,results,failures},null,2));
 console.log(JSON.stringify({origin,checks:results.length,failures},null,2));if(failures.length)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1});
