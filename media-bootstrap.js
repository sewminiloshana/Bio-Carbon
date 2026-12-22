// Runs before the image parser; slow connections use one compact rendition.
(() => {
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 // A 3G estimate does not justify stretching tiny images on a high-density phone.
 const slow=()=>!!(connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||''));
 document.documentElement.classList.add('media-enabled');
 document.documentElement.classList.toggle('media-save-data',slow());
 const compact=element=>{
  if(!element.matches?.('source[data-small-src],img[data-small-src]')||Number(element.dataset.fallbackStep)>0)return;
  if(slow()){
   element.dataset.fullSrcset??=element.srcset;
   element.srcset=element.dataset.smallSrc;
   if(element.tagName==='IMG')element.src=element.dataset.smallSrc;
  }else if(element.dataset.fullSrcset)element.srcset=element.dataset.fullSrcset;
 };
 const observer=new MutationObserver(entries=>entries.forEach(entry=>entry.addedNodes.forEach(node=>{
  compact(node);node.querySelectorAll?.('[data-small-src]').forEach(compact);
 })));
 observer.observe(document.documentElement,{childList:true,subtree:true});
 addEventListener('DOMContentLoaded',()=>observer.disconnect(),{once:true});
 connection?.addEventListener('change',()=>{
  document.documentElement.classList.toggle('media-save-data',slow());
  document.querySelectorAll('[data-small-src]').forEach(compact);
 });
 // Try WebP, then a small WebP, then the original if CDN formats are unavailable.
 addEventListener('error',event=>{
  const img=event.target;if(img.tagName!=='IMG'||!img.dataset.original)return;
  const step=Number(img.dataset.fallbackStep||0)+1;if(step>3)return;
  img.dataset.fallback='true';img.dataset.fallbackStep=String(step);
  img.closest('picture')?.querySelectorAll('source').forEach(source=>source.remove());
  if(step===1&&img.srcset)return; // Native WebP srcset already has the right size.
  img.removeAttribute('srcset');img.src=step<3?img.dataset.smallSrc:img.dataset.original;
 },true);
 addEventListener('online',()=>document.querySelectorAll('img[data-fallback-step]').forEach(img=>{
  if(img.complete&&!img.naturalWidth){img.dataset.fallbackStep='1';img.src=img.dataset.smallSrc||img.dataset.original;}
 }));
})();
