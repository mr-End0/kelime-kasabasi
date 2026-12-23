'use strict';
// Bütün piksel çizimler burada kodla üretilir. Hazır görsel dosyası yoktur.
const Art = (() => {
  const INK = '#221c3a';
  class P {
    constructor(w, h) { this.w = w; this.h = h; this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.g = this.c.getContext('2d', {willReadFrequently: true}); }
    r(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
    p(c, ...pts) { this.g.fillStyle = c; for (let i = 0; i < pts.length; i += 2) this.g.fillRect(pts[i], pts[i + 1], 1, 1); return this; }
    e(cx, cy, rx, ry, c) { // c renk ya da [koyu, orta, açık]
      const tri = Array.isArray(c);
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry;
        if (a * a + b * b > 1) continue;
        const d = (a + .3) ** 2 + (b + .4) ** 2;
        this.g.fillStyle = tri ? (d > 1.05 ? c[0] : d < .16 ? c[2] : c[1]) : c;
        this.g.fillRect(x, y, 1, 1);
      }
      return this;
    }
    l(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); this.g.fillStyle = c;
      for (let i = 0; i <= n; i++) this.g.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
      return this;
    }
    t(pts, c) { // çokgen
      const ys = pts.map(p => p[1]); this.g.fillStyle = c;
      for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
        const xs = [];
        pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], Y = y + .5; if ((a[1] <= Y) !== (b[1] <= Y)) xs.push(a[0] + (Y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); });
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) { const x = Math.round(xs[i]); this.g.fillRect(x, y, Math.max(1, Math.round(xs[i + 1]) - x), 1); }
      }
      return this;
    }
    s(x, y, rows, map) { rows.forEach((row, j) => [...row].forEach((ch, i) => { if (map[ch]) this.r(x + i, y + j, 1, 1, map[ch]); })); return this; }
    d(img, x, y) { this.g.drawImage(img.c || img, Math.round(x), Math.round(y)); return this; }
    o(c = INK, diag = false) { // dış çizgi
      const d = this.g.getImageData(0, 0, this.w, this.h).data, A = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && d[(y * this.w + x) * 4 + 3] > 120;
      this.g.fillStyle = c;
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!A(x, y) &&
        (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1) || diag && (A(x - 1, y - 1) || A(x + 1, y + 1) || A(x + 1, y - 1) || A(x - 1, y + 1)))) this.g.fillRect(x, y, 1, 1);
      return this;
    }
    m() { const q = new P(this.w, this.h); q.g.translate(this.w, 0); q.g.scale(-1, 1); q.g.drawImage(this.c, 0, 0); return q; } // ayna
  }
  const memo = new Map();
  const once = (key, w, h, fn) => { if (!memo.has(key)) { const p = new P(w, h); memo.set(key, fn(p) || p); } return memo.get(key); };
  const rng = seed => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const FUR = ['#c9c4e2', '#f3f0fb', '#ffffff'];

  /* ---------- Süsler ---------- */
  const star = (p, x, y, c, b) => p.r(x, y - 2, 1, 5, c).r(x - 2, y, 5, 1, c).p(b, x, y);
  const heart = (p, x, y, c, b) => p.r(x, y, 2, 1, c).r(x + 3, y, 2, 1, c).r(x, y + 1, 5, 2, c).r(x + 1, y + 3, 3, 1, c).r(x + 2, y + 4, 1, 1, c).p(b, x + 1, y + 1);
  const wearDraw = { // [arka, ön]
    bow: [, (p, a, b) => p.t([[24, 9], [14, 3], [14, 14]], a).t([[24, 9], [34, 3], [34, 14]], a).r(15, 6, 3, 3, b).r(30, 6, 3, 3, b).r(22, 6, 5, 6, b).r(23, 7, 3, 4, a)],
    mushroom: [, (p, a, b) => p.e(24, 10, 15, 9, a).r(8, 10, 32, 9, 'rgba(0,0,0,0)').r(17, 10, 14, 3, b).e(18, 5, 2.5, 2, b).e(28, 4, 3, 2, b).e(34, 8, 2, 1.5, b).e(12, 9, 2, 1.5, b)],
    headphones: [, (p, a, b) => { for (let i = 0; i <= 40; i++) { const t = Math.PI * (1 + i / 40); p.r(24 + Math.cos(t) * 17, 20 + Math.sin(t) * 16, 2, 3, a); } p.r(4, 18, 6, 11, a).r(39, 18, 6, 11, a).r(5, 20, 3, 6, b).r(41, 20, 3, 6, b); }],
    beanie: [, (p, a, b) => p.e(24, 12, 14, 10, a).r(10, 11, 28, 4, b).r(13, 12, 1, 2, a).r(18, 12, 1, 2, a).r(23, 12, 1, 2, a).r(28, 12, 1, 2, a).r(33, 12, 1, 2, a).e(24, 2, 3.5, 3, b)],
    crown: [, (p, a, b) => p.t([[13, 12], [12, 1], [18, 7], [24, -1], [30, 7], [36, 1], [35, 12]], b).r(13, 10, 23, 3, a).r(23, 10, 3, 2, '#e4483b').r(17, 10, 2, 2, '#46b7e0').r(30, 10, 2, 2, '#46b7e0').r(24, 2, 1, 4, '#fff')],
    halo: [, (p, a, b) => { for (let i = 0; i < 60; i++) { const t = i / 60 * 6.283; p.r(24 + Math.cos(t) * 12, 4 + Math.sin(t) * 3, 2, 1, i % 6 ? b : '#fff'); } star(p, 10, 6, a, '#fff'); star(p, 40, 3, a, '#fff'); }],
    wizard: [, (p, a, b) => p.t([[12, 13], [22, -3], [29, -3], [36, 13]], a).e(24, 13, 17, 3, a).r(14, 10, 21, 2, b).p(b, 22, 4, 27, 6, 19, 8).r(24, 5, 1, 3, b).r(23, 6, 3, 1, b)],
    pirate: [, (p, a, b) => p.t([[7, 11], [16, 2], [33, 2], [42, 11], [36, 13], [12, 13]], a).r(9, 11, 31, 1, b).e(24, 6, 3, 2.5, '#fff').r(22, 9, 5, 1, '#fff').p(INK, 23, 6, 25, 6)],
    chef: [, (p, a, b) => p.e(17, 5, 6, 5, b).e(31, 5, 6, 5, b).e(24, 4, 7, 5, b).r(14, 7, 21, 6, b).r(14, 11, 21, 2, a)],
    flower: [, (p, a, b) => [[14, 9], [24, 6], [34, 9]].forEach(([x, y], i) => { const c = i === 1 ? b : a; p.e(x, y - 2, 2, 2, c).e(x, y + 3, 2, 2, c).e(x - 3, y, 2, 2, c).e(x + 3, y, 2, 2, c).r(x - 1, y - 1, 2, 2, '#ffd34d'); })],
    round: [, (p, a, b) => { for (const x of [16, 32]) { p.g.globalAlpha = .45; p.e(x, 23.5, 5, 5, b); p.g.globalAlpha = 1; for (let i = 0; i < 40; i++) p.r(x + Math.cos(i / 6.36) * 5.4 - .5, 23 + Math.sin(i / 6.36) * 5.4, 1, 1, a); } p.r(21, 22, 6, 1, a); }],
    square: [, (p, a, b) => { for (const x of [10, 27]) { p.g.globalAlpha = .5; p.r(x, 19, 11, 9, b); p.g.globalAlpha = 1; p.r(x, 19, 11, 1, a).r(x, 27, 11, 1, a).r(x, 19, 1, 9, a).r(x + 10, 19, 1, 9, a); } p.r(21, 22, 6, 1, a); }],
    hearts: [, (p, a, b) => { for (const x of [11, 28]) p.r(x + 1, 19, 3, 1, a).r(x + 6, 19, 3, 1, a).r(x, 20, 10, 4, a).r(x + 1, 24, 8, 1, a).r(x + 2, 25, 6, 1, a).r(x + 4, 26, 2, 1, a).r(x + 2, 21, 2, 2, b); p.r(21, 21, 7, 1, a); }],
    visor: [, (p, a, b) => p.r(8, 19, 33, 8, a).r(10, 21, 29, 4, b).r(12, 21, 8, 1, '#fff').r(24, 21, 3, 1, '#fff')],
    stars: [, (p, a, b) => { for (const x of [16, 32]) p.t([[x, 16], [x + 2, 21], [x + 7, 22], [x + 3, 25], [x + 4, 30], [x, 27], [x - 4, 30], [x - 3, 25], [x - 7, 22], [x - 2, 21]], a).r(x - 1, 21, 2, 3, b); p.r(20, 22, 8, 1, a); }],
    scarf: [, (p, a, b) => { p.r(12, 34, 25, 5, a).r(29, 38, 6, 11, a); for (const x of [15, 21, 27, 33]) p.r(x, 34, 2, 5, b); p.r(29, 41, 6, 2, b).r(29, 45, 6, 2, b); }],
    bowtie: [, (p, a, b) => p.t([[24, 38], [16, 34], [16, 42]], a).t([[25, 38], [33, 34], [33, 42]], a).r(22, 36, 5, 4, b)],
    pendant: [, (p, a, b) => p.r(14, 35, 21, 1, a).r(16, 36, 17, 1, a).t([[24, 37], [28, 41], [24, 46], [20, 41]], a).r(23, 39, 2, 3, b)],
    pearls: [, (p, a, b) => { for (let i = 0; i < 8; i++) p.e(13.5 + i * 3.1, 36 + Math.sin(i / 7 * 3.14) * 3, 1.7, 1.7, i % 2 ? b : a); }],
    medal: [, (p, a, b) => p.t([[17, 35], [21, 35], [26, 42], [23, 43]], a).t([[32, 35], [28, 35], [23, 42], [26, 43]], a).e(24.5, 44, 4.5, 4.5, b).r(24, 42, 1, 4, a).r(23, 43, 3, 1, a)],
    cape: [(p, a, b) => p.t([[14, 34], [35, 34], [43, 51], [5, 51]], a).t([[11, 43], [14, 36], [10, 51], [6, 51]], b).t([[37, 43], [34, 36], [38, 51], [42, 51]], b), (p, a, b) => p.r(13, 34, 23, 3, a).e(24.5, 36, 2.5, 2.5, b)],
    wings: [(p, a, b) => { for (const s of [-1, 1]) { const X = x => 24 + s * x; p.t([[X(8), 38], [X(23), 22], [X(23), 34], [X(18), 44], [X(9), 46]], a).t([[X(9), 38], [X(20), 27], [X(20), 33], [X(13), 42]], b); } }],
    pack: [(p, a, b) => p.r(6, 34, 36, 16, a).r(8, 36, 5, 10, b).r(35, 36, 5, 10, b), (p, a) => p.r(15, 37, 3, 11, a).r(31, 37, 3, 11, a)],
    jacket: [, (p, a, b) => p.t([[14, 37], [21, 37], [19, 51], [12, 51]], a).t([[35, 37], [28, 37], [30, 51], [37, 51]], a).r(15, 36, 5, 2, b).r(29, 36, 5, 2, b).p(b, 18, 43, 18, 47, 30, 43, 30, 47)],
    fxstar: [(p, a, b) => { [[4, 9], [44, 14], [3, 33], [45, 36], [8, 48]].forEach(([x, y], i) => star(p, x, y, i % 2 ? a : b, '#fff')); }],
    fxpetal: [(p, a, b) => { [[4, 8], [43, 6], [2, 25], [45, 24], [5, 42], [42, 44]].forEach(([x, y], i) => p.r(x, y, 3, 2, i % 2 ? a : b).r(x + 1, y + 2, 2, 1, a)); }],
    fxbubble: [(p, a, b) => { [[5, 9, 3], [43, 13, 4], [3, 30, 2], [45, 32, 3], [6, 45, 3]].forEach(([x, y, r]) => { p.e(x, y, r, r, a).e(x, y, r - 1, r - 1, b).p('#fff', x - 1, y - 1); }); }],
    fxaurora: [(p, a, b) => { p.g.globalAlpha = .75; for (let i = 0; i < 48; i++) { const h = 14 + Math.sin(i / 5) * 6; p.r(i, 4 + Math.sin(i / 7) * 4, 1, h, i % 3 ? a : b).r(i, 26 + Math.sin(i / 6) * 4, 1, h, i % 4 ? b : a); } p.g.globalAlpha = 1; }],
    fxfire: [(p, a, b) => { for (const x of [3, 10, 38, 45]) p.t([[x - 4, 50], [x - 3, 36], [x, 27], [x + 3, 36], [x + 4, 50]], a).t([[x - 2, 50], [x, 38], [x + 2, 50]], b); }],
    fxheart: [(p, a, b) => { [[1, 6], [42, 3], [0, 28], [43, 24], [3, 44]].forEach(([x, y]) => heart(p, x, y, a, b)); }]
  };
  const SLOT = {head: 'Şapka', face: 'Gözlük', neck: 'Boyun', back: 'Sırt', fx: 'Efekt'};
  // id|ad|yer|biçim|renk1|renk2|nadirlik
  const ITEMS = `sunbow|Güneş Fiyongu|head|bow|#f39a2d|#ffe28a|baslangic
readers|Okuma Gözlüğü|face|round|#4b3f72|#cfe8ff|baslangic
scarf1|Sınıf Atkısı|neck|scarf|#d8432f|#ffd27a|baslangic
sky|Bulut Pelerini|back|cape|#3f7fd1|#bfe3ff|baslangic
daisy|Papatya Tacı|head|flower|#ffffff|#ffc2d8|baslangic
tie|Şık Papyon|neck|bowtie|#c03a5b|#ff9fb4|baslangic
bubbles|Yağmur Baloncukları|fx|fxbubble|#5b9bd8|#c9efff|baslangic
beanie1|Kutup Beresi|head|beanie|#2f6fb0|#d9f1ff|baslangic
mush|Mantar Gezgin|head|mushroom|#d93b3b|#fff1dc|destansi
phones|Lavanta Kulaklık|head|headphones|#7a5cc4|#dccbff|destansi
chef|Aşçı Başı|head|chef|#e2dfec|#ffffff|destansi
pirate|Kaptan Şapkası|head|pirate|#2a2440|#f2c14e|destansi
honey|Bal Camları|face|square|#a8551b|#ffd873|destansi
love|Kalp Gözlük|face|hearts|#d93b78|#ffc0da|destansi
pearl|İnci Dizisi|neck|pearls|#d9d2e8|#ffffff|destansi
aqua|Akuamarin Kolye|neck|pendant|#1f8fa8|#8ff0ee|destansi
moss|Orman Pelerini|back|cape|#2f8a4e|#b7e07a|destansi
bag|Kâşif Çantası|back|pack|#9a5b2e|#e0a35c|destansi
rainj|Yağmur Ceketi|back|jacket|#eab12c|#fff0a8|destansi
leaves|Güz Yaprakları|fx|fxpetal|#d0662a|#ffc266|destansi
hearts|Kalp Yağmuru|fx|fxheart|#ef5a86|#ffd3e0|destansi
scarf2|Kış Atkısı|neck|scarf|#1f7a8c|#e8fbff|destansi
crown|Güneş Tacı|head|crown|#d08b12|#ffd84a|efsanevi
wizard|Büyücü Külahı|head|wizard|#4336a0|#ffd84a|efsanevi
storm|Fırtına Vizörü|face|visor|#1f2f63|#5ff0f0|efsanevi
starry|Yıldız Gözlük|face|stars|#f2a71b|#fff3b0|efsanevi
gold|Şampiyon Madalyası|neck|medal|#c43030|#ffcf3f|efsanevi
moon|Ay Pelerini|back|cape|#3b2f7d|#c5b4fb|efsanevi
captain|Kaptan Ceketi|back|jacket|#1c4a7a|#f6cc55|efsanevi
north|Kuzey Işıkları|fx|fxaurora|#4fe0b0|#9f8bff|efsanevi
stars|Yıldız Haritası|fx|fxstar|#ffd84a|#8fd8ff|efsanevi
galaxy|Galaksi Halesi|head|halo|#8b6dff|#f0ccff|ozel
prism|Prizma Vizörü|face|visor|#56288f|#ff8fe0|ozel
eclipse|Tutulma Madalyası|neck|medal|#2a1d4d|#c79bff|ozel
wings|Prizma Kanatları|back|wings|#3fc7c9|#ffe0fb|ozel
blaze|Mavi Alev|fx|fxfire|#2f7bff|#bdf4ff|ozel`.split('\n').map(l => { const [id, name, slot, style, a, b, rar] = l.split('|'); return {id, name, slot, style, a, b, rar, price: {baslangic: 60, destansi: 180, efsanevi: 450, ozel: 1200}[rar]}; });
  const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));

  /* ---------- Yardımcılar: büyük portre 48x52 ---------- */
  function petBase(p, kind, mood) {
    if (kind === 'teddy') {
      for (let i = 0; i < 9; i++) p.e(14 + i * 2.6, 47, 4, 5, FUR);
      p.e(24, 45, 11, 8, FUR);
      p.t([[9, 14], [11, 3], [19, 10]], FUR[1]).t([[39, 14], [37, 3], [29, 10]], FUR[1]).t([[12, 11], [13, 6], [17, 10]], '#f2a9b8').t([[36, 11], [35, 6], [31, 10]], '#f2a9b8');
      for (let i = 0; i < 22; i++) { const t = i / 22 * 6.283; p.e(24 + Math.cos(t) * 15, 24 + Math.sin(t) * 12, 4, 4, FUR); }
      p.e(24, 23, 15, 12, FUR[1]).e(20, 17, 7, 4, FUR[2]).e(24, 29, 7, 5, '#fff').r(22, 25, 5, 3, '#2a2440').r(23, 25, 2, 1, '#8f88a8');
      p.r(24, 28, 1, 2, '#2a2440').r(21, 30, 3, 1, '#2a2440').r(25, 30, 3, 1, '#2a2440');
      if (mood !== 'sad') p.r(23, 31, 3, 3, '#f0708a').r(23, 33, 3, 1, '#ff9fb0');
      for (const x of [9, 13, 33, 37]) p.r(x, 33 + x % 2, 2, 1, FUR[0]);
    } else {
      p.e(24, 45, 11, 8, FUR);
      p.t([[8, 19], [9, 1], [21, 11]], FUR[1]).t([[40, 19], [39, 1], [27, 11]], FUR[1]).t([[11, 15], [11, 6], [17, 11]], '#ff9fbf').t([[37, 15], [37, 6], [31, 11]], '#ff9fbf');
      p.e(24, 24, 16.5, 13, FUR).r(23, 27, 3, 2, '#ff7f9f').r(24, 29, 1, 1, '#2a2440').r(21, 30, 3, 1, '#2a2440').r(25, 30, 3, 1, '#2a2440').p('#2a2440', 20, 29, 28, 29);
      p.r(4, 26, 5, 1, '#a49dc4').r(4, 29, 5, 1, '#a49dc4').r(40, 26, 5, 1, '#a49dc4').r(40, 29, 5, 1, '#a49dc4');
    }
    p.r(11, 28, 4, 2, '#ffc0d0').r(34, 28, 4, 2, '#ffc0d0');
    const E = '#2a2440';
    for (const x of [15, 31]) {
      if (mood === 'happy') p.r(x, 22, 1, 2, E).r(x + 1, 21, 2, 1, E).r(x + 3, 22, 1, 2, E);
      else if (mood === 'sad') p.r(x, 23, 4, 1, E).r(x + (x < 20 ? 3 : 0), 22, 1, 1, E).r(x + 1, 25, 1, 3, '#6fc6ff');
      else if (mood === 'blink') p.r(x, 23, 4, 1, E);
      else p.r(x, 20, 4, 6, E).r(x + 1, 21, 1, 2, '#fff').r(x + 2, 24, 1, 1, '#8f88d8');
    }
    p.r(16, 47, 5, 4, '#fff').r(28, 47, 5, 4, '#fff').r(18, 49, 1, 2, FUR[0]).r(30, 49, 1, 2, FUR[0]);
  }
  function pet(kind = 'woody', wear = {}, mood = '') {
    const ids = ['fx', 'back', 'neck', 'face', 'head'].map(s => wear[s]).filter(id => ITEM[id]);
    return once('pet' + kind + mood + ids.join(), 48, 54, p => {
      p.g.translate(0, 1);
      const layer = (i, id) => { const it = ITEM[id], fn = wearDraw[it.style][i]; if (!fn) return; const q = new P(48, 54); q.g.translate(0, 1); fn(q, it.a, it.b); if (it.slot !== 'fx' && !['round', 'square', 'halo'].includes(it.style)) q.o(); p.g.drawImage(q.c, 0, -1); };
      ids.forEach(id => layer(0, id));
      const b = new P(48, 54); b.g.translate(0, 1); petBase(b, kind, mood); b.o(); p.g.drawImage(b.c, 0, -1);
      if (!wear.neck) p.r(14, 36, 21, 3, kind === 'teddy' ? '#3f7fd1' : '#1fa08c').r(23, 38, 3, 3, '#ffcf3f').p('#b57a12', 24, 40);
      ids.forEach(id => layer(1, id));
    });
  }
  // Kasabada gezen küçük yardımcı 16x14
  const petSmall = (kind, f, left) => {
    const p = once('ps' + kind + f, 18, 15, p => {
      const y = f === 1 ? 1 : 0;
      p.r(5, 11 - y, 2, 3, FUR[1]).r(11, 11 + y - (f ? 1 : 0), 2, 3, FUR[1]);
      if (kind === 'teddy') p.e(8, 9, 6, 4, FUR).e(3, 6, 2.5, 3, FUR).e(13, 6, 4, 4, FUR).t([[11, 4], [12, 1], [14, 4]], FUR[1]).r(16, 6, 1, 1, '#2a2440').p('#2a2440', 14, 5).r(10, 9, 5, 1, '#3f7fd1');
      else p.e(8, 9, 5.5, 3.2, FUR).l(3, 8, 1, 3 + y, FUR[1]).l(2, 8, 2, 4, FUR[1]).e(13, 6, 3.6, 3.3, FUR).t([[10, 4], [10, 0], [13, 3]], FUR[1]).t([[13, 3], [16, 0], [16, 4]], FUR[1]).p('#2a2440', 14, 6).p('#ff7f9f', 16, 7).r(10, 9, 5, 1, '#1fa08c');
      p.o();
    });
    return left ? once('psm' + kind + f, 1, 1, () => p.m()) : p;
  };

  /* ---------- İnsanlar 16x22 ---------- */
  const SKIN = ['#ffd9b3', '#eab38a', '#b97a50', '#7d4c33'], HAIR = ['#3a2a28', '#7a4426', '#e0a63c', '#c4512b', '#8f8aa8', '#2d6fb0', '#c24a8c'], SHIRT = ['#e4483b', '#2f7fd0', '#2f9a57', '#f0a92c', '#8453c4', '#19a3a0'];
  const LOOKS = {skin: SKIN, hair: HAIR, shirt: SHIRT, style: ['kisa', 'uzun', 'topuz', 'kivircik']};
  function hero(look, dir, f) {
    const L = {skin: 0, hair: 1, shirt: 1, style: 0, ...look};
    return once('hero' + JSON.stringify(L) + dir + f, 18, 24, p => {
      const sk = SKIN[L.skin], hr = HAIR[L.hair], sh = SHIRT[L.shirt], side = dir === 'l' || dir === 'r', pants = '#3b3f6b', bob = f ? 1 : 0;
      p.g.translate(1, 1);
      const a = f === 1 ? 1 : 0, b = f === 2 ? 1 : 0;
      if (side) p.r(6 - a * 2 + b, 18, 3, 3, pants).r(8 + a * 2 - b, 18, 3, 3, pants).r(6 - a * 2 + b, 20, 4, 1, '#5b3524').r(8 + a * 2 - b, 20, 4, 1, '#5b3524');
      else p.r(5, 18, 3, 3 - a, pants).r(9, 18, 3, 3 - b, pants).r(5, 20 - a, 3, 1, '#5b3524').r(9, 20 - b, 3, 1, '#5b3524');
      p.g.translate(0, -bob);
      if (L.style === 1) p.r(3, 7, 11, 8, hr);
      p.r(5, 13, 7, 6, sh).r(5, 17, 7, 1, 'rgba(0,0,0,.18)').r(5, 13, 1, 5, 'rgba(255,255,255,.25)');
      if (side) p.r(7 + a - b, 14, 2, 4, sh).r(7 + a - b, 17, 2, 1, sk);
      else p.r(3, 13 + a, 2, 4, sh).r(12, 13 + b, 2, 4, sh).r(3, 17 + a, 2, 1, sk).r(12, 17 + b, 2, 1, sk);
      p.e(8.5, 7.5, 5.5, 5.5, sk);
      if (dir === 'u') p.e(8.5, 7, 6, 5.5, hr);
      else {
        p.r(3, 2, 11, 4, hr).r(4, 1, 9, 1, hr).r(3, 5, 2, 3, hr).r(side ? 4 : 12, 5, 2, 3, hr);
        if (side) p.r(3, 5, 4, 5, hr).r(11, 7, 1, 2, INK).r(9, 5, 2, 1, hr);
        else p.r(6, 7, 1, 2, INK).r(10, 7, 1, 2, INK).r(8, 10, 1, 1, '#c96b5a').p('#ffb0a0', 5, 9, 11, 9);
      }
      if (L.style === 2) p.e(8.5, 0.5, 2.5, 2, hr);
      if (L.style === 3) [[3, 3], [5, 1], [8, 0], [11, 1], [13, 3], [3, 6], [13, 6]].forEach(([x, y]) => p.e(x + .5, y + .8, 1.8, 1.8, hr));
      p.g.setTransform(1, 0, 0, 1, 0, 0); p.o();
      return dir === 'l' ? p.m() : p;
    });
  }

  /* ---------- Canavarlar 44x44 ---------- */
  const eye = (p, x, y, r = 3) => p.e(x, y, r, r, '#fff').r(x - 1, y - 1, 2, 3, INK);
  const MON = {
    ayna: ['Ayna Hayaleti', p => { p.e(22, 20, 14, 16, ['#8fb8d8', '#c6e6f5', '#f2fdff']).r(8, 20, 28, 14, '#c6e6f5'); for (let i = 0; i < 4; i++) p.t([[8 + i * 7, 33], [15 + i * 7, 33], [11 + i * 7, 41]], '#c6e6f5'); p.r(8, 20, 3, 14, '#f2fdff').r(33, 20, 3, 14, '#8fb8d8'); eye(p, 17, 19); eye(p, 28, 19); p.e(22, 28, 3, 4, INK).r(21, 30, 3, 2, '#f0708a'); }],
    slime: ['Mızmız Balçık', p => { p.e(22, 28, 18, 14, ['#2f8a4e', '#5cc66a', '#c0f5a0']).r(4, 28, 36, 11, '#5cc66a').r(4, 36, 36, 3, '#2f8a4e').e(22, 12, 4, 5, ['#2f8a4e', '#5cc66a', '#c0f5a0']); eye(p, 15, 25, 4); eye(p, 29, 25, 4); p.r(17, 33, 11, 2, INK).r(19, 35, 7, 1, INK).r(19, 33, 2, 1, '#fff'); }],
    saat: ['Çılgın Saat', p => { p.e(11, 8, 6, 5, ['#9a6a10', '#f2b632', '#ffe58a']).e(33, 8, 6, 5, ['#9a6a10', '#f2b632', '#ffe58a']).r(21, 2, 3, 5, '#6b5a8a').r(10, 36, 5, 6, '#6b5a8a').r(29, 36, 5, 6, '#6b5a8a').e(22, 23, 17, 16, ['#a02a2a', '#e4483b', '#ff9a7a']).e(22, 23, 13, 12, '#fff7e0'); for (let i = 0; i < 12; i++) p.r(22 + Math.cos(i * .5236) * 11 - .5, 23 + Math.sin(i * .5236) * 10 - .5, 1, 1, INK); p.r(15, 17, 4, 5, INK).r(25, 17, 4, 5, INK).p('#fff', 16, 18, 26, 18).l(14, 15, 18, 16, INK).l(29, 15, 25, 16, INK).r(16, 28, 13, 2, INK).r(18, 28, 2, 1, '#fff').r(24, 28, 2, 1, '#fff'); }],
    baykus: ['Soru Baykuşu', p => { p.t([[6, 16], [8, 2], [18, 9]], '#7a4a8a').t([[38, 16], [36, 2], [26, 9]], '#7a4a8a').e(22, 24, 16, 17, ['#5a3370', '#8d5aa8', '#c79be0']).e(22, 30, 9, 10, '#ecd6f5'); for (let y = 26; y < 38; y += 4) for (let x = 16; x < 29; x += 4) p.r(x + (y % 8 ? 2 : 0), y, 2, 1, '#b48acb'); p.e(15, 17, 7, 7, '#fff2c0').e(29, 17, 7, 7, '#fff2c0').e(15, 17, 3, 4, INK).e(29, 17, 3, 4, INK).p('#fff', 14, 15, 28, 15).t([[20, 20], [25, 20], [22, 26]], '#f2a71b').r(14, 40, 6, 2, '#f2a71b').r(25, 40, 6, 2, '#f2a71b'); }],
    ejder: ['Ejder Usta', p => { p.t([[4, 26], [1, 8], [14, 16], [16, 28]], '#b83a2a').t([[40, 26], [43, 8], [30, 16], [28, 28]], '#b83a2a').e(22, 32, 12, 10, ['#1f6a5a', '#35a884', '#9cf0b8']).e(22, 34, 7, 8, '#ffe7a0').r(17, 31, 11, 1, '#d8b04a').r(16, 34, 13, 1, '#d8b04a').r(17, 37, 11, 1, '#d8b04a').t([[12, 9], [9, 0], [17, 6]], '#ffe7a0').t([[32, 9], [35, 0], [27, 6]], '#ffe7a0').e(22, 15, 12, 10, ['#1f6a5a', '#35a884', '#9cf0b8']).e(22, 20, 8, 5, '#5fcfa0').p(INK, 19, 19, 25, 19).r(15, 12, 4, 5, '#ffe14a').r(26, 12, 4, 5, '#ffe14a').r(17, 12, 1, 5, INK).r(27, 12, 1, 5, INK).l(13, 9, 18, 11, INK).l(31, 9, 26, 11, INK).r(17, 23, 11, 1, INK).p('#fff', 18, 24, 26, 24); }],
    keklav: ['Keklav', p => { p.t([[7, 24], [37, 24], [33, 42], [11, 42]], '#c4512b'); for (let x = 10; x < 36; x += 5) p.r(x, 25, 2, 16, '#f0855a'); p.e(22, 21, 17, 7, ['#d06a9a', '#ffa3c8', '#ffe0ee']).e(22, 14, 12, 7, ['#d06a9a', '#ffa3c8', '#ffe0ee']).e(22, 8, 6, 5, ['#d06a9a', '#ffa3c8', '#ffe0ee']).e(22, 3, 3, 3, ['#a01f2f', '#e4303f', '#ff9a9a']).p('#46b7e0', 12, 17, 30, 14).p('#ffd84a', 17, 10, 33, 20).p('#5cc66a', 27, 9, 9, 22); eye(p, 16, 19); eye(p, 29, 19); p.r(18, 25, 9, 3, INK).r(19, 25, 2, 1, '#fff').r(24, 25, 2, 1, '#fff'); }],
    yengec: ['Bavul Yengeci', p => { for (const s of [-1, 1]) { const X = x => 22 + s * x; p.e(X(17), 13, 5, 5, ['#a02a2a', '#ee6a4a', '#ffb08a']).t([[X(17), 13], [X(14), 6], [X(20), 6]], 'rgba(0,0,0,0)').l(X(13), 26, X(17), 17, '#ee6a4a').l(X(12), 26, X(16), 17, '#ee6a4a').l(X(12), 34, X(19), 39, '#ee6a4a').l(X(12), 33, X(20), 35, '#ee6a4a').r(X(17) - 1, 8, 2, 5, INK); } p.r(10, 18, 25, 19, '#9a5b2e').r(10, 18, 25, 2, '#d99a5a').r(10, 34, 25, 3, '#6b3a1c').r(14, 18, 2, 19, '#6b3a1c').r(29, 18, 2, 19, '#6b3a1c').r(18, 14, 9, 4, '#6b3a1c').r(20, 16, 5, 2, '#d99a5a').r(23, 28, 5, 4, '#46b7e0').r(17, 30, 4, 4, '#ffd84a'); eye(p, 18, 23); eye(p, 27, 23); p.r(20, 27, 5, 1, INK); }],
    mantar: ['Mantar Dede', p => { p.r(14, 24, 17, 16, '#fff1dc').e(22, 38, 10, 4, '#e8cfae').r(14, 24, 3, 14, '#fff').e(22, 16, 20, 14, ['#a02a2a', '#e4483b', '#ff9a7a']).r(2, 18, 41, 3, '#a02a2a').r(4, 21, 37, 9, 'rgba(0,0,0,0)').e(12, 11, 4, 3, '#fff1dc').e(26, 8, 5, 3, '#fff1dc').e(34, 15, 3, 2, '#fff1dc').e(20, 17, 3, 2, '#fff1dc').r(17, 26, 3, 4, INK).r(26, 26, 3, 4, INK).p('#fff', 18, 27, 27, 27).r(15, 32, 16, 3, '#c9b7a0').r(17, 35, 12, 3, '#c9b7a0').r(20, 38, 6, 2, '#c9b7a0').r(21, 31, 4, 1, INK); }],
    golem: ['Arena Golemi', p => { p.r(3, 20, 8, 16, '#7d7896').r(34, 20, 8, 16, '#5d5878').r(10, 14, 25, 22, '#8f8aa8').r(10, 14, 25, 3, '#c3bfd6').r(10, 33, 25, 3, '#5d5878').r(13, 3, 19, 13, '#9f9ab8').r(13, 3, 19, 2, '#d5d1e6').r(12, 36, 8, 6, '#6d6888').r(26, 36, 8, 6, '#6d6888').r(16, 8, 5, 3, '#ffcf3f').r(25, 8, 5, 3, '#ffcf3f').r(17, 9, 2, 1, '#fff').r(17, 13, 12, 1, INK).t([[22, 19], [27, 24], [22, 30], [18, 24]], '#46d7e0').r(22, 22, 1, 3, '#fff').l(12, 26, 16, 30, '#5d5878').l(30, 18, 33, 23, '#5d5878').r(3, 20, 8, 2, '#c3bfd6').r(12, 16, 3, 2, '#5cc66a').r(31, 34, 3, 2, '#5cc66a'); }]
  };
  const monster = id => once('mon' + id, 46, 46, p => { p.g.translate(1, 1); MON[id][1](p); p.g.setTransform(1, 0, 0, 1, 0, 0); p.o(); });
  const TOPICMON = {appearance: 'ayna', personality: 'slime', routines: 'saat', questions: 'baykus', transfer: 'ejder', food: 'keklav', travel: 'yengec', nature: 'mantar'};

  /* ---------- Simgeler 18x18 ---------- */
  const G = '#ffcf3f', GD = '#c78a16', R = '#e4483b', B = '#3f8fe0', GR = '#3fae62', W = '#fff', T = '#fff1dc', BR = '#9a5b2e', BD = '#6b3a1c', S = '#8f8aa8', V = '#8453c4', C = '#8fdcf0';
  const ICON = {
    home: p => p.t([[8, 1], [16, 8], [0, 8]], R).r(3, 8, 11, 7, T).r(7, 10, 3, 5, BR).r(4, 9, 2, 3, C).r(11, 9, 2, 3, C),
    pad: p => p.r(1, 5, 15, 7, V).e(4, 10, 3.5, 4, V).e(13, 10, 3.5, 4, V).r(4, 6, 1, 3, W).r(3, 7, 3, 1, W).r(11, 6, 2, 2, G).r(13, 8, 2, 2, R),
    map: p => p.r(1, 2, 15, 12, '#f3dca4').r(5, 2, 1, 12, '#d8b878').r(11, 2, 1, 12, '#d8b878').l(3, 11, 7, 7, R).l(7, 7, 10, 9, R).l(12, 4, 14, 6, R).l(14, 4, 12, 6, R),
    book: p => p.r(1, 2, 7, 12, B).r(9, 2, 7, 12, B).r(2, 2, 6, 11, W).r(9, 2, 6, 11, W).r(3, 4, 4, 1, S).r(3, 6, 4, 1, S).r(3, 8, 3, 1, S).r(10, 4, 4, 1, S).r(10, 6, 4, 1, S).r(8, 2, 1, 13, BD),
    shield: p => p.t([[2, 1], [15, 1], [15, 9], [8, 16], [2, 9]], B).t([[8, 1], [15, 1], [15, 9], [8, 16]], '#2a62a8').r(7, 4, 3, 7, G).r(5, 6, 7, 2, G),
    chat: p => p.r(1, 2, 15, 9, W).r(3, 1, 11, 11, W).t([[4, 11], [8, 11], [4, 15]], W).r(4, 6, 2, 2, INK).r(8, 6, 2, 2, INK).r(12, 6, 2, 2, INK),
    gear: p => { for (let i = 0; i < 8; i++) p.r(8 + Math.cos(i * .785) * 6 - 1, 8 + Math.sin(i * .785) * 6 - 1, 3, 3, S); p.e(8.5, 8.5, 5.5, 5.5, S).e(8.5, 8.5, 2.3, 2.3, INK); },
    coin: p => p.e(8.5, 8.5, 7, 7, [GD, G, '#fff3b0']).r(8, 5, 2, 7, GD).r(7, 5, 1, 2, GD),
    flame: p => p.t([[8, 0], [13, 7], [14, 12], [8, 16], [2, 12], [4, 6], [6, 8]], '#f0702c').t([[8, 6], [11, 11], [8, 15], [5, 11]], G).r(7, 12, 2, 3, W),
    flame2: p => p.t([[8, 0], [13, 7], [14, 12], [8, 16], [2, 12], [4, 6], [6, 8]], '#2f7bff').t([[8, 6], [11, 11], [8, 15], [5, 11]], '#8fe4ff').r(7, 12, 2, 3, W),
    star: p => p.t([[8.5, 0], [11, 6], [17, 6], [12, 10], [14, 16], [8.5, 12], [3, 16], [5, 10], [0, 6], [6, 6]], G).r(7, 4, 2, 3, W),
    star0: p => p.t([[8.5, 0], [11, 6], [17, 6], [12, 10], [14, 16], [8.5, 12], [3, 16], [5, 10], [0, 6], [6, 6]], '#8f8aa8'),
    bag: p => p.r(3, 5, 11, 10, R).r(3, 5, 11, 2, '#ff9a7a').r(6, 1, 5, 1, BD).r(5, 2, 1, 4, BD).r(11, 2, 1, 4, BD).r(7, 9, 3, 3, G),
    trophy: p => p.r(4, 1, 9, 7, G).r(5, 8, 7, 2, G).r(1, 2, 3, 4, GD).r(13, 2, 3, 4, GD).r(7, 10, 3, 3, GD).r(4, 13, 9, 3, BD).r(5, 2, 2, 5, W),
    sound: p => p.r(1, 6, 4, 5, S).t([[4, 6], [9, 1], [9, 16], [4, 11]], S).r(11, 6, 1, 5, B).r(13, 4, 1, 9, B).r(15, 2, 1, 13, B),
    lock: p => p.r(3, 7, 11, 8, G).r(5, 2, 7, 2, S).r(5, 3, 2, 4, S).r(10, 3, 2, 4, S).r(8, 9, 2, 4, BD),
    check: p => p.l(2, 8, 6, 12, GR).l(2, 9, 6, 13, GR).l(2, 10, 6, 14, GR).l(6, 12, 14, 3, GR).l(6, 13, 14, 4, GR).l(6, 14, 15, 5, GR),
    heart: p => p.e(5, 6, 4.2, 4.2, R).e(12, 6, 4.2, 4.2, R).t([[1, 7], [16, 7], [8, 16]], R).r(3, 4, 2, 2, W),
    sword: p => p.t([[14, 0], [17, 0], [17, 3], [8, 12], [5, 9]], '#d5e6f2').l(15, 2, 7, 10, W).l(3, 8, 9, 14, GD).l(4, 8, 9, 13, G).l(1, 15, 5, 11, BR).l(2, 16, 6, 12, BR),
    clock: p => p.e(8.5, 8.5, 7.5, 7.5, R).e(8.5, 8.5, 5.5, 5.5, W).r(8, 4, 1, 5, INK).r(8, 8, 4, 1, INK),
    ears: p => p.r(3, 1, 11, 2, V).r(1, 3, 3, 5, V).r(13, 3, 3, 5, V).r(0, 7, 5, 8, B).r(12, 7, 5, 8, B).r(1, 8, 2, 5, C).r(13, 8, 2, 5, C),
    pencil: p => p.t([[12, 1], [16, 5], [6, 15], [2, 11]], G).t([[2, 11], [6, 15], [0, 17]], T).r(1, 14, 2, 2, INK).t([[12, 1], [16, 5], [14, 7], [10, 3]], '#ff9fb4'),
    cards: p => p.r(1, 4, 9, 12, B).r(6, 1, 10, 12, W).r(8, 3, 6, 4, C).r(8, 9, 6, 1, S).r(8, 11, 4, 1, S),
    pair: p => p.r(0, 3, 7, 10, G).r(10, 3, 7, 10, R).r(7, 7, 3, 2, W).r(2, 6, 3, 3, W).r(12, 6, 3, 3, W),
    blocks: p => p.r(1, 2, 7, 5, R).r(9, 2, 7, 5, B).r(1, 9, 10, 5, G).r(12, 9, 4, 5, GR).r(2, 3, 5, 1, W).r(10, 3, 5, 1, W).r(2, 10, 7, 1, W),
    rain: p => p.e(6, 5, 5, 4, C).e(11, 5, 5, 4, C).r(3, 11, 2, 3, B).r(8, 12, 2, 4, B).r(13, 10, 2, 3, B),
    brain: p => p.r(1, 1, 7, 7, V).r(9, 1, 7, 7, V).r(1, 9, 7, 7, V).r(9, 9, 7, 7, G).r(3, 3, 3, 3, W).r(11, 11, 3, 3, W),
    loop: p => { for (let i = 0; i < 26; i++) { const t = .6 + i * .2; p.r(8 + Math.cos(t) * 6, 8 + Math.sin(t) * 6, 2, 2, GR); } p.t([[10, 0], [17, 4], [11, 9]], GR); },
    tele: p => p.t([[1, 8], [11, 1], [15, 6], [4, 12]], B).t([[11, 1], [15, 6], [13, 7], [9, 2]], G).l(7, 11, 3, 16, BD).l(8, 11, 12, 16, BD).l(7, 11, 7, 16, BD),
    flag: p => p.r(3, 1, 2, 15, BD).t([[5, 1], [15, 4], [5, 8]], R),
    people: p => p.e(5, 5, 3, 3, SKIN[1]).e(12, 5, 3, 3, SKIN[0]).r(1, 9, 8, 6, R).r(9, 9, 7, 6, B).r(2, 2, 6, 2, HAIR[0]).r(9, 2, 6, 2, HAIR[2]),
    bulb: p => p.e(8.5, 7, 6, 6, [GD, G, '#fff3b0']).r(6, 12, 5, 3, S).r(7, 15, 3, 1, S),
    snow: p => p.r(8, 1, 1, 15, C).r(1, 8, 15, 1, C).l(3, 3, 13, 13, C).l(13, 3, 3, 13, C).e(8.5, 8.5, 2, 2, W),
    ask: p => p.r(4, 1, 9, 2, V).r(2, 3, 4, 3, V).r(11, 3, 4, 4, V).r(8, 7, 5, 2, V).r(7, 9, 3, 3, V).r(7, 14, 3, 3, V),
    // Kelime resimleri
    bike: p => { for (const x of [4, 13]) for (let i = 0; i < 20; i++) p.r(x + Math.cos(i / 3.18) * 3.6, 11 + Math.sin(i / 3.18) * 3.6, 1, 1, INK); p.l(4, 11, 7, 5, R).l(7, 5, 12, 5, R).l(12, 5, 8, 11, R).l(8, 11, 4, 11, R).l(12, 4, 13, 11, R).r(5, 4, 4, 1, BD).r(11, 3, 4, 1, BD); },
    camera: p => p.r(1, 5, 15, 9, '#3b3f6b').r(5, 3, 6, 2, '#3b3f6b').e(8.5, 9.5, 4, 4, S).e(8.5, 9.5, 2.5, 2.5, B).r(13, 6, 2, 1, G).p(W, 7, 8),
    plant: p => p.r(5, 11, 7, 5, R).r(4, 10, 9, 2, '#ff9a7a').r(8, 4, 1, 7, GR).e(5, 5, 3, 2, GR).e(12, 4, 3, 2, '#7fd86a').e(8, 2, 2, 2, GR),
    bus: p => p.r(1, 3, 15, 10, G).r(2, 5, 3, 4, C).r(6, 5, 3, 4, C).r(10, 5, 5, 4, C).r(1, 10, 15, 1, R).e(5, 13.5, 2.2, 2.2, INK).e(12, 13.5, 2.2, 2.2, INK),
    gift: p => p.r(2, 7, 13, 9, R).r(1, 5, 15, 3, '#ff9a7a').r(7, 5, 3, 11, G).e(6, 3, 2.5, 2, G).e(11, 3, 2.5, 2, G),
    bread: p => p.e(8.5, 6, 7.5, 5, '#e0a35c').r(2, 6, 13, 9, '#e0a35c').r(3, 7, 11, 7, '#ffe2ad').r(3, 3, 5, 1, '#ffd08a'),
    cheese: p => p.t([[1, 9], [13, 2], [16, 9]], '#ffe58a').r(1, 9, 15, 6, G).e(5, 12, 1.6, 1.6, GD).e(11, 11, 2, 1.6, GD),
    cake: p => p.t([[1, 7], [14, 3], [16, 7]], '#ffd0e4').r(1, 7, 15, 8, '#fff1dc').r(1, 10, 15, 2, '#ef5a86').e(9, 3, 2, 2, R),
    cup: p => p.r(3, 5, 9, 10, W).r(12, 7, 3, 1, W).r(14, 8, 1, 4, W).r(12, 12, 3, 1, W).r(4, 6, 7, 3, B).p(S, 5, 2, 6, 1, 9, 2, 10, 1),
    pot: p => p.r(2, 7, 13, 7, S).r(1, 6, 15, 2, '#c3bfd6').r(0, 9, 2, 2, INK).r(15, 9, 2, 2, INK).e(6, 4, 1.5, 1.5, '#d8d4ea').e(11, 2, 1.5, 1.5, '#d8d4ea'),
    chili: p => p.t([[4, 4], [9, 3], [15, 14], [10, 12]], R).r(3, 1, 3, 4, GR),
    veg: p => p.t([[4, 6], [10, 6], [7, 17]], '#f28a2c').r(4, 1, 2, 5, GR).r(7, 0, 2, 6, '#7fd86a').r(10, 2, 2, 4, GR),
    paper: p => p.r(3, 1, 11, 15, W).r(5, 4, 7, 1, S).r(5, 7, 7, 1, S).r(5, 10, 5, 1, S).r(9, 12, 4, 2, R),
    pass: p => p.r(3, 1, 11, 15, '#a02a3f').e(8.5, 7, 3, 3, G).r(5, 12, 7, 1, G),
    case: p => p.r(1, 5, 15, 10, BR).r(6, 2, 5, 3, BD).r(7, 3, 3, 2, W).r(4, 5, 1, 10, BD).r(12, 5, 1, 10, BD).r(7, 9, 3, 2, G),
    train: p => p.r(3, 1, 11, 11, B).r(4, 3, 9, 4, C).r(3, 9, 11, 1, G).e(5.5, 10.5, 1.2, 1.2, W).e(11.5, 10.5, 1.2, 1.2, W).l(4, 12, 1, 16, INK).l(13, 12, 16, 16, INK).r(3, 14, 11, 1, BD),
    left: p => p.t([[0, 6], [6, 0], [6, 12]], GR).r(6, 4, 9, 4, GR).r(11, 8, 4, 8, GR),
    up: p => p.t([[8, 0], [15, 8], [2, 8]], GR).r(6, 8, 5, 8, GR),
    cross: p => p.r(6, 0, 5, 17, S).r(0, 6, 17, 5, S).r(8, 1, 1, 3, W).r(8, 13, 1, 3, W).r(1, 8, 3, 1, W).r(13, 8, 3, 1, W),
    plane: p => p.t([[1, 9], [14, 3], [17, 4], [5, 12]], W).t([[7, 7], [4, 0], [7, 0], [12, 5]], C).t([[8, 10], [10, 16], [13, 15], [12, 7]], C).t([[1, 9], [0, 4], [3, 7]], R),
    castle: p => p.r(1, 6, 15, 10, S).r(1, 3, 3, 3, S).r(7, 3, 3, 3, S).r(13, 3, 3, 3, S).r(7, 10, 3, 6, BD).r(3, 9, 2, 3, G).r(12, 9, 2, 3, G),
    storm: p => p.e(6, 5, 5, 4, S).e(11, 5, 5, 4, S).t([[9, 8], [5, 13], [8, 13], [7, 17], [12, 11], [9, 11]], G),
    rainbow: p => { [[8, R], [6.6, G], [5.2, GR], [3.8, B]].forEach(([r, c]) => { for (let i = 0; i <= 40; i++) { const t = Math.PI * (1 + i / 40); p.r(8 + Math.cos(t) * r, 12 + Math.sin(t) * r * 1.2, 2, 2, c); } }); p.e(2, 14, 3, 2, W).e(15, 14, 3, 2, W); },
    tree: p => p.r(7, 11, 3, 5, BD).e(8.5, 6.5, 7, 6, ['#2f7a45', GR, '#9be07a']),
    fly: p => p.e(4, 5, 4, 4, V).e(13, 5, 4, 4, V).e(5, 12, 3, 3, '#ff9fd0').e(12, 12, 3, 3, '#ff9fd0').r(8, 3, 1, 12, INK).p(W, 3, 4, 13, 4).l(8, 3, 6, 0, INK).l(8, 3, 11, 0, INK),
    mount: p => p.t([[0, 16], [8, 1], [17, 16]], S).t([[5, 7], [8, 1], [12, 7], [9, 6], [7, 8]], W),
    wave: p => p.e(7, 8, 7, 6, B).e(9, 9, 5, 4, C).r(0, 12, 17, 4, B).r(2, 3, 6, 1, W).r(1, 13, 5, 1, W).r(9, 14, 5, 1, W),
    sun: p => { for (let i = 0; i < 8; i++) p.l(8 + Math.cos(i * .785) * 5, 8 + Math.sin(i * .785) * 5, 8 + Math.cos(i * .785) * 8, 8 + Math.sin(i * .785) * 8, '#f28a2c'); p.e(8.5, 8.5, 4.6, 4.6, [GD, G, '#fff3b0']); },
    wind: p => p.r(1, 4, 11, 2, C).r(11, 2, 3, 2, C).r(3, 8, 13, 2, B).r(1, 12, 8, 2, C).r(8, 14, 3, 2, C),
    fog: p => p.r(1, 3, 12, 2, '#d8d4ea').r(4, 7, 12, 2, S).r(1, 11, 11, 2, '#d8d4ea').r(5, 14, 10, 2, S),
    paw: p => p.e(8.5, 11, 4.5, 4, BR).e(3, 7, 2, 2.4, BR).e(7, 3.5, 2, 2.5, BR).e(11, 3.5, 2, 2.5, BR).e(14.5, 7, 2, 2.4, BR),
    guitar: p => p.e(5, 12, 4.6, 4.4, BR).e(8, 8, 3.4, 3.4, BR).e(5.5, 11.5, 1.6, 1.6, INK).l(8, 8, 15, 1, BD).l(9, 8, 16, 1, BD).r(14, 0, 3, 3, INK),
    ball: p => p.e(8.5, 8.5, 7.5, 7.5, ['#c4512b', '#f28a2c', '#ffc07a']).l(1, 8, 16, 8, INK).l(8, 1, 8, 16, INK),
    bed: p => p.r(1, 4, 2, 12, BD).r(2, 9, 14, 4, B).r(3, 7, 5, 3, W).r(15, 9, 2, 7, BD).r(2, 13, 14, 1, BD),
    food: p => p.e(8.5, 9, 7, 6, W).e(8.5, 9, 4.5, 4, '#e8e4f5').e(8.5, 9, 2.5, 2, G).r(0, 2, 1, 13, S).r(16, 2, 1, 13, S),
    shirt: p => p.t([[4, 1], [13, 1], [17, 5], [14, 8], [3, 8], [0, 5]], B).r(3, 5, 11, 11, B).r(3, 7, 11, 2, W).r(3, 11, 11, 2, W).e(8.5, 1.5, 2.5, 2, T),
    shoe: p => p.t([[1, 5], [7, 5], [10, 9], [16, 11], [16, 14], [1, 14]], R).r(0, 13, 17, 3, W).p(W, 8, 8, 9, 9, 7, 7),
    talk: p => p.r(0, 1, 10, 7, B).t([[2, 8], [5, 8], [2, 11]], B).r(6, 7, 11, 7, W).t([[12, 14], [15, 14], [15, 17]], W).r(2, 4, 6, 1, W).r(8, 10, 7, 1, S),
    link: p => p.r(0, 6, 8, 2, G).r(0, 10, 8, 2, G).r(0, 6, 2, 6, G).r(7, 6, 2, 6, G).r(9, 6, 8, 2, R).r(9, 10, 8, 2, R).r(15, 6, 2, 6, R).r(6, 8, 5, 2, W),
    phone: p => p.r(4, 0, 9, 17, INK).r(5, 2, 7, 11, C).r(7, 14, 3, 2, S)
  };
  const icon = id => once('ic' + id, 19, 19, p => { p.g.translate(1, 1); (ICON[id] || ICON.star)(p); p.g.setTransform(1, 0, 0, 1, 0, 0); p.o(); });
  function wordArt(w) {
    const t = w.en.toLowerCase();
    if (w.t === 'appearance' && !/uniform|trainers|shirt|jacket/.test(t) || w.t === 'personality') return face(w);
    const hit = [[/cycl/, 'bike'], [/photo/, 'camera'], [/plant/, 'plant'], [/bus|get to school/, 'bus'], [/shirt|uniform|jacket/, 'shirt'], [/trainers/, 'shoe'], [/novel|diary|sketch|study|revise|homework|notes/, 'book'], [/pack my bag|luggage/, 'case'],
      [/instrument|music|good at/, 'guitar'], [/podcast|listen|loud|sound|noisy|repeat/, 'ears'], [/cat|dog|pet|wildlife|endangered/, 'paw'], [/sport|warm-up|club/, 'ball'], [/bed|room|live/, 'bed'], [/wake|alarm|time|while|during|before|after|first|finally|how long|how often|week|day|month|ever|usually|early/, 'clock'],
      [/breakfast|lunch|table|dishes|hungry|dessert/, 'food'], [/teeth|rubbish/, 'gift'], [/phone/, 'phone'], [/walk|on foot/, 'shoe'], [/grandp|siblings|together|each other|both|common|hang/, 'people'], [/bread/, 'bread'], [/cheese/, 'cheese'], [/cake/, 'cake'], [/water/, 'cup'], [/delicious|taste|recipe/, 'pot'], [/spicy/, 'chili'], [/vegetab|fresh/, 'veg'],
      [/bill|order|waiter/, 'paper'], [/passport/, 'pass'], [/platform|train|return ticket/, 'train'], [/turn left/, 'left'], [/straight on/, 'up'], [/crossroads|traffic/, 'cross'], [/delay/, 'clock'], [/abroad|arrive/, 'plane'], [/map/, 'map'], [/sightsee|souvenir/, 'castle'], [/storm/, 'storm'], [/rainbow/, 'rainbow'], [/forest|protect/, 'tree'],
      [/freez/, 'snow'], [/windy/, 'wind'], [/fog|pollution/, 'fog'], [/butterfly/, 'fly'], [/climb/, 'mount'], [/river|wave/, 'wave'], [/recycle/, 'loop'], [/sunset/, 'sun'], [/enjoy|prefer|like doing|favourite/, 'heart'], [/\?/, 'ask'], [/notice|clue|impression|example/, 'bulb'], [/introduce|describe|tell|opinion|also/, 'talk']].find(([r]) => r.test(t));
    return icon(hit ? hit[1] : w.t === 'questions' ? 'talk' : 'link');
  }
  // Dış görünüş ve kişilik kartları için kişi portresi 40x40
  function face(w) {
    const t = w.en.toLowerCase(), has = r => r.test(t), n = [...t].reduce((a, c) => a + c.charCodeAt(0), 0);
    return once('face' + t, 42, 42, p => {
      const pers = w.t === 'personality';
      const hc = has(/blond/) ? '#eebf4a' : has(/red hair/) ? '#cf5a2c' : has(/grey/) ? '#a9adc0' : has(/dyed/) ? '#3fa9e0' : has(/light brown/) ? '#b07a4a' : has(/dark hair/) ? '#2b2438' : pers ? HAIR[n % 7] : '#6f3f28';
      const sk = pers ? SKIN[n % 4] : SKIN[0], sd = '#00000022';
      const iris = has(/blue eyes/) ? '#2f8fe0' : has(/green eyes/) ? '#2fa860' : has(/hazel/) ? '#a8842c' : has(/dark eyes/) ? '#1d1525' : '#6b3f22';
      const long = !pers ? !has(/short hair|bun|beard|moustache|braids|athletic|shoulders|^short$/) : n % 2, curly = has(/curly/) || pers && n % 5 === 0;
      p.r(8, 34, 25, 8, pers ? SHIRT[n % 6] : '#1fa08c'); if (has(/broad|athletic/)) p.r(3, 34, 35, 8, '#1fa08c');
      p.r(17, 30, 7, 6, sk).r(17, 32, 7, 2, sd);
      if (long) has(/wavy/) ? [[7, 16], [6, 22], [8, 28], [6, 33], [33, 16], [34, 22], [32, 28], [34, 33]].forEach(([x, y]) => p.e(x + .5, y, 4, 4.5, hc)) : curly ? [[7, 14], [5, 20], [7, 26], [6, 31], [33, 14], [35, 20], [33, 26], [34, 31]].forEach(([x, y]) => p.e(x + .5, y, 4.5, 4, hc)) : p.r(6, 12, 29, has(/shoulder/) ? 21 : 26, hc);
      if (has(/braids/)) for (const x of [6, 35]) for (let y = 20; y < 38; y += 4) p.e(x, y, 2.6, 2.4, hc);
      if (has(/ponytail/)) p.e(34, 12, 4, 4, hc).e(36, 20, 3.5, 7, hc).r(31, 10, 2, 5, R);
      if (has(/bun/)) p.e(20.5, 3, 5, 4, hc);
      const [rx, ry] = has(/round face/) ? [13, 11.5] : has(/oval/) ? [9.5, 14] : [11, 12];
      if (has(/square/)) p.r(10, 9, 21, 22, sk).r(9, 11, 23, 17, sk); else p.e(20.5, 20, rx, ry, sk);
      p.e(20.5, 10, 12, 7, hc).r(9, 10, 3, 8, hc).r(29, 10, 3, 8, hc);
      if (curly) for (let i = 0; i < 7; i++) p.e(9.5 + i * 3.7, 8 + Math.abs(i - 3), 3.2, 3.2, hc);
      if (has(/fringe/)) p.r(11, 11, 19, 6, hc).r(14, 17, 2, 1, hc).r(20, 17, 2, 1, hc).r(26, 17, 2, 1, hc); else if (has(/side part/)) p.t([[12, 8], [31, 9], [31, 18], [14, 12]], hc).l(13, 5, 15, 11, sk); else p.t([[12, 9], [29, 9], [24, 15], [13, 15]], hc);
      p.r(14, 7, 8, 1, '#ffffff55');
      const brow = has(/thick/) ? 3 : 1;
      p.r(13, 18 - brow + (brow > 1 ? 1 : 0), 6, brow, has(/thin/) ? '#00000088' : '#2b2438').r(23, 18 - brow + (brow > 1 ? 1 : 0), 6, brow, has(/thin/) ? '#00000088' : '#2b2438');
      const sad = has(/pessim|shy|sensitive|reserved/), mad = has(/impolite|stubborn|dishonest/);
      const big = has(/eyes/);
      for (const x of [14, 24]) p.r(x, 19, 4, big ? 5 : 4, '#fff').r(x + 1, 19, 2, big ? 5 : 4, iris).r(x + 1, 20, 1, 1, big ? '#fff' : iris);
      if (mad) p.l(13, 16, 18, 18, INK).l(28, 16, 23, 18, INK);
      p.r(20, 23, 1, 2, '#00000033').p('#ff9f90', 12, 25, 13, 25, 28, 25, 29, 25);
      if (sad) p.r(18, 28, 6, 1, INK).p(INK, 17, 29, 24, 29); else if (mad) p.r(17, 28, 7, 1, INK); else p.r(18, 28, 6, 1, INK).p(INK, 17, 27, 24, 27);
      if (has(/talkative|enthus|cheer|lively|confident|outgoing/)) p.r(18, 27, 6, 3, INK).r(19, 27, 4, 1, '#fff');
      if (has(/glasses/)) for (const x of [12, 22]) { if (has(/round/)) for (let i = 0; i < 24; i++) p.r(x + 3.5 + Math.cos(i / 3.8) * 4.3, 20.5 + Math.sin(i / 3.8) * 4.3, 1, 1, '#c43030'); else p.r(x, 17, 8, 1, '#c43030').r(x, 24, 8, 1, '#c43030').r(x, 17, 1, 8, '#c43030').r(x + 7, 17, 1, 8, '#c43030'); p.r(19, 20, 4, 1, '#c43030'); }
      if (has(/freckle/)) p.p('#b8643c', 12, 24, 14, 26, 16, 24, 25, 24, 27, 26, 29, 24, 20, 22);
      if (has(/dimple/)) p.r(26, 26, 1, 3, '#a8604a');
      if (has(/beard/)) p.t([[10, 24], [16, 26], [25, 26], [31, 24], [28, 34], [20, 38], [13, 34]], hc).r(18, 28, 6, 1, '#fff');
      if (has(/moustache/)) p.r(15, 25, 11, 2, hc).r(14, 26, 2, 2, hc).r(25, 26, 2, 2, hc);
      if (has(/earring/)) p.e(8.5, 25, 1.8, 2.5, G).e(32.5, 25, 1.8, 2.5, G);
      if (has(/hair clip/)) p.r(26, 9, 6, 3, '#ef5a86').p('#fff', 28, 10);
      if (has(/height|^tall$|^short$|slim/)) { p.r(38, 2, 2, 38, G); for (let y = 4; y < 40; y += 4) p.r(36, y, 2, 1, INK); const y = has(/tall/) ? 4 : has(/short/) ? 32 : 18; p.t([[32, y - 3], [36, y], [32, y + 3]], R); }
      const tag = pers && [[/generous|forgiv|kind|consider|thoughtful|support|helpful/, 'heart'], [/creative|open|curious/, 'bulb'], [/brave|assert|determin/, 'sword'], [/ambit|confid/, 'trophy'], [/talk|outgo|sincer/, 'chat'], [/organ|respons|reliab|careful/, 'check'], [/patient|calm|easy/, 'clock'], [/loyal|honest|fair/, 'shield'], [/optim|cheer|lively|enthus/, 'sun'], [/forget|messy|careless/, 'ask'], [/pessim|sensitive|shy|reserved/, 'rain']].find(([r]) => r.test(t));
      p.o(); if (tag) { p.g.drawImage(icon(tag[1]).c, 23, 23); }
    });
  }

  /* ---------- Binalar ---------- */
  function house(o) {
    const {w, rh, wh} = o, H = rh + wh + 3, p = new P(w + 6, H + 2), X = 3, wy = rh;
    p.g.translate(0, 1);
    const [wd, wm, wl] = o.wall;
    p.r(X, wy, w, wh, wm);
    if (o.kind === 'brick') for (let y = 0; y < wh; y += 3) { p.r(X, wy + y, w, 1, wd); for (let x = y % 2 ? 3 : 0; x < w; x += 6) p.r(X + x, wy + y, 1, 3, wd); }
    else if (o.kind === 'stone') { const q = rng(w * 7 + wh); for (let y = 0; y < wh; y += 5) { p.r(X, wy + y, w, 1, wd); for (let x = Math.floor(q() * 6); x < w - 3; x += 6 + Math.floor(q() * 5)) p.r(X + x, wy + y, 1, Math.min(5, wh - y), wd).r(X + x + 1, wy + y + 1, 2, 1, wl); } }
    else if (o.kind === 'plank') for (let y = 3; y < wh; y += 4) p.r(X, wy + y, w, 1, wd);
    else { p.r(X, wy, 2, wh, '#8a5a3a').r(X + w - 2, wy, 2, wh, '#8a5a3a').r(X, wy + wh - 3, w, 3, '#8a5a3a').r(X + 2, wy + 4, 2, 1, wd).r(X + w - 9, wy + 9, 3, 1, wd); }
    p.r(X, wy, w, 3, 'rgba(34,28,58,.28)').r(X, wy, 1, wh, wl).r(X + w - 2, wy, 2, wh, 'rgba(34,28,58,.18)').r(X, wy + wh - 1, w, 1, wd);
    // çatı
    const [rd, rm, rl] = o.roof;
    if (o.flat) p.r(0, 0, w + 6, rh, rm).r(0, 0, w + 6, 2, rl).r(0, rh - 2, w + 6, 2, rd);
    else for (let y = 0; y < rh; y++) {
      const ins = Math.round((rh - y) * (o.slope || .55)), x0 = ins, ww = w + 6 - ins * 2;
      p.r(x0, y, ww, 1, y % 4 === 3 ? rd : y % 4 === 0 ? rl : rm);
      if (y % 4 !== 3) for (let x = (Math.floor(y / 4) % 2) * 3; x < w + 6; x += 6) if (x > x0 && x < x0 + ww - 1) p.r(x, y, 1, 1, rd);
      if (y === 0) p.r(x0, y, ww, 1, rl);
    }
    if (!o.flat) p.r(0, rh - 1, w + 6, 2, rd);
    p.glow = [];
    for (const [x, y, ww = 8, h = 9] of o.wins || []) {
      p.r(X + x - 1, wy + y - 1, ww + 2, h + 2, o.frame || '#6b3a1c').r(X + x, wy + y, ww, h, '#7cc7e6').r(X + x, wy + y, ww, 2, '#c5f0fb').r(X + x + (ww >> 1), wy + y, 1, h, o.frame || '#6b3a1c').r(X + x, wy + y + (h >> 1), ww, 1, o.frame || '#6b3a1c');
      if (o.box) p.r(X + x - 1, wy + y + h + 1, ww + 2, 2, '#8a5a3a').p('#ef5a86', X + x, wy + y + h).p('#ffd84a', X + x + 3, wy + y + h).p('#ef5a86', X + x + 6, wy + y + h);
      p.glow.push([X + x, wy + y + 1, ww, h]);
    }
    if (o.door) { const [x, dw, dh, dc] = o.door; p.r(X + x - 2, wy + wh - dh - 2, dw + 4, dh + 2, '#6b3a1c').r(X + x, wy + wh - dh, dw, dh, dc).r(X + x, wy + wh - dh, 1, dh, 'rgba(255,255,255,.35)').r(X + x + 2, wy + wh - dh + 2, dw - 4, Math.floor(dh / 2) - 2, 'rgba(0,0,0,.2)').r(X + x + dw - 3, wy + wh - Math.floor(dh / 2), 2, 2, G).r(X + x - 2, wy + wh, dw + 4, 2, '#b8b3cc'); }
    o.extra?.(p, X, wy);
    p.g.setTransform(1, 0, 0, 1, 0, 0); p.o();
    p.rh = rh; p.slopeW = o.flat ? 0 : o.slope || .55; return p;
  }
  const sign = (p, ic, x, y) => { p.r(x - 2, y - 2, 23, 21, '#6b3a1c').r(x, y, 19, 17, '#f3dca4'); p.g.drawImage(icon(ic).c, x, y - 1); };
  const BUILD = {
    home: () => house({w: 58, rh: 26, wh: 28, roof: ['#a02a2a', '#d8432f', '#ff8a6a'], wall: ['#d8c4a0', '#fff1d6', '#fffdf5'], wins: [[7, 8], [43, 8]], box: 1, door: [24, 10, 17, '#2f7fd0'], extra: (p) => { p.r(44, 2, 8, 13, '#a5614a').r(43, 1, 10, 3, '#c98a6a').e(32, 13, 5, 5, '#ffe58a').r(31, 9, 1, 9, '#a02a2a').r(27, 13, 10, 1, '#a02a2a'); }}),
    library: () => house({w: 78, rh: 24, wh: 36, slope: .3, kind: 'stone', roof: ['#1f4a80', '#2f6fb8', '#7fb8f0'], wall: ['#a8a2bd', '#d8d4e6', '#f6f4ff'], wins: [[7, 10, 9, 14], [21, 10, 9, 14], [48, 10, 9, 14], [62, 10, 9, 14]], frame: '#5d5878', door: [34, 11, 20, '#8a4a2a'], extra: (p, X, y) => { for (const x of [0, 17, 57, 73]) p.r(X + x, y + 2, 4, 33, '#f6f4ff').r(X + x + 3, y + 2, 1, 33, '#a8a2bd').r(X + x - 1, y + 1, 6, 2, '#fff').r(X + x - 1, y + 33, 6, 3, '#c3bfd6'); sign(p, 'book', 32, 3); }}),
    school: () => house({w: 98, rh: 24, wh: 36, slope: .5, kind: 'brick', roof: ['#3d4270', '#5a62a0', '#9aa4e0'], wall: ['#a8492f', '#cf6a45', '#f0a078'], wins: [[7, 7], [7, 21], [22, 7], [22, 21], [68, 7], [68, 21], [83, 7], [83, 21]], frame: '#fff1d6', door: [42, 14, 18, '#2f9a57'], extra: (p, X, y) => { p.r(X + 35, y - 14, 28, 24, '#cf6a45').t([[34, 10], [52, -2], [70, 10]], '#3d4270').r(X + 35, y - 14, 28, 1, '#a8492f').e(52, y - 2, 8, 8, '#6b3a1c').e(52, y - 2, 6.5, 6.5, '#fffbe8').r(51, y - 6, 1, 5, INK).r(51, y - 2, 4, 1, INK); }}),
    arcade: () => house({w: 74, rh: 16, wh: 34, flat: 1, kind: 'plaster', roof: ['#8a1f5c', '#d93b8a', '#ff9fd0'], wall: ['#2b2550', '#3f3878', '#6a60b0'], wins: [[7, 9, 16, 16], [51, 9, 16, 16]], frame: '#46d7e0', door: [31, 12, 20, '#f2b632'], extra: (p, X, y) => { p.r(20, 2, 40, 12, '#221c3a'); 'OYUN'.split('').forEach((c, i) => p.s(24 + i * 9, 4, LET[c], {x: ['#46f0e0', '#ffd84a', '#ff7fb0', '#8fff7a'][i]})); for (let x = 2; x < 78; x += 6) p.r(x, y + 1, 2, 2, x % 4 ? '#ffd84a' : '#46f0e0'); p.d(icon('pad'), 6 + X, y + 7).d(icon('star'), 50 + X, y + 7); }}),
    shop: () => house({w: 60, rh: 20, wh: 32, kind: 'plank', roof: ['#1f6a5a', '#2fa184', '#8ff0c8'], wall: ['#c79a66', '#e8c48e', '#fff0cf'], wins: [[5, 12, 18, 12]], door: [36, 11, 18, '#c4512b'], extra: (p, X, y) => { for (let x = 0; x < 64; x += 8) p.r(1 + x, y, 8, 7, x % 16 ? '#fff' : '#e4483b').e(5 + x, y + 7, 4, 2.5, x % 16 ? '#e8e4f5' : '#b83a2a'); p.d(icon('bag'), X + 4, y + 9); sign(p, 'shield', 24, 1); p.r(24, 1, 19, 17, '#f3dca4').d(icon('bag'), 24, 0); }}),
    tower: () => { const p = new P(50, 98); p.r(10, 30, 30, 64, '#b8b3cc'); const q = rng(5); for (let y = 30; y < 94; y += 6) { p.r(10, y, 30, 1, '#8f8aa8'); for (let x = 11 + q() * 5; x < 39; x += 7) p.r(x, y, 1, Math.min(6, 94 - y), '#8f8aa8'); } p.r(10, 30, 4, 64, '#e8e4f5').r(34, 30, 6, 64, '#8f8aa8').r(6, 26, 38, 6, '#d8d4e6').r(6, 31, 38, 1, '#8f8aa8').e(25, 25, 16, 18, ['#5a2f8a', '#8453c4', '#c9a0ff']).r(5, 27, 40, 17, 'rgba(0,0,0,0)').r(22, 8, 7, 18, '#221c3a').t([[24, 14], [40, 0], [45, 5], [29, 19]], '#f2b632').t([[40, 0], [45, 5], [43, 7], [38, 2]], '#fff3b0').r(7, 26, 36, 5, '#d8d4e6').r(7, 30, 36, 1, '#8f8aa8'); p.glow = []; for (const [x, y] of [[21, 40], [21, 57]]) { p.r(x - 1, y - 1, 10, 12, '#5d5878').r(x, y, 8, 10, '#7cc7e6').r(x, y, 8, 2, '#c5f0fb'); p.glow.push([x, y, 8, 10]); } p.r(17, 76, 16, 18, '#6b3a1c').r(19, 78, 12, 16, '#8453c4').r(28, 86, 2, 2, G).r(16, 94, 18, 2, '#c3bfd6'); return p.o(); },
    arena: () => { const p = new P(118, 72); const A = '#e8c48e', D = '#b8864e', L = '#fff0cf'; p.e(59, 24, 55, 20, D).e(59, 21, 55, 18, A).e(59, 21, 44, 12, '#8a5a3a').e(59, 24, 40, 9, '#f3dca4').r(4, 22, 110, 44, A).e(59, 22, 45, 12, '#8a5a3a').e(59, 25, 40, 9, '#f3dca4').r(4, 30, 110, 3, L).r(4, 33, 110, 1, D).r(4, 48, 110, 2, L).r(4, 50, 110, 1, D).r(4, 64, 110, 3, D); p.glow = []; const arch = (x, y, w, h) => { p.r(x, y + 3, w, h - 3, '#5a3420').e(x + w / 2, y + 4, w / 2, 4, '#5a3420'); p.glow.push([x + 1, y + 4, w - 2, h - 4]); }; for (let i = 0; i < 9; i++) arch(9 + i * 12, 35, 7, 12); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) arch(9 + i * 12, 52, 7, 13); p.r(45, 46, 28, 20, L).r(45, 46, 28, 2, '#fff').e(59, 55, 10, 8, '#3a2030').r(49, 55, 20, 11, '#3a2030'); for (let x = 51; x < 69; x += 4) p.r(x, 50, 1, 16, '#8f8aa8'); p.r(49, 57, 20, 1, '#8f8aa8'); p.r(4, 22, 3, 44, L).r(110, 22, 4, 44, D); for (const [x, c] of [[14, '#e4483b'], [38, '#3f7fd1'], [74, '#3f7fd1'], [98, '#e4483b']]) p.r(x, 18, 8, 15, c).t([[x, 33], [x + 8, 33], [x + 4, 29]], A).r(x + 3, 21, 2, 6, G); for (const x of [6, 58, 110]) p.r(x, 2, 1, 18, BD).t([[x + 1, 2], [x + 8, 4], [x + 1, 7]], x === 58 ? G : R); return p.o(); },
    ship: () => { const p = new P(84, 84); p.r(40, 6, 3, 54, '#8a5a3a').r(18, 18, 2, 40, '#8a5a3a').t([[43, 10], [70, 18], [68, 46], [43, 46]], '#fff7e6').t([[43, 10], [70, 18], [69, 24], [43, 17]], '#e4483b').t([[43, 30], [69, 32], [69, 39], [43, 38]], '#e4483b').t([[39, 12], [39, 46], [22, 46]], '#e8dcc6').t([[18, 20], [18, 42], [6, 42]], '#fff7e6').t([[43, 1], [54, 4], [43, 8]], '#2f9a57').t([[2, 52], [80, 52], [72, 76], [12, 76]], '#9a5b2e').r(3, 52, 77, 3, '#d99a5a').t([[7, 64], [76, 64], [74, 69], [9, 69]], '#6b3a1c').r(1, 48, 14, 6, '#9a5b2e').r(1, 48, 14, 2, '#d99a5a').t([[78, 53], [84, 44], [83, 50], [79, 56]], '#6b3a1c'); p.glow = []; for (const x of [18, 32, 46, 60]) { p.e(x + 3, 60, 3, 3, '#221c3a').e(x + 3, 60, 2, 2, '#7cc7e6'); p.glow.push([x + 1, 58, 4, 4]); } return p.o(); },
    light: () => { const p = new P(38, 92); p.t([[11, 28], [27, 28], [32, 86], [6, 86]], '#fff7e6').t([[10, 40], [28, 40], [29, 52], [9, 52]], '#e4483b').t([[8, 64], [30, 64], [31, 76], [7, 76]], '#e4483b').t([[23, 28], [27, 28], [32, 86], [26, 86]], 'rgba(34,28,58,.2)').r(8, 24, 22, 5, '#5d5878').r(12, 10, 14, 14, '#ffe58a').r(12, 10, 2, 14, '#5d5878').r(18, 10, 2, 14, '#5d5878').r(24, 10, 2, 14, '#5d5878').t([[9, 10], [19, 1], [29, 10]], '#a02a2a').r(15, 74, 8, 12, '#6b3a1c'); p.glow = [[12, 10, 14, 14]]; return p.o(); },
    board: () => { const p = new P(38, 36); p.r(5, 10, 3, 24, BD).r(30, 10, 3, 24, BD).r(2, 6, 34, 20, BR).r(4, 8, 30, 16, '#e0b070').t([[0, 7], [19, 0], [38, 7]], R).r(6, 10, 8, 10, W).r(16, 10, 7, 8, '#ffe58a').r(25, 11, 7, 10, W).p(R, 10, 10, 19, 10, 28, 11).r(7, 13, 6, 1, S).r(7, 15, 5, 1, S).r(17, 13, 5, 1, GD).r(26, 14, 5, 1, S).r(26, 16, 4, 1, S); return p.o(); }
  };
  const LET = {O: ['.xxxx.', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', '.xxxx.'], Y: ['xx..xx', 'xx..xx', '.xxxx.', '..xx..', '..xx..', '..xx..', '..xx..'], U: ['xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', '.xxxx.'], N: ['xx..xx', 'xxx.xx', 'xxxxxx', 'xxxxxx', 'xx.xxx', 'xx..xx', 'xx..xx']};
  const building = id => once('b' + id, 1, 1, () => BUILD[id]());
  // Çatıya kar: her sütunun en üstündeki pikselleri beyazlatır
  const snowy = (key, src) => once('snow' + key, src.w, src.h, p => {
    p.d(src, 0, 0); const d = src.g.getImageData(0, 0, src.w, src.h).data;
    for (let x = 1; x < src.w - 1; x++) for (let y = 0; y < src.h * .6; y++) if (d[(y * src.w + x) * 4 + 3] > 120) { const n = 3 + (x * 7 % 5 > 2 ? 1 : 0) + (x * 3 % 7 === 0 ? 2 : 0); p.r(x, y + 1, 1, n, '#ffffff').r(x, y + n + 1, 1, 1, '#bcd6ee'); break; }
    p.glow = src.glow;
  });

  /* ---------- Doğa ---------- */
  const SEASON = {
    kis: {g: ['#c9dcec', '#e4f0f8', '#ffffff'], tree: ['#1f5a4a', '#2f7f62', '#eaf6ff'], path: ['#b8a68f', '#dccdb4', '#f2e8d6']},
    ilkbahar: {g: ['#57a548', '#79c75a', '#a4e277'], tree: ['#c9608f', '#f29ac0', '#ffd6e6'], path: ['#c99a5e', '#ecc88a', '#fbe4b4']},
    yaz: {g: ['#3f9a4c', '#5fbf5a', '#94de72'], tree: ['#1f7a45', '#36a354', '#8fdc68'], path: ['#c99a5e', '#ecc88a', '#fbe4b4']},
    sonbahar: {g: ['#93a043', '#b9bd55', '#d9d67a'], tree: ['#a8431f', '#e07a2c', '#ffc25a'], path: ['#b98a55', '#dcb67c', '#f3d8a8']}
  };
  const tree = (s, v) => once('tree' + s + v, 34, 44, p => {
    const c = SEASON[s].tree;
    if (v === 1 || s === 'kis') { const k = s === 'kis' ? c : ['#1f5a4a', '#2f7f62', '#63b27f']; p.r(14, 34, 6, 8, BD).r(14, 34, 2, 8, BR); for (const [y, r] of [[16, 9], [25, 12], [35, 15]]) p.t([[17, y - 14], [17 + r, y], [17 - r, y]], k[1]).t([[17, y - 14], [17 + r, y], [19, y]], k[0]).t([[17, y - 14], [18, y - 9], [17 - r + 3, y - 1]], k[2]); if (s === 'kis') for (const [y, r] of [[16, 9], [25, 12], [35, 15]]) for (let x = -r; x <= r; x += 3) p.r(17 + x, y - 1 - (Math.abs(x) < 4 ? 1 : 0), 2, 2, '#fff'); }
    else { p.r(14, 28, 6, 14, BD).r(14, 28, 2, 14, BR).e(17, 17, 15, 13, c[0]).e(10, 20, 9, 8, c[1]).e(24, 19, 8, 8, c[1]).e(16, 12, 11, 9, c[1]).e(12, 9, 6, 4, c[2]).e(24, 14, 3, 2, c[2]).e(8, 17, 3, 2, c[2]); }
    p.o();
  });
  const bush = s => once('bush' + s, 20, 14, p => { const c = SEASON[s].tree; p.e(6, 8, 5, 5, c).e(13, 7, 6, 6, c).p(s === 'kis' ? '#e4483b' : '#ffd84a', 6, 6, 12, 5, 15, 9, 9, 9); p.o(); });
  const lamp = () => once('lamp', 12, 32, p => { p.r(5, 9, 2, 20, '#3b3f6b').r(3, 28, 6, 3, '#3b3f6b').r(2, 3, 8, 7, '#ffe58a').r(2, 3, 8, 1, '#3b3f6b').r(1, 2, 10, 1, '#3b3f6b').r(4, 1, 4, 1, '#3b3f6b'); p.o(); });
  const fountain = f => once('fnt' + f, 50, 42, p => { p.e(25, 30, 23, 10, '#8f8aa8').e(25, 28, 23, 10, '#d8d4e6').e(25, 28, 19, 7, '#3f9ad8').r(22, 12, 6, 16, '#b8b3cc').r(22, 12, 2, 16, '#f6f4ff').e(25, 13, 10, 3.5, '#d8d4e6').e(25, 12, 8, 2, '#5cb8ec').r(24, 4 - f % 2, 2, 8, '#c5f0fb'); for (let i = 0; i < 5; i++) { const y = 14 + (i * 3 + f * 2) % 13; p.r(16 - (i % 2), y, 1, 3, '#c5f0fb').r(33 + (i % 2), y, 1, 3, '#c5f0fb'); } p.r(12 + f * 3, 28 + f % 2, 5, 1, '#c5f0fb').r(30 - f * 2, 31, 5, 1, '#c5f0fb'); p.o(); });
  /* CSS için: tuvali <img>/<canvas> olarak ver */
  const url = src => (src.url ||= src.c.toDataURL());
  const img = (src, k = 3, alt = '', cls = '') => `<img class="px ${cls}" src="${url(src)}" width="${src.w * k}" height="${src.h * k}" alt="${alt}"${alt ? '' : ' aria-hidden="true"'}>`;
  return {P, INK, pet, petSmall, hero, LOOKS, monster, MON, TOPICMON, icon, wordArt, building, snowy, SEASON, tree, bush, lamp, fountain, ITEMS, ITEM, SLOT, img, url, rng};
})();
