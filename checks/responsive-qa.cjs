// Real Chromium viewport checks. Run after starting serve.ps1 and a headless
// browser with --remote-debugging-port=9225. No runtime dependencies.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const phase = process.argv[2] || 'after';
const widths = process.env.QA_INTERACTIONS_ONLY ? [] : process.env.QA_WIDTHS ? process.env.QA_WIDTHS.split(',').map(Number) : [320, 360, 375, 390, 414, 430, 768, 1024, 1440, 1920];
const routes = ['/', '/about/', '/technology/', '/products/', '/projects/', '/partnerships/', '/contact/', '/privacy/', '/404.html'];
const origin = process.env.QA_ORIGIN || 'http://localhost:4173';
const out = process.env.QA_OUTPUT || path.join(__dirname, 'responsive', phase);
fs.mkdirSync(out, { recursive: true });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
 const targets = await (await fetch('http://127.0.0.1:'+(process.env.CDP_PORT||9225)+'/json')).json();
 const target = targets.find(t => t.type === 'page' && (t.url === 'about:blank' || t.url.startsWith(origin)));
 if (!target) throw Error('No responsive test tab available');
 const ws = new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
 let id = 0;
 const pending = new Map(), listeners = new Map(), runtimeErrors = [];
 ws.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id) {
   const item = pending.get(message.id);
   if (item) { pending.delete(message.id); message.error ? item.reject(Error(JSON.stringify(message.error))) : item.resolve(message.result); }
  } else {
   for (const callback of listeners.get(message.method) || []) callback(message.params);
   if (message.method === 'Runtime.exceptionThrown') runtimeErrors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  }
 };
 const send = (method, params = {}) => new Promise((resolve, reject) => {
  const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params }));
 });
 const evaluate = async expression => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
 };
 const load = async route => {
  let loaded;
  const done = new Promise((resolve, reject) => {
   const timer = setTimeout(() => reject(Error('Page load timeout: ' + route)), 30000);
   loaded = () => { clearTimeout(timer); resolve(); };
   listeners.set('Page.loadEventFired', [loaded]);
  });
  await send('Page.navigate', { url: origin + route }); await done;
  listeners.delete('Page.loadEventFired');
  await evaluate(`(async()=>{await document.fonts.ready;document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));document.querySelectorAll('video').forEach(v=>v.pause());await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`);
 };
 await send('Page.enable'); await send('Page.bringToFront'); await send('Runtime.enable');
 await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
 if (phase==='preview') {
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1080,deviceScaleFactor:1,mobile:false});
  await load('/checks/responsive/');
  const gallery=await evaluate(`({summary:document.querySelector('#summary').textContent,images:[...document.images].every(i=>i.naturalWidth>0),passed:document.querySelectorAll('td.pass').length})`);
  if (gallery.passed!==90||!gallery.images) throw Error('Screenshot gallery failed: '+JSON.stringify(gallery));
  const shot=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(__dirname,'responsive','comparison.png'),Buffer.from(shot.data,'base64'));
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const videoResults=[];
  for(const route of ['/','/projects/','/products/']) {
   await load(route);
   if(route==='/products/') await evaluate(`document.querySelector('.resource-tabs a:last-child').click()`);
   videoResults.push(await evaluate(`(async()=>{const videos=[...document.querySelectorAll('video')];await Promise.all(videos.map(v=>v.readyState?Promise.resolve():new Promise(resolve=>{v.addEventListener('loadedmetadata',resolve,{once:true});setTimeout(resolve,10000)})));return {route:location.pathname,videos:videos.map(v=>({src:v.getAttribute('src'),readyState:v.readyState,width:v.videoWidth,height:v.videoHeight,duration:v.duration,error:v.error?.message||null,fits:v.getBoundingClientRect().width<=innerWidth}))}})()`));
  }
  if(videoResults.some(r=>r.videos.some(v=>v.readyState<1||v.error||!v.fits))) throw Error('Video verification failed: '+JSON.stringify(videoResults));
  fs.writeFileSync(path.join(__dirname,'responsive','after','media.json'),JSON.stringify(videoResults,null,2));
  console.log(JSON.stringify({gallery,videoResults,runtimeErrors},null,2));
  ws.close();return;
 }
 const results = [];
 for (const width of widths) {
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const route of routes) {
   await load(route);
   const metrics = await evaluate(`(()=>{
    const visible=e=>{const s=getComputedStyle(e);return e.getClientRects().length&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden],[inert],[aria-hidden="true"]')};
    const describe=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'?'.'+e.className.trim().replace(/\\s+/g,'.'):'');
    const rect=e=>{const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y+scrollY),w:Math.round(r.width),h:Math.round(r.height)}};
    const overflow=[...document.querySelectorAll('main *,header,footer *')].filter(e=>visible(e)&&!e.closest('svg')).filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.left< -1||r.right>innerWidth+1)}).map(e=>({element:describe(e),...rect(e)})).slice(0,15);
    const textElements=[...document.querySelectorAll('p,li,dt,dd,figcaption,label,h1,h2,h3,small,a,button,span.step-number')].filter(visible);
    const smallText=textElements.filter(e=>e.textContent.trim()&&parseFloat(getComputedStyle(e).fontSize)<12).map(e=>({element:describe(e),size:getComputedStyle(e).fontSize,text:e.textContent.trim().slice(0,70)}));
    const smallBody=[...document.querySelectorAll('main p,main li,main dd')].filter(visible).filter(e=>!e.matches('.eyebrow,[class*="label"],[class*="note"],[class*="date"],.process-time,.process-drag-hint,.about-leader-detail>p')).filter(e=>parseFloat(getComputedStyle(e).fontSize)<16).map(e=>({element:describe(e),size:getComputedStyle(e).fontSize}));
    const clippedText=textElements.filter(e=>e.textContent.trim()&&!e.querySelector('svg')&&!e.closest('.project-banner-slide:not(.is-active)')).filter(e=>{const s=getComputedStyle(e);return e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&!['visible','auto','scroll'].includes(s.overflowX)}).map(e=>describe(e));
    const media=[...document.querySelectorAll('main img,main video')].filter(visible).filter(e=>e.getBoundingClientRect().width>innerWidth+1).map(describe);
    const actions=[...document.querySelectorAll('.button,.menu,#navigation a,.site-footer nav a,.resource-tabs a,.process-chapters button,.project-banner-controls button')].filter(visible);
    const smallTargets=actions.filter(e=>{const r=e.getBoundingClientRect();return r.width<44||r.height<44}).map(e=>({element:describe(e),...rect(e)}));
    const header=document.querySelector('.header'),logo=document.querySelector('.header>a'),cta=document.querySelector('.header-cta'),menu=document.querySelector('.menu');
    const intersects=(a,b)=>{if(!a||!b||!visible(a)||!visible(b))return false;const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top};
    return {route:location.pathname,width:innerWidth,documentWidth:document.documentElement.scrollWidth,overflow,smallText,smallBody,clippedText,media,smallTargets,headerOverlap:intersects(logo,cta)||intersects(logo,menu)||intersects(cta,menu),h1Count:document.querySelectorAll('h1').length,brokenImages:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src')),featureHeadings:[...document.querySelectorAll('.hero-cards h3')].map(e=>e.textContent.replace(/\\s+/g,' ').trim()),sectionGeometry:[...document.querySelectorAll('main>section')].map(e=>({element:describe(e),...rect(e)})),menuVisible:menu&&visible(menu),font:getComputedStyle(document.body).fontFamily};
   })()`);
   if (metrics.menuVisible) metrics.navigation = await evaluate(`(async()=>{const m=document.querySelector('.menu'),n=document.querySelector('#navigation');m.click();await new Promise(r=>setTimeout(r,250));const open=m.getAttribute('aria-expanded')==='true'&&getComputedStyle(n).visibility!=='hidden'&&getComputedStyle(n).display!=='none';const links=[...n.querySelectorAll('a')].every(a=>{const r=a.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth});document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await new Promise(r=>setTimeout(r,250));return {open,links,escape:m.getAttribute('aria-expanded')==='false',focus:document.activeElement===m}})()`);
   results.push(metrics);
   if ([320,390,1440,1920].includes(width) && (width===390 || route==='/' || route==='/projects/')) {
    await evaluate(`(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,12))}scrollTo(0,0);document.activeElement?.blur()})()`);
    const size = await send('Page.getLayoutMetrics');
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.ceil(size.cssContentSize.height), scale: 1 } });
    fs.writeFileSync(path.join(out,(route==='/'?'home':route.replaceAll('/','').replace('.html',''))+'-'+width+'.png'),Buffer.from(shot.data,'base64'));
   }
  }
  console.log(phase + ': checked all 9 pages at ' + width + 'px');
 }
 const functionality = {},interactionDetails={};
 await load('/products/');
 functionality.productTabs = await evaluate(`(()=>{const tabs=[...document.querySelectorAll('.resource-tabs a')];return tabs.length===3&&tabs.every(t=>{t.click();return t.getAttribute('aria-selected')==='true'&&!document.getElementById(t.getAttribute('aria-controls')).hidden})})()`);
 await load('/');
 functionality.carousel = await evaluate(`(()=>{const a=document.querySelector('.project-banner-slide.is-active');document.querySelector('[data-project-next]').click();const changed=a!==document.querySelector('.project-banner-slide.is-active');document.querySelector('[data-project-prev]').click();return changed&&a===document.querySelector('.project-banner-slide.is-active')})()`);
 functionality.process = await evaluate(`(()=>{const b=[...document.querySelectorAll('.process-chapters button')];return b.length>1&&b.every(e=>{e.click();return e.classList.contains('is-active')})})()`);
 await load('/contact/?topic=Pyrolysis%20oil');
 functionality.contact = await evaluate(`(()=>{const f=document.querySelector('form'),s=document.querySelector('#topic');const initial=!f.checkValidity()&&s.value==='Pyrolysis oil';f.elements.name.value='Browser QA';f.elements.email.value='qa@example.com';f.elements.message.value='Responsive browser QA enquiry. '.repeat(90);f.elements.consent.checked=true;const valid=f.checkValidity();f.requestSubmit();return initial&&valid&&!document.querySelector('#email-fallback').hidden&&document.querySelector('#prepared-enquiry').value.includes('Browser QA')&&document.querySelector('#form-status').textContent.includes('Nothing has been sent')})()`);
 await load('/impact/'); functionality.legacyRedirect = await evaluate(`location.pathname==='/about/'`);
 if (phase==='after') {
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await load('/');
  await evaluate(`(async()=>{const root=document.querySelector('#circular-process');root.scrollIntoView({block:'center',behavior:'instant'});await Promise.race([root.circularProcess.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Process media did not become ready')),15000))]);document.querySelector('.process-marker').focus();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'End',code:'End',windowsVirtualKeyCode:35});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'End',code:'End',windowsVirtualKeyCode:35});
  functionality.keyboardProcess=await evaluate(`document.querySelector('#circular-process').dataset.stage===String(document.querySelectorAll('.process-chapters button').length)`);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Home',code:'Home',windowsVirtualKeyCode:36});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Home',code:'Home',windowsVirtualKeyCode:36});
  await evaluate(`(async()=>{const p=document.querySelector('#circular-process').circularProcess;if(p.pauseVideo)p.pauseVideo();for(let i=0;i<200&&p.video&&(p.video.seeking||p.video.currentTime>.25);i++)await new Promise(r=>setTimeout(r,25));})()`);
  const ring=await evaluate(`(()=>{const e=document.querySelector('.process-orbit');e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),m=document.querySelector('.process-marker').getBoundingClientRect();return {x:m.x+m.width/2,y:m.y+m.height/2,cx:r.x+r.width/2,cy:r.y+r.height/2,radius:r.width*.433333}})()`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ring.x,y:ring.y,id:1}]});
  for(let i=1;i<=6;i++) {const angle=(-90+15*i)*Math.PI/180;await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ring.cx+ring.radius*Math.cos(angle),y:ring.cy+ring.radius*Math.sin(angle),id:1}]});await delay(20);}
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await delay(50);
  functionality.nativeTouchProcess=await evaluate(`Number(document.querySelector('#circular-process').dataset.progress)>.15&&Number(document.querySelector('#circular-process').dataset.progress)<.4`);
  // Start an unrelated tap after the preceding captured drag has fully ended.
  await delay(600);
  const menuPoint=await evaluate(`(async()=>{scrollTo({top:0,behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const r=document.querySelector('.menu').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  interactionDetails.beforeTouchMenu=await evaluate(`({point:${JSON.stringify(menuPoint)},hit:document.elementFromPoint(${menuPoint.x},${menuPoint.y})?.outerHTML.slice(0,350),scrollY,expanded:document.querySelector('.menu').getAttribute('aria-expanded'),focused:document.activeElement?.className,viewport:{width:innerWidth,height:innerHeight,visualWidth:visualViewport.width,visualHeight:visualViewport.height}})`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...menuPoint,id:1}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await delay(450);
  functionality.nativeTouchMenu=await evaluate(`document.querySelector('.menu').getAttribute('aria-expanded')==='true'&&!document.querySelector('#navigation').inert`);
  interactionDetails.afterTouchMenu=await evaluate(`({expanded:document.querySelector('.menu').getAttribute('aria-expanded'),inert:document.querySelector('#navigation').inert,scrollY})`);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  functionality.nativeTouchMenu=functionality.nativeTouchMenu&&await evaluate(`document.querySelector('.menu').getAttribute('aria-expanded')==='false'&&document.querySelector('#navigation').inert`);
  interactionDetails.afterEscape=await evaluate(`({expanded:document.querySelector('.menu').getAttribute('aria-expanded'),inert:document.querySelector('#navigation').inert,scrollY})`);
  await send('Emulation.setDeviceMetricsOverride',{width:768,height:360,deviceScaleFactor:1,mobile:true});
  await load('/projects/');
  functionality.landscapeMenu=await evaluate(`(()=>{document.querySelector('.menu').click();const n=document.querySelector('#navigation'),r=n.getBoundingClientRect();return r.bottom<=innerHeight&&n.scrollHeight>=n.clientHeight&&getComputedStyle(n).overflowY==='auto'})()`);
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:false});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await load('/technology/');
  await evaluate(`document.querySelector('.tech-stage').scrollIntoView({behavior:'instant',block:'center'})`);
  await delay(700);
  functionality.revealAnimations=await evaluate(`!document.querySelector('.tech-stage').classList.contains('tech-reveal-pending')&&Number(getComputedStyle(document.querySelector('.tech-stage')).opacity)>.99`);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await load('/checks/browser.html?autorun');
  for (let attempt=0;attempt<120;attempt++) {
   const log=await evaluate(`document.querySelector('#results').textContent`);
   if (log.includes('FAIL')||log.includes('All browser checks passed.')) { functionality.existingBrowser=log.includes('All browser checks passed.');fs.writeFileSync(path.join(out,'existing-browser.txt'),log);break; }
   await delay(500);
  }
  if (!('existingBrowser' in functionality)) functionality.existingBrowser=false;
 }
 const baselinePath=path.join(__dirname,'responsive','before','results.json');
 const baseline=phase==='after'&&fs.existsSync(baselinePath)?JSON.parse(fs.readFileSync(baselinePath,'utf8')):null;
 const desktopComparison=baseline?results.filter(r=>r.width>=1440).map(r=>{const previous=baseline.results.find(b=>b.route===r.route&&b.width===r.width);return {route:r.route,width:r.width,referenceAvailable:!!previous,changedSections:previous?r.sectionGeometry.filter((s,i)=>JSON.stringify(s)!==JSON.stringify(previous.sectionGeometry[i])).map(s=>s.element):[]};}):[];
 const report = { phase, origin, widths, results, functionality, interactionDetails,runtimeErrors,desktopComparison };
 fs.writeFileSync(path.join(out,'results.json'), JSON.stringify(report,null,2));
 const features=['Recover resources','Create industrial value','Develop local partnerships'];
 const issues = results.filter(r=>r.documentWidth>r.width+1||r.overflow.length||r.headerOverlap||r.brokenImages.length||r.clippedText.length||r.h1Count!==1||r.navigation&&(!r.navigation.open||!r.navigation.links||!r.navigation.escape)||phase==='after'&&(r.width<=1024&&r.smallTargets.length||r.width<=768&&(r.smallText.length||r.smallBody.length)||r.route==='/'&&JSON.stringify(r.featureHeadings)!==JSON.stringify(features)));
 console.log(JSON.stringify({checks:results.length,layoutIssues:issues.map(r=>({route:r.route,width:r.width,overflow:r.overflow,clipped:r.clippedText,header:r.headerOverlap,nav:r.navigation,broken:r.brokenImages})),smallMobileText:results.filter(r=>r.width<=768).reduce((n,r)=>n+r.smallText.length,0),smallMobileBody:results.filter(r=>r.width<=768).reduce((n,r)=>n+r.smallBody.length,0),functionality,runtimeErrors},null,2));
 ws.close();
 if (phase==='after'&&(issues.length||runtimeErrors.length||Object.values(functionality).some(v=>!v))) process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;process.exit(1)});
