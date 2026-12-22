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
  if(connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||'')||connection?.downlink>0&&connection.downlink<.5)height=240;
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
  const permitted=record.mode==='seek'?record.userPlaying:record.active&&!reduced.matches;
  if(record.visible&&permitted&&!document.hidden)record.video.play().catch(error=>{if(record.mode==='seek'&&record.userPlaying&&error.name!=='AbortError'){record.userPlaying=false;record.video.dispatchEvent(new CustomEvent('playbackblocked',{detail:error}));}});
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
  video.addEventListener('ended',()=>{r.userPlaying=false;});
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
 function playInteractive(video){
  const r=records.get(video);if(r)r.userPlaying=true;
  requestInteractive(video);video.preload='auto';return video.play();
 }
 function pauseInteractive(video){const r=records.get(video);if(r)r.userPlaying=false;video.pause();}
 window.BCFMedia={image,poster,registerVideo,setActive,requestInteractive,playInteractive,pauseInteractive,duration:source=>data.videos[key(source)]?.duration};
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

;'use strict';
// Product tabs retain fragment links from the homepage and keyboard navigation.
(() => {
 const root = document.querySelector('.product-resources');
 if (!root) return;
 const nav = root.querySelector('.resource-tabs');
 const tabs = [...nav.querySelectorAll('a')];
 const panels = [...root.querySelectorAll('.resource-panel')];
 const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
 const stackedTabs = window.matchMedia('(max-width: 760px)');
 let activeIndex = -1;
 let transition;
 nav.setAttribute('role', 'tablist');
 const updateOrientation = () => nav.setAttribute('aria-orientation', stackedTabs.matches ? 'vertical' : 'horizontal');
 stackedTabs.addEventListener('change', updateOrientation); updateOrientation();
 tabs.forEach((tab, index) => {
  tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', panels[index].id);
  panels[index].setAttribute('role', 'tabpanel'); panels[index].setAttribute('aria-labelledby', tab.id); panels[index].tabIndex = 0;
 });
 const activate = (index, updateHash = false) => {
  const changed = index !== activeIndex;
  if (changed) transition?.cancel();
  tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1; panels[i].hidden = i !== index; });
  if (changed && activeIndex !== -1 && !motion.matches && panels[index].animate) {
   transition = panels[index].animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 420, easing: 'cubic-bezier(.22,.61,.36,1)' });
  }
  panels.forEach((panel, i) => panel.querySelectorAll('video').forEach(video => {
   if (window.BCFMedia) { window.BCFMedia.setActive(video, i === index && !motion.matches); return; }
   if (i === index && !motion.matches) { video.muted = true; video.play().catch(() => {}); }
   else video.pause();
  }));
  activeIndex = index;
  if (updateHash) history.replaceState(null, '', '#' + panels[index].id);
 };
 const fromHash = () => { const index = panels.findIndex(panel => '#' + panel.id === location.hash); activate(index < 0 ? 0 : index); };
 tabs.forEach((tab, index) => {
  tab.addEventListener('click', event => { event.preventDefault(); activate(index, true); });
  tab.addEventListener('keydown', event => {
   const previous = stackedTabs.matches ? 'ArrowUp' : 'ArrowLeft';
   const nextKey = stackedTabs.matches ? 'ArrowDown' : 'ArrowRight';
   if (![previous, nextKey, 'Home', 'End'].includes(event.key)) return;
   event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === nextKey ? 1 : -1) + tabs.length) % tabs.length;
   activate(next, true); tabs[next].focus();
  });
 });
 window.addEventListener('hashchange', fromHash); fromHash();
 window.addEventListener('popstate', fromHash);
 window.addEventListener('pageshow', fromHash);
 motion.addEventListener('change', event => { if (event.matches) { transition?.cancel(); root.querySelectorAll('video').forEach(video => video.pause()); } });
})();
// One shared control; footer docking keeps it out of the footer's reading area.
(() => {
 if (document.querySelector('[data-back-to-top]')) return;
 const button = document.createElement('button');
 button.type = 'button'; button.className = 'back-to-top'; button.dataset.backToTop = '';
 button.setAttribute('aria-label', 'Back to top'); button.setAttribute('aria-hidden', 'true'); button.tabIndex = -1;
 button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>';
 document.body.append(button);
 const footer = document.querySelector('.site-footer');
 const compactFooter = window.matchMedia('(max-width: 760px)');
 const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
 const menuToggle = document.querySelector('.menu');
 let frame = 0;
 const textWidth = element => { const range = document.createRange(); range.selectNodeContents(element); return range.getBoundingClientRect().width; };
 const update = () => {
  frame = 0;
  if (footer) {
   const main = footer.querySelector('.site-footer-main');
   const email = footer.querySelector('.site-footer-email');
   const available = main.clientWidth - parseFloat(getComputedStyle(main).columnGap || '0');
   const longestLink = Math.max(...[...footer.querySelectorAll('.site-footer-explore nav a')].map(textWidth));
   footer.classList.toggle('is-compact-stacked', compactFooter.matches && (textWidth(email) > available * .575 + 1 || longestLink > available * .425 + 1));
  }
  const footerTop = footer?.getBoundingClientRect().top ?? Infinity;
  button.style.setProperty('--footer-overlap', Math.max(0, innerHeight - footerTop) + 'px');
  button.style.setProperty('--control-offset', '0px');
  const bounds = button.getBoundingClientRect(), size = bounds.width;
  let top = innerHeight - parseFloat(getComputedStyle(button).bottom) - size;
  if (scrollY > 300) {
   const controls = [...document.querySelectorAll('main a, main button, .project-banner-controls')]
    .filter(element => element.getClientRects().length && !element.closest('[hidden],[inert]'))
    .map(element => element.getBoundingClientRect());
   for (let attempt = 0; attempt < controls.length && top > 90; attempt++) {
    const collisions = controls.filter(r => r.left < bounds.right + 6 && r.right > bounds.left - 6 && r.top < top + size + 6 && r.bottom > top - 6);
    if (!collisions.length) break;
    top = Math.min(...collisions.map(r => r.top)) - size - 12;
   }
   button.style.setProperty('--control-offset', Math.max(0, innerHeight - top - size) + 'px');
  }
  const visible = scrollY > 300 && top > 90 && footerTop > size + 100 && menuToggle?.getAttribute('aria-expanded') !== 'true';
  button.classList.toggle('is-visible', visible); button.tabIndex = visible ? 0 : -1;
  button.setAttribute('aria-hidden', String(!visible));
 };
 const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
 button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: motion.matches ? 'auto' : 'smooth' }));
 window.addEventListener('scroll', schedule, { passive: true });
 window.addEventListener('resize', schedule);
 window.addEventListener('pageshow', schedule);
 if ('ResizeObserver' in window) {
  const resizeObserver = new ResizeObserver(schedule);
  if (footer) resizeObserver.observe(footer);
  const main = document.querySelector('main');
  if (main) resizeObserver.observe(main);
 }
 if (menuToggle) new MutationObserver(schedule).observe(menuToggle, { attributes: true, attributeFilter: ['aria-expanded'] });
 document.fonts?.ready.then(schedule); update();
})();
// Technology content reveals once, with a visible fallback and motion preference support.
(() => {
 const elements = [...document.querySelectorAll('.page-technology .tech-stage, .page-technology .tech-system-figure, .page-technology .tech-system-cards article, .page-technology .tech-faq-card')];
 const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
 if (!elements.length || motion.matches || !('IntersectionObserver' in window)) return;
 const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
   if (entry.isIntersecting) {
    entry.target.classList.remove('tech-reveal-pending');
    observer.unobserve(entry.target);
   }
  });
 }, { threshold: 0.08 });
 elements.forEach(element => { element.classList.add('tech-reveal-pending'); observer.observe(element); });
 motion.addEventListener('change', event => {
  if (event.matches) { observer.disconnect(); elements.forEach(element => element.classList.remove('tech-reveal-pending')); }
 });
})();
// Directory URLs stay clean over HTTP; direct file previews need index.html.
if (window.location.protocol === 'file:') {
 document.querySelectorAll('a[href]').forEach(link => {
  const href = link.getAttribute('href');
  if (href.startsWith('#')) return;
  const url = new URL(href, document.baseURI);
  if (url.protocol === 'file:' && url.pathname.endsWith('/')) {
   url.pathname += 'index.html';
   link.href = url.href;
  }
 });
}
// Native document links retain browser history and work without JavaScript.
const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');
if (menu && navigation) {
 const compactNavigation = window.matchMedia('(max-width: 1024px)');
 const setMenu = expanded => {
  navigation.classList.toggle('open', expanded);
  menu.setAttribute('aria-expanded', String(expanded));
  navigation.inert = compactNavigation.matches && !expanded;
  if (compactNavigation.matches) navigation.setAttribute('aria-hidden', String(!expanded));
  else navigation.removeAttribute('aria-hidden');
 };
 const closeMenu = () => setMenu(false);
 menu.addEventListener('click', () => {
  const expanded = menu.getAttribute('aria-expanded') !== 'true';
  setMenu(expanded);
 });
 navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
 document.addEventListener('keydown', event => { if (event.key === 'Escape' && navigation.classList.contains('open')) { closeMenu(); menu.focus(); } });
 document.addEventListener('click', event => { if (!event.target.closest('.header')) closeMenu(); });
 compactNavigation.addEventListener('change', closeMenu);
 window.addEventListener('pageshow', closeMenu);
 closeMenu();
}
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();
// Keep the shared contact CTA in place while making repeat visits from the
// Contact page feel like an in-page action instead of a full reload.
document.querySelectorAll('a.header-cta[href*="/contact/"]').forEach(link => {
 const target = new URL(link.href, window.location.href);
 if (target.pathname.replace(/\/$/, '') !== window.location.pathname.replace(/\/$/, '')) return;
 link.addEventListener('click', event => {
  const form = document.querySelector('#enquiry-form');
  if (!form) return;
  event.preventDefault();
  history.replaceState(null, '', `${target.pathname}${target.hash}`);
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
 });
});
(() => {
 const cards = [...document.querySelectorAll('.impact-card')];
 const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
 if (!cards.length || reducedMotion.matches || !('IntersectionObserver' in window)) return;
 const observer = new IntersectionObserver(entries => {
  entries.filter(entry => entry.isIntersecting)
   .sort((a, b) => cards.indexOf(a.target) - cards.indexOf(b.target))
   .forEach((entry, index) => {
    entry.target.style.setProperty('--impact-delay', `${index * 120}ms`);
    entry.target.classList.add('impact-reveal');
    observer.unobserve(entry.target);
   });
 }, { threshold: 0.15 });
 cards.forEach(card => {
  observer.observe(card);
  card.addEventListener('animationend', event => {
   if (event.target === card && event.animationName === 'impact-fade-in') {
    card.classList.remove('impact-reveal');
    card.style.removeProperty('--impact-delay');
   }
  });
 });
 reducedMotion.addEventListener('change', event => {
  if (event.matches) {
   observer.disconnect();
   cards.forEach(card => { card.classList.remove('impact-reveal'); card.style.removeProperty('--impact-delay'); });
  }
 });
})();
// Rotate the homepage project highlights without changing their supplied artwork.
(() => {
 const section = document.querySelector('#projects.project-banner');
 if (!section) return;
 const slides = [...section.querySelectorAll('.project-banner-slide')];
 const previous = section.querySelector('[data-project-prev]');
 const next = section.querySelector('[data-project-next]');
 const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
 let active = 0;
 let timer;
 let touchStartX = 0;
 const show = index => {
  active = (index + slides.length) % slides.length;
  slides.forEach((slide, slideIndex) => {
   const visible = slideIndex === active;
   slide.classList.toggle('is-active', visible);
   slide.setAttribute('aria-hidden', String(!visible));
   slide.inert = !visible;
  });
 };
 const stop = () => { window.clearInterval(timer); timer = undefined; };
 const start = () => {
  stop();
  if (!reducedMotion.matches) timer = window.setInterval(() => show(active + 1), 6000);
 };
 previous?.addEventListener('click', () => { show(active - 1); start(); });
 next?.addEventListener('click', () => { show(active + 1); start(); });
 section.addEventListener('mouseenter', stop);
 section.addEventListener('mouseleave', start);
 section.addEventListener('focusin', stop);
 section.addEventListener('focusout', event => { if (!section.contains(event.relatedTarget)) start(); });
 section.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') { event.preventDefault(); show(active - 1); start(); }
  if (event.key === 'ArrowRight') { event.preventDefault(); show(active + 1); start(); }
 });
 section.addEventListener('touchstart', event => { touchStartX = event.changedTouches[0].clientX; }, { passive: true });
 section.addEventListener('touchend', event => {
  const distance = event.changedTouches[0].clientX - touchStartX;
  if (Math.abs(distance) > 40) { show(active + (distance < 0 ? 1 : -1)); start(); }
 }, { passive: true });
 reducedMotion.addEventListener('change', start);
 show(0);
 start();
})();
// Prepare an email; the visitor reviews and sends it in their email application.
const enquiryForm = document.querySelector('#enquiry-form');
if (enquiryForm) {
 const topic = document.querySelector('#topic');
 const requestedTopic = new URLSearchParams(window.location.search).get('topic');
 if ([...topic.options].some(option => option.value === requestedTopic)) topic.value = requestedTopic;
 const status = document.querySelector('#form-status');
 const prepared = document.querySelector('#prepared-enquiry');
 const fallback = document.querySelector('#email-fallback');
 enquiryForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!enquiryForm.reportValidity()) return;
  const data = new FormData(enquiryForm);
  const subject = `BCF LANKA enquiry — ${data.get('topic')}`;
  const body = `Name: ${data.get('name').trim()}\nEmail: ${data.get('email').trim()}\nOrganisation: ${data.get('organisation').trim() || 'Not provided'}\nTopic: ${data.get('topic')}\n\n${data.get('message').trim()}`;
  prepared.value = `To: info@bcflanka.com\nSubject: ${subject}\n\n${body}`;
  fallback.hidden = false;
  status.textContent = 'Your email draft is ready. Review and send it in your email application. Nothing has been sent by this website.';
  const mailto = `mailto:info@bcflanka.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  if (mailto.length <= 1800) window.location.href = mailto;
  else status.textContent = 'Your enquiry is ready below. It is too long to open reliably as an email link; copy it into your email application. Nothing has been sent.';
 });
 document.querySelector('#copy-enquiry').addEventListener('click', async () => {
  try {
   if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
   await navigator.clipboard.writeText(prepared.value);
   status.textContent = 'Enquiry copied. Paste it into an email to info@bcflanka.com and review it before sending.';
  } catch {
   prepared.focus(); prepared.select();
   status.textContent = 'Select and copy the prepared enquiry below, then paste it into your email application.';
  }
 });
}
// Reveal the homepage product cards as they enter view, with reduced-motion support.
(() => {
 const cards = [...document.querySelectorAll('.products .product-card')];
 const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
 if (!cards.length || reducedMotion.matches || !('IntersectionObserver' in window)) return;
 cards.forEach(card => card.classList.add('product-reveal'));
 const observer = new IntersectionObserver(entries => {
  entries.filter(entry => entry.isIntersecting).forEach(entry => {
   entry.target.classList.add('is-visible');
   observer.unobserve(entry.target);
  });
 }, { threshold: 0.15 });
 cards.forEach(card => observer.observe(card));
 reducedMotion.addEventListener('change', event => {
  if (event.matches) {
   observer.disconnect();
   cards.forEach(card => card.classList.add('is-visible'));
  }
 });
})();

;'use strict';
(() => {
 const NS='http://www.w3.org/2000/svg';
 const START=-90, SWEEP=360, RADIUS=260, CENTER_X=300, CENTER_Y=300;
 const SEGMENTS=80;
 const clamp=value=>Math.max(0,Math.min(1,value));
 const GREEN_STOPS=[[0,[150,184,160]],[.34,[86,143,107]],[.68,[23,99,79]],[1,[0,63,52]]];
 const greenTone=progress=>{
  const upper=GREEN_STOPS.findIndex(([position])=>position>=progress);
  const right=GREEN_STOPS[Math.max(1,upper)],left=GREEN_STOPS[Math.max(0,upper-1)];
  const mix=(progress-left[0])/(right[0]-left[0]);
  return `#${left[1].map((value,index)=>Math.round(value+(right[1][index]-value)*mix).toString(16).padStart(2,'0')).join('')}`;
 };
 const point=(progress,radius=RADIUS)=>{
  const angle=(START+clamp(progress)*SWEEP)*Math.PI/180;
  return {x:CENTER_X+radius*Math.cos(angle),y:CENTER_Y+radius*Math.sin(angle)};
 };
 const svgElement=(tag,attributes)=>{
  const node=document.createElementNS(NS,tag);
  Object.entries(attributes).forEach(([name,value])=>node.setAttribute(name,value));
  return node;
 };
 class CircularProcess {
  constructor(root,configuration){
   if(!['illustrative','verified'].includes(configuration.mode)||!Array.isArray(configuration.stages)||configuration.stages.length<2) throw new Error('The circular interaction requires at least two configured stages.');
   if(configuration.stages.some(stage=>!stage.heading||!stage.explanation||!Array.isArray(stage.images)||!stage.images.length)) throw new Error('Each circular process state needs copy and a local photograph.');
   this.root=root; this.stages=configuration.stages; this.videoSource=configuration.video; this.progress=0; this.stage=-1;
   this.pointerId=null; this.frame=0; this.snapFrame=0; this.loaded=false;this.wantsPlay=false;this.playRequest=0;this.videoFrame=0;this.controlSeeking=false;this.mediaListeners=[];
   this.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
   this.orbit=root.querySelector('.process-orbit'); this.text=root.querySelector('.process-text-stack');
   this.render(); this.bind(); this.update(0); this.ready=this.preload();
  }
  render(){
   const svg=svgElement('svg',{viewBox:'0 0 600 600','aria-hidden':'true',focusable:'false'});
   this.segments=[];
   for(let index=0;index<SEGMENTS;index++){
    const progress=index/SEGMENTS,position=point(progress),angle=START+progress*SWEEP;
    const group=svgElement('g',{class:'process-segment','data-index':String(index),transform:`translate(${position.x} ${position.y}) rotate(${angle+90})`});
    group.dataset.activeFill=greenTone(progress);
    group.append(svgElement('rect',{x:'-6',y:'-14',width:'12',height:'28',rx:'6'}));
    svg.append(group); this.segments.push(group);
   }
   this.orbit.append(svg);
   this.viewer=document.createElement('div'); this.viewer.className='process-viewer';
   this.viewer.setAttribute('aria-hidden','true'); this.layers=[]; this.copies=[];
   this.stages.forEach((stage,index)=>{
    const layer=document.createElement('div'); layer.className='process-image-layer'; layer.dataset.stage=String(index+1);
    if(!this.videoSource)stage.images.forEach(source=>{
     const img=new Image(); img.alt=''; img.decoding='async'; img.loading='lazy'; if(window.BCFMedia)window.BCFMedia.image(img,source);else img.src=source; layer.append(img);
    });
    this.viewer.append(layer); this.layers.push(layer);
    const copy=document.createElement('div'); copy.className='process-copy'; copy.setAttribute('aria-hidden','true');
    const number=document.createElement('span'); number.className='stage-number'; number.textContent=String(index+1).padStart(2,'0'); number.setAttribute('aria-hidden','true');
    const heading=document.createElement('h3'); heading.textContent=stage.heading;
    const explanation=document.createElement('p'); explanation.textContent=stage.explanation;
    copy.append(number,heading,explanation); this.text.append(copy); this.copies.push(copy);
   });
   if(this.videoSource){
    this.root.classList.add('process-video-mode');
    this.video=document.createElement('video');this.video.id=this.root.id+'-video';this.video.muted=true;this.video.defaultMuted=true;this.video.playsInline=true;this.video.setAttribute('playsinline','');this.video.preload='none';this.video.poster=window.BCFMedia?window.BCFMedia.poster(this.stages[0].images[0]):this.stages[0].images[0];
    if(window.BCFMedia)window.BCFMedia.registerVideo(this.video,this.videoSource,{mode:'seek'});else this.video.src=this.videoSource;
    this.viewer.replaceChildren(this.video);
    this.timeline=document.createElement('p');this.timeline.className='process-time';const duration=window.BCFMedia?.duration(this.videoSource);if(duration)this.timeline.textContent=`00:00 / ${String(Math.floor(duration/60)).padStart(2,'0')}:${String(Math.floor(duration%60)).padStart(2,'0')}`;this.root.append(this.timeline);
    this.chapters=document.createElement('div');this.chapters.className='process-chapters';
    this.stages.forEach((stage,index)=>{const button=document.createElement('button');button.type='button';button.textContent=stage.heading;button.addEventListener('click',()=>this.snap(index));this.chapters.append(button);});
    this.root.append(this.chapters);
    this.playButton=document.createElement('button');this.playButton.type='button';this.playButton.className='process-play-toggle';this.playButton.textContent='Play video';this.playButton.setAttribute('aria-controls',this.video.id);this.playButton.setAttribute('aria-pressed','false');
    const hint=document.createElement('p');hint.className='process-drag-hint';hint.append('Play the video, or drag the green marker to continue from a different point.');this.videoStatus=document.createElement('span');this.videoStatus.className='process-video-status';this.videoStatus.setAttribute('role','status');hint.append(this.videoStatus);this.root.append(hint);
    const groups=[{title:'From everyday waste to new possibilities.',label:'THE JOURNEY',items:[[0,'Waste Input'],[1,'Sorting & Preparation'],[3,'Thermal Conversion']]},{title:'Valuable resources for a cleaner future.',label:'THE OUTCOMES',items:[[5,'Recovered Char'],[6,'Pyrolysis Oil'],[7,'Recovered Gas']]}];
    groups.forEach((group,side)=>{const rail=document.createElement('aside');rail.className='process-rail '+(side?'process-outcomes':'process-journey');const label=document.createElement('p');label.className='eyebrow';label.textContent=group.label;const heading=document.createElement('h3');heading.textContent=group.title;rail.append(label,heading);group.items.forEach(([index,title],number)=>{const stage=this.stages[index]||this.stages.at(-1);const button=document.createElement('button');button.type='button';button.dataset.stageIndex=index;const count=document.createElement('span');count.className='process-card-number';count.textContent=String(side?number+4:number+1).padStart(2,'0');const image=new Image();image.alt='';if(window.BCFMedia)window.BCFMedia.image(image,stage.images[0],'72px');else{image.src=stage.images[0];image.loading='lazy';}const copy=document.createElement('span');const strong=document.createElement('strong');strong.textContent=title;const small=document.createElement('small');small.textContent=stage.explanation;copy.append(strong,small);button.append(count,image,copy);button.addEventListener('click',()=>this.snap(Math.min(index,this.stages.length-1)));rail.append(button);});this.root.append(rail);});
   }
   this.orbit.append(this.viewer);
   if(this.playButton)this.orbit.append(this.playButton);
   this.marker=document.createElement('button'); this.marker.type='button'; this.marker.className='process-marker';
   this.marker.setAttribute('role','slider'); this.marker.setAttribute('aria-label','Process stage');
   this.marker.setAttribute('aria-valuemin','1'); this.marker.setAttribute('aria-valuemax',String(this.stages.length)); this.marker.disabled=!this.video;
   this.marker.append(svgElement('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'}));
   this.orbit.append(this.marker);
  }
  async preload(){
   try{
    if(this.video){await new Promise((resolve,reject)=>{this.video.addEventListener('loadedmetadata',resolve,{once:true});this.video.addEventListener(window.BCFMedia?'mediaerror':'error',()=>reject(new Error('Process video could not be loaded.')),{once:true});if(this.video.readyState>=1)resolve();});if(!this.wantsPlay)this.video.pause();}
    else await Promise.all([...this.viewer.querySelectorAll('img')].map(img=>img.decode()));
    this.loaded=true; this.marker.disabled=false; this.root.dataset.state='ready';this.update(this.progress);
   }catch(error){
    this.loaded=true;this.marker.disabled=false;
    this.root.dataset.state='image-unavailable';
    this.root.dispatchEvent(new CustomEvent('processerror',{detail:error}));
   }
  }
  update(progress,seekVideo=true){
   this.progress=clamp(progress);
   const pos=point(this.progress); this.marker.style.left=`${pos.x/6}%`; this.marker.style.top=`${pos.y/6}%`;
   const lit=this.progress*SEGMENTS;
   this.segments.forEach((segment,index)=>{const active=index<lit;segment.classList.toggle('is-active',active);segment.querySelector('rect').style.fill=active?segment.dataset.activeFill:'#e8edeb';});
   this.root.dataset.progress=String(this.progress);
   if(this.video){
    const duration=this.video.duration;
    if(Number.isFinite(duration)&&duration>0){if(seekVideo)this.seekTo(this.progress*duration);const format=value=>`${String(Math.floor(value/60)).padStart(2,'0')}:${String(Math.floor(value%60)).padStart(2,'0')}`;this.timeline.textContent=`${format(this.progress*duration)} / ${format(duration)}`;}
    this.marker.setAttribute('aria-label','Video timeline');
   }
   const index=Math.round(this.progress*(this.stages.length-1)); if(index===this.stage)return;
   this.stage=index;
   if(this.chapters){[...this.chapters.children].forEach((button,i)=>{button.classList.toggle('is-active',i===index);button.setAttribute('aria-pressed',String(i===index));});this.root.querySelectorAll('.process-rail button').forEach(button=>button.classList.toggle('is-active',Number(button.dataset.stageIndex)===index));}
   this.layers.forEach((layer,i)=>layer.classList.toggle('is-active',i===index));
   this.copies.forEach((copy,i)=>{copy.classList.toggle('is-active',i===index);copy.setAttribute('aria-hidden',String(i!==index));});
   const stage=this.stages[index]; this.marker.setAttribute('aria-valuenow',String(index+1));
   this.marker.setAttribute('aria-valuetext',`Stage ${String(index+1).padStart(2,'0')} of ${this.stages.length}: ${stage.heading}`);
   this.root.dataset.stage=String(index+1);
   this.root.dispatchEvent(new CustomEvent('processchange',{detail:{index}}));
  }
  seekTo(time){
   this.pendingSeek=time;this.controlSeeking=true;if(this.video.readyState<1||this.video.seeking)return;
   const target=Math.max(0,Math.min(time,this.video.duration-.04));this.pendingSeek=null;
   if(Math.abs(this.video.currentTime-target)>.025){try{this.video.currentTime=target;}catch{this.pendingSeek=target;}}else this.controlSeeking=false;
  }
  updatePlayButton(){
   this.playButton.textContent=this.wantsPlay?'Pause video':'Play video';this.playButton.setAttribute('aria-pressed',String(this.wantsPlay));
  }
  playVideo(){
   if(this.video.ended)this.update(0);
   const request=++this.playRequest;
   this.wantsPlay=true;this.updatePlayButton();this.videoStatus.textContent=this.video.readyState<3?'Loading video…':'';
   const pending=window.BCFMedia?window.BCFMedia.playInteractive(this.video):this.video.play();
   pending.catch(error=>{if(request!==this.playRequest||!this.wantsPlay||error.name==='AbortError')return;this.wantsPlay=false;window.BCFMedia?.pauseInteractive(this.video);this.updatePlayButton();this.videoStatus.textContent=error.name==='NotAllowedError'?'Tap Play to start the video.':'Video could not start. Tap Play to try again.';});
  }
  pauseVideo(){
   this.playRequest++;this.wantsPlay=false;if(window.BCFMedia)window.BCFMedia.pauseInteractive(this.video);else this.video.pause();this.updatePlayButton();this.videoStatus.textContent='';
  }
  syncVideo(){
   if(!this.video.paused&&!this.video.seeking&&!this.controlSeeking&&this.pointerId===null&&!this.snapFrame&&this.video.duration>0)this.update(this.video.currentTime/this.video.duration,false);
  }
  pointerAngle(event){
   const rect=this.orbit.getBoundingClientRect();
   const x=event.clientX-rect.left-rect.width/2,y=event.clientY-rect.top-rect.height/2;
   return (Math.atan2(y,x)*180/Math.PI+360)%360;
  }
  snap(index){
   cancelAnimationFrame(this.snapFrame);
   this.targetIndex=Math.max(0,Math.min(this.stages.length-1,index));
   const from=this.progress,target=this.targetIndex/(this.stages.length-1);
   if(this.video){this.pauseVideo();this.update(target);this.targetIndex=null;this.playVideo();return;}
   if(this.reducedMotion.matches||Math.abs(target-from)<.0001){this.update(target);this.targetIndex=null;return;}
   const start=performance.now(),duration=500;
   const step=now=>{const t=Math.min(1,(now-start)/duration),ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;this.update(from+(target-from)*ease);if(t<1)this.snapFrame=requestAnimationFrame(step);else{this.snapFrame=0;this.targetIndex=null;}};
   this.snapFrame=requestAnimationFrame(step);
  }
  bind(){
   if(this.video){
    const listen=(event,listener)=>{this.video.addEventListener(event,listener);this.mediaListeners.push([event,listener]);};
    this.onTogglePlay=()=>this.wantsPlay?this.pauseVideo():this.playVideo();this.playButton.addEventListener('click',this.onTogglePlay);
    const frame=()=>{this.videoFrame=0;this.syncVideo();if(!this.video.paused)this.videoFrame=this.video.requestVideoFrameCallback(frame);};
    listen('play',()=>{this.root.dataset.playback='playing';if(this.video.requestVideoFrameCallback&&!this.videoFrame)this.videoFrame=this.video.requestVideoFrameCallback(frame);});
    listen('pause',()=>{this.root.dataset.playback='paused';if(this.videoFrame)this.video.cancelVideoFrameCallback?.(this.videoFrame);this.videoFrame=0;});
    listen('timeupdate',()=>this.syncVideo());
    listen('seeked',()=>{if(Number.isFinite(this.pendingSeek))this.seekTo(this.pendingSeek);else this.controlSeeking=false;});
    listen('waiting',()=>{if(this.wantsPlay)this.videoStatus.textContent='Loading video…';});
    listen('playing',()=>{this.loaded=true;this.root.dataset.state='ready';this.videoStatus.textContent='';});
    listen('playbackblocked',()=>{this.wantsPlay=false;this.updatePlayButton();this.videoStatus.textContent='Tap Play to start the video.';});
    listen('ended',()=>{this.wantsPlay=false;this.updatePlayButton();this.update(1,false);});
    listen('mediaerror',()=>{this.wantsPlay=false;this.updatePlayButton();this.videoStatus.textContent='Video unavailable. Tap Play to retry.';});
   }
   this.onDown=event=>{
    if((!this.loaded&&!this.video)||this.pointerId!==null||(event.pointerType==='mouse'&&event.button!==0))return;
    event.preventDefault();cancelAnimationFrame(this.snapFrame);this.snapFrame=0;this.targetIndex=null;
    if(this.video){this.pauseVideo();window.BCFMedia?.requestInteractive(this.video);}
    this.pointerId=event.pointerId;this.pointerLastAngle=this.pointerAngle(event);this.pointerStartProgress=this.progress;this.pointerTravel=0;
    this.orbit.classList.add('is-dragging');this.marker.focus({preventScroll:true});this.marker.setPointerCapture(event.pointerId);
   };
   this.onMove=event=>{
    if(event.pointerId!==this.pointerId)return;event.preventDefault();
    const coalesced=typeof event.getCoalescedEvents==='function'?event.getCoalescedEvents():null;
    const events=coalesced?.length?coalesced:[event];
    for(const sample of events){const angle=this.pointerAngle(sample);let delta=angle-this.pointerLastAngle;if(delta>180)delta-=360;else if(delta< -180)delta+=360;this.pointerTravel+=delta;this.pointerLastAngle=angle;}
    this.pendingProgress=clamp(this.pointerStartProgress+this.pointerTravel/360);
    if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.update(this.pendingProgress);});
   };
   this.onEnd=event=>{
    if(event.pointerId!==this.pointerId)return;
    if(this.frame){cancelAnimationFrame(this.frame);this.frame=0;this.update(this.pendingProgress);}
    const pointerId=this.pointerId;this.pointerId=null;this.orbit.classList.remove('is-dragging');
    if(this.marker.hasPointerCapture(pointerId))this.marker.releasePointerCapture(pointerId);
    if(!this.video)this.snap(Math.round(this.progress*(this.stages.length-1)));
    else if(event.type==='pointerup')this.playVideo();
   };
   this.onKey=event=>{
    if((!this.loaded&&!this.video)||this.pointerId!==null)return;
    const keys={ArrowRight:1,ArrowUp:1,PageUp:1,ArrowLeft:-1,ArrowDown:-1,PageDown:-1};
    if(!(event.key in keys)&&event.key!=='Home'&&event.key!=='End')return;
    event.preventDefault();const target=event.key==='Home'?0:event.key==='End'?this.stages.length-1:(this.targetIndex??this.stage)+keys[event.key];this.snap(target);
   };
   this.onMotion=event=>{if(event.matches){cancelAnimationFrame(this.snapFrame);this.snapFrame=0;this.targetIndex=null;this.update(Math.round(this.progress*(this.stages.length-1))/(this.stages.length-1));}};
   this.marker.addEventListener('pointerdown',this.onDown);this.marker.addEventListener('pointermove',this.onMove);
   ['pointerup','pointercancel','lostpointercapture'].forEach(type=>this.marker.addEventListener(type,this.onEnd));
   this.marker.addEventListener('keydown',this.onKey);this.reducedMotion.addEventListener('change',this.onMotion);
  }
  destroy(){
   cancelAnimationFrame(this.frame);cancelAnimationFrame(this.snapFrame);
   if(this.video){this.pauseVideo();if(this.videoFrame)this.video.cancelVideoFrameCallback?.(this.videoFrame);this.mediaListeners.forEach(([event,listener])=>this.video.removeEventListener(event,listener));this.playButton.removeEventListener('click',this.onTogglePlay);}
   this.marker.removeEventListener('pointerdown',this.onDown);this.marker.removeEventListener('pointermove',this.onMove);
   ['pointerup','pointercancel','lostpointercapture'].forEach(type=>this.marker.removeEventListener(type,this.onEnd));
   this.marker.removeEventListener('keydown',this.onKey);this.reducedMotion.removeEventListener('change',this.onMotion);
  }
 }
 window.BCFCircularProcess=CircularProcess;
 document.querySelectorAll('.circular-process-data').forEach(element=>{
  const configuration=JSON.parse(element.textContent),root=element.closest('.circular-process');
  root.circularProcess=new CircularProcess(root,configuration);
 });
})();
