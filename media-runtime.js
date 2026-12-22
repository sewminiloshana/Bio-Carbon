'use strict';
// Native responsive images handle normal delivery. Save-Data opts into smaller
// sources; videos are attached only near the viewport and paused off screen.
(() => {
 const data=JSON.parse(document.querySelector('#bcf-media-data')?.textContent||'{"images":{},"videos":{}}');
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 const slow=()=>connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||'')||connection?.effectiveType==='3g'||(connection?.downlink>0&&connection.downlink<1.5);
 const compactImages=()=>connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||'');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const key=source=>{try{return decodeURIComponent(new URL(source,location.href).pathname).replace(/^\//,'');}catch{return source;}};
 const url=source=>new URL(source,new URL(data.base||'./',location.href)).href;
 const records=new Map();
 function image(img,source,sizes='(max-width: 760px) 90vw, 640px'){
 const entry=data.images[key(source)];img.decoding='async';img.loading='lazy';img.dataset.original=source;img.dataset.fallbackStep='0';
  if(entry){const small=entry.variants.filter(v=>v.width<=480).at(-1)||entry.variants[0];const choices=compactImages()?[small]:entry.variants;img.dataset.smallSrc=url(small.webp);img.dataset.fullSrcset=entry.variants.map(v=>`${url(v.webp)} ${v.width}w`).join(', ');img.srcset=choices.map(v=>`${url(v.webp)} ${v.width}w`).join(', ');img.sizes=sizes;img.src=url(choices.at(-1).webp);img.width=entry.width;img.height=entry.height;}
  else img.src=source;
 }
 function poster(source,width=768){const e=data.images[key(source)];return e?url((e.variants.find(v=>v.width>=width)||e.variants.at(-1)).webp):source;}
 function selected(record){
  const variants=record.entry.variants,rect=record.video.getBoundingClientRect();
  let height=Math.min(720,Math.max(360,(rect.height||480)*Math.min(devicePixelRatio||1,1.5)));
  if(record.mode==='seek'&&!compactImages())height=variants.at(-1).height;
  else if(connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||'')||connection?.downlink>0&&connection.downlink<.5)height=240;
  else if(slow())height=360;
  else if(connection?.effectiveType==='3g'||connection?.downlink>0&&connection.downlink<3)height=480;
  else if(!connection&&innerWidth<=760)height=480;
  return variants.find(v=>v.height>=height)||variants.at(-1);
 }
 function attach(record){
  if(record.attached||!record.near||record.video.closest('[hidden]')||(!record.active&&record.mode!=='seek'))return;
  record.attached=true;const choice=selected(record);record.video.dataset.quality=String(choice.height);
  record.video.src=url(choice.src);record.video.preload=record.mode==='seek'?'metadata':'auto';record.video.load();
 }
 function play(record){
  if(record.mode==='seek'){if(!record.priming)record.video.pause();return;}
  if(record.visible&&record.active&&!document.hidden&&!reduced.matches)record.video.play().catch(()=>{});
  else record.video.pause();
 }
 const nearObserver='IntersectionObserver'in window?new IntersectionObserver(entries=>entries.forEach(e=>{const r=records.get(e.target);r.near=e.isIntersecting;attach(r);}),{rootMargin:slow()?'80px':'240px'}):null;
 const visibleObserver='IntersectionObserver'in window?new IntersectionObserver(entries=>entries.forEach(e=>{const r=records.get(e.target);r.visible=e.isIntersecting&&e.intersectionRatio>0;attach(r);play(r);}),{threshold:[0,.01]}):null;
 function registerVideo(video,source,options={}){
  if(records.has(video))return records.get(video);
  const entry=data.videos[key(source)];if(!entry){video.src=source;return;}
  const r={video,source,entry,mode:options.mode||'loop',active:options.active??video.hasAttribute('data-autoplay'),near:!nearObserver,visible:!visibleObserver,attached:false,failures:0};records.set(video,r);
  video.preload='none';video.autoplay=false;video.muted=true;video.playsInline=true;
  video.addEventListener('loadeddata',()=>play(r));
  video.addEventListener('error',()=>{
   // A failed representation falls back once to the small MP4, then the source.
   if(++r.failures<=2){video.src=r.failures===1?url(entry.variants[0].src):source;video.load();}
   else video.dispatchEvent(new CustomEvent('mediaerror'));
  });
  nearObserver?.observe(video);visibleObserver?.observe(video);attach(r);return r;
 }
 function setActive(video,active){const r=records.get(video)||registerVideo(video,video.dataset.media);if(r){r.active=active;const rect=video.getBoundingClientRect();r.near=rect.width>0&&rect.top<innerHeight+240&&rect.bottom> -240;r.visible=rect.width>0&&rect.top<innerHeight&&rect.bottom>0;attach(r);play(r);}else if(active)video.play().catch(()=>{});else video.pause();}
 function requestInteractive(video){
  const r=records.get(video);if(!r)return;
  const rect=video.getBoundingClientRect();r.near=true;r.visible=rect.width>0&&rect.top<innerHeight&&rect.bottom>0;
  if(video.error){r.attached=false;r.failures=0;}attach(r);return r;
 }
 function prepareSeek(video){
  const r=requestInteractive(video);video.preload='auto';
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!r||!ios||r.primed){video.pause();return Promise.resolve();}
  if(r.primePromise)return r.primePromise;
  r.priming=true;
  r.primePromise=video.play().then(()=>{r.primed=true;},()=>{}).then(()=>{r.priming=false;r.primePromise=null;video.pause();video.dispatchEvent(new CustomEvent('seekready'));});
  return r.primePromise;
 }
 function finishSeek(video){const r=records.get(video);if(r)r.priming=false;video.pause();}
 window.BCFMedia={image,poster,registerVideo,setActive,requestInteractive,prepareSeek,finishSeek,duration:source=>data.videos[key(source)]?.duration};
 document.querySelectorAll('video[data-media]').forEach(v=>registerVideo(v,v.dataset.media));
 document.addEventListener('visibilitychange',()=>records.forEach(play));
 reduced.addEventListener('change',()=>records.forEach(play));
 connection?.addEventListener('change',()=>{
  records.forEach(r=>{if(!r.attached||!r.near||r.video.closest('[hidden]'))return;const next=selected(r);if(Number(r.video.dataset.quality)===next.height)return;const time=r.video.currentTime;r.video.dataset.quality=String(next.height);r.video.addEventListener('loadedmetadata',()=>{r.video.currentTime=Math.min(time,r.video.duration||time);play(r);},{once:true});r.video.src=url(next.src);r.video.load();});
 });
 // Image retries and parser-time Save-Data selection live in media-bootstrap.js.
 const backgrounds=document.querySelectorAll('[data-defer-background]');
 if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('media-background-pending');observer.unobserve(e.target);} }),{rootMargin:'240px'});backgrounds.forEach(e=>observer.observe(e));}
 else backgrounds.forEach(e=>e.classList.remove('media-background-pending'));
})();
