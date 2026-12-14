const fs=require('fs'),crypto=require('crypto');const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const tabs=await(await fetch('http://127.0.0.1:9227/json')).json();const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 await send('Page.enable');await send('Runtime.enable');await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 const visit=async url=>{await send('Page.navigate',{url:'http://127.0.0.1:4178'+url});for(let i=0;i<50;i++){await wait(200);if(await run(`!!document.querySelector('.site-footer-legal')&&document.readyState!=='loading'`))break}await run(`Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>{})}))`);await wait(300)};
 const capture=`(()=>{const root=document.querySelector('.tech-process-section'),r=root.getBoundingClientRect();return {html:root.outerHTML,position:[...root.parentElement.children].indexOf(root),top:r.top,nodes:[root,...root.querySelectorAll('*')].map(e=>{const s=getComputedStyle(e),b=e.getBoundingClientRect();return {css:[...s].map(k=>[k,s.getPropertyValue(k)]),x:b.x-r.x,y:b.y-r.y,w:b.width,h:b.height}})}})()`;
 const results=[];
 for(const width of [1440,834,390,320]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  await visit('/technology/?baseline');const before=await run(capture);await visit('/technology/');const after=await run(capture);
  const protection={width,html:before.html===after.html,stylesAndGeometry:JSON.stringify(before.nodes)===JSON.stringify(after.nodes),order:before.position===after.position,topBefore:before.top,topAfter:after.top};
  if(!protection.html||!protection.stylesAndGeometry||!protection.order)throw Error('Protected section changed: '+JSON.stringify(protection));
  results.push({protected:protection});
  for(const route of ['/','/about/','/technology/','/products/','/projects/','/partnerships/','/contact/','/privacy/']){
   await visit(route);
   const state=await run(`({overflow:document.documentElement.scrollWidth>innerWidth+1,h1:document.querySelectorAll('h1').length,broken:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),footer:!!document.querySelector('.site-footer-conversation')&&!!document.querySelector('.site-footer-legal'),products:document.querySelectorAll('#product-grid .product-card').length})`);
   if(state.overflow||state.h1!==1||state.broken.length||!state.footer||(route==='/'&&state.products!==3)){console.log(await run(`({url:location.href,ready:document.readyState,title:document.title,length:document.documentElement.outerHTML.length,tail:document.documentElement.outerHTML.slice(-600),main:document.querySelector('main')?.innerHTML.slice(-300)})`));throw Error(route+' '+width+JSON.stringify(state));}
   if(width===390){const menu=await run(`(()=>{const b=document.querySelector('.menu');b.click();const open=b.getAttribute('aria-expanded')==='true';document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return open&&b.getAttribute('aria-expanded')==='false'})()`);if(!menu)throw Error('Mobile menu '+route)}
   if(route==='/products/'){const tabs=await run(`(()=>{const t=[...document.querySelectorAll('.resource-tabs a')];return t.every(a=>{a.click();return a.getAttribute('aria-selected')==='true'&&!document.getElementById(a.getAttribute('aria-controls')).hidden})})()`);if(!tabs)throw Error('Product tabs')}
   if(route==='/contact/'){const form=await run(`(()=>{const f=document.querySelector('#enquiry-form');if(f.checkValidity())return false;document.querySelector('#name').value='Content QA';document.querySelector('#email').value='qa@example.com';document.querySelector('#message').value='Content verification message. '.repeat(100);f.elements.consent.checked=true;f.requestSubmit();return f.checkValidity()&&!document.querySelector('#email-fallback').hidden&&document.querySelector('#prepared-enquiry').value.includes('Content QA')})()`);if(!form)throw Error('Contact form')}
   if([1440,390].includes(width)&&['/','/technology/','/contact/','/privacy/'].includes(route)){await run(`scrollTo(0,0)`);const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync('checks/content-cleanup/'+(route==='/'?'home':route.split('/')[1])+'-'+width+'.png',Buffer.from(shot.data,'base64'))}
   results.push({width,route,...state});
  }
 }
 const hashes=JSON.parse(fs.readFileSync('checks/content-cleanup/before/hashes.json','utf8').replace(/^\uFEFF/,''));for(const h of hashes)if(crypto.createHash('sha256').update(fs.readFileSync(h.Path)).digest('hex').toUpperCase()!==h.Hash)throw Error('Protected/shared source changed: '+h.Path);
 if(errors.length)throw Error('Console exceptions '+JSON.stringify(errors));
 fs.writeFileSync('checks/content-cleanup/browser-results.json',JSON.stringify({sourceHashes:'unchanged',consoleExceptions:errors,results},null,2));console.log('PASS: all 8 pages at 4 widths, images, overflow, footer, homepage products, mobile navigation, product tabs, contact draft validation, protected markup/styles/local geometry/order; no JavaScript exceptions.');console.log(JSON.stringify(results.filter(r=>r.protected),null,2));ws.close();
})().catch(e=>{console.error(e);process.exit(1)});
