const fs=require('fs'),path=require('path'),crypto=require('crypto');
const qa=path.join(process.env.TEMP,'bcf-premium-qa');
const beforeCSS=fs.readFileSync(path.join(qa,'before-inner.css'),'utf8');
(async()=>{
 const tabs=await(await fetch('http://127.0.0.1:9223/json')).json();const ws=new WebSocket(tabs[0].webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const pending=new Map(),errors=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+m.params.exceptionDetails.exception?.description)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}))});
 const evaluate=async expression=>{const x=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value};
 await send('Page.enable');await send('Runtime.enable');await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 const results=[],protectedComparisons=[];const dir='checks/premium-design';fs.mkdirSync(dir,{recursive:true});
 const load=async route=>{await send('Page.navigate',{url:'http://localhost:4173'+route});await evaluate(`(async()=>{const end=Date.now()+20000;while(document.readyState!=='complete'||![...document.querySelectorAll('link[rel=stylesheet]')].every(s=>s.sheet)){if(Date.now()>end)throw Error('Page load timed out');await new Promise(r=>setTimeout(r,100))}await document.fonts.ready;document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager');await Promise.race([Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,10000))]);await new Promise(r=>setTimeout(r,150))})()`)};
 for(const width of [1920,1440,1024,768,390,320]){
 await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
 for(const route of ['/','/about/','/technology/','/products/','/projects/','/partnerships/','/contact/','/privacy/']){
 await load(route);
 const metric=await evaluate(`(async()=>{
 const footer=document.querySelector('.site-footer');const menu=document.querySelector('.menu');let menuWorks=null;
 if(getComputedStyle(menu).display!=='none'){menu.click();menuWorks=menu.getAttribute('aria-expanded')==='true'&&getComputedStyle(document.querySelector('#navigation')).display!=='none';menu.click();menuWorks=menuWorks&&menu.getAttribute('aria-expanded')==='false'}
 const h1=document.querySelector('h1');const buttons=[...document.querySelectorAll('main a.button,.header-cta')].filter(e=>!e.closest('[hidden],[inert]'));
 return {route:location.pathname,width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,headingCount:document.querySelectorAll('h1').length,headingFits:h1.getBoundingClientRect().left>=0&&h1.getBoundingClientRect().right<=innerWidth+1,footerVisible:getComputedStyle(footer).display!=='none'&&footer.getBoundingClientRect().height>100,footerPosition:getComputedStyle(footer).position,menuWorks,cta:getComputedStyle(document.querySelector('.header-cta')).backgroundColor,brokenImages:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src')),buttonsFit:buttons.every(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=-1&&r.right<=innerWidth+1})};
 })()`);results.push(metric);
 if(route==='/'||route==='/technology/'){
 const selector=route==='/'?'#circular-process':'.tech-process-section';
 const comparison=await evaluate(`(async()=>{
 const root=document.querySelector(${JSON.stringify(selector)});root.scrollIntoView();await new Promise(r=>setTimeout(r,400));
 root.querySelectorAll('video').forEach(v=>v.pause());const snap=()=>[root,...root.querySelectorAll('*')].map(e=>{const s=getComputedStyle(e);return Object.fromEntries([...s].filter(k=>!k.startsWith('--')).map(k=>[k,s.getPropertyValue(k)]))});
 const current=snap();const sheet=document.querySelector('link[href$="inner.css"]'),original=document.createElement('style');original.textContent=${JSON.stringify(beforeCSS)};sheet.after(original);sheet.media='not all';const old=snap();sheet.media='all';original.remove();
 const changes=[];old.forEach((s,i)=>Object.keys(s).forEach(k=>{if(s[k]!==current[i][k])changes.push({element:i,property:k,before:s[k],after:current[i][k]})}));return {selector:${JSON.stringify(selector)},width:innerWidth,elements:old.length,changes};})()`);protectedComparisons.push(comparison);
 }
 if(route==='/'){
 await evaluate(`(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,35))}scrollTo(0,0);document.activeElement?.blur();await new Promise(r=>setTimeout(r,300))})()`);
 const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,fromSurface:true});fs.writeFileSync(dir+'/home-'+width+'.png',Buffer.from(shot.data,'base64'));
 }
 console.log(width,route,metric.overflow||!metric.buttonsFit||!metric.headingFits?'LAYOUT ISSUE':'PASS');
 }
 }
 const functionality={};
 await load('/products/');functionality.productTabs=await evaluate(`(()=>{const tabs=[...document.querySelectorAll('.resource-tabs a')];return tabs.every(t=>{t.click();return t.getAttribute('aria-selected')==='true'&&!document.getElementById(t.getAttribute('aria-controls')).hidden})})()`);
 await load('/');functionality.carousel=await evaluate(`(()=>{const first=document.querySelector('.project-banner-slide.is-active');document.querySelector('[data-project-next]').click();return first!==document.querySelector('.project-banner-slide.is-active')})()`);
 functionality.processChapters=await evaluate(`(()=>{const b=[...document.querySelectorAll('.process-chapters button')];if(b.length<2)return false;b[1].click();return b[1].classList.contains('is-active')})()`);
 await load('/contact/');functionality.formValidation=await evaluate(`(()=>{const f=document.querySelector('form');return !!f&&!f.checkValidity()})()`);
 const hashes=JSON.parse(fs.readFileSync(path.join(qa,'before-hashes.json'),'utf8'));const changed=Object.entries(hashes).filter(([p,h])=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase()!==h).map(([p])=>p);
 const report={results,protectedComparisons,functionality,runtimeErrors:errors,changedContentOrProtectedFiles:changed};fs.writeFileSync(dir+'/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify({layoutIssues:results.filter(r=>r.overflow||!r.buttonsFit||!r.headingFits||!r.footerVisible||r.brokenImages.length),protectedDifferences:protectedComparisons.filter(r=>r.changes.length),functionality,runtimeErrors:errors,changed},null,2));
 ws.close();
})().catch(e=>{console.error(e);process.exit(1)});
