'use strict';
// Product tabs retain fragment links from the homepage and keyboard navigation.
(() => {
 const root = document.querySelector('.product-resources');
 if (!root) return;
 const nav = root.querySelector('.resource-tabs');
 const tabs = [...nav.querySelectorAll('a')];
 const panels = [...root.querySelectorAll('.resource-panel')];
 const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
 let activeIndex = -1;
 let transition;
 nav.setAttribute('role', 'tablist');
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
   if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
   event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
   activate(next, true); tabs[next].focus();
  });
 });
 window.addEventListener('hashchange', fromHash); fromHash();
 motion.addEventListener('change', event => { if (event.matches) { transition?.cancel(); root.querySelectorAll('video').forEach(video => video.pause()); } });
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
