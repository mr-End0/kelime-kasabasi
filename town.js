'use strict';
// Yürünebilen kasaba: 52x36 kare, her kare 16 piksel
const Town = (() => {
  const T = 16, W = 52, H = 36, A = Art;
  const PLACES = { // kapı karesi, çizim konumu (sol, alt)
    arena: {n: 'Arena', d: [26, 9], x: 26 * T + 8 - 59, y: 9 * T}, school: {n: 'Okul', s: 'Sınıfım', d: [12, 10], x: 12 * T + 8 - 52, y: 10 * T},
    library: {n: 'Kütüphane', s: 'Kelimeler', d: [40, 10], x: 40 * T + 8 - 42, y: 10 * T}, home: {n: 'Evim', s: 'İlerlemem', d: [9, 20], x: 9 * T + 8 - 32, y: 20 * T},
    shop: {n: 'Dükkân', s: 'Süsler', d: [16, 26], x: 16 * T + 8 - 44, y: 26 * T}, arcade: {n: 'Oyun Salonu', d: [37, 20], x: 37 * T + 8 - 40, y: 20 * T},
    tower: {n: 'Seviye Kulesi', d: [44, 20], x: 44 * T + 8 - 25, y: 20 * T}, ship: {n: 'Yolculuk', s: '8 ada', d: [31, 31], x: 32 * T + 6, y: 34 * T},
    board: {n: 'Günün görevi', d: [21, 21], x: 21 * T + 8 - 19, y: 21 * T - 2}
  };
  const PATHS = [[25, 9, 3, 21], [9, 15, 36, 2], [11, 10, 3, 6], [39, 10, 3, 6], [8, 16, 3, 5], [36, 16, 3, 5], [43, 16, 3, 5], [22, 13, 9, 7], [15, 26, 11, 2], [20, 19, 3, 3], [25, 27, 8, 2]];
  const DOCK = [30, 29, 3, 4];
  const sea = (x, y) => y >= 30 + ((x >> 2) % 3 === 1 ? 1 : 0) && !(x < 9) || y >= 33 || x >= 49 - ((y >> 2) % 3 === 2 ? 1 : 0);
  const inR = ([a, b, w, h], x, y) => x >= a && y >= b && x < a + w && y < b + h;
  const path = (x, y) => PATHS.some(r => inR(r, x, y)), dock = (x, y) => inR(DOCK, x, y);
  const block = Array.from({length: H}, () => new Uint8Array(W));
  const trees = [], bushes = [], lamps = [[24, 12], [31, 12], [21, 17], [32, 18], [15, 18], [34, 14], [18, 13], [24, 24], [41, 18], [29, 28]];
  (() => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (sea(x, y) && !dock(x, y)) block[y][x] = 1;
    for (const [id, p] of Object.entries(PLACES)) if (id !== 'ship') { const b = A.building(id), x0 = Math.floor((p.x + 4) / T), x1 = Math.floor((p.x + b.w - 5) / T), n = id === 'board' ? 1 : Math.min(4, Math.floor(b.h / T)); for (let y = p.d[1] - n; y < p.d[1]; y++) for (let x = x0; x <= x1; x++) block[y][x] = 2; }
    for (let y = 16; y < 18; y++) for (let x = 25; x < 28; x++) block[y][x] = 3;
    for (let y = 26; y < 31; y++) for (let x = 3; x < 5; x++) block[y][x] = 2;
    const r = A.rng(77), free = (x, y) => !block[y]?.[x] && !path(x, y) && !path(x - 1, y) && !path(x + 1, y) && !path(x, y + 1) && !sea(x, y + 1) && !sea(x + 1, y) && !dock(x, y);
    for (let i = 0; i < 420; i++) { const x = 1 + Math.floor(r() * (W - 4)), y = 2 + Math.floor(r() * (H - 5)), edge = x < 4 || y < 4 || x > 45; if (!free(x, y) || !edge && r() < .55) continue; if (trees.some(t => Math.abs(t[0] - x) < 2 && Math.abs(t[1] - y) < 2)) continue; if (Object.values(PLACES).some(p => Math.abs(p.d[0] - x) < 5 && y >= p.d[1] - 5 && y <= p.d[1] + 1)) continue; if (r() < .7) { trees.push([x, y, r() < .3 ? 1 : 0]); block[y][x] = 2; } else { bushes.push([x, y]); block[y][x] = 2; } }
    lamps.forEach(([x, y]) => { block[y][x] = 2; });
  })();
  let cv, g, labels, cb, season = 'yaz', night = false, running = false, scale = 3, ground, groundKey, raf, last = 0, t = 0, still = false;
  const me = {x: 26, y: 19, px: 26 * T, py: 19 * T, dir: 'd', path: [], f: 0, moving: false}, pet = {px: 25 * T, py: 19 * T, left: false, f: 0}, trail = [];
  const cam = {x: 0, y: 0, to: null}; let goal = null, keys = new Set(), flakes = [], click = null;
  const npcs = [{n: 'Nora', x: 29, y: 15, look: {skin: 1, hair: 3, shirt: 4, style: 1}}, {n: 'Bora', x: 14, y: 16, look: {skin: 0, hair: 0, shirt: 3, style: 0}}, {n: 'Lina', x: 40, y: 15, look: {skin: 3, hair: 0, shirt: 0, style: 3}}, {n: 'Can', x: 22, y: 27, look: {skin: 2, hair: 5, shirt: 2, style: 2}}].map(n => ({...n, hx: n.x, hy: n.y, px: n.x * T, py: n.y * T, dir: 'd', f: 0, wait: 2, ask: true}));

  function paintGround() {
    const key = season; if (groundKey === key) return; groundKey = key;
    const p = new A.P(W * T, H * T), S = A.SEASON[season], r = A.rng(9), [gd, gm, gl] = S.g, [pd, pm, pl] = S.path;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x * T, Y = y * T;
      if (sea(x, y)) { const deep = sea(x - 2, y) && sea(x, y - 2) && sea(x - 1, y - 1) && y > 31 || x > 50; p.r(X, Y, T, T, deep ? '#2f7fc4' : '#46a0dc'); if (r() < .4) p.r(X + r() * 9, Y + r() * 14, 5, 1, deep ? '#4a98d8' : '#7cc7f0'); continue; }
      const beach = [0, 1, 2].some(a => [-2, -1, 0, 1, 2].some(b => sea(x + b, y + a) || sea(x + a, y + b)));
      p.r(X, Y, T, T, beach ? '#f3dca4' : gm);
      if (beach) { for (let i = 0; i < 4; i++) p.r(X + r() * 15, Y + r() * 15, 1, 1, '#d8b878'); if (season === 'kis') for (let i = 0; i < 3; i++) p.r(X + r() * 12, Y + r() * 14, 4, 1, '#fff'); continue; }
      if ((x * 3 + y * 5) % 7 < 3) for (let i = 0; i < 6; i++) p.r(X + r() * 14, Y + r() * 14, 2, 1, gl);
      for (let i = 0; i < 3; i++) { const a = X + 1 + Math.floor(r() * 12), b = Y + 2 + Math.floor(r() * 12); p.r(a, b, 1, 2, gd).r(a + 2, b, 1, 2, gd).r(a + 1, b + 1, 1, 2, gd); }
      if (r() < .16 && !path(x, y)) { const a = X + 3 + Math.floor(r() * 9), b = Y + 3 + Math.floor(r() * 9), c = season === 'kis' ? '#bcd6ee' : ['#ffffff', '#ffd84a', '#ef5a86', '#8453c4'][Math.floor(r() * 4)]; p.r(a, b - 1, 1, 3, c).r(a - 1, b, 3, 1, c).r(a, b, 1, 1, '#f2a71b'); }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x * T, Y = y * T;
      if (dock(x, y)) { p.r(X, Y, T, T, '#b8804a'); for (let i = 0; i < 4; i++) p.r(X, Y + i * 4, T, 1, '#8a5a3a').r(X, Y + i * 4 + 1, T, 1, '#d99a5a'); if (x === DOCK[0]) p.r(X, Y, 2, T, '#6b3a1c'); if (x === DOCK[0] + 2) p.r(X + 14, Y, 2, T, '#6b3a1c'); if (y === DOCK[1] + 3) p.r(X, Y + 14, T, 6, '#6b3a1c'); continue; }
      if (sea(x, y)) { if (!sea(x, y - 1) && !dock(x, y - 1)) p.r(X, Y, T, 2, '#ffffff').r(X, Y + 3, T, 1, '#a8dcf5'); if (!sea(x - 1, y) && !dock(x - 1, y)) p.r(X, Y, 2, T, '#ffffff').r(X + 3, Y, 1, T, '#a8dcf5'); continue; }
      if (!path(x, y)) continue;
      const plaza = inR(PATHS[7], x, y); p.r(X, Y, T, T, plaza ? '#cfc9de' : pm);
      if (plaza) { p.r(X, Y, T, 1, '#a8a2bd').r(X, Y + 8, T, 1, '#a8a2bd').r(X + (y % 2 ? 4 : 0), Y, 1, 8, '#a8a2bd').r(X + (y % 2 ? 12 : 8), Y + 8, 1, 8, '#a8a2bd').r(X + 1, Y + 1, 6, 1, '#efecf8'); if (season === 'kis' && (x + y) % 3 === 0) p.r(X + 4, Y + 5, 8, 3, '#ffffff').r(X + 6, Y + 4, 5, 1, '#fff'); }
      else for (let i = 0; i < 4; i++) p.r(X + 1 + r() * 13, Y + 1 + r() * 13, 2, 1, i % 2 ? pd : pl);
      const n = !path(x, y - 1), s = !path(x, y + 1), w = !path(x - 1, y), e = !path(x + 1, y), c = plaza ? '#8f8aa8' : pd;
      if (n) p.r(X, Y, T, 1, c); if (s) p.r(X, Y + 15, T, 1, c); if (w) p.r(X, Y, 1, T, c); if (e) p.r(X + 15, Y, 1, T, c);
      for (const [a, b, cx, cy] of [[n, w, 0, 0], [n, e, 13, 0], [s, w, 0, 13], [s, e, 13, 13]]) if (a && b) p.r(X + cx, Y + cy, 3, 3, gm).r(X + (cx ? 12 : 3), Y + (cy ? 13 : 0), 1, 3, c).r(X + cx, Y + (cy ? 12 : 3), 3, 1, c);
    }
    ground = p.c;
  }
  const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !block[y][x];
  function route(tx, ty) {
    if (!ok(tx, ty)) { let best, bd = 1e9; for (let y = Math.max(0, ty - 4); y < Math.min(H, ty + 5); y++) for (let x = Math.max(0, tx - 4); x < Math.min(W, tx + 5); x++) if (ok(x, y)) { const d = (x - tx) ** 2 + (y - ty) ** 2; if (d < bd) { bd = d; best = [x, y]; } } if (!best) return []; [tx, ty] = best; }
    const from = new Int32Array(W * H).fill(-1), s = me.y * W + me.x, q = [s]; from[s] = s;
    for (let i = 0; i < q.length; i++) { const c = q[i], x = c % W, y = (c - x) / W; if (x === tx && y === ty) break; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (y + b) * W + x + a; if (ok(x + a, y + b) && from[k] < 0) { from[k] = c; q.push(k); } } }
    let c = ty * W + tx; if (from[c] < 0) return []; const out = [];
    while (c !== s) { out.unshift([c % W, Math.floor(c / W)]); c = from[c]; }
    return out;
  }
  function go(id) { const p = PLACES[id]; if (!p) return; if (still) { [me.x, me.y] = p.d; me.px = me.x * T; me.py = me.y * T; cb.enter(id); return; } goal = {id}; me.path = route(...p.d); cam.to = null; if (!me.path.length && me.x === p.d[0] && me.y === p.d[1]) arrive(); }
  function arrive() { const q = goal; goal = null; if (!q) return; if (q.id) { me.dir = 'u'; cb.enter(q.id); } else if (q.npc) { const n = q.npc; me.dir = Math.abs(n.px - me.px) > Math.abs(n.py - me.py) ? (n.px > me.px ? 'r' : 'l') : n.py > me.py ? 'd' : 'u'; n.dir = {r: 'l', l: 'r', u: 'd', d: 'u'}[me.dir]; n.wait = 6; cb.talk(n); } }
  const KEY = {ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r'}, DIR = {u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0]};
  function update(dt) {
    const sp = 92 * dt; let tx = me.x * T, ty = me.y * T;
    const dx = tx - me.px, dy = ty - me.py;
    if (dx || dy) { me.moving = true; me.px += Math.sign(dx) * Math.min(Math.abs(dx), sp); me.py += Math.sign(dy) * Math.min(Math.abs(dy), sp); trail.push([me.px, me.py]); }
    else {
      const k = [...keys].pop();
      if (k) { me.path = []; goal = null; cam.to = null; me.dir = k; const [a, b] = DIR[k]; if (ok(me.x + a, me.y + b)) { me.x += a; me.y += b; } else if (k === 'u') { const hit = Object.entries(PLACES).find(([, p]) => p.d[0] === me.x && p.d[1] === me.y); if (hit) { keys.clear(); cb.enter(hit[0]); } me.moving = false; } else me.moving = false; }
      else if (me.path.length) { const [x, y] = me.path.shift(); me.dir = x > me.x ? 'r' : x < me.x ? 'l' : y > me.y ? 'd' : 'u'; me.x = x; me.y = y; }
      else { me.moving = false; if (goal) arrive(); }
    }
    me.f = me.moving ? 1 + Math.floor(t * 7) % 2 : 0;
    if (me.moving) { while (trail.length && Math.abs(trail[0][0] - me.px) + Math.abs(trail[0][1] - me.py) > 22) { const [x, y] = trail.shift(); if (Math.abs(x - pet.px) > .2) pet.left = x < pet.px; pet.px = x; pet.py = y; } pet.f = Math.floor(t * 8) % 2; }
    else { // Durunca yanına oturur
      trail.length = 0; const side = pet.px > me.px + 1 ? 1 : -1, gx = me.px + side * 17 - pet.px, gy = me.py + 2 - pet.py, d = Math.hypot(gx, gy); if (d > 1) { const k = Math.min(1, 80 * dt / d); pet.px += gx * k; pet.py += gy * k; pet.left = gx < 0; pet.f = Math.floor(t * 8) % 2; } else { pet.f = 0; pet.left = side > 0; }
    }
    for (const n of npcs) {
      const ax = n.x * T - n.px, ay = n.y * T - n.py, s = 26 * dt;
      if (ax || ay) { n.px += Math.sign(ax) * Math.min(Math.abs(ax), s); n.py += Math.sign(ay) * Math.min(Math.abs(ay), s); n.f = 1 + Math.floor(t * 5) % 2; }
      else { n.f = 0; if ((n.wait -= dt) < 0) { n.wait = 1 + Math.random() * 3; const k = 'udlr'[Math.floor(Math.random() * 4)], [a, b] = DIR[k], x = n.x + a, y = n.y + b; if (ok(x, y) && path(x, y) && Math.abs(x - n.hx) < 4 && Math.abs(y - n.hy) < 3 && !(x === me.x && y === me.y)) { n.dir = k; n.x = x; n.y = y; } } }
    }
  }
  function draw() {
    const vw = cv.width, vh = cv.height, insetT = 34 / scale * 1.6, insetB = 74 / scale;
    const fx = cam.to ? cam.to[0] : me.px + 8, fy = cam.to ? cam.to[1] : me.py + 4;
    const cx = Math.max(-8, Math.min(W * T - vw + 8, fx - vw / 2)), cy = Math.max(-insetT, Math.min(H * T - vh + insetB, fy - (vh + insetT - insetB) / 2));
    const k = still ? 1 : .12; cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k;
    const ox = Math.round(cam.x), oy = Math.round(cam.y);
    g.fillStyle = '#2f7fc4'; g.fillRect(0, 0, vw, vh); g.drawImage(ground, -ox, -oy);
    if (oy < 0) { g.fillStyle = A.SEASON[season].g[0]; g.fillRect(-ox, 0, W * T, -oy); }
    g.fillStyle = '#ffffff'; for (let i = 0; i < 26; i++) { const x = (i * 53 % 40 + 9) * T + Math.sin(t + i) * 4 - ox, y = (31.6 + i * 7 % 5) * T - oy, w = 3 + Math.sin(t * 1.5 + i * 2) * 3; if (w > 1 && !(x + ox > 29 * T && x + ox < 33.5 * T)) g.fillRect(Math.round(x), Math.round(y), Math.round(w), 1); }
    const list = [], snow = season === 'kis';
    for (const [id, p] of Object.entries(PLACES)) { let b = A.building(id); if (snow && id !== 'ship') b = A.snowy(id, b); const bob = id === 'ship' && !still ? Math.round(Math.sin(t * 1.4) * 1.5) : 0; list.push([p.y - (id === 'ship' ? 0 : 2), b, p.x, p.y - b.h + 3 + bob]); }
    let lh = A.building('light'); if (snow) lh = A.snowy('light', lh); list.push([31 * T, lh, 3 * T - 4, 31 * T - lh.h]);
    for (const [x, y, v] of trees) list.push([y * T + 15, A.tree(season, v), x * T - 9, y * T - 28]);
    for (const [x, y] of bushes) list.push([y * T + 14, A.bush(season), x * T - 2, y * T + 1]);
    for (const [x, y] of lamps) list.push([y * T + 15, A.lamp(), x * T + 2, y * T - 16]);
    list.push([18 * T - 4, A.fountain(still ? 0 : Math.floor(t * 5) % 4), 26 * T + 8 - 25, 18 * T - 42 + 4]);
    list.push([me.py + 14, A.hero(cb.look(), me.dir, me.f), me.px - 1, me.py - 9, 1], [pet.py + 13.5, A.petSmall(cb.pet(), pet.f, pet.left), pet.px - 1, pet.py + 1, 1]);
    for (const n of npcs) list.push([n.py + 14, A.hero(n.look, n.dir, n.f), n.px - 1, n.py - 9, 1, n]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, s, x, y, sh, n] of list) { const X = Math.round(x) - ox, Y = Math.round(y) - oy; if (X > vw || Y > vh || X + s.w < 0 || Y + s.h < 0) continue; if (sh) { g.fillStyle = 'rgba(34,28,58,.25)'; g.fillRect(X + 3, Y + s.h - 2, s.w - 6, 2); } g.drawImage(s.c, X, Y); if (n?.ask) { const b = Math.round(Math.sin(t * 4)); g.fillStyle = A.INK; g.fillRect(X + 5, Y - 12 + b, 8, 11); g.fillStyle = '#ffd84a'; g.fillRect(X + 6, Y - 11 + b, 6, 9); g.fillStyle = '#c43030'; g.fillRect(X + 8, Y - 10 + b, 2, 4); g.fillRect(X + 8, Y - 5 + b, 2, 2); } }
    // baca dumanı
    if (!still) for (let i = 0; i < 4; i++) { const q = (t * .35 + i / 4) % 1; g.globalAlpha = .5 * (1 - q); g.fillStyle = '#fff'; const r = 2 + Math.round(q * 4); g.fillRect(Math.round(PLACES.home.x + 48 + Math.sin(q * 6) * 3 - ox), Math.round(PLACES.home.y - 56 - q * 26 - oy), r, r); } g.globalAlpha = 1;
    if (night) {
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#5a5fa8'; g.fillRect(0, 0, vw, vh); g.globalCompositeOperation = 'lighter';
      const glow = (x, y, r, c = '255,150,50') => { x = Math.round(x - ox); y = Math.round(y - oy); if (x < -r || y < -r || x > vw + r || y > vh + r) return; for (const [m, a] of [[1, .1], [.66, .12], [.33, .18]]) { g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.arc(x, y, r * m, 0, 7); g.fill(); } };
      for (const [id, p] of [...Object.entries(PLACES), ['light', {x: 3 * T - 4, y: 31 * T - 3}]]) { const b = A.building(id); for (const [x, y, w, h] of b.glow || []) { g.fillStyle = 'rgba(255,190,90,.75)'; g.fillRect(p.x + x - ox, p.y - b.h + 3 + y - oy, w, h); } if (b.glow?.length) glow(p.x + b.w / 2, p.y - 8, 34); }
      for (const [x, y] of lamps) glow(x * T + 8, y * T - 10, 36); glow(me.px + 8, me.py + 4, 26, '120,120,160');
      const la = t * .5; g.fillStyle = 'rgba(255,230,140,.13)'; g.beginPath(); const lx = 3 * T + 15 - ox, ly = 31 * T - 76 - oy; g.moveTo(lx, ly); g.lineTo(lx + Math.cos(la) * 260, ly + Math.sin(la) * 140 - 22); g.lineTo(lx + Math.cos(la) * 260, ly + Math.sin(la) * 140 + 22); g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    if (!still) { const n = season === 'yaz' ? 14 : 60; while (flakes.length < n) flakes.push([Math.random() * vw, Math.random() * vh, .4 + Math.random()]); flakes.length = n;
      for (const f of flakes) { if (season === 'yaz') { f[0] += Math.sin(t * 2 + f[2] * 9) * .5; f[1] += Math.cos(t * 1.6 + f[2] * 7) * .4; g.fillStyle = night ? (Math.sin(t * 3 + f[2] * 20) > 0 ? '#e8ff7a' : 'rgba(0,0,0,0)') : f[2] > .9 ? '#ffd84a' : '#fff'; g.fillRect(Math.round(f[0]), Math.round(f[1]), night ? 1 : 2, night ? 1 : 1 + Math.floor(t * 8 + f[2] * 5) % 2); }
        else { f[1] += f[2] * (snow ? .5 : .35); f[0] += Math.sin(t + f[2] * 10) * .3; g.fillStyle = snow ? '#fff' : A.SEASON[season].tree[f[2] > .9 ? 1 : 2]; g.fillRect(Math.round(f[0]), Math.round(f[1]), f[2] > 1 ? 2 : 1, snow ? (f[2] > 1 ? 2 : 1) : 1 + (f[2] > 1 ? 1 : 0)); }
        if (f[1] > vh) { f[1] = -2; f[0] = Math.random() * vw; } if (f[0] < -4) f[0] = vw; if (f[0] > vw + 4) f[0] = 0; } }
    if (click && (click[2] -= .04) > 0) { const s = Math.round(click[2] * 6); g.strokeStyle = '#fff'; g.strokeRect(click[0] - ox - s + .5, click[1] - oy - s + .5, s * 2, s * 2); }
    const dpr = devicePixelRatio || 1;
    for (const el of labels.children) { const p = PLACES[el.dataset.place], b = A.building(el.dataset.place), x = (p.x + b.w / 2 - ox) * scale / dpr, y = (p.y - b.h - 4 - oy) * scale / dpr; const lw = (el._w ||= el.offsetWidth) / 2 + 6, sx = x > -b.w * scale / dpr / 2 && x < innerWidth + b.w * scale / dpr / 2 ? Math.max(lw, Math.min(innerWidth - lw, x)) : x; el.style.transform = `translate(${Math.round(sx)}px,${Math.round(y)}px) translate(-50%,-100%)`; el.style.opacity = sx < -40 || y < 96 || sx > innerWidth + 40 || y > innerHeight - 40 ? 0 : 1; el.style.pointerEvents = el.style.opacity === '0' ? 'none' : ''; }
  }
  function loop(now) { if (!running) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; t += dt; update(dt); draw(); raf = requestAnimationFrame(loop); }
  function size() { const dpr = devicePixelRatio || 1, w = cv.clientWidth * dpr, h = cv.clientHeight * dpr; if (!w || !h) return; scale = Math.max(1, Math.round(Math.min(w / (17 * T), h / (15 * T)))); scale = Math.max(scale, Math.round(2 * dpr)); cv.width = Math.ceil(w / scale); cv.height = Math.ceil(h / scale); g.imageSmoothingEnabled = false; cam.x = me.px - cv.width / 2; cam.y = me.py - cv.height / 2; flakes = []; if (ground) draw(); }
  function init(canvas, box, handlers) {
    cv = canvas; g = cv.getContext('2d'); labels = box; cb = handlers;
    box.innerHTML = Object.entries(PLACES).map(([id, p]) => `<button data-place="${id}"><b>${p.n}</b></button>`).join('');
    box.addEventListener('click', e => { const id = e.target.closest('[data-place]')?.dataset.place; if (id) go(id); });
    new ResizeObserver(size).observe(cv);
    cv.addEventListener('pointerdown', e => {
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * cv.width + Math.round(cam.x), y = (e.clientY - r.top) / r.height * cv.height + Math.round(cam.y); cam.to = null;
      const n = npcs.find(n => Math.abs(n.px + 8 - x) < 14 && y > n.py - 22 && y < n.py + 18);
      if (n) { goal = {npc: n}; n.wait = 9; const near = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([a, b]) => [n.x + a, n.y + b]).filter(([a, b]) => ok(a, b)).sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.y) - Math.hypot(b[0] - me.x, b[1] - me.y))[0]; me.path = near ? route(...near) : []; return; }
      if (Math.abs(pet.px + 8 - x) < 11 && Math.abs(pet.py + 6 - y) < 12) { cb.petTap(); return; }
      const b = Object.entries(PLACES).find(([id, p]) => { const s = A.building(id); return x > p.x && x < p.x + s.w && y > p.y - s.h && y < p.y + 2; });
      if (b) return go(b[0]);
      goal = null; click = [x, y, 1]; me.path = route(Math.floor(x / T), Math.floor(y / T));
    });
    addEventListener('keydown', e => { if (!running || e.target.closest?.('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEY[e.key]; if (k) { keys.delete(k); keys.add(k); e.preventDefault(); } });
    addEventListener('keyup', e => keys.delete(KEY[e.key])); addEventListener('blur', () => keys.clear());
  }
  function run(on) { if (on === running) return; running = on; keys.clear(); if (on) { last = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf); }
  function setup(o) { ({season = season, night = night, still = still} = o); paintGround(); if (cv.width) draw(); }
  return {init, run, setup, go, npcs, look: id => { const p = PLACES[id]; cam.to = p ? [p.d[0] * T + 8, p.d[1] * T - 24] : null; if (!running && ground) { const s = still; still = true; draw(); still = s; } }, PLACES};
})();
