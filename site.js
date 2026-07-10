/* STIMHEAD — site interactions (no cursor trail) */

/* Cursor glow follower */
(function cursorGlow() {
  const glow = document.querySelector('.cursor-glow');
  if (!glow || window.matchMedia('(hover: none)').matches) return;
  let tx = innerWidth / 2, ty = innerHeight / 2, x = tx, y = ty;
  window.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function tick() {
    x += (tx - x) * 0.08;
    y += (ty - y) * 0.08;
    glow.style.left = x + 'px';
    glow.style.top = y + 'px';
    requestAnimationFrame(tick);
  })();
})();

/* Lenis inertial scroll — graceful fallback to native scroll on import failure */
(async function lenisInit() {
  try {
    const mod = await import('https://unpkg.com/lenis@1.1.13/dist/lenis.mjs');
    const Lenis = mod.default || mod.Lenis;
    if (!Lenis) return;
    const lenis = new Lenis({
      duration: 1.2,
      smoothWheel: true,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    window.__lenis = lenis;
  } catch (e) {
    /* native scroll still works */
  }
})();

/* Hero overlay stage gating handled by hero.js */

/* Scroll progress dots */
(function scrollProgress() {
  const sections = [...document.querySelectorAll('[data-scroll-id]')];
  const rail = document.querySelector('.scroll-progress');
  if (!rail || !sections.length) return;
  rail.innerHTML = sections.map((s, i) => `<div class="dot" data-i="${i}"></div>`).join('');
  const dots = [...rail.querySelectorAll('.dot')];
  function update() {
    let active = 0;
    sections.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (r.top <= window.innerHeight * 0.5) active = i;
    });
    dots.forEach((d, i) => d.classList.toggle('active', i === active));
  }
  window.addEventListener('scroll', update, { passive: true });
  update();
})();

/* Counter */
(function counter() {
  const el = document.querySelector('[data-counter]');
  if (!el) return;
  const target = parseInt(el.dataset.counter, 10);
  let done = false;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting && !done) {
        done = true;
        const start = performance.now();
        const duration = 2200;
        function tick(now) {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          const v = Math.floor(eased * target);
          el.textContent = String(v).padStart(3, '0');
          if (t < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        const grid = document.querySelector('.progress-dots');
        if (grid) {
          const dots = grid.querySelectorAll('.pdot');
          dots.forEach((d, i) => {
            setTimeout(() => { if (i < target) d.classList.add('on'); }, (i / target) * duration);
          });
        }
      }
    });
  }, { threshold: 0.3 });
  io.observe(el);
})();

/* Phone parallax */
(function phoneParallax() {
  const phones = [...document.querySelectorAll('.phone')];
  if (!phones.length) return;
  function update() {
    const vh = window.innerHeight;
    phones.forEach((p, i) => {
      const r = p.getBoundingClientRect();
      const center = r.top + r.height / 2;
      const delta = (center - vh / 2) / vh;
      const dir = i === 0 ? -1 : i === 2 ? 1 : 0;
      const rotY = dir * 8;
      const rotX = i === 1 ? -2 : 2;
      const shift = -delta * 40 + (i === 1 ? -10 : 20);
      p.style.transform = `rotateY(${rotY}deg) rotateX(${rotX - delta * 4}deg) translateY(${shift}px)`;
    });
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

/* Fade-up */
(function fadeUp() {
  const els = [...document.querySelectorAll('[data-fade]')];
  els.forEach(e => {
    e.style.opacity = '0';
    e.style.transform = 'translateY(30px)';
    e.style.transition = 'opacity 900ms cubic-bezier(.2,.7,.2,1), transform 900ms cubic-bezier(.2,.7,.2,1)';
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.opacity = '1';
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  els.forEach(e => io.observe(e));
})();

/* Tweaks */
(function tweaks() {
  const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
    "accent": "cyan",
    "grain": true,
    "vignette": true
  }/*EDITMODE-END*/;

  let state = { ...TWEAK_DEFAULTS };
  const panel = document.querySelector('.tweaks-panel');

  function apply() {
    const map = {
      cyan: '#00F0FF',
      magenta: '#FF006E',
      violet: '#B366FF',
      gold: '#d4af37',
    };
    document.documentElement.style.setProperty('--cyan', map[state.accent] || map.cyan);
    const grain = document.querySelector('.grain');
    const vign = document.querySelector('.vignette');
    if (grain) grain.style.display = state.grain ? '' : 'none';
    if (vign) vign.style.display = state.vignette ? '' : 'none';
    renderPanel();
  }

  function renderPanel() {
    if (!panel) return;
    const accents = ['cyan', 'magenta', 'violet', 'gold'];
    const swColors = { cyan: '#00F0FF', magenta: '#FF006E', violet: '#B366FF', gold: '#d4af37' };
    panel.innerHTML = `
      <h4>Tweaks</h4>
      <div class="tweak-row">
        <label>Sacred color</label>
        <div class="swatches">
          ${accents.map(a => `<div class="sw ${a === state.accent ? 'active' : ''}" data-accent="${a}" style="background:${swColors[a]}"></div>`).join('')}
        </div>
      </div>
      <div class="tweak-row">
        <label>Film grain</label>
        <div class="toggle">
          <button data-toggle="grain" data-v="true" class="${state.grain ? 'active' : ''}">On</button>
          <button data-toggle="grain" data-v="false" class="${!state.grain ? 'active' : ''}">Off</button>
        </div>
      </div>
      <div class="tweak-row">
        <label>Vignette</label>
        <div class="toggle">
          <button data-toggle="vignette" data-v="true" class="${state.vignette ? 'active' : ''}">On</button>
          <button data-toggle="vignette" data-v="false" class="${!state.vignette ? 'active' : ''}">Off</button>
        </div>
      </div>
    `;
    panel.querySelectorAll('.sw').forEach(sw => {
      sw.addEventListener('click', () => { state.accent = sw.dataset.accent; persist(); apply(); });
    });
    panel.querySelectorAll('[data-toggle]').forEach(b => {
      b.addEventListener('click', () => { state[b.dataset.toggle] = b.dataset.v === 'true'; persist(); apply(); });
    });
  }

  function persist() {
    try { window.parent.postMessage({ type: '__edit_mode_set_keys', edits: state }, '*'); } catch (e) {}
  }

  window.addEventListener('message', (e) => {
    if (!e.data || !e.data.type) return;
    if (e.data.type === '__activate_edit_mode') { panel && panel.classList.add('visible'); renderPanel(); }
    else if (e.data.type === '__deactivate_edit_mode') { panel && panel.classList.remove('visible'); }
  });
  try { window.parent.postMessage({ type: '__edit_mode_available' }, '*'); } catch (e) {}
  apply();
})();

/* Smooth anchor scroll */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length > 1) {
      const t = document.querySelector(id);
      if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
  });
});
