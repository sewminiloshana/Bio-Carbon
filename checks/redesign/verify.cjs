const fs=require('fs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const tabs=await(await fetch('http://127.0.0.1:9227/json')).json();
 const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let seq=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 await send('Page.enable');
 const results=[];
 for(const width of [1440,834,390,320]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:'http://localhost:4173/'});await wait(1800);
  await run(`Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>{})}))`);
  await wait(600);
  const info=await run(`({width:innerWidth,scroll:document.documentElement.scrollWidth,broken:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),heading:document.querySelector('#circular-process-title').textContent})`);
  if(info.scroll>width+1||info.broken.length)throw Error(JSON.stringify(info));
  // Freeze runtime state while comparing every computed CSS property and local geometry.
  await run(`window.protectedStyles=()=>[document.querySelector('#circular-process'),...document.querySelectorAll('#circular-process *')].map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),p=document.querySelector('#circular-process').getBoundingClientRect();return {tag:e.tagName,css:[...s].map(k=>[k,s.getPropertyValue(k)]).filter(([k])=>!['perspective-origin','transform-origin'].includes(k)),width:r.width,height:r.height,x:r.x-p.x,y:r.y-p.y}});window.afterStyles=protectedStyles();document.querySelector('link[href$="redesign.css"]').disabled=true;`);
  await wait(50);
  const compare=await run(`(()=>{const before=protectedStyles();const differences=before.flatMap((v,i)=>{const a=afterStyles[i];const css=v.css.filter(([k,val])=>a.css.find(([p])=>p===k)?.[1]!==val);return css.length?[{index:i,tag:v.tag,css}]:[]});return {identical:!differences.length,count:before.length,differences}})()`);
  await run(`document.querySelector('link[href$="redesign.css"]').disabled=false`);
  await wait(150);
  for(let card=0;card<3;card++){await run(`document.querySelectorAll('#products .product-card')[${card}].scrollIntoView({block:'center'})`);await wait(600);}await run(`scrollTo(0,0)`);await wait(200);
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync('checks/redesign/home-'+width+'.png',Buffer.from(shot.data,'base64'));
  results.push({width,...info,protected:compare});
 }
 const hashes=JSON.parse(fs.readFileSync('checks/redesign/protected-hashes.json','utf8').replace(/^\uFEFF/,''));const crypto=require('crypto');
 for(const h of hashes)if(crypto.createHash('sha256').update(fs.readFileSync(h.Path)).digest('hex').toUpperCase()!==h.Hash)throw Error('Protected file changed: '+h.Path);
 const before=fs.readFileSync('checks/redesign/before.html','utf8'),after=fs.readFileSync('index.html','utf8');const section=s=>s.match(/<section class="circular-process[\s\S]*?<\/section>/)[0];
 if(section(before)!==section(after))throw Error('Protected HTML changed');
 await send('Page.navigate',{url:'http://localhost:4173/technology/'});await wait(1200);
 const tech=await run(`(()=>{const e=document.querySelector('.tech-process-section');window.techBefore=e.outerHTML;window.techStyles=()=>[e,...e.querySelectorAll('*')].map(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return {css:[...s].map(k=>[k,s.getPropertyValue(k)]),x:r.x,y:r.y,width:r.width,height:r.height}});window.techAfter=techStyles();document.querySelector('link[href$="redesign.css"]').disabled=true;return {heading:e.querySelector('h2').textContent,position:[...e.parentElement.children].indexOf(e)}})()`);
 await wait(100);tech.stylesIdentical=await run(`JSON.stringify(techStyles())===JSON.stringify(techAfter)`);
 const th=JSON.parse(fs.readFileSync('checks/redesign/technology-hashes.json','utf8').replace(/^\uFEFF/,''));tech.filesIdentical=th.every(h=>crypto.createHash('sha256').update(fs.readFileSync(h.Path)).digest('hex').toUpperCase()===h.Hash);
 tech.htmlIdentical=fs.readFileSync('checks/redesign/technology-before.html','utf8')===fs.readFileSync('technology/index.html','utf8');
 const report={fileHashes:'identical',protectedHTML:'identical',technology:tech,results};fs.writeFileSync('checks/redesign/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));ws.close();
})().catch(e=>{console.error(e);process.exit(1)});
