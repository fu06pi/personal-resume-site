'use strict';

/* Dense pixel/ASCII field. Original code. Forms a name sculpture, then flows. */
const FIELD = {
  desktopCount: 3800,
  tabletCount: 2200,
  phoneCount: 1300,
  glyphs: ['·', '+', '0', '1', '░'],
  colors: {
    cyan: [110, 200, 192],
    amber: [224, 177, 90],
    ink: [230, 237, 244],
    desk: [7, 11, 16]
  },
  formMs: 1700,
  hold: 0.95,
  spring: 0.1,
  damping: 0.84,
  flow: 0.55,
  hoverForce: 28,
  dragForce: 46,
  shockForce: 38,
  shockSpeed: 11,
  trail: 0.28
};

(function mountField() {
  const canvas = document.getElementById('field');
  const hero = document.querySelector('.hero');
  if (!canvas || !hero) return;

  const ctx = canvas.getContext('2d', { alpha: false });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let width = 0;
  let height = 0;
  let dpr = 1;
  let count = 0;
  let x, y, vx, vy, tx, ty, hot, glyph;
  let targets = [];
  let shocks = [];
  let raf = 0;
  let running = false;
  let visible = true;
  let pageVisible = document.visibilityState !== 'hidden';
  let last = 0;
  let born = 0;
  let form = 0;
  let pointer = { x: 0, y: 0, down: false, inside: false, px: 0, py: 0 };
  let scrollY = window.scrollY;

  function countForViewport() {
    if (window.innerWidth < 700) return FIELD.phoneCount;
    if (window.innerWidth < 1100) return FIELD.tabletCount;
    return FIELD.desktopCount;
  }

  function alloc(n) {
    count = n;
    x = new Float32Array(n);
    y = new Float32Array(n);
    vx = new Float32Array(n);
    vy = new Float32Array(n);
    tx = new Float32Array(n);
    ty = new Float32Array(n);
    hot = new Uint8Array(n);
    glyph = new Uint8Array(n);
  }

  function sampleSculpture() {
    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.clearRect(0, 0, width, height);
    o.fillStyle = '#fff';
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    const nameSize = Math.min(width * 0.22, height * 0.2, 168);
    o.font = '700 ' + nameSize + 'px "PingFang TC","Microsoft JhengHei","Noto Sans CJK TC","WenQuanYi Micro Hei",sans-serif';
    o.fillText('藍振虔', width * 0.5, height * 0.4);
    o.font = '700 ' + Math.max(22, nameSize * 0.28) + 'px ui-monospace,Consolas,monospace';
    o.fillText('CHAIN  LAN', width * 0.5, height * 0.4 + nameSize * 0.78);

    // Candlestick spine under the name: a quiet market focal line, not a chart claim.
    const baseY = height * 0.62;
    const bars = width < 700 ? 18 : 28;
    const span = Math.min(width * 0.62, 640);
    const left = (width - span) / 2;
    for (let i = 0; i < bars; i++) {
      const cx = left + (i + 0.5) * (span / bars);
      const wave = Math.sin(i * 0.55) * 18 + Math.cos(i * 0.27) * 10;
      const body = 10 + (i % 5) * 4;
      o.fillRect(cx - 1.6, baseY - 34 + wave, 3.2, 68);
      o.fillRect(cx - 5.5, baseY - body / 2 + wave, 11, body + 4);
    }

    const data = o.getImageData(0, 0, width, height).data;
    const step = width < 700 ? 3 : 2;
    const points = [];
    for (let py = 0; py < height; py += step) {
      for (let px = 0; px < width; px += step) {
        if (data[(py * width + px) * 4 + 3] > 140) points.push(px, py);
      }
    }
    targets = points;
  }

  function seed() {
    const n = countForViewport();
    alloc(n);
    sampleSculpture();
    const pointCount = targets.length / 2;
    const cx = width * 0.5;
    const cy = height * 0.42;
    const sculptureIds = [];
    for (let i = 0; i < n; i++) if (i % 5 !== 0) sculptureIds.push(i);
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 40 + Math.random() * Math.max(width, height) * 0.55;
      x[i] = cx + Math.cos(angle) * radius;
      y[i] = cy + Math.sin(angle) * radius;
      vx[i] = Math.cos(angle) * (6 + Math.random() * 10);
      vy[i] = Math.sin(angle) * (6 + Math.random() * 10);
      const ambient = i % 5 === 0;
      if (!ambient && pointCount) {
        const sculptureIndex = sculptureIds.indexOf(i);
        const p = Math.min(pointCount - 1, Math.floor(sculptureIndex * pointCount / sculptureIds.length));
        tx[i] = targets[p * 2] + (Math.random() - 0.5) * 1.2;
        ty[i] = targets[p * 2 + 1] + (Math.random() - 0.5) * 1.2;
      } else {
        tx[i] = Math.random() * width;
        ty[i] = Math.random() * height * 0.78;
      }
      hot[i] = ambient ? 0 : (i % 7 === 0 ? 1 : 0);
      glyph[i] = ambient && i % 3 === 0 ? 1 : 0;
    }
    born = performance.now();
    form = reduceMotion.matches ? 1 : 0;
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    if (reduceMotion.matches) draw(true);
  }

  function addShock(px, py, power) {
    shocks.push({ x: px, y: py, r: 6, life: 1, power: power || 1 });
    if (shocks.length > 8) shocks.shift();
    start();
  }

  function step(dt) {
    const now = performance.now();
    const t = now / 1000;
    const age = now - born;
    const intro = Math.min(1, age / FIELD.formMs);
    const eased = 1 - Math.pow(1 - intro, 3);
    const scrollBreak = Math.min(1, scrollY / Math.max(height * 0.55, 1));
    const targetForm = pointer.down ? 0.18 : FIELD.hold * (1 - scrollBreak * 0.72);
    form += ((eased * targetForm) - form) * Math.min(1, dt * 3.2);

    shocks.forEach(shock => {
      shock.r += FIELD.shockSpeed * dt * 60;
      shock.life -= dt * 0.7;
    });
    shocks = shocks.filter(shock => shock.life > 0);

    const frames = dt * 60;
    for (let i = 0; i < count; i++) {
      const flowX = Math.sin(y[i] * 0.012 + t * 0.7) * FIELD.flow;
      const flowY = Math.cos(x[i] * 0.011 + t * 0.55) * FIELD.flow;
      vx[i] += (tx[i] - x[i]) * FIELD.spring * form + flowX * (1 - form * 0.55);
      vy[i] += (ty[i] - y[i]) * FIELD.spring * form + flowY * (1 - form * 0.55);
      vy[i] += scrollBreak * 0.35 * (hot[i] ? 1.4 : 1);

      if (pointer.inside) {
        const dx = x[i] - pointer.x;
        const dy = y[i] - pointer.y;
        const dist = Math.hypot(dx, dy) || 1;
        const radius = pointer.down ? 190 : 130;
        if (dist < radius) {
          const force = (1 - dist / radius) * (pointer.down ? FIELD.dragForce : FIELD.hoverForce);
          vx[i] += (dx / dist) * force;
          vy[i] += (dy / dist) * force;
          if (pointer.down) {
            vx[i] += (pointer.x - pointer.px) * 0.18;
            vy[i] += (pointer.y - pointer.py) * 0.18;
          }
        }
      }

      for (let s = 0; s < shocks.length; s++) {
        const shock = shocks[s];
        const dx = x[i] - shock.x;
        const dy = y[i] - shock.y;
        const dist = Math.hypot(dx, dy) || 1;
        const band = Math.abs(dist - shock.r);
        if (band < 54) {
          const push = (1 - band / 54) * FIELD.shockForce * shock.life * shock.power;
          vx[i] += (dx / dist) * push;
          vy[i] += (dy / dist) * push;
        }
      }

      vx[i] *= FIELD.damping;
      vy[i] *= FIELD.damping;
      x[i] += vx[i] * frames;
      y[i] += vy[i] * frames;
    }
    pointer.px = pointer.x;
    pointer.py = pointer.y;
  }

  function draw(staticFrame) {
    const desk = FIELD.colors.desk;
    if (staticFrame) {
      ctx.fillStyle = 'rgb(' + desk.join(',') + ')';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = 'rgba(' + desk.join(',') + ',' + FIELD.trail + ')';
      ctx.fillRect(0, 0, width, height);
    }

    if (!staticFrame) {
      shocks.forEach(shock => {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(224,177,90,' + Math.max(shock.life, 0) * 0.7 + ')';
        ctx.lineWidth = 1.4;
        ctx.arc(shock.x, shock.y, shock.r, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '10px ui-monospace,Consolas,monospace';
    for (let i = 0; i < count; i++) {
      const px = staticFrame ? tx[i] : x[i];
      const py = staticFrame ? ty[i] : y[i];
      const c = hot[i] ? FIELD.colors.amber : FIELD.colors.cyan;
      const alpha = hot[i] ? 0.95 : 0.72;
      if (glyph[i] && !staticFrame) {
        ctx.fillStyle = 'rgba(' + c.join(',') + ',' + alpha + ')';
        ctx.fillText(FIELD.glyphs[i % FIELD.glyphs.length], px, py);
      } else {
        const size = hot[i] ? 2.8 : 2.15;
        ctx.fillStyle = 'rgba(' + c.join(',') + ',' + alpha + ')';
        ctx.fillRect(px, py, size, size);
      }
    }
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
      form = 1;
      draw(true);
      return;
    }
    if (visible && pageVisible) start();
    else stop();
  }

  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', event => {
    const point = localPoint(event);
    pointer.down = true;
    pointer.inside = true;
    pointer.x = pointer.px = point.x;
    pointer.y = pointer.py = point.y;
    addShock(point.x, point.y, 1.25);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    const point = localPoint(event);
    pointer.inside = true;
    pointer.x = point.x;
    pointer.y = point.y;
    if (pointer.down && Math.hypot(point.x - pointer.px, point.y - pointer.py) > 28) {
      addShock(point.x, point.y, 0.45);
    }
  });
  function releasePointer() {
    pointer.down = false;
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
    pointer.down = false;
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
    }, { threshold: 0.08 });
    observer.observe(hero);
  }

  function boot() {
    resize();
    sync();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
