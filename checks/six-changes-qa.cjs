'use strict';
const fs=require('node:fs'),path=require('node:path');
const mode=process.argv[2]||'after',phase=mode==='footers-before'?'before':mode,origin='http://localhost:4173';
const widths=process.env.BCF_QA_WIDTHS?process.env.BCF_QA_WIDTHS.split(',').map(Number):[320,360,375,390,414,430,768,1024,1366,1440,1920];
const routes=['/','/about/','/technology/','/products/','/projects/','/partnerships/','/contact/','/privacy/','/404.html'];
const out=path.join(__dirname,'six-changes',phase);fs.mkdirSync(out,{recursive:true});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const targets=await(await fetch('http://127.0.0.1:9225/json')).json();
 const target=targets.find(t=>t.type==='page'&&(t.url==='about:blank'||t.url.startsWith(origin)));
 if(!target)throw Error('No local QA tab');
 const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let id=0;const pending=new Map(),errors=[];let onLoad;
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.j(Error(JSON.stringify(m.error))):p.r(m.result)}}else if(m.method==='Page.loadEventFired')onLoad?.();else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,{r,j});ws.send(JSON.stringify({id:n,method,params}))});
 const evaluate=async expression=>{const x=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value};
 const load=async route=>{const loaded=new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('Load timeout '+route)),30000);onLoad=()=>{clearTimeout(timer);r()}});const navigation=await send('Page.navigate',{url:origin+route});if(!navigation.loaderId)onLoad?.();await loaded;onLoad=null;await evaluate(`(async()=>{await document.fonts.ready;document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));document.querySelectorAll('video').forEach(v=>v.pause());await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`)};
 const shot=async(selector,name,maxHeight=2000)=>{const size=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});return e?{width:innerWidth,height:Math.ceil(Math.min(e.getBoundingClientRect().height,${maxHeight}))}:null})()`);if(size){await send('Emulation.setDeviceMetricsOverride',{...size,deviceScaleFactor:1,mobile:false});await evaluate(`scrollTo({top:document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().top+scrollY,behavior:'instant'})`);await delay(80);const s=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(s.data,'base64'));await send('Emulation.setDeviceMetricsOverride',{width:size.width,height:900,deviceScaleFactor:1,mobile:false});}};
 await send('Page.enable');await send('Runtime.enable');await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 // Rapid automated history changes must not cancel browser view-transition snapshots.
 const stableNavigation=`(()=>{const s=document.createElement('style');s.textContent='@view-transition{navigation:none}';document.head.append(s)})()`;
 await evaluate(stableNavigation);
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`document.addEventListener('DOMContentLoaded',()=>{${stableNavigation}},{once:true})`});
 if(mode==='local-final'){
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await load('/checks/six-changes/');
  const gallery=await evaluate(`(async()=>{await new Promise(r=>setTimeout(r,200));return {summary:document.querySelector('#status').textContent,images:[...document.images].every(i=>i.naturalWidth>0)}})()`);
  const footers=[];
  for(const width of [320,360,375,390,414,430]){await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await load('/');footers.push(await evaluate(`(async()=>{const f=document.querySelector('.site-footer'),elements=[f,...f.querySelectorAll('*')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);elements.forEach(([e,s])=>e.style.fontSize=s*2+'px');await new Promise(r=>setTimeout(r,120));return {width:innerWidth,stacked:f.classList.contains('is-compact-stacked'),overflow:[...f.querySelectorAll('*')].some(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth+1||r.left< -1})}})()`))}
  await load('/products/#recovered-char');const tabs=[];
  for(const id of ['pyrolysis-oil','recovered-gas','recovered-char']){await evaluate(`scrollTo({top:document.documentElement.scrollHeight-900,behavior:'instant'});document.querySelector('#tab-${id}').click()`);await delay(120);tabs.push(await evaluate(`(()=>{const b=document.querySelector('[data-back-to-top]'),r=b.getBoundingClientRect(),f=document.querySelector('.site-footer').getBoundingClientRect();return location.hash==='#${id}'&&(!b.classList.contains('is-visible')||r.bottom<=f.top+1)})()`))}
  await load('/impact/');await delay(400);const legacy=await evaluate(`location.pathname==='/about/'&&document.querySelectorAll('[data-back-to-top]').length===1`);
  const report={gallery,enlargedFooters:footers,tabFooterClear:tabs,legacy,errors};fs.writeFileSync(path.join(__dirname,'six-changes','after','local-final.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));ws.close();if(!gallery.images||footers.some(f=>f.overflow)||tabs.some(v=>!v)||!legacy||errors.length)process.exitCode=1;return;
 }
 if(mode==='supplement'){
  const desktop=[];
  for(const name of fs.readdirSync(path.join(__dirname,'six-changes','before')).filter(f=>/footer-(1366|1440|1920)\.png$/.test(f))){
   const width=Number(name.match(/-(\d+)\.png/)[1]);await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await load('/');
   const diff=await evaluate(`(async()=>{const paths=['before','after'].map(p=>'/checks/six-changes/'+p+'/'+${JSON.stringify(name)});const images=await Promise.all(paths.map(src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=src})));const data=images.map(i=>{const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,c.width,c.height)});const contentWidth=document.documentElement.clientWidth;let different=0,minX=Infinity,maxX=0,minY=Infinity,maxY=0;for(let y=0;y<data[0].height;y++)for(let x=0;x<contentWidth;x++){const i=(y*data[0].width+x)*4;if(data[0].data[i]!==data[1].data[i]||data[0].data[i+1]!==data[1].data[i+1]||data[0].data[i+2]!==data[1].data[i+2]||data[0].data[i+3]!==data[1].data[i+3]){different++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}return {differentPixels:different,contentWidth,height:data[0].height,bounds:different?{minX,maxX,minY,maxY}:null}})()`);
   desktop.push({name,...diff});
  }
  if(process.env.BCF_QA_PIXELS_ONLY){console.log(JSON.stringify(desktop.filter(d=>d.differentPixels),null,2));ws.close();return;}
  const collisions=[];let positions=0;
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});for(const route of routes.filter(r=>r!=='/404.html')){await load(route);const height=await evaluate(`document.documentElement.scrollHeight`);for(let y=400;y<height;y+=350){await evaluate(`scrollTo({top:${y},behavior:'instant'})`);await delay(25);const hits=await evaluate(`(()=>{const b=document.querySelector('[data-back-to-top]');if(!b.classList.contains('is-visible'))return [];const r=b.getBoundingClientRect();return [...document.querySelectorAll('main a,main button,.site-footer a,.site-footer p')].filter(e=>e.getClientRects().length&&!e.closest('[hidden],[inert]')).filter(e=>{const s=e.getBoundingClientRect();return r.left<s.right&&r.right>s.left&&r.top<s.bottom&&r.bottom>s.top}).map(e=>e.id||e.className||e.textContent.slice(0,30))})()`);positions++;if(hits.length)collisions.push({route,width,y,hits});}}}
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:false});await load('/about/');await evaluate(`scrollTo({top:400,behavior:'instant'})`);await delay(60);await evaluate(`document.querySelector('.menu').click()`);await delay(60);const menuHides=await evaluate(`!document.querySelector('[data-back-to-top]').classList.contains('is-visible')&&document.querySelector('[data-back-to-top]').tabIndex===-1`);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await load('/products/#recovered-char');await evaluate(`scrollTo({top:700,behavior:'instant'})`);await delay(100);await evaluate(`document.querySelector('[data-back-to-top]').click()`);await delay(1400);const smooth=await evaluate(`scrollY===0&&location.hash==='#recovered-char'&&!document.querySelector('#recovered-char').hidden`);
  // The browser can rasterize a few tiny tagline glyph edges differently after
  // the document height changes. Layout/style equality is checked separately.
  const rasterizationLimit=.00005;
  const report={desktop,rasterizationLimit,scrollPositionsChecked:positions,collisions,menuHides,smooth,errors};fs.writeFileSync(path.join(__dirname,'six-changes','after','supplement.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({desktopRasterizationDifferences:desktop.filter(d=>d.differentPixels),positions,collisions,menuHides,smooth,errors},null,2));ws.close();if(desktop.some(d=>d.differentPixels/(d.contentWidth*d.height)>rasterizationLimit)||collisions.length||!menuHides||!smooth||errors.length)process.exitCode=1;return;
 }
 if(mode==='footers-before'){
  const originalCss=fs.readFileSync(path.join(__dirname,'six-changes','baseline-responsive.css'),'utf8');
  for(const width of [320,390,430,1366,1440,1920]){await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});for(const route of (width<=430?['/']:routes.filter(r=>r!=='/404.html'))){await load(route);await evaluate(`(()=>{document.querySelector('link[href$="responsive.css"]').disabled=true;const s=document.createElement('style');s.textContent=${JSON.stringify(originalCss)};document.head.append(s);document.querySelector('[data-back-to-top]').style.display='none'})()`);await shot('.site-footer',route.replaceAll('/','')+'footer-'+width)}console.log('Recaptured baseline footer '+width)}
  ws.close();return;
 }
 const results=[];
 for(const width of widths){
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  for(const route of routes){
   await load(route);
   const result=await evaluate(`(()=>{
    const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden],[inert],[aria-hidden="true"]');
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,w:r.width,h:r.height}};
    const desc=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'?'.'+e.className.trim().replace(/\\s+/g,'.'):'');
    const overflow=[...document.querySelectorAll('main *,footer *')].filter(e=>visible(e)&&!e.closest('svg')).filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.left< -1||r.right>innerWidth+1)}).map(desc).slice(0,15);
    const footer=document.querySelector('.site-footer');let f=null;
    if(footer){const base=footer.getBoundingClientRect(),explore=footer.querySelector('.site-footer-explore'),conversation=footer.querySelector('.site-footer-conversation');f={height:base.height,explore:rect(explore),conversation:rect(conversation),headingTops:[explore,conversation].map(e=>e.querySelector('h2').getBoundingClientRect().top-base.top),bottomLefts:[...footer.querySelectorAll('.site-footer-legal>p,.site-footer-signoff')].map(e=>e.getBoundingClientRect().left-base.left),signoffAlign:getComputedStyle(footer.querySelector('.site-footer-signoff')).textAlign,styles:[footer,...footer.querySelectorAll('*')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {element:desc(e),x:Math.round((r.x-base.x)*1000)/1000,y:Math.round((r.y-base.y)*1000)/1000,w:Math.round(r.width*1000)/1000,h:Math.round(r.height*1000)/1000,font:s.font,color:s.color,display:s.display,gap:s.gap,padding:s.padding,margin:s.margin,textAlign:s.textAlign}})}};
    const h=document.querySelector('.tech-principle h2');let principle=null;if(h){const lines=new Map(),walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);let t;while(t=walker.nextNode()){for(let i=0;i<t.length;i++){const range=document.createRange();range.setStart(t,i);range.setEnd(t,i+1);const r=range.getBoundingClientRect();if(r.width>.1){const key=Math.round(r.top*10);lines.set(key,(lines.get(key)||'')+t.textContent[i])}}}principle={lines:[...lines.values()].map(v=>v.trim()),fits:h.scrollWidth<=h.clientWidth+1};}
    const tabs=[...document.querySelectorAll('.resource-tabs>a')];
    return {route:location.pathname,width:innerWidth,documentWidth:document.documentElement.scrollWidth,overflow,broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src')),footer:f,principle,tabs:tabs.map(t=>({id:t.id,rect:rect(t),selected:t.getAttribute('aria-selected'),thumbnail:!!t.querySelector('img'),category:t.querySelector('.resource-tab-category')?.textContent})),orientation:document.querySelector('.resource-tabs')?.getAttribute('aria-orientation'),backButtons:document.querySelectorAll('[data-back-to-top]').length,whiteCards:[...document.querySelectorAll('#products #product-grid .product-card')].map(c=>[c,c.querySelector('img'),c.querySelector('div')].map(e=>getComputedStyle(e).backgroundColor)),media:[...document.querySelectorAll('.tech-hero-image,.product-showcase-image,.project-banner-slide.is-active img,.home-contact-image,.technology-step img,.tech-stage>img,.tech-system-figure>img,.resource-visual video,.product-card img')].map(e=>({src:e.getAttribute('src'),fit:getComputedStyle(e).objectFit,position:getComputedStyle(e).objectPosition,naturalWidth:e.naturalWidth||e.videoWidth,naturalHeight:e.naturalHeight||e.videoHeight,...rect(e)}))};
   })()`);
   if(phase==='after'){
    result.backTop=await evaluate(`(async()=>{scrollTo({top:400,behavior:'instant'});await new Promise(r=>setTimeout(r,60));const b=document.querySelector('[data-back-to-top]');return !!b&&b.tabIndex===0&&b.getAttribute('aria-label')==='Back to top'&&b.getBoundingClientRect().width===${width<=760?44:48}})()`);
    result.footerButtonClear=await evaluate(`(async()=>{scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});await new Promise(r=>setTimeout(r,60));const b=document.querySelector('[data-back-to-top]'),f=document.querySelector('.site-footer');if(!f||!b)return true;const r=b.getBoundingClientRect();return !b.classList.contains('is-visible')||r.bottom<=f.getBoundingClientRect().top+1})()`);
   }
   results.push(result);
   if([320,390,430,1366,1440,1920].includes(width)&&route!='/404.html'&&(width>=1366||route==='/'))await shot('.site-footer',route.replaceAll('/','')+'footer-'+width);
   if([320,390,768,1440].includes(width)&&['/','/technology/','/products/','/projects/'].includes(route)){
    const selector=route==='/'?'.hero':route==='/technology/'?'.tech-reference-hero':route==='/products/'?'.product-showcase':'.projects-showcase';
    await shot(selector,(route==='/'?'home':route.replaceAll('/',''))+'hero-'+width,1000);
    if(route==='/products/')await shot('.resource-tabs','product-selector-'+width,600);
   }
  }
  console.log(phase+': 9 pages checked at '+width+'px');
 }
 const interactions={};
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({phase,widths,results,interactions,errors},null,2));
 if(phase==='after'){
  for(const width of [390,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
   for(const product of ['pyrolysis-oil','recovered-gas','recovered-char']){
    await load('/products/#'+product);
    const selected=()=>evaluate(`document.querySelector('.resource-tabs [aria-selected=true]').id==='tab-${product}'&&[...document.querySelectorAll('.resource-panel')].filter(p=>!p.hidden).length===1&&!document.getElementById('${product}').hidden`);
    interactions['direct-'+width+'-'+product]=await selected();
    await send('Page.reload');await delay(500);interactions['refresh-'+width+'-'+product]=await selected();
    await evaluate(`scrollTo({top:600,behavior:'instant'})`);await delay(60);await evaluate(`document.querySelector('[data-back-to-top]').click()`);await delay(80);
    interactions['top-preserves-'+width+'-'+product]=await evaluate(`scrollY===0&&location.hash==='#${product}'`);
   }
   await load('/products/');await evaluate(`document.querySelector('#tab-pyrolysis-oil').focus()`);
   const key=width<=760?'ArrowDown':'ArrowRight';await send('Input.dispatchKeyEvent',{type:'keyDown',key});await send('Input.dispatchKeyEvent',{type:'keyUp',key});
   interactions['arrows-'+width]=await evaluate(`document.querySelector('#tab-recovered-gas').getAttribute('aria-selected')==='true'&&document.activeElement.id==='tab-recovered-gas'`);
   for(const product of ['pyrolysis-oil','recovered-gas','recovered-char']){
    await load('/');await evaluate(`document.querySelector('#product-grid a[href$="#${product}"]').click()`);await delay(400);
    interactions['homepage-link-'+width+'-'+product]=await evaluate(`location.pathname==='/products/'&&location.hash==='#${product}'&&!document.getElementById('${product}').hidden`);
   }
   await load('/products/#pyrolysis-oil');await evaluate(`location.hash='#recovered-gas'`);await delay(150);await evaluate(`location.hash='#recovered-char'`);await delay(150);await evaluate(`history.back()`);await delay(200);
   interactions['history-back-'+width]=await evaluate(`location.hash==='#recovered-gas'&&!document.querySelector('#recovered-gas').hidden`);
   await evaluate(`history.forward()`);await delay(200);interactions['history-forward-'+width]=await evaluate(`location.hash==='#recovered-char'&&!document.querySelector('#recovered-char').hidden`);
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
   await load('/products/');
   for(const product of ['pyrolysis-oil','recovered-gas','recovered-char']){
    await evaluate(`document.querySelector('#tab-${product}').click()`);await delay(600);
    const t=await evaluate(`document.querySelector('#${product} video').currentTime`);await delay(400);
    interactions['video-'+width+'-'+product]=await evaluate(`(()=>{const v=document.querySelector('#${product} video');return !v.paused&&v.currentTime>${t}&&v.videoWidth>0&&getComputedStyle(v).objectFit==='contain'})()`);
    await shot('#'+product+' .resource-visual','playback-'+product+'-'+width,500);
   }
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   await load('/');await evaluate(`document.querySelector('.project-banner-controls').scrollIntoView({block:'end',behavior:'instant'})`);await delay(100);
   interactions['carousel-button-clear-'+width]=await evaluate(`(()=>{const b=document.querySelector('[data-back-to-top]'),r=b.getBoundingClientRect(),c=document.querySelector('.project-banner-controls').getBoundingClientRect();return !b.classList.contains('is-visible')||r.right<=c.left||r.left>=c.right||r.bottom<=c.top||r.top>=c.bottom})()`);
  }
  await load('/checks/browser.html?autorun');
  for(let attempt=0;attempt<120;attempt++){const log=await evaluate(`document.querySelector('#results').textContent`);if(log.includes('FAIL')||log.includes('All browser checks passed.')){interactions.existingBrowser=log.includes('All browser checks passed.');fs.writeFileSync(path.join(out,'existing-browser.txt'),log);break}await delay(500)}
  if(!('existingBrowser' in interactions))interactions.existingBrowser=false;
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:false});await load('/');
  interactions.enlargedFooter=await evaluate(`(async()=>{const f=document.querySelector('.site-footer');const items=[f,...f.querySelectorAll('*')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);items.forEach(([e,size])=>e.style.fontSize=(size*2)+'px');await new Promise(r=>setTimeout(r,150));const all=[f,...f.querySelectorAll('*')];return {stacked:f.classList.contains('is-compact-stacked'),overflow:all.filter(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth+1||r.left< -1}).map(e=>e.className),email: f.querySelector('.site-footer-email').textContent}})()`);
  await shot('.site-footer','footer-enlarged-320');
 }
 const beforePath=path.join(__dirname,'six-changes','before','results.json');
 const before=phase==='after'&&fs.existsSync(beforePath)?JSON.parse(fs.readFileSync(beforePath,'utf8')):null;
 const desktopFooter=before?results.filter(r=>r.width>=768&&r.footer).map(r=>({route:r.route,width:r.width,unchanged:JSON.stringify(r.footer.styles)===JSON.stringify(before.results.find(b=>b.route===r.route&&b.width===r.width).footer.styles)})):[];
 const issues=results.filter(r=>r.documentWidth>r.width+1||r.overflow.length||r.broken.length||phase==='after'&&(r.backButtons!==1||r.route!=='/404.html'&&!r.backTop||!r.footerButtonClear||r.principle&&(!r.principle.fits||JSON.stringify(r.principle.lines)!==JSON.stringify(['Suitable material','+ controlled heat','+ product recovery']))||r.tabs.length&&(r.tabs.some(t=>!t.thumbnail||!t.category)||r.orientation!==(r.width<=760?'vertical':'horizontal'))||r.width<=760&&r.footer&&(Math.abs(r.footer.headingTops[0]-r.footer.headingTops[1])>1||r.footer.signoffAlign!=='left'||new Set(r.footer.bottomLefts.map(Math.round)).size!==1)||r.whiteCards.some(colors=>colors.some(c=>c!=='rgb(255, 255, 255)'))));
 const report={phase,widths,results,interactions,desktopFooter,errors};fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({checks:results.length,issues:issues.map(r=>({route:r.route,width:r.width,overflow:r.overflow,principle:r.principle,backTop:r.backTop,footerClear:r.footerButtonClear,footer:r.footer?{headings:r.footer.headingTops,lefts:r.footer.bottomLefts}:null})),interactions,desktopFooterDifferences:desktopFooter.filter(r=>!r.unchanged),errors},null,2));
 ws.close();if(phase==='after'&&(issues.length||errors.length||Object.values(interactions).some(v=>v===false)||desktopFooter.some(r=>!r.unchanged)||interactions.enlargedFooter?.overflow.length))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
