/* Canvas functions adapted from the supplied christmas-backdrops-v3.html. */
window.MuseCueChristmas = (() => {
const TAU = Math.PI * 2;
const PALETTES = {
  eve:     { name: '平安夜',   bg: '#0B1230', snow: '#F4F8FF', red: '#FF4D5E', green: '#3DDC84', gold: '#FFD166', ice: '#8EC5FF', tree: '#4F7BFF' },
  classic: { name: '红绿经典', bg: '#0F3B2E', snow: '#FFFFFF', red: '#E63946', green: '#7BDCA0', gold: '#FFD166', ice: '#CDEBFF', tree: '#7BE0A5' },
  warm:    { name: '暖红',     bg: '#6E0E1C', snow: '#FFF5F5', red: '#FF7A7A', green: '#8DE0A0', gold: '#FFD98A', ice: '#FFE3E3', tree: '#FFD58A' },
  frost:   { name: '冰蓝',     bg: '#081826', snow: '#F2FBFF', red: '#FF6B81', green: '#5EE6B0', gold: '#FFE08A', ice: '#7FD6FF', tree: '#6FD6FF' },
};

// ---------- 工具 ----------
const mod = (x, m) => ((x % m) + m) % m;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const easeOutCubic = (s) => 1 - Math.pow(1 - s, 3);
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function ih(a, b, c) {
  let x = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
const toRgb = (c) => {
  if (c.startsWith('rgb')) return c.slice(c.indexOf('(') + 1, c.indexOf(')')).split(',').map((v) => parseFloat(v));
  const n = parseInt(c.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a, b, k) => { const x = toRgb(a), y = toRgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], k))).join(',')})`; };
const rgba = (c, a) => { const x = toRgb(c); return `rgba(${Math.round(x[0])},${Math.round(x[1])},${Math.round(x[2])},${a})`; };

let W = 1920, H = 1080;
const U = () => Math.min(W, H) / 100;
const seedParam = new URLSearchParams(location.search).get('seed');
const RUN = seedParam !== null ? (parseInt(seedParam, 10) >>> 0) : ((Math.random() * 4294967295) >>> 0);
const mixSeed = (a, b, c) => (Math.imul(RUN ^ a, 0x9E3779B1) ^ Math.imul(b + 1, 0x85EBCA6B) ^ Math.imul(c + 7, 0xC2B2AE35)) >>> 0;

// ---------- 夜空底:柔和的中心亮光 + 顶部暗角 + 极淡的星星 ----------
function paintBg(ctx, t, P) {
  const u = U();
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
  let g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.7);
  g.addColorStop(0, rgba(P.ice, 0.10)); g.addColorStop(1, rgba(P.ice, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  g = ctx.createLinearGradient(0, 0, 0, H * 0.45);
  g.addColorStop(0, 'rgba(0,0,0,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const n = Math.round(((W / u) * (H / u)) / 420);
  for (let i = 0; i < n; i++) {
    const x = ih(i, 11, 1) * W, y = ih(i, 11, 2) * H;
    const a = 0.12 + 0.30 * (0.5 + 0.5 * Math.sin(t * (0.6 + ih(i, 11, 3) * 1.8) + ih(i, 11, 4) * TAU));
    ctx.fillStyle = rgba(P.snow, a);
    ctx.beginPath(); ctx.arc(x, y, (0.1 + ih(i, 11, 5) * 0.14) * u, 0, TAU); ctx.fill();
  }
}

// ============================================================
// ① 雪夜圣诞树
// ============================================================
function star5(ctx, x, y, Ro, Ri, rot) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = rot - Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? Ri : Ro;
    k ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
// 一棵点阵圣诞树:6 层圆锥,每层若干圈小灯绕着锥面缓缓旋转(只画朝向观众的半圈),层底有白色发光环带,顶上一颗星
function drawTree(ctx, t, P, o) {
  const u = U(), sc = o.h / (78 * u), dim = o.dim;
  const wBase = 0.27 * o.h, yApex = o.baseY - o.h;
  const bnd = [0, 0.17, 0.33, 0.49, 0.65, 0.82, 1.0];
  const tiers = []; let prevRx = 0;
  for (let i = 0; i < 6; i++) {
    const rxBot = wBase * bnd[i + 1] * 1.04, rxTop = i === 0 ? 0.04 * wBase : prevRx * 0.72;
    tiers.push({ yTop: yApex + bnd[i] * o.h, yBot: yApex + bnd[i + 1] * o.h, rxTop, rxBot }); prevRx = rxBot;
  }
  const bodyCol = mix(P.bg, P.tree, 0.10), spacing = 2.0 * u * sc, seed = o.idx * 1000;
  let g = ctx.createRadialGradient(o.cx, o.baseY - o.h * 0.4, 0, o.cx, o.baseY - o.h * 0.4, o.h * 0.75);   // 树的外晕
  g.addColorStop(0, rgba(P.tree, 0.16 * dim)); g.addColorStop(1, rgba(P.tree, 0));
  ctx.fillStyle = g; ctx.fillRect(o.cx - o.h, yApex - 0.1 * o.h, 2 * o.h, 1.2 * o.h);

  for (let i = 5; i >= 0; i--) {                                  // 从下往上画:上一层的裙边盖住下一层的顶部
    const T = tiers[i], ryB = T.rxBot * 0.15;
    ctx.fillStyle = bodyCol;                                       // 深色锥体,让灯点更显眼
    ctx.beginPath(); ctx.moveTo(o.cx - T.rxTop, T.yTop); ctx.lineTo(o.cx + T.rxTop, T.yTop); ctx.lineTo(o.cx + T.rxBot, T.yBot);
    ctx.ellipse(o.cx, T.yBot, T.rxBot, ryB, 0, 0, Math.PI, false); ctx.closePath(); ctx.fill();
    const m = Math.max(2, Math.round((T.yBot - T.yTop) / spacing));
    for (let j = 0; j < m; j++) {
      const f = (j + 0.5) / m, yr = lerp(T.yTop, T.yBot, f), rx = lerp(T.rxTop, T.rxBot, f), ry = rx * 0.15;
      const N = Math.max(8, Math.round((TAU * rx) / (spacing * 1.05)));
      const rowG = i * 10 + j;
      for (let k = 0; k < N; k++) {
        const phi = (TAU * k) / N + (j % 2) * (Math.PI / N) + t * o.spin;
        const sn = Math.sin(phi);
        if (sn <= 0.02) continue;                                  // 只画前半圈
        const h1 = ih(seed + i * 100 + j, k, 7);
        const tw = 0.5 + 0.5 * Math.sin(t * (1.1 + 2.4 * h1) + h1 * TAU);                    // 各自闪烁
        const chase = Math.pow(0.5 + 0.5 * Math.sin(rowG * 0.42 - t * 2.6), 5) * 0.7;       // 一道亮光自下而上爬
        const lvl = clamp(0.35 + 0.4 * tw + chase);
        const base = h1 < 0.08 ? P.gold : h1 > 0.93 ? P.red : P.tree;                       // 少量金/红点缀灯
        const col = mix(base, '#FFFFFF', clamp(0.5 * chase + 0.2 * tw));
        ctx.fillStyle = rgba(col, (0.5 + 0.5 * lvl) * dim);
        ctx.beginPath(); ctx.arc(o.cx + rx * Math.cos(phi), yr + ry * sn, 0.42 * u * sc * (0.55 + 0.45 * sn) * (0.8 + 0.5 * lvl), 0, TAU); ctx.fill();
      }
    }
    // 层底的白色发光环带
    const shim = 0.75 + 0.25 * Math.sin(t * 1.7 + i * 1.3);
    ctx.lineCap = 'round';
    for (const [lw, al] of [[0.9 * u * sc, 0.22], [0.32 * u * sc, 0.95]]) {
      ctx.strokeStyle = rgba(P.snow, al * shim * dim); ctx.lineWidth = Math.max(0.6, lw);
      ctx.beginPath(); ctx.ellipse(o.cx, T.yBot, T.rxBot, ryB, 0, 0, Math.PI, false); ctx.stroke();
    }
  }
  // 顶星:呼吸的光晕 + 缓慢旋转的光芒
  const sx = o.cx, sy = yApex - 1.3 * u * sc, pulse = 0.8 + 0.2 * Math.sin(t * 2.2 + o.idx);
  g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 8 * u * sc);
  g.addColorStop(0, rgba(P.snow, 0.55 * pulse * dim)); g.addColorStop(1, rgba(P.snow, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 8 * u * sc, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(P.snow, 0.5 * pulse * dim); ctx.lineWidth = Math.max(0.5, 0.18 * u * sc);
  for (let k = 0; k < 4; k++) {
    const a = t * 0.25 + (k * Math.PI) / 4 + o.idx; ctx.beginPath();
    ctx.moveTo(sx - Math.cos(a) * 4.6 * u * sc, sy - Math.sin(a) * 4.6 * u * sc); ctx.lineTo(sx + Math.cos(a) * 4.6 * u * sc, sy + Math.sin(a) * 4.6 * u * sc); ctx.stroke();
  }
  ctx.fillStyle = rgba(P.snow, dim); star5(ctx, sx, sy, 2.5 * u * sc, 1.05 * u * sc, 0); ctx.fill();
}
function drawForest(ctx, t, P) {
  const asp = W / H, hero = Math.min(0.80 * H, 1.4 * W), baseY = 0.97 * H;
  const trees = [
    { cx: 0.92 * W, h: Math.min(0.42 * H, 0.9 * W), dim: 0.55, spin: 0.30, idx: 3 },
    { cx: 0.34 * W, h: Math.min(0.34 * H, 0.7 * W), dim: 0.50, spin: -0.35, idx: 2 },
    { cx: 0.18 * W, h: Math.min(0.52 * H, 1.0 * W), dim: 0.68, spin: 0.40, idx: 1 },
    { cx: (asp > 1 ? 0.66 : 0.55) * W, h: hero, dim: 1, spin: -0.22, idx: 0 },
  ];
  trees.forEach((o) => drawTree(ctx, t, P, { ...o, baseY }));
  const g = ctx.createRadialGradient(W * 0.6, baseY, 0, W * 0.6, baseY, W * 0.5);   // 地面反光
  g.addColorStop(0, rgba(P.tree, 0.14)); g.addColorStop(1, rgba(P.tree, 0));
  ctx.save(); ctx.translate(0, baseY); ctx.scale(1, 0.12); ctx.translate(0, -baseY);
  ctx.fillStyle = g; ctx.fillRect(0, baseY - W * 0.5, W, W); ctx.restore();
}
function flakePath(ctx, r, detail) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
    ctx.moveTo(0, 0); ctx.lineTo(c * r, s * r);
    if (detail) for (const [f, l] of [[0.5, 0.38], [0.75, 0.26]]) {
      const bx = c * r * f, by = s * r * f;
      for (const sg of [-1, 1]) { const ba = a + (sg * Math.PI) / 3; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ba) * r * l, by + Math.sin(ba) * r * l); }
    }
  }
}
function drawSnow(ctx, t, P) {
  const u = U(), A = (W / u) * (H / u), m = 12 * u, span = H + 2 * m;
  const windInt = 1.6 * (1 - Math.cos(0.31 * t)) / 0.31 + 1.1 * (Math.cos(1.2) - Math.cos(0.13 * t + 1.2)) / 0.13;
  const layers = [
    { n: Math.round(A / 130),  r: [0.16, 0.30], v: [2.0, 3.2], df: 0.35, a: 0.50, kind: 0 },
    { n: Math.round(A / 650),  r: [1.0, 1.7],   v: [3.8, 5.6], df: 0.70, a: 0.80, kind: 1 },
    { n: Math.round(A / 1700), r: [2.6, 4.4],   v: [6.5, 9.5], df: 1.00, a: 0.95, kind: 2 },
    { n: Math.round(A / 3200), r: [6, 11],      v: [4.5, 6.5], df: 0.85, a: 0.07, kind: 3 },
  ];
  ctx.lineCap = 'round';
  const layer = (li) => {
    const L = layers[li];
    for (let i = 0; i < L.n; i++) {
      const r0 = rng(mixSeed(100 + li, i, 0));
      const v = lerp(L.v[0], L.v[1], r0()) * u, p = r0() + (v * t) / span;
      const lap = Math.floor(p), fr = p - lap;
      const r1 = rng(mixSeed(100 + li, i, lap + 1));
      const lane = r1(), rr = lerp(L.r[0], L.r[1], r1()) * u, ph = r1() * TAU;
      const amp = lerp(0.6, 2.2, r1()) * u * (L.kind >= 1 ? 1 : 0.4), sw = lerp(0.7, 1.8, r1());
      const spin = (r1() < 0.5 ? -1 : 1) * lerp(0.2, 1.0, r1()), tint = r1() < 0.18;
      const y = fr * span - m;
      const x = mod(lane * (W + 2 * m) + windInt * u * L.df + Math.sin(sw * t + ph) * amp, W + 2 * m) - m;
      const col = tint ? mix(P.snow, P.ice, 0.5) : P.snow, tw = 0.75 + 0.25 * Math.sin(2.3 * t + ph);
      if (L.kind === 0) { ctx.fillStyle = rgba(col, L.a * tw); ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill(); }
      else if (L.kind === 3) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
        g.addColorStop(0, rgba(col, L.a)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
      } else {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ph + spin * t * 0.5);
        ctx.strokeStyle = rgba(col, L.a * tw); ctx.lineWidth = Math.max(0.5, rr * (L.kind === 2 ? 0.085 : 0.15));
        flakePath(ctx, rr, L.kind === 2); ctx.stroke();
        if (L.kind === 2) { ctx.fillStyle = rgba(col, L.a * tw * 0.8); ctx.beginPath(); ctx.arc(0, 0, rr * 0.09, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    }
  };
  layer(0); layer(1);          // 远处的雪在树后
  drawForest(ctx, t, P);       // 圣诞树
  layer(2); layer(3);          // 近处的大雪花和光斑从树前飘过
}

// ============================================================
// ② 流光灯串:闪烁节奏取自《Jingle Bells》
// ============================================================
let BPM = 120;
// 节奏谱 [起拍, 时值(拍), 音高→灯色]   音高 E=红(0) F/G=金(1) C=绿(2) D=冰(3)
// 第一句取自副歌 "Jin-gle bells, jin-gle bells, jin-gle all the way";第二句是"雪橇铃"般的近似节奏
const JB = [
  [0, 1, 0], [1, 1, 0], [2, 2, 0],                 // Jin-gle bells
  [4, 1, 0], [5, 1, 0], [6, 2, 0],                 // jin-gle bells
  [8, 1, 0], [9, 1, 1], [10, 1.5, 2], [11.5, 0.5, 3], [12, 4, 0],   // jin-gle all the way(红→金→绿→冰→红,长音保持)
  [16, 1, 1], [17, 1, 1], [18, 1.5, 1], [19.5, 0.5, 1],             // 第二句
  [20, 1, 1], [21, 1, 0], [22, 1, 0], [23, 0.5, 0], [23.5, 0.5, 0],
  [24, 1, 0], [25, 1, 3], [26, 1, 3], [27, 1, 0],
  [28, 2, 3], [30, 2, 1],
];
const JB_LEN = 32;
function drawLights(ctx, t, P) {
  const u = U(), beat = 60 / BPM, tb = mod(t / beat, JB_LEN);
  const cols = [P.red, P.gold, P.green, P.ice];
  const notes = [];
  for (const [on, du, gp] of JB) { const age = mod(tb - on + JB_LEN, JB_LEN); if (age < du + 3) notes.push({ age, du, gp }); }
  const accent = 0.22 * Math.exp(-mod(tb, 4) / 0.5);                 // 每小节第一拍整串轻轻一亮
  const strands = [{ y: 0.10, s: 0.72, sag: 5.5 }, { y: 0.33, s: 0.88, sag: 7.5 }, { y: 0.57, s: 1.0, sag: 9 }, { y: 0.82, s: 1.14, sag: 10.5 }];
  const x0 = -2 * u, wl = W + 4 * u;
  strands.forEach((S, si) => {
    const baseY = S.y * H, sag = S.sag * u;
    const wireY = (xn) => baseY + sag * (1 - Math.pow(2 * xn - 1, 2)) + 0.9 * u * Math.sin(0.8 * t + si * 1.3 + xn * 3.1) * Math.sin(Math.PI * xn);
    ctx.strokeStyle = mix(P.bg, P.green, 0.38); ctx.lineWidth = 0.28 * u * S.s; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let j = 0; j <= 56; j++) { const xn = j / 56, x = x0 + xn * wl, y = wireY(xn); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    const nb = Math.max(8, Math.round(wl / (7.4 * u * S.s)));
    const bulbs = [];
    for (let k = 0; k < nb; k++) {
      const xn = (k + 0.5) / nb, x = x0 + xn * wl, y = wireY(xn), ci = (k + si) % 4;
      const delay = xn * 0.18 + si * 0.05;                            // 每一拍的亮光从左往右扫过去
      let v = 0.14 + 0.10 * (0.5 + 0.5 * Math.sin(t * 1.7 + k * 1.3 + si)) + accent;
      for (const N of notes) {
        const a = N.age - delay; if (a < 0) continue;
        const lvl = Math.min(1, a / 0.05) * (a < N.du ? lerp(1, 0.55, a / N.du) : 0.55 * Math.exp(-(a - N.du) / 0.25));   // 长音:亮着慢慢减弱
        v = Math.max(v, (N.gp === ci ? 1 : 0.2) * lvl);
      }
      bulbs.push({ x, y, b: clamp(v), col: cols[ci], sw: 0.14 * Math.sin(1.1 * t + k * 0.5 + si) });
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const B of bulbs) {
      const gr = (3.0 + 4.0 * B.b) * u * S.s, gy = B.y + 2.0 * u * S.s;
      const g = ctx.createRadialGradient(B.x, gy, 0, B.x, gy, gr);
      g.addColorStop(0, rgba(B.col, 0.6 * B.b)); g.addColorStop(1, rgba(B.col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(B.x, gy, gr, 0, TAU); ctx.fill();
    }
    ctx.restore();
    for (const B of bulbs) {
      const s = S.s * u * (1 + 0.1 * B.b);
      ctx.save(); ctx.translate(B.x, B.y); ctx.rotate(B.sw);
      ctx.fillStyle = mix(P.bg, P.snow, 0.30); ctx.beginPath(); ctx.rect(-0.35 * s, -0.1 * s, 0.7 * s, 0.95 * s); ctx.fill();
      ctx.fillStyle = mix(mix(P.bg, B.col, 0.25), B.col, B.b);
      ctx.beginPath(); ctx.ellipse(0, 1.95 * s, 0.85 * s, 1.2 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#FFFFFF', 0.6 * B.b); ctx.beginPath(); ctx.ellipse(-0.28 * s, 1.55 * s, 0.2 * s, 0.38 * s, 0.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
  });
}

// ============================================================
// ③ 漂浮圣诞
// ============================================================
const SKIN = '#F3C9A5', BROWN = '#9A6A47', DBROWN = '#5E3B26', TAN = '#D9B08A', BRICK = '#B5503C', ROOF = '#6B4A52', ORANGE = '#FF8A2B', COAL = '#2A2A33', ANTLER = '#C9A06A';
const circ = (ctx, x, y, r) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); };
function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// 约定:局部坐标以物件中心为原点,r 为基准半径;k 为远近明暗(与夜空底混合);face 为是否画脸/细节

function xHat(ctx, r, P, k, face, t, ph) {                          // 圣诞帽:红帽身(帽尖弯下来)+ 白毛边 + 晃动的绒球
  const sh = (c) => mix(P.bg, c, k);
  ctx.fillStyle = sh(P.red); ctx.beginPath();
  ctx.moveTo(-0.9 * r, 0.6 * r); ctx.quadraticCurveTo(-0.75 * r, -0.55 * r, 0.15 * r, -0.95 * r);
  ctx.quadraticCurveTo(0.75 * r, -1.05 * r, 1.0 * r, -0.5 * r); ctx.quadraticCurveTo(0.7 * r, -0.2 * r, 0.9 * r, 0.6 * r); ctx.closePath(); ctx.fill();
  if (face) {
    ctx.strokeStyle = rgba('#000000', 0.16 * k); ctx.lineWidth = 0.06 * r; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.3 * r, 0.45 * r); ctx.quadraticCurveTo(-0.25 * r, -0.1 * r, 0.1 * r, -0.6 * r); ctx.stroke();
  }
  ctx.fillStyle = sh(P.snow);
  ctx.beginPath(); rrect(ctx, -1.0 * r, 0.42 * r, 2.0 * r, 0.42 * r, 0.21 * r); ctx.fill();
  ctx.beginPath(); circ(ctx, 1.02 * r, -0.5 * r + Math.sin(t * 2.2 + ph) * 0.06 * r, 0.25 * r); ctx.fill();
}

function xChimney(ctx, r, P, k, face, t, ph) {                      // 烟囱屋顶:砖烟囱(积雪)+ 屋顶 + 屋顶积雪 + 亮灯的小窗 + 袅袅的烟
  const sh = (c) => mix(P.bg, c, k);
  ctx.fillStyle = sh(BRICK); ctx.fillRect(-0.78 * r, -0.9 * r, 0.44 * r, 1.0 * r);
  if (face) {
    ctx.strokeStyle = rgba('#000000', 0.22 * k); ctx.lineWidth = 0.04 * r; ctx.beginPath();
    for (let j = 0; j < 5; j++) { const y = -0.8 * r + j * 0.2 * r; ctx.moveTo(-0.78 * r, y); ctx.lineTo(-0.34 * r, y); }
    ctx.moveTo(-0.56 * r, -0.8 * r); ctx.lineTo(-0.56 * r, -0.6 * r); ctx.moveTo(-0.67 * r, -0.6 * r); ctx.lineTo(-0.67 * r, -0.4 * r); ctx.moveTo(-0.45 * r, -0.4 * r); ctx.lineTo(-0.45 * r, -0.2 * r); ctx.stroke();
  }
  ctx.fillStyle = sh(P.snow); ctx.beginPath(); rrect(ctx, -0.85 * r, -1.02 * r, 0.58 * r, 0.17 * r, 0.08 * r); ctx.fill();   // 烟囱帽上的雪
  ctx.fillStyle = sh(ROOF); ctx.beginPath(); ctx.moveTo(-1.2 * r, 0.6 * r); ctx.lineTo(0, -0.6 * r); ctx.lineTo(1.2 * r, 0.6 * r); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = sh(P.snow); ctx.lineWidth = 0.17 * r; ctx.lineJoin = 'round'; ctx.lineCap = 'round';                   // 屋顶积雪
  ctx.beginPath(); ctx.moveTo(-1.2 * r, 0.6 * r); ctx.lineTo(0, -0.6 * r); ctx.lineTo(1.2 * r, 0.6 * r); ctx.stroke();
  ctx.fillStyle = sh(DBROWN); ctx.fillRect(-1.3 * r, 0.58 * r, 2.6 * r, 0.12 * r);
  if (face) {                                                      // 窗里的灯轻轻闪动
    const fl = 0.8 + 0.2 * Math.sin(t * 5 + ph * 3);
    ctx.fillStyle = mix(P.bg, P.gold, k * fl); ctx.fillRect(0.3 * r, 0.05 * r, 0.34 * r, 0.3 * r);
    ctx.strokeStyle = rgba('#000000', 0.35 * k); ctx.lineWidth = 0.04 * r; ctx.beginPath();
    ctx.moveTo(0.47 * r, 0.05 * r); ctx.lineTo(0.47 * r, 0.35 * r); ctx.moveTo(0.3 * r, 0.2 * r); ctx.lineTo(0.64 * r, 0.2 * r); ctx.stroke();
  }
  for (let q = 0; q < 4; q++) {                                    // 烟:一团团往上飘、变大、变淡
    const sx = mod(t * 0.4 + q * 0.25 + ph, 1);
    const x = -0.55 * r + Math.sin(sx * 5 + q * 1.7 + ph) * 0.22 * r * sx + sx * 0.3 * r, y = -1.1 * r - sx * 1.8 * r;
    ctx.fillStyle = rgba(P.snow, 0.5 * (1 - sx) * smooth(0, 0.12, sx) * k);
    ctx.beginPath(); circ(ctx, x, y, (0.13 + 0.3 * sx) * r); ctx.fill();
  }
}

function xReindeer(ctx, r, P, k, face, t, ph) {                     // 驯鹿:鹿角 + 耳朵 + 脑袋 + 浅色口鼻 + 发光的红鼻子
  const sh = (c) => mix(P.bg, c, k);
  ctx.strokeStyle = sh(ANTLER); ctx.lineWidth = 0.13 * r; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sg * 0.35 * r, -0.55 * r); ctx.quadraticCurveTo(sg * 0.78 * r, -1.0 * r, sg * 0.66 * r, -1.65 * r);
    ctx.moveTo(sg * 0.63 * r, -1.0 * r); ctx.lineTo(sg * 1.08 * r, -1.12 * r);
    ctx.moveTo(sg * 0.70 * r, -1.35 * r); ctx.lineTo(sg * 1.12 * r, -1.62 * r);
    ctx.moveTo(sg * 0.66 * r, -1.62 * r); ctx.lineTo(sg * 0.42 * r, -1.9 * r);
    ctx.stroke();
  }
  ctx.fillStyle = sh(BROWN);
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sg * 0.8 * r, -0.38 * r, 0.26 * r, 0.14 * r, sg * 0.5, 0, TAU); ctx.fill(); }   // 耳朵
  ctx.beginPath(); ctx.ellipse(0, 0, 0.72 * r, 0.8 * r, 0, 0, TAU); ctx.fill();                                                          // 脑袋
  ctx.fillStyle = sh(TAN); ctx.beginPath(); ctx.ellipse(0, 0.32 * r, 0.46 * r, 0.38 * r, 0, 0, TAU); ctx.fill();                          // 口鼻
  if (face) {
    ctx.fillStyle = sh(COAL);
    for (const sg of [-1, 1]) { ctx.beginPath(); circ(ctx, sg * 0.28 * r, -0.12 * r, 0.085 * r); ctx.fill(); }
    ctx.fillStyle = rgba('#FFFFFF', 0.8 * k);
    for (const sg of [-1, 1]) { ctx.beginPath(); circ(ctx, sg * 0.28 * r + 0.03 * r, -0.15 * r, 0.03 * r); ctx.fill(); }
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.6 + ph);               // 红鼻子的光晕一明一暗
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0.26 * r, 0, 0, 0.26 * r, 1.1 * r);
    g.addColorStop(0, rgba(P.red, 0.6 * pulse * k)); g.addColorStop(1, rgba(P.red, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0.26 * r, 1.1 * r, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = sh(P.red); ctx.beginPath(); circ(ctx, 0, 0.26 * r, 0.17 * r); ctx.fill();
}

function xSnowman(ctx, r, P, k, face, t, ph) {                      // 雪人:三个雪球 + 树枝手臂 + 围巾(尾巴飘动)+ 礼帽 + 胡萝卜鼻子
  const sh = (c) => mix(P.bg, c, k);
  ctx.strokeStyle = sh(DBROWN); ctx.lineWidth = 0.09 * r; ctx.lineCap = 'round';                                  // 手臂
  const arm = Math.sin(t * 1.6 + ph) * 0.12 * r;
  ctx.beginPath(); ctx.moveTo(-0.5 * r, -0.2 * r); ctx.lineTo(-1.05 * r, -0.55 * r + arm); ctx.moveTo(-0.85 * r, -0.44 * r + arm * 0.8); ctx.lineTo(-1.0 * r, -0.28 * r + arm);
  ctx.moveTo(0.5 * r, -0.2 * r); ctx.lineTo(1.05 * r, -0.55 * r - arm); ctx.stroke();
  ctx.fillStyle = sh(P.snow); ctx.beginPath();
  circ(ctx, 0, 0.75 * r, 0.78 * r); circ(ctx, 0, -0.1 * r, 0.58 * r); circ(ctx, 0, -0.85 * r, 0.42 * r); ctx.fill();
  ctx.fillStyle = sh(P.red); ctx.beginPath(); rrect(ctx, -0.46 * r, -0.55 * r, 0.92 * r, 0.18 * r, 0.09 * r); ctx.fill();   // 围巾
  const wv = Math.sin(t * 2.4 + ph) * 0.07 * r;
  ctx.beginPath(); ctx.moveTo(0.18 * r, -0.4 * r); ctx.lineTo(0.38 * r, -0.4 * r); ctx.lineTo(0.5 * r + wv, 0.05 * r); ctx.lineTo(0.28 * r + wv, 0.08 * r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = sh(COAL);                                                                                       // 礼帽
  ctx.beginPath(); rrect(ctx, -0.27 * r, -1.62 * r, 0.54 * r, 0.5 * r, 0.04 * r); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -1.12 * r, 0.5 * r, 0.1 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = sh(P.red); ctx.fillRect(-0.27 * r, -1.28 * r, 0.54 * r, 0.1 * r);
  if (face) {
    ctx.fillStyle = sh(COAL); ctx.beginPath();
    circ(ctx, -0.14 * r, -0.92 * r, 0.045 * r); circ(ctx, 0.14 * r, -0.92 * r, 0.045 * r);
    for (let j = 0; j < 5; j++) { const a = Math.PI * (0.2 + j * 0.15); circ(ctx, Math.cos(a) * 0.17 * r, -0.76 * r + Math.sin(a) * 0.09 * r, 0.025 * r); }
    circ(ctx, 0, -0.28 * r, 0.05 * r); circ(ctx, 0, -0.02 * r, 0.05 * r); circ(ctx, 0, 0.24 * r, 0.05 * r); ctx.fill();
  }
  ctx.fillStyle = sh(ORANGE); ctx.beginPath(); ctx.moveTo(0, -0.85 * r); ctx.lineTo(0.34 * r, -0.8 * r); ctx.lineTo(0, -0.77 * r); ctx.closePath(); ctx.fill();   // 胡萝卜鼻子
}

function xElf(ctx, r, P, k, face, t, ph) {                          // 精灵:尖耳朵 + 圆脸 + 绿帽(帽尖挂着会晃的金铃铛)+ 锯齿领口
  const sh = (c) => mix(P.bg, c, k), green = mix(P.green, '#000000', 0.15);
  ctx.fillStyle = sh(SKIN);
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * 0.6 * r, -0.05 * r); ctx.lineTo(sg * 1.08 * r, -0.5 * r); ctx.lineTo(sg * 0.62 * r, 0.28 * r); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = sh(green);                                                                                        // 领口
  ctx.beginPath(); ctx.moveTo(-0.62 * r, 0.55 * r);
  for (let j = 0; j < 3; j++) { ctx.lineTo((-0.4 + j * 0.4) * r, 0.98 * r); ctx.lineTo((-0.2 + j * 0.4) * r, 0.62 * r); }
  ctx.lineTo(0.62 * r, 0.55 * r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = sh(SKIN); ctx.beginPath(); circ(ctx, 0, 0, 0.66 * r); ctx.fill();                                // 脸
  ctx.fillStyle = sh(green); ctx.beginPath();                                                                      // 帽子
  ctx.moveTo(-0.72 * r, -0.3 * r); ctx.quadraticCurveTo(-0.5 * r, -1.1 * r, 0.3 * r, -1.35 * r);
  ctx.quadraticCurveTo(0.9 * r, -1.4 * r, 1.15 * r, -0.8 * r); ctx.quadraticCurveTo(0.7 * r, -0.8 * r, 0.72 * r, -0.3 * r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = sh(P.red); ctx.beginPath(); rrect(ctx, -0.76 * r, -0.44 * r, 1.52 * r, 0.2 * r, 0.1 * r); ctx.fill();   // 帽沿
  const sw = Math.sin(t * 3 + ph) * 0.08 * r;
  ctx.fillStyle = sh(P.gold); ctx.beginPath(); circ(ctx, 1.15 * r + sw, -0.72 * r + Math.abs(sw) * 0.4, 0.15 * r); ctx.fill();   // 铃铛
  if (face) {
    ctx.fillStyle = sh(COAL); ctx.beginPath(); circ(ctx, -0.24 * r, -0.02 * r, 0.06 * r); circ(ctx, 0.24 * r, -0.02 * r, 0.06 * r); ctx.fill();
    ctx.fillStyle = rgba('#FF7A9A', 0.55 * k); ctx.beginPath(); circ(ctx, -0.4 * r, 0.18 * r, 0.1 * r); circ(ctx, 0.4 * r, 0.18 * r, 0.1 * r); ctx.fill();
    ctx.strokeStyle = sh(COAL); ctx.lineWidth = 0.05 * r; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0.12 * r, 0.22 * r, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  }
}

function xSparkle(ctx, r, P, k, face, t, ph) {                       // 金色的星星:闪烁
  const s = r * (0.75 + 0.25 * Math.sin(t * 3 + ph));
  ctx.fillStyle = mix(P.bg, P.gold, k); ctx.beginPath();
  ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s); ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s); ctx.fill();
}

const XMAS = [xHat, xChimney, xReindeer, xSnowman, xElf, xSparkle];
const XMAS_POOL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5];                  // 圣诞帽、烟囱屋顶、驯鹿、雪人、精灵各占两份,星星一份
function drawXmasFloat(ctx, t, P) {
  const u = U(), A = (W / u) * (H / u), n = clamp(Math.round(A / 1050), 10, 18);
  { // 很淡的慢雪,衬出圣诞氛围
    const span = H + 6 * u, cnt = Math.round(A / 260);
    for (let i = 0; i < cnt; i++) {
      const r0 = rng(mixSeed(700, i, 0)), v = lerp(1.6, 3.0, r0()) * u, p = r0() + (v * t) / span, fr = p - Math.floor(p);
      const x = mod(r0() * W + Math.sin(t * 0.6 + i) * 1.5 * u, W), y = fr * span - 3 * u;
      ctx.fillStyle = rgba(P.snow, 0.28); ctx.beginPath(); ctx.arc(x, y, (0.14 + r0() * 0.18) * u, 0, TAU); ctx.fill();
    }
  }
  const camX = (Math.cos(t * 0.43) * 8 + Math.sin(t * 0.171 + 1.1) * 5) * u;            // 互质的相机摆动
  const camY = (Math.sin(t * 0.37) * 4 + Math.cos(t * 0.113 + 0.6) * 3) * u;
  const slope = Math.tan(lerp(-0.2, 0.2, rng(mixSeed(1, 1, 1))()));
  const margin = 45 * u, pathLen = W + 2 * margin, K = [0.25, 0.55, 1];
  for (let layer = 0; layer < 3; layer++) {
    const depth = [0.3, 0.6, 1][layer], vel = [1.1, 2.4, 4.6][layer] * u;
    for (let i = layer; i < n; i += 3) {
      const r0 = rng(mixSeed(500, i, 0)), p = r0() + (vel * t) / pathLen, lap = Math.floor(p), fr = p - lap;
      const r1 = rng(mixSeed(500, i, lap + 1));                          // 飘完一轮,换一个新的物件
      const type = XMAS_POOL[Math.floor(r1() * XMAS_POOL.length)];
      const rr = lerp(4.5, 6.5, r1()) * (0.45 + depth * 1.2) * u, y0 = lerp(0.1, 0.9, r1()) * H, ph = r1() * TAU, ph2 = r1() * TAU;
      const bob = t * 1.05 + ph, xb = W + margin - fr * pathLen;
      const x = xb - camX * depth * 1.6 + Math.sin(bob) * 1.4 * u * depth;
      const y = y0 + (W / 2 - xb) * slope - camY * depth * 1.6 + Math.cos(bob) * 2.4 * u * depth;
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.2 * Math.sin(t * 1.05 + ph2));
      XMAS[type](ctx, rr * (type === 5 ? 0.7 : 0.85), P, K[layer], layer >= 1, t, ph);
      ctx.restore();
    }
  }
}

// ---------- 运行器 ----------
const EFFECTS = [
  { name: '雪夜圣诞树', fn: drawSnow,   pal: 'eve' },
  { name: '流光灯串',   fn: drawLights, pal: 'classic' },
  { name: '漂浮圣诞',   fn: drawXmasFloat, pal: 'eve' },
];

function create(canvas, effect, palette) {
  const ctx = canvas.getContext('2d');
  const P = PALETTES[palette] || PALETTES.eve;
  let ratio = 1;
  return {
    resize(width, height, pixelRatio) {
      W = Math.max(1, width); H = Math.max(1, height);
      ratio = Math.min(pixelRatio || 1, 2);
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
    },
    draw(t) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      paintBg(ctx, t, P);
      ctx.save(); EFFECTS[effect].fn(ctx, t, P); ctx.restore();
    },
    background: P.bg, accent: P.gold, title: P.snow
  };
}
return { create, effects: EFFECTS.map(item => item.name), palettes: Object.keys(PALETTES) };
})();
