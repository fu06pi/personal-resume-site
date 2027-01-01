'use strict';

/*
 * ASCII koi pond for the hero.
 *
 * Each koi is a following spine with a travelling body wave. Every character
 * cell is projected onto that spine and classified against a smooth outline:
 * blunt head, slim shoulders, narrow tail stalk, swept pectoral fins, and a
 * forked tail. Covered cells are washed in skin or patch colour and etched
 * with a glyph chosen by brightness, the same character-grid method used by
 * the open-source ponds this hero was checked against.
 *
 * The outline, spine projection, and tile-plus-glyph shading follow the public
 * method used by these MIT projects. This file is an original implementation
 * for this site, not a copy of their source:
 *   stqfdyr/ascii-pond, pursurer/ascii-koi,
 *   stackedlol/ascii-sharks, Ahmet-Dedeler/ascii-koi,
 *   Luckmorecat/koi-ascii.
 * i098/ascii-koi (Apache-2.0) was a visual reference only.
 *
 * The canvas is measured from the hero box and watched with ResizeObserver.
 * A first layout pass can be shorter than the finished hero; locking that
 * short height is what kept the fish in a top strip.
 */
const POND = {
  palettes: {
    1: {
      desk: [12, 12, 12],
      water: [86, 80, 72],
      ripple: [214, 204, 186],
      skin: [[214, 206, 194], [236, 228, 216], [248, 242, 232]],
      patch: [[168, 42, 32], [214, 68, 46], [236, 122, 78]],
      fin: [196, 186, 172],
      ink: [36, 32, 28],
      eye: [18, 16, 14],
      light: true
    },
    2: {
      desk: [10, 24, 20],
      water: [70, 102, 86],
      ripple: [222, 204, 158],
      skin: [[206, 194, 160], [230, 218, 184], [246, 236, 210]],
      patch: [[156, 112, 36], [206, 156, 58], [232, 190, 96]],
      fin: [188, 176, 140],
      ink: [24, 32, 26],
      eye: [12, 20, 16],
      light: true
    },
    3: {
      desk: [246, 243, 236],
      water: [168, 160, 148],
      ripple: [78, 72, 64],
      skin: [[108, 100, 92], [62, 56, 50], [32, 30, 28]],
      patch: [[176, 58, 42], [196, 42, 28], [140, 28, 20]],
      fin: [132, 124, 114],
      ink: [250, 246, 238],
      eye: [246, 243, 236],
      light: false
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
  const SKIN_RAMP = 't%SX8@#';
  const FIN_RAMP = '.:;';
  const NODES = 20;
  const BODY_END = 0.74;
  const SUB = [0.25, 0.25, 0.75, 0.25, 0.25, 0.75, 0.75, 0.75];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cellW = 8;
  let cellH = 11;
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
  const hit = { s: 0, dist: 0, v: 0, tx: 1, ty: 0, past: 0, ahead: 0, lateral: 0, sign: 1 };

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

  function gridSize() {
    if (window.innerWidth < 700) return { cw: 6, ch: 9 };
    const cw = Math.max(7, Math.min(9, Math.round((width || window.innerWidth) / 170)));
    return { cw: cw, ch: Math.round(cw * 1.4) };
  }

  function fishLength() {
    const span = Math.min(width || window.innerWidth, height || window.innerHeight);
    if (window.innerWidth < 700) return Math.max(188, Math.min(236, span * 0.46));
    if (window.innerWidth < 1100) return Math.max(250, Math.min(340, span * 0.44));
    return Math.max(300, Math.min(420, span * 0.48));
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
    const c = Math.round(px / cellW);
    const r = Math.round(py / cellH);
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
        { x: 0.2, y: 0.18, a: 0.4 },
        { x: 0.78, y: 0.48, a: Math.PI - 0.35 },
        { x: 0.32, y: 0.78, a: -0.3 }
      ];
    }
    if (n === 4) {
      return [
        { x: 0.16, y: 0.16, a: 0.32 },
        { x: 0.8, y: 0.3, a: Math.PI - 0.22 },
        { x: 0.24, y: 0.64, a: -0.38 },
        { x: 0.72, y: 0.82, a: Math.PI + 0.28 }
      ];
    }
    return [
      { x: 0.14, y: 0.14, a: 0.3 },
      { x: 0.5, y: 0.2, a: Math.PI - 0.16 },
      { x: 0.86, y: 0.4, a: Math.PI + 0.32 },
      { x: 0.18, y: 0.58, a: -0.42 },
      { x: 0.56, y: 0.72, a: 0.18 },
      { x: 0.82, y: 0.86, a: Math.PI - 0.34 }
    ];
  }

  function makeFish(i, n) {
    const slot = spawnSlots(n)[i];
    const length = fishLength() * (0.88 + (i % 3) * 0.07);
    const angle = slot.a;
    const x = width * slot.x;
    const y = height * slot.y;
    const nodes = new Float32Array(NODES * 2);
    const spine = new Float32Array(NODES * 2);
    const arc = new Float32Array(NODES);
    for (let s = 0; s < NODES; s++) {
      nodes[s * 2] = x - Math.cos(angle) * s * (length / (NODES - 1));
      nodes[s * 2 + 1] = y - Math.sin(angle) * s * (length / (NODES - 1));
    }
    return {
      x, y, angle,
      speed: 40 + (i % 3) * 6,
      cruise: 40 + (i % 3) * 6,
      turn: 0.55 + (i % 4) * 0.08,
      length,
      nodes,
      spine,
      arc,
      arcTotal: length,
      phase: i * 0.9,
      finPhase: i * 1.3,
      scatter: 0,
      wander: i * 1.7,
      goalX: x,
      goalY: y,
      goalT: 1.2 + i * 0.4,
      kind: i === 0 ? 'accent' : i % 2 ? 'kohaku' : 'pale',
      id: i + 3,
      patches: markings(i + 3, i === 0 ? 'accent' : i % 2 ? 'kohaku' : 'pale')
    };
  }

  function markings(id, kind) {
    if (kind === 'pale') return [];
    if (kind === 'accent') {
      return [
        { s: 0.12, v: 0, rs: 0.08, rv: 0.1 },
        { s: 0.34, v: 0.01, rs: 0.09, rv: 0.07 },
        { s: 0.56, v: -0.015, rs: 0.08, rv: 0.06 }
      ];
    }
    const red = [];
    if (hash(id, 1) < 0.85) red.push({ s: 0.1, v: (hash(id, 2) - 0.5) * 0.03, rs: 0.055, rv: 0.1 });
    const saddles = 2 + Math.floor(hash(id, 3) * 2);
    for (let j = 0; j < saddles; j++) {
      const span = 0.42 / saddles;
      red.push({
        s: 0.26 + span * (j + 0.5),
        v: (hash(id, 10 + j) - 0.5) * 0.04,
        rs: span * 0.38,
        rv: 0.085
      });
    }
    return red;
  }

  function hash(a, b) {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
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

  function shiftFish(item, dx, dy) {
    item.x += dx;
    item.y += dy;
    item.goalX += dx;
    item.goalY += dy;
    for (let s = 0; s < NODES; s++) {
      item.nodes[s * 2] += dx;
      item.nodes[s * 2 + 1] += dy;
      item.spine[s * 2] += dx;
      item.spine[s * 2 + 1] += dy;
    }
  }

  function wrapFish(item) {
    const pad = item.length * 0.62;
    let dx = 0;
    let dy = 0;
    if (item.x < -pad) dx = width + pad * 1.35;
    else if (item.x > width + pad) dx = -(width + pad * 1.35);
    if (item.y < -pad) dy = height + pad * 1.35;
    else if (item.y > height + pad) dy = -(height + pad * 1.35);
    if (dx || dy) shiftFish(item, dx, dy);
  }

  function pickGoal(item) {
    const far = hash(item.id, item.wander + 2) > 0.45;
    if (far) {
      item.goalX = width * (0.08 + hash(item.id, item.wander) * 0.84);
      item.goalY = height * (0.08 + hash(item.id + 3, item.wander) * 0.84);
    } else {
      const reach = Math.min(width, height) * (0.42 + hash(item.id, time + item.wander) * 0.28);
      const swing = (hash(item.id + 4, item.wander) - 0.5) * 1.1;
      const heading = item.angle + swing;
      item.goalX = Math.max(width * 0.08, Math.min(width * 0.92, item.x + Math.cos(heading) * reach));
      item.goalY = Math.max(height * 0.08, Math.min(height * 0.92, item.y + Math.sin(heading) * reach));
    }
    item.goalT = 3.4 + hash(item.id, item.wander) * 2.6;
  }

  function stepFish(dt) {
    const frames = dt * 60;
    fish.forEach(item => {
      item.wander += dt;
      item.phase += dt * (4.4 + item.speed * 0.03);
      item.finPhase += dt * 2.3;
      item.goalT -= dt;
      if (item.goalT <= 0) pickGoal(item);

      if (item.scatter > 0) {
        item.scatter -= dt;
        item.speed += (item.cruise * 1.45 - item.speed) * 0.04;
      } else {
        item.speed += (item.cruise - item.speed) * 0.03;
        const desired = Math.atan2(item.goalY - item.y, item.goalX - item.x);
        item.angle = lerpAngle(item.angle, desired, 0.012 * frames);
        item.angle += Math.sin(item.wander * item.turn) * 0.006 * frames;
      }

      if (pointer.inside) {
        const dx = item.x - pointer.x;
        const dy = item.y - pointer.y;
        const dist = Math.hypot(dx, dy) || 1;
        const reach = pointer.down ? 200 : 140;
        if (dist < reach) {
          item.angle = lerpAngle(item.angle, Math.atan2(dy, dx), 0.12);
          item.speed = Math.max(item.speed, item.cruise * (pointer.down ? 2.1 : 1.3));
          item.scatter = Math.max(item.scatter, pointer.down ? 0.8 : 0.28);
        }
      }

      const margin = item.length * 0.18;
      if (item.x < margin) item.angle = lerpAngle(item.angle, 0, 0.028 * frames);
      if (item.x > width - margin) item.angle = lerpAngle(item.angle, Math.PI, 0.028 * frames);
      if (item.y < margin) item.angle = lerpAngle(item.angle, Math.PI / 2, 0.028 * frames);
      if (item.y > height - margin) item.angle = lerpAngle(item.angle, -Math.PI / 2, 0.028 * frames);

      fish.forEach(other => {
        if (other === item) return;
        const dx = item.x - other.x;
        const dy = item.y - other.y;
        const dist = Math.hypot(dx, dy) || 1;
        const gap = (item.length + other.length) * 0.34;
        if (dist < gap) item.angle = lerpAngle(item.angle, Math.atan2(dy, dx), 0.022 * frames);
      });

      item.x += Math.cos(item.angle) * item.speed * dt;
      item.y += Math.sin(item.angle) * item.speed * dt;
      wrapFish(item);

      item.nodes[0] = item.x;
      item.nodes[1] = item.y;
      const gap = item.length / (NODES - 1);
      for (let s = 1; s < NODES; s++) {
        const px = item.nodes[(s - 1) * 2];
        const py = item.nodes[(s - 1) * 2 + 1];
        const dx = item.nodes[s * 2] - px;
        const dy = item.nodes[s * 2 + 1] - py;
        const dist = Math.hypot(dx, dy) || 1;
        item.nodes[s * 2] = px + dx / dist * gap;
        item.nodes[s * 2 + 1] = py + dy / dist * gap;
      }

      dropRipple(item.nodes[(NODES - 1) * 2], item.nodes[(NODES - 1) * 2 + 1], 8);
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

  function mix(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }

  function tone(stops, shade) {
    const t = Math.max(0, Math.min(1, shade));
    return t < 0.5 ? mix(stops[0], stops[1], t * 2) : mix(stops[1], stops[2], (t - 0.5) * 2);
  }

  /* Top-down half width: blunt head, shoulders, then a stalk wide enough to stay joined to the tail. */
  function halfWidth(s) {
    if (s < 0.11) return 0.086 * Math.pow(Math.sin((s / 0.11) * Math.PI / 2), 0.55);
    if (s < 0.3) return 0.086 + 0.018 * smoothstep(0.11, 0.3, s);
    return 0.036 + 0.068 * (1 - smoothstep(0.3, BODY_END, s));
  }

  /* Butterfly tail fans out from the stalk; the trailing edge is notched. */
  function tailHalfWidth(s) {
    return 0.03 + 0.175 * Math.pow(smoothstep(0.62, 1, s), 0.7);
  }

  function inFin(s, a, rootS, reach, finWidth, angle) {
    const rootA = halfWidth(rootS) * 0.82;
    const du = s - rootS;
    const da = a - rootA;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const along = du * cosA + da * sinA - reach;
    const perp = -du * sinA + da * cosA;
    return (along / reach) * (along / reach) + (perp / finWidth) * (perp / finWidth) <= 1;
  }

  function buildSpine(item) {
    const L = item.length;
    const swim = Math.max(0.55, Math.min(1.45, item.speed / 40));
    for (let n = 0; n < NODES; n++) {
      const s = n / (NODES - 1);
      const a = Math.max(0, n - 1);
      const b = Math.min(NODES - 1, n + 1);
      let tx = item.nodes[a * 2] - item.nodes[b * 2];
      let ty = item.nodes[a * 2 + 1] - item.nodes[b * 2 + 1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const trail = 1 + 0.22 * smoothstep(0.68, 1, s);
      const amp = L * 0.042 * (0.06 + 0.94 * Math.pow(s, 1.85)) * swim * trail;
      const off = amp * Math.sin(item.phase - s * 4.6);
      item.spine[n * 2] = item.nodes[n * 2] - ty * off;
      item.spine[n * 2 + 1] = item.nodes[n * 2 + 1] + tx * off;
    }
    item.arc[0] = 0;
    for (let n = 1; n < NODES; n++) {
      item.arc[n] = item.arc[n - 1] + Math.hypot(
        item.spine[n * 2] - item.spine[(n - 1) * 2],
        item.spine[n * 2 + 1] - item.spine[(n - 1) * 2 + 1]
      );
    }
    item.arcTotal = item.arc[NODES - 1] || 1;
  }

  function project(item, px, py) {
    let best = Infinity;
    let seg = 0;
    let u = 0;
    let raw = 0;
    let sx = 1;
    let sy = 0;
    for (let n = 0; n < NODES - 1; n++) {
      const ax = item.spine[n * 2];
      const ay = item.spine[n * 2 + 1];
      const dx = item.spine[(n + 1) * 2] - ax;
      const dy = item.spine[(n + 1) * 2 + 1] - ay;
      const len2 = dx * dx + dy * dy || 1;
      const r = ((px - ax) * dx + (py - ay) * dy) / len2;
      const c = Math.max(0, Math.min(1, r));
      const qx = px - ax - dx * c;
      const qy = py - ay - dy * c;
      const d2 = qx * qx + qy * qy;
      if (d2 < best) {
        best = d2;
        seg = n;
        u = c;
        raw = r;
        sx = dx;
        sy = dy;
      }
    }
    const len = Math.hypot(sx, sy) || 1;
    const dist = Math.sqrt(best);
    const sign = sx * (py - item.spine[seg * 2 + 1]) - sy * (px - item.spine[seg * 2]) >= 0 ? 1 : -1;
    hit.s = (item.arc[seg] + u * len) / item.arcTotal;
    hit.dist = dist;
    hit.v = dist * sign;
    hit.tx = sx / len;
    hit.ty = sy / len;
    hit.sign = sign;
    hit.past = seg === NODES - 2 && raw > 1 ? (raw - 1) * len : 0;
    hit.ahead = seg === 0 && raw < 0 ? -raw * len : 0;
    hit.lateral = Math.abs(sx * (py - item.spine[seg * 2 + 1]) - sy * (px - item.spine[seg * 2])) / len;
    return hit;
  }

  function inPatch(item, s, vn) {
    const marks = item.patches;
    for (let i = 0; i < marks.length; i++) {
      const p = marks[i];
      const ds = (s - p.s) / p.rs;
      const dv = (vn - p.v) / p.rv;
      if (ds * ds + dv * dv < 1) return true;
    }
    return false;
  }

  function classify(item, px, py) {
    const sample = project(item, px, py);
    const L = item.length;
    const s = sample.s;
    const a = sample.dist / L;
    const vn = sample.v / L;
    if (sample.ahead > 0) {
      if (sample.ahead < L * 0.045 && Math.abs(sample.lateral / L - (0.04 + sample.ahead / L * 0.7)) < 0.014) {
        return { kind: 'barbel', shade: 0.45, s: 0 };
      }
      return null;
    }
    const w = halfWidth(s);
    if (s <= BODY_END && a <= w) {
      const across = a / (w || 1);
      if (s > 0.055 && s < 0.098 && across > 0.48 && across < 0.84) {
        return { kind: 'eye', shade: 0.1, s, across };
      }
      const nx = -sample.ty * sample.sign;
      const ny = sample.tx * sample.sign;
      const facing = (nx * -0.6 + ny * -0.8) * across;
      let shade = 0.2 + 0.62 * Math.sqrt(Math.max(0, 1 - across * across)) + 0.2 * facing;
      if (s > 0.14 && s < 0.58 && across < 0.28) shade += 0.08 * (1 - across / 0.28);
      if (s < 0.04) shade = Math.max(shade, 0.78);
      const edge = across > 0.9 || s > BODY_END - 0.02;
      return {
        kind: !edge && inPatch(item, s, vn) ? 'patch' : 'body',
        shade: Math.max(0.12, Math.min(1, shade)),
        s,
        across
      };
    }
    if (s > 0.64 && sample.past <= 0) {
      const tw = tailHalfWidth(s);
      if (a <= tw && s <= 0.82 + 0.18 * (a / (tw || 1))) {
        return { kind: 'fin', shade: 0.5 + 0.28 * (1 - a / (tw || 1)), s };
      }
    }
    const flare = 1 + 0.18 * Math.sin(item.finPhase);
    const side = sample.sign;
    if (
      inFin(s, a, 0.17, 0.125 * flare, 0.034, 1.02 + side * 0.05) ||
      inFin(s, a, 0.43, 0.062, 0.018, 0.86)
    ) {
      return { kind: 'fin', shade: 0.4, s };
    }
    return null;
  }

  function fishBounds(item) {
    let minX = item.spine[0];
    let maxX = item.spine[0];
    let minY = item.spine[1];
    let maxY = item.spine[1];
    for (let s = 1; s < NODES; s++) {
      minX = Math.min(minX, item.spine[s * 2]);
      maxX = Math.max(maxX, item.spine[s * 2]);
      minY = Math.min(minY, item.spine[s * 2 + 1]);
      maxY = Math.max(maxY, item.spine[s * 2 + 1]);
    }
    const pad = item.length * 0.34;
    return {
      minC: Math.max(0, Math.floor((minX - pad) / cellW)),
      maxC: Math.min(cols - 1, Math.ceil((maxX + pad) / cellW)),
      minR: Math.max(0, Math.floor((minY - pad) / cellH)),
      maxR: Math.min(rows - 1, Math.ceil((maxY + pad) / cellH))
    };
  }

  function paintCell(c, r, rgb, alpha, glyph, ink, inkAlpha) {
    const x = c * cellW;
    const y = r * cellH;
    if (alpha > 0.02) {
      ctx.fillStyle = 'rgba(' + rgb.map(v => Math.round(v)).join(',') + ',' + alpha + ')';
      ctx.fillRect(x + 0.35, y + 0.35, cellW - 0.7, cellH - 0.7);
    }
    if (glyph) {
      ctx.fillStyle = 'rgba(' + ink.join(',') + ',' + inkAlpha + ')';
      ctx.fillText(glyph, x + cellW * 0.5, y + cellH * 0.52);
    }
  }

  function paintFish(item, pal) {
    buildSpine(item);
    const box = fishBounds(item);
    for (let r = box.minR; r <= box.maxR; r++) {
      for (let c = box.minC; c <= box.maxC; c++) {
        const x = c * cellW;
        const y = r * cellH;
        let found = classify(item, x + cellW * 0.5, y + cellH * 0.5);
        let hits = found ? 1 : 0;
        if (!found || (found.kind !== 'fin' && found.across > 0.72)) {
          for (let q = 0; q < SUB.length; q += 2) {
            const extra = classify(item, x + SUB[q] * cellW, y + SUB[q + 1] * cellH);
            if (!extra) continue;
            if (!found) found = extra;
            hits++;
          }
        } else {
          hits = 5;
        }
        if (!found || hits === 0) continue;
        const coverage = Math.min(1, hits / 5);
        if (found.kind === 'eye') {
          paintCell(c, r, pal.eye, 0.95, 'o', pal.light ? pal.skin[2] : pal.desk, 0.9);
          continue;
        }
        if (found.kind === 'barbel') {
          paintCell(c, r, pal.fin, 0.35, '-', pal.ink, 0.55);
          continue;
        }
        if (found.kind === 'fin') {
          const rgb = mix(pal.fin, pal.skin[1], 0.35 + found.shade * 0.25);
          paintCell(c, r, rgb, 0.62 * coverage, coverage >= 0.5 ? '.' : '', pal.ink, 0.32 * coverage);
          continue;
        }
        const stops = found.kind === 'patch' ? pal.patch : pal.skin;
        const rgb = tone(stops, found.shade);
        const gi = Math.max(0, Math.min(SKIN_RAMP.length - 1, Math.round((1 - found.shade) * (SKIN_RAMP.length - 1) + ((c * 3 + r) % 3) - 1)));
        const solid = coverage >= 0.6;
        const glyph = solid ? SKIN_RAMP[gi] : (coverage > 0.35 ? '.' : '');
        const inkAlpha = (found.kind === 'patch' ? 0.5 : 0.28) * coverage;
        paintCell(c, r, rgb, solid ? 0.96 : 0.42 * coverage, glyph, pal.ink, inkAlpha);
      }
    }
  }

  function paint(staticFrame) {
    const pal = colors();
    ctx.fillStyle = 'rgb(' + pal.desk.join(',') + ')';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '600 ' + Math.max(8, cellH - 2) + 'px ui-monospace,Consolas,monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const parallax = staticFrame ? 0 : scrollY * 0.08;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cellW + cellW * 0.5;
        const py = r * cellH + cellH * 0.5;
        const ripple = Math.abs(rippleA[idx(c, r)]);
        if (ripple > 6) {
          const alpha = Math.min(0.85, 0.28 + ripple / 140);
          ctx.fillStyle = 'rgba(' + pal.ripple.join(',') + ',' + alpha + ')';
          ctx.fillText(ripple > 36 ? 'O' : ripple > 16 ? 'o' : '~', px, py);
          continue;
        }
        const wave = Math.sin(c * 0.27 + time * 0.4 + parallax * 0.012) + Math.cos(r * 0.21 - time * 0.26);
        if (wave > 1.52) {
          ctx.fillStyle = 'rgba(' + pal.water.join(',') + ',' + (wave > 1.74 ? 0.28 : 0.14) + ')';
          ctx.fillText(wave > 1.78 ? '~' : '·', px, py);
        }
      }
    }

    fish.forEach(item => paintFish(item, pal));
  }

  function scaleFish(sx, sy) {
    fish.forEach(item => {
      item.x *= sx;
      item.y *= sy;
      item.goalX *= sx;
      item.goalY *= sy;
      for (let s = 0; s < NODES; s++) {
        item.nodes[s * 2] *= sx;
        item.nodes[s * 2 + 1] *= sy;
        item.spine[s * 2] *= sx;
        item.spine[s * 2 + 1] *= sy;
      }
    });
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    const nextW = Math.max(1, Math.floor(rect.width));
    const nextH = Math.max(1, Math.floor(rect.height));
    if (nextW < 40 || nextH < 40) return;
    const prevW = width;
    const prevH = height;
    width = nextW;
    height = nextH;
    const grid = gridSize();
    const same = grid.cw === cellW && grid.ch === cellH && fish.length && canvas.width === Math.floor(width * Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2));
    if (same && prevW === nextW && prevH === nextH) return;
    dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2);
    cellW = grid.cw;
    cellH = grid.ch;
    cols = Math.max(8, Math.ceil(width / cellW));
    rows = Math.max(8, Math.ceil(height / cellH));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    allocRipple();
    const countChanged = fish.length !== fishCount();
    const jumped = prevH > 0 && (Math.abs(nextH - prevH) > prevH * 0.2 || Math.abs(nextW - prevW) > prevW * 0.2);
    if (!fish.length || countChanged || jumped || !prevW) seedFish();
    else scaleFish(width / prevW, height / prevH);
    dropRipple(width * 0.48, height * 0.42, 150);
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
    scatterFrom(point.x, point.y, 250, 0.75);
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
  window.addEventListener('load', resize);
  if ('ResizeObserver' in window) {
    const heroWatch = new ResizeObserver(() => resize());
    heroWatch.observe(hero);
  }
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
