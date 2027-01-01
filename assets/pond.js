'use strict';

/* Original ASCII/pixel koi pond. Inspired by public ASCII-pond demos; no third-party code. */
const POND = {
  palettes: {
    1: {
      desk: [12, 12, 12],
      water: [78, 74, 68],
      ripple: [214, 204, 186],
      ink: [232, 226, 214],
      inkDark: [168, 160, 148],
      accent: [196, 54, 42],
      accentDark: [138, 36, 28],
      eye: [18, 18, 18],
      spot: [236, 230, 218]
    },
    2: {
      desk: [13, 26, 22],
      water: [58, 86, 74],
      ripple: [214, 196, 150],
      ink: [236, 226, 200],
      inkDark: [176, 164, 136],
      accent: [198, 161, 91],
      accentDark: [138, 108, 52],
      eye: [16, 24, 20],
      spot: [244, 234, 212]
    },
    3: {
      desk: [246, 243, 236],
      water: [176, 168, 156],
      ripple: [70, 66, 60],
      ink: [36, 34, 32],
      inkDark: [92, 86, 80],
      accent: [180, 35, 24],
      accentDark: [122, 24, 16],
      eye: [246, 243, 236],
      spot: [180, 35, 24]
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
  let cell = 8;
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
    return window.innerWidth < 700 ? 7 : 8;
  }

  function fishLength() {
    if (window.innerWidth < 700) return 112;
    if (window.innerWidth < 1100) return 156;
    return 188;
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
    const rad = power > 160 ? 3 : 2;
    for (let y = r - rad; y <= r + rad; y++) {
      for (let x = c - rad; x <= c + rad; x++) {
        if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1) continue;
        const d = Math.hypot(x - c, y - r);
        if (d <= rad) rippleA[idx(x, y)] += power * (1 - d / (rad + 0.15));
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
        rippleB[i] = next * 0.972;
      }
    }
    const swap = rippleA;
    rippleA = rippleB;
    rippleB = swap;
  }

  function makeFish(i, n) {
    const length = fishLength() + (i % 3) * 12;
    const segs = 18;
    const angle = -0.55 + (i / Math.max(n - 1, 1)) * Math.PI * 1.35;
    const x = width * (0.18 + (i % 3) * 0.3);
    const y = height * (0.22 + Math.floor(i / 3) * 0.26);
    const spine = [];
    for (let s = 0; s < segs; s++) {
      spine.push({
        x: x - Math.cos(angle) * s * (length / segs),
        y: y - Math.sin(angle) * s * (length / segs)
      });
    }
    return {
      x, y, angle,
      speed: 26 + (i % 3) * 5,
      cruise: 26 + (i % 3) * 5,
      turn: 0.7 + (i % 4) * 0.1,
      length,
      segs,
      spine,
      phase: Math.random() * Math.PI * 2,
      scatter: 0,
      accent: i === 0,
      wander: Math.random() * 10,
      spots: [
        { s: 0.28, a: 0.02, r: 0.09 },
        { s: 0.48, a: -0.03, r: 0.07 },
        { s: 0.62, a: 0.025, r: 0.055 }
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
        item.speed = item.cruise * (1.9 + force);
        item.scatter = 1.2;
      }
    });
  }

  function stepFish(dt) {
    const frames = dt * 60;
    fish.forEach(item => {
      item.wander += dt;
      item.phase += dt * (5.4 + item.speed * 0.035);
      if (item.scatter > 0) {
        item.scatter -= dt;
        item.speed += (item.cruise * 1.65 - item.speed) * 0.045;
      } else {
        item.speed += (item.cruise - item.speed) * 0.03;
        item.angle += Math.sin(item.wander * item.turn) * 0.016 * frames;
      }

      if (pointer.inside) {
        const dx = item.x - pointer.x;
        const dy = item.y - pointer.y;
        const dist = Math.hypot(dx, dy) || 1;
        const reach = pointer.down ? 180 : 130;
        if (dist < reach) {
          const away = Math.atan2(dy, dx);
          item.angle += Math.atan2(Math.sin(away - item.angle), Math.cos(away - item.angle)) * 0.09;
          item.speed = Math.max(item.speed, item.cruise * (pointer.down ? 2 : 1.3));
          item.scatter = Math.max(item.scatter, pointer.down ? 0.75 : 0.28);
        }
      }

      const margin = 48;
      const floor = height * 0.72;
      if (item.x < margin) item.angle = lerpAngle(item.angle, 0, 0.08 * frames);
      if (item.x > width - margin) item.angle = lerpAngle(item.angle, Math.PI, 0.08 * frames);
      if (item.y < margin) item.angle = lerpAngle(item.angle, Math.PI / 2, 0.08 * frames);
      if (item.y > floor) item.angle = lerpAngle(item.angle, -Math.PI / 2, 0.08 * frames);

      fish.forEach(other => {
        if (other === item) return;
        const dx = item.x - other.x;
        const dy = item.y - other.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < item.length * 0.72) {
          item.angle = lerpAngle(item.angle, Math.atan2(dy, dx), 0.05 * frames);
        }
      });

      item.x += Math.cos(item.angle) * item.speed * dt;
      item.y += Math.sin(item.angle) * item.speed * dt;
      item.x = Math.max(16, Math.min(width - 16, item.x));
      item.y = Math.max(16, Math.min(height - 16, item.y));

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
      dropRipple(tail.x, tail.y, 14);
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
    if (s < 0.1) return length * 0.1 * Math.pow(Math.sin((s / 0.1) * Math.PI / 2), 0.6);
    if (s < 0.28) return length * (0.1 + 0.035 * smoothstep(0.1, 0.28, s));
    if (s < 0.74) return length * (0.038 + 0.097 * (1 - smoothstep(0.28, 0.74, s)));
    return length * (0.028 + 0.13 * Math.pow(smoothstep(0.74, 1, s), 0.85));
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
    const sway = Math.sin(item.phase - s * 4.6) * item.length * 0.035 * s;
    return {
      x: x + Math.cos(ang + Math.PI / 2) * sway,
      y: y + Math.sin(ang + Math.PI / 2) * sway,
      ang
    };
  }

  function classify(item, px, py) {
    let best = null;
    const samples = 28;
    let prev = pose(item, 0);
    for (let i = 1; i <= samples; i++) {
      const s1 = i / samples;
      const next = pose(item, s1);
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
    const tailNotch = best.s > 0.9 && Math.abs(best.across) < item.length * 0.02;
    if (best.dist <= hw && !tailNotch) {
      const edge = best.dist / Math.max(hw, 1);
      let mark = false;
      for (let m = 0; m < item.spots.length; m++) {
        const spot = item.spots[m];
        const ds = (best.s - spot.s) / spot.r;
        const da = (best.across / item.length - spot.a) / (spot.r * 0.85);
        if (ds * ds + da * da < 1) mark = true;
      }
      const eye = best.s > 0.07 && best.s < 0.15 && Math.abs(Math.abs(best.across) - hw * 0.42) < item.length * 0.02;
      return { kind: eye ? 'eye' : mark ? 'mark' : 'body', edge, s: best.s };
    }

    if (best.s > 0.18 && best.s < 0.38) {
      const finReach = item.length * 0.15;
      if (best.dist > hw * 0.7 && best.dist < hw + finReach) {
        return { kind: 'fin', edge: 0.7, s: best.s };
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
    const pad = item.length * 0.28;
    return {
      minX: Math.max(0, Math.floor((minX - pad) / cell)),
      maxX: Math.min(cols - 1, Math.ceil((maxX + pad) / cell)),
      minY: Math.max(0, Math.floor((minY - pad) / cell)),
      maxY: Math.min(rows - 1, Math.ceil((maxY + pad) / cell))
    };
  }

  function tile(px, py, color, alpha, glyph) {
    ctx.fillStyle = 'rgba(' + color.join(',') + ',' + alpha + ')';
    ctx.fillRect(px - cell * 0.42, py - cell * 0.42, cell * 0.84, cell * 0.84);
    if (glyph) {
      ctx.fillStyle = 'rgba(0,0,0,' + (palette === '3' ? 0.18 : 0.28) + ')';
      ctx.fillText(glyph, px, py + 0.4);
    }
  }

  function paint(staticFrame) {
    const pal = colors();
    ctx.fillStyle = 'rgb(' + pal.desk.join(',') + ')';
    ctx.fillRect(0, 0, width, height);
    ctx.font = Math.max(8, cell - 1) + 'px ui-monospace,Consolas,monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const parallax = staticFrame ? 0 : scrollY * 0.1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cell + cell * 0.5;
        const py = r * cell + cell * 0.5;
        const ripple = Math.abs(rippleA[idx(c, r)]);
        if (ripple > 7) {
          const alpha = Math.min(0.8, 0.22 + ripple / 160);
          ctx.fillStyle = 'rgba(' + pal.ripple.join(',') + ',' + alpha + ')';
          ctx.fillText(ripple > 40 ? 'O' : ripple > 18 ? 'o' : '~', px, py);
          continue;
        }
        const wave = Math.sin(c * 0.31 + time * 0.65 + parallax * 0.02) + Math.cos(r * 0.24 - time * 0.4);
        if (wave > 0.85) {
          ctx.fillStyle = 'rgba(' + pal.water.join(',') + ',' + (wave > 1.4 ? 0.42 : 0.22) + ')';
          ctx.fillText(wave > 1.45 ? '~' : '·', px, py);
        }
      }
    }

    fish.forEach(item => {
      const box = fishBounds(item);
      for (let r = box.minY; r <= box.maxY; r++) {
        for (let c = box.minX; c <= box.maxX; c++) {
          const px = c * cell + cell * 0.5;
          const py = r * cell + cell * 0.5 - parallax * 0.08;
          const hit = classify(item, px, py + parallax * 0.08);
          if (!hit) continue;
          if (hit.kind === 'eye') {
            tile(px, py, pal.eye, 0.95, '');
            continue;
          }
          if (hit.kind === 'fin') {
            const tone = item.accent ? pal.accentDark : pal.inkDark;
            tile(px, py, tone, 0.72, '░');
            continue;
          }
          if (hit.kind === 'mark') {
            const tone = item.accent ? pal.spot : pal.accent;
            tile(px, py, tone, 0.95, hit.edge > 0.7 ? '▒' : '▓');
            continue;
          }
          const tone = item.accent
            ? (hit.edge > 0.72 ? pal.accentDark : pal.accent)
            : (hit.edge > 0.72 ? pal.inkDark : pal.ink);
          tile(px, py, tone, 0.94, hit.edge > 0.78 ? '░' : hit.s > 0.74 ? '▒' : '▓');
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
    dropRipple(width * 0.52, height * 0.36, 180);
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
    dropRipple(point.x, point.y, 320);
    scatterFrom(point.x, point.y, 230, 0.7);
    canvas.setPointerCapture(event.pointerId);
    start();
  });
  canvas.addEventListener('pointermove', event => {
    const point = localPoint(event);
    pointer.inside = true;
    pointer.x = point.x;
    pointer.y = point.y;
    if (pointer.down && Math.hypot(point.x - pointer.px, point.y - pointer.py) > 10) {
      dropRipple(point.x, point.y, 110);
      scatterFrom(point.x, point.y, 130, 0.3);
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
    if (theme) theme.setAttribute('content', next === '3' ? '#f6f3ec' : next === '2' ? '#0d1a16' : '#0c0c0c');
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
