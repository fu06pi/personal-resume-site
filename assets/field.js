'use strict';

/* Lightweight ASCII/pixel field. Original code; ASCII ponds were visual reference only. */
const FIELD = {
  desktopCount: 104,
  tabletCount: 56,
  phoneCount: 46,
  glyphs: ['·', '+', ':', '*', '░', '▒', '0', '1', '×', '˙'],
  colors: {
    dim: 'rgba(110, 200, 192, 0.34)',
    mid: 'rgba(110, 200, 192, 0.78)',
    hot: 'rgba(224, 177, 90, 0.92)',
    grid: 'rgba(36, 49, 64, 0.55)',
    ripple: 'rgba(224, 177, 90, 0.55)'
  },
  spring: 0.038,
  damping: 0.86,
  drift: 0.18,
  rippleForce: 16,
  rippleSpeed: 7.2,
  rippleLife: 1,
  parallax: 0.085
};

(function mountField() {
  const canvas = document.getElementById('field');
  const hero = document.querySelector('.hero');
  if (!canvas || !hero) return;

  const ctx = canvas.getContext('2d', { alpha: true });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(max-width: 1099px), (pointer: coarse)');

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let ripples = [];
  let raf = 0;
  let running = false;
  let visible = true;
  let pageVisible = document.visibilityState !== 'hidden';
  let scrollY = window.scrollY;
  let last = 0;

  function countForViewport() {
    if (window.innerWidth < 700) return FIELD.phoneCount;
    if (coarse.matches || window.innerWidth < 1100) return FIELD.tabletCount;
    return FIELD.desktopCount;
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed(countForViewport());
    if (reduceMotion.matches) draw(true);
  }

  function seed(count) {
    particles = [];
    const cols = Math.ceil(Math.sqrt(count * (width / Math.max(height, 1))));
    const rows = Math.ceil(count / cols);
    let i = 0;
    for (let r = 0; r < rows && i < count; r++) {
      for (let c = 0; c < cols && i < count; c++, i++) {
        const homeX = ((c + 0.5) / cols) * width + (Math.random() - 0.5) * 18;
        const homeY = ((r + 0.5) / rows) * height + (Math.random() - 0.5) * 18;
        particles.push({
          x: homeX,
          y: homeY,
          homeX: homeX,
          homeY: homeY,
          vx: 0,
          vy: 0,
          glyph: FIELD.glyphs[i % FIELD.glyphs.length],
          size: 11 + (i % 4),
          depth: 0.35 + (i % 5) * 0.13,
          phase: Math.random() * Math.PI * 2,
          hot: i % 9 === 0
        });
      }
    }
  }

  function addRipple(x, y) {
    if (reduceMotion.matches) return;
    ripples.push({ x: x, y: y, r: 8, life: FIELD.rippleLife });
    if (ripples.length > 6) ripples.shift();
    start();
  }

  function step(dt) {
    const t = performance.now() / 1000;
    const parallax = scrollY * FIELD.parallax;
    ripples.forEach(ripple => {
      ripple.r += FIELD.rippleSpeed * dt * 60;
      ripple.life -= dt * 0.55;
    });
    ripples = ripples.filter(ripple => ripple.life > 0);

    particles.forEach(p => {
      const hx = p.homeX;
      const hy = p.homeY + parallax * p.depth;
      const driftX = Math.cos(t * 0.35 + p.phase) * FIELD.drift;
      const driftY = Math.sin(t * 0.28 + p.phase) * FIELD.drift;
      p.vx += (hx + driftX - p.x) * FIELD.spring;
      p.vy += (hy + driftY - p.y) * FIELD.spring;

      ripples.forEach(ripple => {
        const dx = p.x - ripple.x;
        const dy = p.y - ripple.y;
        const dist = Math.hypot(dx, dy) || 1;
        const band = Math.abs(dist - ripple.r);
        if (band < 46) {
          const push = (1 - band / 46) * FIELD.rippleForce * ripple.life;
          p.vx += (dx / dist) * push;
          p.vy += (dy / dist) * push;
        }
      });

      p.vx *= FIELD.damping;
      p.vy *= FIELD.damping;
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
    });
  }

  function draw(staticFrame) {
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = FIELD.colors.grid;
    ctx.lineWidth = 1;
    const gap = width < 700 ? 28 : 36;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gap) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = 0; y <= height; y += gap) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    if (!staticFrame) {
      ripples.forEach(ripple => {
        ctx.beginPath();
        ctx.strokeStyle = FIELD.colors.ripple;
        ctx.globalAlpha = Math.max(ripple.life, 0);
        ctx.arc(ripple.x, ripple.y, ripple.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    particles.forEach(p => {
      ctx.font = p.size + 'px ' + 'ui-monospace, SFMono-Regular, Consolas, monospace';
      ctx.fillStyle = p.hot ? FIELD.colors.hot : (p.depth > 0.7 ? FIELD.colors.mid : FIELD.colors.dim);
      ctx.fillText(p.glyph, p.x, p.y);
    });
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    step(dt);
    draw(false);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (reduceMotion.matches || !visible || !pageVisible || running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function sync() {
    if (reduceMotion.matches) {
      stop();
      draw(true);
      return;
    }
    if (visible && pageVisible) start();
    else stop();
  }

  hero.addEventListener('pointerdown', event => {
    if (event.target.closest('a, button, input, summary, .hero-panel, .hero-copy')) return;
    const rect = canvas.getBoundingClientRect();
    addRipple(event.clientX - rect.left, event.clientY - rect.top);
  });

  window.addEventListener('scroll', () => {
    scrollY = window.scrollY;
  }, { passive: true });

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    pageVisible = document.visibilityState !== 'hidden';
    sync();
  });
  reduceMotion.addEventListener('change', sync);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.05 });
    observer.observe(hero);
  }

  resize();
  sync();
})();
