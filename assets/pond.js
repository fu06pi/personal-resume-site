'use strict';

/* Original ASCII koi pond. Inspired by public ASCII-pond demos; no third-party code. */
const POND = {
  palettes: {
    1: {
      desk: [12, 12, 12],
      water: [92, 86, 76],
      ripple: [214, 204, 186],
      ink: [236, 230, 218],
      inkDim: [168, 160, 148],
      accent: [206, 58, 44],
      accentDim: [148, 40, 32],
      eye: [18, 16, 14],
      mark: [236, 230, 218]
    },
    2: {
      desk: [10, 24, 20],
      water: [72, 104, 88],
      ripple: [222, 204, 158],
      ink: [244, 234, 210],
      inkDim: [176, 164, 132],
      accent: [214, 168, 74],
      accentDim: [150, 112, 46],
      eye: [12, 22, 18],
      mark: [244, 234, 210]
    },
    3: {
      desk: [246, 243, 236],
      water: [168, 160, 148],
      ripple: [78, 72, 64],
      ink: [28, 26, 24],
      inkDim: [92, 86, 78],
      accent: [180, 35, 24],
      accentDim: [122, 24, 16],
      eye: [246, 243, 236],
      mark: [180, 35, 24]
    }
  }
};

(function mountPond() {
  const canvas = document.getElementById('pond');
  const hero = document.querySelector('.hero');
  if (!canvas || !hero) return;

  const ctx = canvas.getContext('2d', { alpha: false });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const switcher = document.querySelector('.palette-switch');

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cell = 9;
  let cols = 0;
  let rows = 0;
  let rippleA, rippleB;
  let fish = [];
  let raf = 0;
  let running = false;
  let visible = true;
  let pageVisible = document.visibilityState !== 'hidden';
  let last = 0;
  let time = 0;
  let scrollY = window.scrollY;
  let pointer = { x: 0, y: 0, down: false, inside: false, px: 0, py: 0 };
  let palette = readPalette();

  function readPalette() {
    const value = document.documentElement.getAttribute('data-palette') || '1';
    return POND.palettes[value] ? value : '1';
  }

  function colors() {
    return POND.palettes[palette];
  }

  function fishCount() {
    if (window.innerWidth < 700) return 3;
    if (window.innerWidth < 1100) return 4;
    return 6;
  }

  function cellSize() {
    if (window.innerWidth < 700) return 8;
    if (window.innerWidth < 1100) return 9;
    return 10;
  }

  function fishLength() {
    if (window.innerWidth < 700) return 128;
    if (window.innerWidth < 1100) return 176;
    return 214;
  }

  function swimBand() {
    return {
      top: height * 0.12,
      bottom: height * (window.innerWidth < 700 ? 0.64 : 0.7)
    };
  }

  function allocRipple() {
    const n = cols * rows;
    rippleA = new Float32Array(n);
    rippleB = new Float32Array(n);
  }

  function idx(c, r) {
    return r * cols + c;
  }

  function dropRipple(px, py, power) {
    const c = Math.round(px / cell);
    const r = Math.round(py / cell);
    const rad = power > 160 ? 4 : 2;
    for (let y = r - rad; y <= r + rad; y++) {
      for (let x = c - rad; x <= c + rad; x++) {
        if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1) continue;
        const d = Math.hypot(x - c, y - r);
        if (d <= rad) rippleA[idx(x, y)] += power * (1 - d / (rad + 0.2));
      }
    }
  }

  function stepRipple() {
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const i = idx(c, r);
        const next = (
          rippleA[i - 1] + rippleA[i + 1] + rippleA[i - cols] + rippleA[i + cols]
        ) * 0.5 - rippleB[i];
        rippleB[i] = next * 0.968;
      }
    }
    const swap = rippleA;
    rippleA = rippleB;
    rippleB = swap;
  }

  function spawnSlots(n) {
    if (n === 3) {
      return [
        { x: 0.22, y: 0.22, a: 0.18 },
        { x: 0.72, y: 0.34, a: Math.PI - 0.22 },
        { x: 0.38, y: 0.56, a: 0.08 }
      ];
    }
    if (n === 4) {
      return [
        { x: 0.18, y: 0.22, a: 0.2 },
        { x: 0.72, y: 0.2, a: Math.PI - 0.15 },
        { x: 0.28, y: 0.54, a: -0.1 },
        { x: 0.76, y: 0.52, a: Math.PI + 0.12 }
      ];
    }
    return [
      { x: 0.16, y: 0.2, a: 0.12 },
      { x: 0.48, y: 0.16, a: Math.PI - 0.08 },
      { x: 0.82, y: 0.24, a: Math.PI + 0.18 },
      { x: 0.2, y: 0.5, a: -0.16 },
      { x: 0.52, y: 0.56, a: 0.06 },
      { x: 0.8, y: 0.48, a: Math.PI - 0.2 }
    ];
  }

  function makeFish(i, n) {
    const slot = spawnSlots(n)[i];
    const length = fishLength() + (i % 3) * 10;
    const segs = 20;
    const angle = slot.a;
    const x = width * slot.x;
    const y = height * slot.y;
    const spine = [];
    for (let s = 0; s < segs; s++) {
      spine.push({
        x: x - Math.cos(angle) * s * (length / segs),
        y: y - Math.sin(angle) * s * (length / segs)
      });
    }
    return {
      x, y, angle,
      speed: 28 + (i % 3) * 4,
      cruise: 28 + (i % 3) * 4,
      turn: 0.55 + (i % 4) * 0.08,
      length,
      segs,
      spine,
      phase: i * 0.9,
      scatter: 0,
      accent: i === 0,
      wander: i * 1.7,
      spots: [
        { s: 0.26, a: 0.015, r: 0.085 },
        { s: 0.46, a: -0.02, r: 0.07 },
        { s: 0.62, a: 0.018, r: 0.055 }
      ]
    };
  }

  function seedFish() {
    const n = fishCount();
    fish = [];
    for (let i = 0; i < n; i++) fish.push(makeFish(i, n));
  }

  function scatterFrom(px, py, radius, force) {
    fish.forEach(item => {
      const dx = item.x - px;
      const dy = item.y - py;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < radius) {
        item.angle = Math.atan2(dy, dx);
        item.speed = item.cruise * (2.1 + force);
        item.scatter = 1.35;
      }
    });
  }

  function stepFish(dt) {
    const frames = dt * 60;
    const band = swimBand();
    fish.forEach(item => {
      item.wander += dt;
      item.phase += dt * (5.2 + item.speed * 0.03);
      if (item.scatter > 0) {
        item.scatter -= dt;
        item.speed += (item.cruise * 1.55 - item.speed) * 0.04;
      } else {
        item.speed += (item.cruise - item.speed) * 0.03;
        item.angle += Math.sin(item.wander * item.turn) * 0.012 * frames;
      }

      if (pointer.inside) {
        const dx = item.x - pointer.x;
        const dy = item.y - pointer.y;
        const dist = Math.hypot(dx, dy) || 1;
        const reach = pointer.down ? 190 : 140;
        if (dist < reach) {
          const away = Math.atan2(dy, dx);
          item.angle = lerpAngle(item.angle, away, 0.12);
          item.speed = Math.max(item.speed, item.cruise * (pointer.down ? 2.1 : 1.35));
          item.scatter = Math.max(item.scatter, pointer.down ? 0.8 : 0.3);
        }
      }

      const margin = Math.max(56, item.length * 0.28);
      if (item.x < margin) item.angle = lerpAngle(item.angle, 0, 0.1 * frames);
      if (item.x > width - margin) item.angle = lerpAngle(item.angle, Math.PI, 0.1 * frames);
      if (item.y < band.top) item.angle = lerpAngle(item.angle, Math.PI / 2, 0.09 * frames);
      if (item.y > band.bottom) item.angle = lerpAngle(item.angle, -Math.PI / 2, 0.09 * frames);

      fish.forEach(other => {
        if (other === item) return;
        const dx = item.x - other.x;
        const dy = item.y - other.y;
        const dist = Math.hypot(dx, dy) || 1;
        const gap = (item.length + other.length) * 0.42;
        if (dist < gap) {
          item.angle = lerpAngle(item.angle, Math.atan2(dy, dx), 0.08 * frames);
          const push = (gap - dist) * 0.08;
          item.x += dx / dist * push;
          item.y += dy / dist * push;
        }
      });

      item.x += Math.cos(item.angle) * item.speed * dt;
      item.y += Math.sin(item.angle) * item.speed * dt;
      item.x = Math.max(18, Math.min(width - 18, item.x));
      item.y = Math.max(18, Math.min(height - 18, item.y));

      item.spine[0].x = item.x;
      item.spine[0].y = item.y;
      const gap = item.length / item.segs;
      for (let s = 1; s < item.segs; s++) {
        const prev = item.spine[s - 1];
        const cur = item.spine[s];
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const dist = Math.hypot(dx, dy) || 1;
        cur.x = prev.x + dx / dist * gap;
        cur.y = prev.y + dy / dist * gap;
      }

      const tail = item.spine[item.segs - 1];
      dropRipple(tail.x, tail.y, 11);
    });
  }

  function lerpAngle(from, to, t) {
    const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + diff * Math.min(1, t);
  }

  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function halfWidth(s, length) {
    if (s < 0.08) return length * 0.034 + length * 0.086 * smoothstep(0, 0.08, s);
    if (s < 0.24) return length * (0.12 + 0.038 * smoothstep(0.08, 0.24, s));
    if (s < 0.72) return length * (0.158 - 0.108 * smoothstep(0.24, 0.72, s));
    if (s < 0.84) return length * (0.05 - 0.014 * smoothstep(0.72, 0.84, s));
    return length * (0.036 + 0.13 * Math.pow(smoothstep(0.84, 1, s), 0.7));
  }

  function pose(item, s) {
    const f = s * (item.segs - 1);
    const i = Math.min(item.segs - 2, Math.floor(f));
    const u = f - i;
    const a = item.spine[i];
    const b = item.spine[i + 1];
    const x = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const sway = Math.sin(item.phase - s * 4.8) * item.length * 0.028 * s;
    return {
      x: x + Math.cos(ang + Math.PI / 2) * sway,
      y: y + Math.sin(ang + Math.PI / 2) * sway,
      ang
    };
  }

  function classify(item, px, py) {
    let best = null;
    const samples = 32;
    let prev = pose(item, 0);
    for (let i = 1; i <= samples; i++) {
      const next = pose(item, i / samples);
      const vx = next.x - prev.x;
      const vy = next.y - prev.y;
      const len2 = vx * vx + vy * vy || 1;
      let u = ((px - prev.x) * vx + (py - prev.y) * vy) / len2;
      u = Math.max(0, Math.min(1, u));
      const qx = prev.x + vx * u;
      const qy = prev.y + vy * u;
      const dx = px - qx;
      const dy = py - qy;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(vy, vx);
      const across = -dx * Math.sin(ang) + dy * Math.cos(ang);
      const s = ((i - 1) + u) / samples;
      if (!best || dist < best.dist) best = { s, across, dist, ang };
      prev = next;
    }
    if (!best) return null;

    const hw = halfWidth(best.s, item.length);
    const tailFork = best.s > 0.9 && Math.abs(best.across) < item.length * 0.028;
    if (best.dist <= hw && !tailFork) {
      const edge = best.dist / Math.max(hw, 1);
      let mark = false;
      for (let m = 0; m < item.spots.length; m++) {
        const spot = item.spots[m];
        const ds = (best.s - spot.s) / spot.r;
        const da = (best.across / item.length - spot.a) / (spot.r * 0.9);
        if (ds * ds + da * da < 1) mark = true;
      }
      const eye = best.s > 0.06 && best.s < 0.13 && Math.abs(Math.abs(best.across) - hw * 0.38) < item.length * 0.018;
      return { kind: eye ? 'eye' : mark ? 'mark' : 'body', edge, s: best.s, across: best.across };
    }

    if (best.s > 0.2 && best.s < 0.4) {
      const finReach = item.length * 0.12;
      if (best.dist > hw * 0.72 && best.dist < hw + finReach && Math.abs(best.across) > hw * 0.55) {
        return { kind: 'fin', edge: 0.7, s: best.s, across: best.across };
      }
    }
    return null;
  }

  function fishBounds(item) {
    let minX = item.x;
    let maxX = item.x;
    let minY = item.y;
    let maxY = item.y;
    for (let s = 0; s < item.segs; s++) {
      minX = Math.min(minX, item.spine[s].x);
      maxX = Math.max(maxX, item.spine[s].x);
      minY = Math.min(minY, item.spine[s].y);
      maxY = Math.max(maxY, item.spine[s].y);
    }
    const pad = item.length * 0.3;
    return {
      minX: Math.max(0, Math.floor((minX - pad) / cell)),
      maxX: Math.min(cols - 1, Math.ceil((maxX + pad) / cell)),
      minY: Math.max(0, Math.floor((minY - pad) / cell)),
      maxY: Math.min(rows - 1, Math.ceil((maxY + pad) / cell))
    };
  }

  function glyph(px, py, color, alpha, ch) {
    ctx.fillStyle = 'rgba(' + color.join(',') + ',' + alpha + ')';
    ctx.fillText(ch, px, py);
  }

  function bodyChar(hit) {
    if (hit.edge > 0.82) return ':';
    if (hit.s < 0.08) return '*';
    if (hit.s > 0.86) return '#';
    return hit.edge > 0.55 ? '*' : '#';
  }

  function paint(staticFrame) {
    const pal = colors();
    ctx.fillStyle = 'rgb(' + pal.desk.join(',') + ')';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '600 ' + Math.max(9, cell - 1) + 'px ui-monospace,Consolas,monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const parallax = staticFrame ? 0 : scrollY * 0.12;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cell + cell * 0.5;
        const py = r * cell + cell * 0.5 + (parallax % cell) * 0.15;
        const ripple = Math.abs(rippleA[idx(c, r)]);
        if (ripple > 6) {
          const alpha = Math.min(0.85, 0.28 + ripple / 140);
          glyph(px, py, pal.ripple, alpha, ripple > 36 ? 'O' : ripple > 16 ? 'o' : '~');
          continue;
        }
        const wave = Math.sin(c * 0.27 + time * 0.45 + parallax * 0.015) + Math.cos(r * 0.21 - time * 0.28);
        if (wave > 1.42) {
          glyph(px, py, pal.water, wave > 1.7 ? 0.34 : 0.16, wave > 1.74 ? '~' : '·');
        }
      }
    }

    fish.forEach(item => {
      const box = fishBounds(item);
      for (let r = box.minY; r <= box.maxY; r++) {
        for (let c = box.minX; c <= box.maxX; c++) {
          const px = c * cell + cell * 0.5;
          const py = r * cell + cell * 0.5 - parallax * 0.06;
          const hit = classify(item, px, py + parallax * 0.06);
          if (!hit) continue;
          if (hit.kind === 'eye') {
            glyph(px, py, pal.eye, 0.95, '•');
            continue;
          }
          if (hit.kind === 'fin') {
            glyph(px, py, item.accent ? pal.accentDim : pal.inkDim, 0.8, '~');
            continue;
          }
          if (hit.kind === 'mark') {
            glyph(px, py, item.accent ? pal.mark : pal.accent, 0.96, hit.edge > 0.7 ? '*' : '#');
            continue;
          }
          const tone = item.accent
            ? (hit.edge > 0.7 ? pal.accentDim : pal.accent)
            : (hit.edge > 0.7 ? pal.inkDim : pal.ink);
          glyph(px, py, tone, 0.96, bodyChar(hit));
        }
      }
    });
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2);
    cell = cellSize();
    cols = Math.max(8, Math.ceil(width / cell));
    rows = Math.max(8, Math.ceil(height / cell));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    allocRipple();
    seedFish();
    dropRipple(width * 0.5, height * 0.34, 160);
    if (reduceMotion.matches) paint(true);
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    stepRipple();
    stepFish(dt);
    paint(false);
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
    palette = readPalette();
    if (reduceMotion.matches) {
      stop();
      paint(true);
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
    dropRipple(point.x, point.y, 340);
    scatterFrom(point.x, point.y, 240, 0.75);
    canvas.setPointerCapture(event.pointerId);
    start();
  });
  canvas.addEventListener('pointermove', event => {
    const point = localPoint(event);
    pointer.inside = true;
    pointer.x = point.x;
    pointer.y = point.y;
    if (pointer.down && Math.hypot(point.x - pointer.px, point.y - pointer.py) > 10) {
      dropRipple(point.x, point.y, 120);
      scatterFrom(point.x, point.y, 140, 0.35);
      pointer.px = point.x;
      pointer.py = point.y;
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
  window.addEventListener('palettechange', sync);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.08 });
    observer.observe(hero);
  }

  function applyPalette(next) {
    if (!POND.palettes[next]) next = '1';
    palette = next;
    document.documentElement.setAttribute('data-palette', next);
    try { localStorage.setItem('preview-palette', next); } catch (e) {}
    const theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.setAttribute('content', next === '3' ? '#f6f3ec' : next === '2' ? '#0a1814' : '#0c0c0c');
    if (switcher) {
      switcher.querySelectorAll('[data-set-palette]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.setPalette === next));
      });
    }
    window.dispatchEvent(new Event('palettechange'));
    if (reduceMotion.matches || !running) paint(true);
  }

  if (switcher && location.hostname !== 'fu06pi.github.io') {
    switcher.hidden = false;
    switcher.addEventListener('click', event => {
      const button = event.target.closest('[data-set-palette]');
      if (button) applyPalette(button.dataset.setPalette);
    });
  }
  applyPalette(readPalette());

  resize();
  sync();
})();
