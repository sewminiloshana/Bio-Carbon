'use strict';
// Native responsive images handle normal delivery. Save-Data opts into smaller
// sources; videos are attached only near the viewport and paused off screen.
(() => {
 const data=JSON.parse(document.querySelector('#bcf-media-data')?.textContent||'{"images":{},"videos":{}}');
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 const slow=()=>connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||'')||(connection?.downlink>0&&connection.downlink<1);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const key=source=>{try{return decodeURIComponent(new URL(source,location.href).pathname).replace(/^\//,'');}catch{return source;}};
 const url=source=>new URL(source,new URL(data.base||'./',location.href)).href;
 const records=new Map();
 function image(img,source,sizes='(max-width: 760px) 90vw, 640px'){
  const entry=data.images[key(source)];img.decoding='async';img.loading='lazy';
  if(entry){const choices=slow()?entry.variants.filter(v=>v.width<=480):entry.variants;img.srcset=choices.map(v=>`${url(v.webp)} ${v.width}w`).join(', ');img.sizes=sizes;img.src=url(choices.at(-1).webp);img.width=entry.width;img.height=entry.height;}
  else img.src=source;
 }
 function poster(source,width=768){const e=data.images[key(source)];return e?url((e.variants.find(v=>v.width>=width)||e.variants.at(-1)).webp):source;}
 function selected(record){
  const variants=record.entry.variants,rect=record.video.getBoundingClientRect();
  let height=Math.min(720,Math.max(360,(rect.height||480)*Math.min(devicePixelRatio||1,1.5)));
  if(slow())height=360;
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
  if(record.visible&&record.active&&!document.hidden&&!reduced.matches&&record.mode!=='seek')record.video.play().catch(()=>{});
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
 window.BCFMedia={image,poster,registerVideo,setActive,duration:source=>data.videos[key(source)]?.duration};
 document.querySelectorAll('video[data-media]').forEach(v=>registerVideo(v,v.dataset.media));
 document.addEventListener('visibilitychange',()=>records.forEach(play));
 reduced.addEventListener('change',()=>records.forEach(play));
 connection?.addEventListener('change',()=>{
  records.forEach(r=>{if(!r.attached||!r.near||r.video.closest('[hidden]'))return;const next=selected(r);if(Number(r.video.dataset.quality)===next.height)return;const time=r.video.currentTime;r.video.dataset.quality=String(next.height);r.video.addEventListener('loadedmetadata',()=>{r.video.currentTime=Math.min(time,r.video.duration||time);play(r);},{once:true});r.video.src=url(next.src);r.video.load();});
 });
 // Native error handling keeps an optimized image failure from leaving a hole.
 document.addEventListener('error',event=>{const img=event.target;if(img.tagName!=='IMG'||!img.dataset.original||img.dataset.fallback)return;img.dataset.fallback='true';img.closest('picture')?.querySelectorAll('source').forEach(s=>s.remove());img.removeAttribute('srcset');img.src=img.dataset.original;},true);
 const backgrounds=document.querySelectorAll('[data-defer-background]');
 if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('media-background-pending');observer.unobserve(e.target);} }),{rootMargin:'240px'});backgrounds.forEach(e=>observer.observe(e));}
 else backgrounds.forEach(e=>e.classList.remove('media-background-pending'));
})();
