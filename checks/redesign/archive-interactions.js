/* Browser-only site behavior. No trackers, storage, form backend or external packages. */

const toggle = document.querySelector('[data-menu-toggle]');
const nav = document.querySelector('[data-primary-nav]');
if (toggle && nav) {
  const setMenu = (open) => {
    nav.dataset.open = String(open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close site navigation' : 'Open site navigation');
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  window.addEventListener('resize', () => { if (window.innerWidth > 850) setMenu(false); });
}

document.querySelectorAll('[data-year]').forEach(node => { node.textContent = String(new Date().getFullYear()); });

// Home: circular six-stage resource recovery wheel — drag, click, arrow keys and prev/next.
const process = document.querySelector('[data-process]');
if (process) {
  const dial = process.querySelector('[data-process-dial]');
  const steps = [
    { title: 'Waste Input', text: 'Assess incoming waste streams before selecting suitable material for the next stage.', icon: '↗' },
    { title: 'Sorting & Preparation', text: 'Identify and prepare suitable feedstock. Remove unsuitable or problematic materials.', icon: '☷' },
    { title: 'Shredding', text: 'Prepare suitable materials to the required size for the conversion process.', icon: '≋' },
    { title: 'Thermal Conversion', text: 'Use controlled thermal conditions to convert suitable feedstock into recoverable streams.', icon: '◉' },
    { title: 'Resource Recovery', text: 'Separate and collect the liquid, gas and solid outputs for further handling and assessment.', icon: '◇' },
    { title: 'Valuable Outputs', text: 'Match recovered outputs with suitable industrial applications through testing and approval.', icon: '✦' },
  ];
  let active = 0;
  let pointerDown = false;
  const $ = (name) => process.querySelector(`[data-${name}]`);
  function render(next) {
    active = ((next % steps.length) + steps.length) % steps.length;
    const item = steps[active];
    $('stage-title').textContent = item.title;
    $('stage-description').textContent = item.text;
    $('stage-symbol').textContent = item.icon;
    $('stage-num').textContent = String(active + 1).padStart(2, '0');
    $('step-count').textContent = `${String(active + 1).padStart(2, '0')} / 06`;
    dial.style.setProperty('--progress', `${active * 60}deg`);
    dial.setAttribute('aria-valuenow', String(active + 1));
    dial.setAttribute('aria-valuetext', item.title);
    const theta = (-Math.PI / 2) + (active * (2 * Math.PI / steps.length));
    $('dial-handle').style.left = `calc(${50 + 42 * Math.cos(theta)}% - 13.5px)`;
    $('dial-handle').style.top = `calc(${50 + 42 * Math.sin(theta)}% - 13.5px)`;
  }
  function indexForPointer(event) {
    const rect = dial.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    const deg = ((Math.atan2(y, x) * 180 / Math.PI) + 90 + 360) % 360;
    return Math.round(deg / 60) % 6;
  }
  dial.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerDown = true;
    dial.setPointerCapture(event.pointerId);
    render(indexForPointer(event));
  });
  dial.addEventListener('pointermove', event => { if (pointerDown) render(indexForPointer(event)); });
  dial.addEventListener('pointerup', () => { pointerDown = false; });
  dial.addEventListener('pointercancel', () => { pointerDown = false; });
  dial.addEventListener('keydown', event => {
    if (['ArrowRight','ArrowUp'].includes(event.key)) { event.preventDefault(); render(active + 1); }
    if (['ArrowLeft','ArrowDown'].includes(event.key)) { event.preventDefault(); render(active - 1); }
    if (event.key === 'Home') { event.preventDefault(); render(0); }
    if (event.key === 'End') { event.preventDefault(); render(5); }
  });
  $('process-prev')?.addEventListener('click', () => render(active - 1));
  $('process-next')?.addEventListener('click', () => render(active + 1));
  render(0);
}

// Products: accessible tab interface with deep links (#oil, #gas, #char).
const tablist = document.querySelector('[data-product-tabs]');
if (tablist) {
  const names = ['oil', 'gas', 'char'];
  function select(name, updateHash = true) {
    if (!names.includes(name)) name = 'oil';
    document.querySelectorAll('[data-product-tab]').forEach(button => {
      const on = button.dataset.productTab === name;
      button.setAttribute('aria-selected', String(on));
      button.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('[data-product-panel]').forEach(panel => {
      panel.hidden = panel.dataset.productPanel !== name;
    });
    if (updateHash && window.location.hash !== `#${name}`) {
      window.history.replaceState(null, '', `#${name}`);
    }
  }
  tablist.addEventListener('click', e => {
    const button = e.target.closest('[data-product-tab]');
    if (button) select(button.dataset.productTab);
  });
  tablist.addEventListener('keydown', e => {
    if (!['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return;
    e.preventDefault();
    const current = document.querySelector('[data-product-tab][aria-selected="true"]');
    const idx = names.indexOf(current?.dataset.productTab);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? 2 : (idx + (e.key === 'ArrowRight' ? 1 : -1) + 3) % 3;
    select(names[next]);
    document.querySelector(`[data-product-tab="${names[next]}"]`)?.focus();
  });
  window.addEventListener('hashchange', () => select(window.location.hash.replace('#', ''), false));
  select(window.location.hash.replace('#', ''), false);
}

// Contact: drafts, but does not transmit or persist a message.
const enquiry = document.querySelector('[data-contact-form]');
if (enquiry) {
  const result = document.querySelector('[data-contact-result]');
  const preview = result.querySelector('[data-contact-preview]');
  const mailto = result.querySelector('[data-mailto-link]');
  enquiry.addEventListener('submit', event => {
    event.preventDefault();
    if (!enquiry.reportValidity()) return;
    const form = new FormData(enquiry);
    const name = String(form.get('name') || '').trim();
    const email = String(form.get('email') || '').trim();
    const org = String(form.get('organisation') || '').trim();
    const topic = String(form.get('topic') || 'General enquiry');
    const msg = String(form.get('message') || '').trim();
    const subject = `BCF LANKA enquiry: ${topic}`;
    const body = `Name: ${name}\nEmail: ${email}\nOrganisation: ${org || 'Not provided'}\nTopic: ${topic}\n\nMessage:\n${msg}`;
    preview.value = `To: info@bcfco.net\nSubject: ${subject}\n\n${body}`;
    mailto.href = `mailto:info@bcfco.net?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    result.hidden = false;
    result.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' });
  });
  result.querySelector('[data-copy-enquiry]')?.addEventListener('click', async () => {
    const status = result.querySelector('[data-copy-status]');
    try {
      await navigator.clipboard.writeText(preview.value);
      status.textContent = 'Message copied. It has not been sent.';
    } catch {
      preview.focus(); preview.select();
      status.textContent = 'Select the message and copy it manually.';
    }
  });
}
