'use strict';
// Öğrenme mantığı: sorular, tekrar planı, puanlar, seviye testi ve savaş sahnesi
const Game = (() => {
  const {day, plus, shuffle, norm, others, blank} = Rules;
  const LV = ['A1', 'A2', 'B1', 'B2'], STEP = [1, 3, 7, 14, 30];
  const SK = {grammar: ['Dilbilgisi', 'blocks'], vocabulary: ['Kelime kullanımı', 'book'], meanings: ['Kelime anlamı', 'brain'], reading: ['Okuma', 'paper'], listening: ['Dinleme', 'ears'], writing: ['Yazma', 'pencil'], communication: ['Günlük iletişim', 'chat']};
  let C, st, byEn = {}, byId = {};
  const fresh = () => ({v: 1, pet: '', look: {skin: 0, hair: 1, shirt: 1, style: 0}, xp: 0, coins: 60, done: 0, streak: {n: 0, last: '', best: 0}, known: {}, saved: {}, srs: {}, review: {}, seen: {}, path: {}, resume: null, level: null, src: null, test: null, coach: {days: [], ok: 0, n: 0}, bankSeen: {}, owned: [], wear: {}, set: {theme: 'auto', size: 0, still: false, voice: true, sfx: true, music: false, plain: false}, tour: false, lastErr: null, daily: {}, acts: {}, best: {}, got: [], arenaSeen: {}, ach: []});
  function init(c) { C = c; for (const w of C.words) byEn[w.en] = w; for (const q of [...C.bank, ...C.topics.flatMap(t => t.main)]) byId[q.id] = q; }
  function load(s) { const f = fresh(); st = {...f, ...(s || {})}; for (const k of ['set', 'streak', 'coach', 'daily']) st[k] = {...f[k], ...(st[k] || {})}; return st; }
  const save = () => API.save(st);
  const today = () => { if (st.daily.day !== day()) st.daily = {day: day(), mission: false, review: false, npc: []}; return st.daily; };
  const levelOf = xp => { let l = 1, need = 100, x = xp; while (x >= need) { x -= need; l++; need = 100 + (l - 1) * 25; } return {l, x, need}; };
  const streak = () => { const s = st.streak, t = day(), live = s.last === t || s.last === plus(t, -1); return {n: live ? s.n : 0, best: Math.max(s.best, s.n), today: s.last === t}; };
  const topic = id => C.topics.find(t => t.id === id);

  /* ----- Kelime soruları ----- */
  const near = (w, n) => { const a = others(w, C.words.filter(x => x.t === w.t), n); return a; };
  function wordQ(w, kind) {
    if (kind === 'fill' && !blank(w)) kind = 'tr';
    const o = near(w, 3), base = {id: 'w-' + kind + '-' + w.en, word: w.en, sk: kind === 'listen' ? 'listening' : kind === 'type' ? 'writing' : kind === 'fill' ? 'vocabulary' : 'meanings'}, why = key => Object.fromEntries([w, ...o].map(x => [x[key], `“${x.en}” = ${x.tr}. ${x.ex}`]));
    if (kind === 'en') return {...base, q: `“${w.tr}” nasıl denir?`, trq: 1, opts: shuffle([w, ...o].map(x => x.en)), a: w.en, hint: w.ex.replace(new RegExp(w.en.replace(/[?]/g, '\\?'), 'i'), '…'), why: why('en')};
    if (kind === 'fill') return {...base, q: blank(w), sub: w.tr, opts: shuffle([w, ...o].map(x => x.en)), a: w.en, hint: `Boşluğa “${w.tr}” anlamındaki ifade gelir.`, why: why('en')};
    if (kind === 'listen') return {...base, q: 'Duyduğun ifadenin anlamı ne?', trq: 1, say: w.en + '. ' + w.ex, opts: shuffle([w, ...o].map(x => x.tr)), a: w.tr, hint: 'İfade önce tek başına, sonra bir cümlede söylenir.', why: why('tr')};
    if (kind === 'build') return {...base, sk: 'grammar', q: `Cümleyi kur: ${w.en} (${w.tr})`, trq: 1, build: w.ex.split(' '), opts: shuffle(w.ex.split(' ')), a: w.ex, hint: 'Büyük harfle başlayan parçadan başla. Nokta en sona gelir.'};
    if (kind === 'type') return {...base, q: `İngilizcesini yaz: “${w.tr}”`, trq: 1, sub: w.en.split(' ').map(x => x[0] + ' _'.repeat(Math.max(0, x.length - 1))).join('   '), accept: [w.en], a: w.en, hint: w.ex.replace(new RegExp(w.en.replace(/[?]/g, '\\?'), 'i'), '…')};
    return {...base, id: 'w-tr-' + w.en, q: `“${w.en}” ne demek?`, sub: w.ex, opts: shuffle([w, ...o].map(x => x.tr)), a: w.tr, hint: 'Örnek cümledeki öteki kelimelerden yararlan.', why: why('tr')};
  }
  const bankQ = q => ({...q, opts: q.build ? shuffle(q.opts) : q.opts && shuffle(q.opts), sk: q.sk || (q.say ? 'listening' : q.build ? 'grammar' : 'vocabulary')});
  const rebuild = id => { if (id.startsWith('w-')) { const [, k, ...r] = id.split('-'), w = byEn[r.join('-')]; return w && wordQ(w, k); } return byId[id] && bankQ(byId[id]); };
  const kindFor = () => { const i = LV.indexOf(st.level || 'A1'); return shuffle([['tr', 'en'], ['tr', 'en', 'fill'], ['en', 'fill', 'listen'], ['fill', 'type', 'en']][i])[0]; };
  const words = n => { const fresh = shuffle(C.words.filter(w => !st.seen[w.en])), old = shuffle(C.words.filter(w => st.seen[w.en])); return [...fresh.slice(0, Math.ceil(n * .7)), ...old, ...fresh.slice(Math.ceil(n * .7))].slice(0, n); };
  function skillItems(sk, n, lv = st.level || 'A1') {
    const b = shuffle(C.bank.filter(q => q.sk === sk && q.lv === lv)).sort((x, y) => (st.bankSeen[x.id] || 0) - (st.bankSeen[y.id] || 0)), kind = {vocabulary: 'fill', meanings: LV.indexOf(lv) > 1 ? 'en' : 'tr', listening: 'listen', writing: 'type', grammar: 'build'}[sk];
    const nb = kind && n > 2 ? Math.ceil(n * .6) : n, out = b.slice(0, nb).map(bankQ);
    if (out.length < n && kind) out.push(...words(60).filter(w => kind !== 'build' || w.ex.split(' ').length < 9 && w.ex.split(' ').length > 3).filter(w => kind !== 'type' || w.en.length < 20).slice(0, n - out.length).map(w => wordQ(w, kind)));
    return shuffle(out);
  }
  const mixed = lv => shuffle(Object.keys(SK)).flatMap(s => skillItems(s, 1, lv));

  /* ----- Aralıklı tekrar ----- */
  function srs(id, ok) {
    const t = day(), c = st.srs[id];
    if (!ok) st.srs[id] = {s: -1, due: t, day: t};
    else if (!c) st.srs[id] = {s: 0, due: plus(t, 1), day: t};
    else if (c.day === t) { if (c.s === -1) c.due = plus(t, 1); }
    else if (t >= c.due) { const s = Math.min(c.s + 1, 4); st.srs[id] = {s, due: plus(t, STEP[s]), day: t}; } else c.day = t;
  }
  function reviewPlan() {
    const t = day(), due = Object.entries(st.srs).filter(([, c]) => c.due <= t).sort((a, b) => a[1].s - b[1].s || (a[1].due < b[1].due ? -1 : 1)).map(([id]) => id);
    return {due: due.length, items: [...due.slice(0, 5).map(id => id.startsWith('w-') ? rebuild(id) : byEn[id] ? wordQ(byEn[id], kindFor()) : rebuild(id)).filter(Boolean), ...words(5).map(w => wordQ(w, kindFor()))].slice(0, 5)};
  }
  const mistakes = () => Object.keys(st.review).map(rebuild).filter(Boolean);

  /* ----- Yolculuk ----- */
  const parts = t => { const w = C.words.filter(x => x.t === t.id), out = [{n: 'Ana görev', main: 1}]; for (let i = 0; i < w.length; i += 8) out.push({n: 'Kelime turu ' + (i / 8 + 1), w: w.slice(i, i + 8)}); out.at(-1).boss = 1; return out; };
  const stars = (t, i) => st.path[t + '-' + i] || 0;
  const pathItems = (t, i) => { const p = parts(t)[i]; if (p.main) return t.main.map(bankQ); const k = ['tr', 'en', 'fill', 'listen', 'tr', 'build', 'en', 'fill']; return p.w.map((w, j) => wordQ(w, k[j] === 'build' && (w.ex.split(' ').length > 9 || w.ex.split(' ').length < 4) ? 'tr' : k[j])); };
  const nextStop = () => { for (const t of C.topics) { const p = parts(t); for (let i = 0; i < p.length; i++) if (!stars(t.id, i)) return {t, i, part: p[i]}; } return {t: C.topics[0], i: 0, part: parts(C.topics[0])[0], all: 1}; };

  /* ----- Seviye testi: her cevap dört seviyenin olasılığını günceller ----- */
  const prob = (L, q, n) => { const g = n ? 1 / n : .05; return g + (.96 - g) / (1 + Math.exp(-2.2 * (L - q + .8))); };
  function estimate(list) { let p = [.25, .25, .25, .25]; for (const a of list) p = p.map((v, L) => { const x = prob(L, a.lv, a.n); return v * (a.ok ? x : 1 - x); }); const s = p.reduce((a, b) => a + b, 0) || 1; p = p.map(v => v / s); return {p, mean: p.reduce((a, v, i) => a + v * i, 0), best: p.indexOf(Math.max(...p))}; }
  function nextTest(list) { const sk = Object.keys(SK)[list.length % 7], used = new Set(list.map(a => a.id)); let L = list.length < 2 ? 0 : Math.round(estimate(list).mean); for (const l of [L, L + 1, L - 1, L + 2, L - 2, 3, 0]) { const c = shuffle(C.bank.filter(q => q.sk === sk && q.lv === LV[l] && !used.has(q.id))); if (c.length) return bankQ(c[0]); } }
  function advice() { const c = st.coach; if (!st.level || c.days.length < 3 || c.n < 20) return null; const r = c.ok / c.n, i = LV.indexOf(st.level); if (r >= .85 && i < 3) return {to: LV[i + 1], up: 1, r}; if (r <= .45 && i > 0) return {to: LV[i - 1], up: 0, r}; return null; }

  /* ----- Cevap ve tur sonu ----- */
  function answered(q, ok, given, src, first) {
    API.log({src, sk: q.sk || 'meanings', id: q.id, q: q.word ? q.word + ' · ' + q.q : q.q, a: given, ok, ex: q.a});
    if (!first) return;
    const a = st.acts[q.sk] ||= [0, 0]; a[1]++; if (ok) a[0]++;
    if (q.lv) st.bankSeen[q.id] = (st.bankSeen[q.id] || 0) + 1;
    if (q.lv === st.level || q.word && st.level) { const c = st.coach, d = day(); if (!c.days.includes(d)) c.days.push(d); c.n++; if (ok) c.ok++; if (c.n > 80) { c.n = Math.round(c.n / 2); c.ok = Math.round(c.ok / 2); } }
    srs(q.word || q.id, ok); if (ok) { delete st.review[q.id]; if (q.word) st.seen[q.word] = 1; } else { st.review[q.id] = 1; st.lastErr = {q: q.q, sub: q.sub || '', given, a: q.a, hint: q.hint, word: q.word || null}; }
  }
  const ACH = [['ilk', 'İlk Adım', 'İlk turunu bitir', 'flag', () => st.done >= 1], ['on', 'Çalışkan', '10 tur bitir', 'sword', () => st.done >= 10], ['elli', 'Usta', '50 tur bitir', 'trophy', () => st.done >= 50], ['s3', 'Kıvılcım', '3 gün üst üste çalış', 'flame', () => st.streak.best >= 3 || st.streak.n >= 3], ['s10', 'Mavi Alev', '10 gün üst üste çalış', 'flame2', () => st.streak.best >= 10 || st.streak.n >= 10],
    ['k25', 'Koleksiyoncu', '25 kelimeyi doğru bil', 'cards', () => Object.keys(st.seen).length >= 25], ['k100', 'Kelime Kurdu', '100 kelimeyi doğru bil', 'book', () => Object.keys(st.seen).length >= 100], ['k250', 'Sözlük', '250 kelimeyi doğru bil', 'brain', () => Object.keys(st.seen).length >= 250], ['kusursuz', 'Kusursuz', 'Bir turu hatasız bitir', 'star', () => st.perfect], ['ada', 'Ada Fatihi', 'Bir adanın bütün bölümlerini bitir', 'map', () => C.topics.some(t => parts(t).every((_, i) => stars(t.id, i)))],
    ['stil', 'Moda İkonu', '5 süs topla', 'bag', () => st.owned.length >= 5], ['yagmur', 'Fırtına Avcısı', 'Kelime Yağmuru’nda 20 puan yap', 'rain', () => (st.best.rain || 0) >= 20]];
  function award(r) { // r: {type, ok, n, key, day}
    const t = today(), pct = r.ok / r.n, s = pct >= .9 ? 3 : pct >= .6 ? 2 : 1; let xp = r.ok * 10, coins = r.ok * 2 + s * 3, bonus = '';
    if (r.type === 'daily' && !t.mission) { t.mission = true; xp += 20; coins += 15; bonus = 'Günün görevi tamamlandı! +20 XP, +15 altın'; }
    if (r.type === 'review' && !t.review) { t.review = true; coins += 5; bonus = 'Bugünkü tekrarın tamam! +5 altın'; }
    if (r.type === 'path') { if (!st.path[r.key]) { coins += 10; bonus = 'Yeni bölüm bitti! +10 altın'; } st.path[r.key] = Math.max(st.path[r.key] || 0, s); }
    if (pct === 1) st.perfect = 1;
    const l0 = levelOf(st.xp).l; st.xp += xp; st.coins += coins; st.done++;
    const l1 = levelOf(st.xp).l; if (l1 > l0) { st.coins += 25; }
    const d = day(), cur = streak(); let mile = 0; if (st.streak.last !== d) { st.streak = {n: cur.n + 1, last: d, best: Math.max(cur.best, cur.n + 1)}; if ([1, 2, 3, 7, 10, 20, 30, 50, 100].includes(st.streak.n)) mile = st.streak.n; }
    const ach = badges(); save(); return {xp, coins, stars: s, bonus, up: l1 > l0 ? l1 : 0, mile, ach};
  }
  function badges() { const n = ACH.filter(([id, , , , f]) => !st.ach.includes(id) && f()); n.forEach(a => { st.ach.push(a[0]); st.coins += 20; }); return n; }

  /* ----- Savaş sahnesi 224x84 ----- */
  const BG = {appearance: ['#5aa9d6', '#a9def0', '#7f9fd0', '#8f8aa8', 'stone'], personality: ['#f0a07a', '#ffe0b0', '#d9788a', '#6fae5a', 'grass'], routines: ['#6fc0ea', '#d6f3ff', '#7fb8a0', '#e0b070', 'wood'], questions: ['#2f2a68', '#6a4fa0', '#41387f', '#4a7a5a', 'grass'], transfer: ['#7a2440', '#f08a4a', '#5a2038', '#7a5a50', 'stone'], food: ['#ffb8d0', '#fff0dc', '#f090b0', '#f0c890', 'wood'], travel: ['#3f9ad8', '#bfeaff', '#f3dca4', '#ecc88a', 'sand'], nature: ['#4a9a7a', '#c8f0b0', '#2f7a5a', '#5fbf5a', 'grass'], town: ['#5ab8e8', '#cdf1ff', '#6fb87a', '#79c75a', 'grass'], arena: ['#f0b060', '#ffe8b8', '#c08040', '#f3dca4', 'sand']};
  const bg = id => { const k = BG[id] ? id : 'town'; bg.c ||= {}; if (bg.c[k]) return bg.c[k]; const [a, b, h, f, kind] = BG[k], p = new Art.P(224, 84), r = Art.rng(k.length * 31); const mix = (x, y, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(x.slice(i, i + 2), 16) * (1 - t) + parseInt(y.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
    for (let y = 0; y < 60; y += 4) p.r(0, y, 224, 4, mix(a, b, y / 56)); if (k === 'questions') for (let i = 0; i < 40; i++) p.r(r() * 224, r() * 44, 1, 1, '#fff'); p.e(180, 18, 10, 10, k === 'questions' ? '#f6f1ff' : '#fff3b0'); if (k !== 'questions') for (const [x, y] of [[30, 14], [96, 8], [140, 24]]) p.e(x, y, 12, 4, '#ffffffcc').e(x + 8, y - 3, 7, 4, '#ffffffcc');
    for (let x = 0; x < 224; x++) { const y = Math.round(44 + Math.sin(x / 19 + k.length) * 6 + Math.sin(x / 7) * 2); p.r(x, y, 1, 30, h).r(x, y + 7 + Math.round(Math.sin(x / 11) * 3), 1, 30, mix(h, f, .5)); }
    if (k === 'arena') for (let i = 0; i < 12; i++) { p.r(i * 20, 30, 20, 30, '#d8a868').r(i * 20 + 5, 38, 10, 20, '#7a4a30').e(i * 20 + 10, 38, 5, 5, '#7a4a30'); for (let j = 0; j < 4; j++) p.e(i * 20 + 3 + j * 5, 29, 2, 2, ['#e4483b', '#3f8fe0', '#ffcf3f', '#3fae62'][(i + j) % 4]); }
    if (kind === 'grass' && k !== 'questions') { p.d(Art.tree('yaz', 0), 88, 14).d(Art.tree('yaz', 1), 120, 14); } if (k === 'travel') p.d(Art.building('ship'), 74, -22); if (k === 'food') p.d(Art.building('shop'), 80, 4); if (k === 'routines') p.d(Art.building('home'), 78, 2); if (k === 'transfer') p.d(Art.building('tower'), 92, -38);
    p.r(0, 58, 224, 26, f).r(0, 58, 224, 2, mix(f, '#ffffff', .35)); for (let i = 0; i < 46; i++) { const x = r() * 220, y = 62 + r() * 20; kind === 'grass' ? p.r(x, y, 1, 2, mix(f, '#000000', .2)).r(x + 2, y, 1, 2, mix(f, '#000000', .2)) : p.r(x, y, 3 + r() * 5, 1, mix(f, '#000000', .16)); }
    if (kind === 'wood') for (let y = 64; y < 84; y += 6) p.r(0, y, 224, 1, mix(f, '#000000', .2)); return bg.c[k] = p; };
  class Scene {
    constructor(cv, o) { Object.assign(this, {cv, g: cv.getContext('2d'), hp: 1, shown: 1, hearts: 3, fx: [], t: 0, shake: 0, lunge: 0, hurt: 0, mood: ''}, o); cv.width = 224; cv.height = 84; this.last = performance.now(); this.on = true; const f = now => { if (!this.on || !cv.isConnected) return; const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.t += dt; this.draw(dt); requestAnimationFrame(f); }; this.draw(0); requestAnimationFrame(f); }
    stop() { this.on = false; }
    hit(hp, txt = '') { this.hp = hp; this.mood = 'happy'; this.lunge = 1; this.fx.push({k: 'star', x: 66, y: 40, a: 0, txt}); if (hp <= 0) this.dead = this.t + .5; }
    ouch() { this.mood = 'sad'; this.hurt = 1; this.hearts = Math.max(0, this.hearts - 1); this.fx.push({k: 'orb', x: 158, y: 38, a: 0}); }
    idle() { this.mood = ''; }
    draw(dt) {
      const g = this.g, S = st?.set.still, t = S ? 0 : this.t; g.imageSmoothingEnabled = false; const sh = this.shake > 0 && !S ? Math.round(Math.sin(this.t * 60) * this.shake * 3) : 0; this.shake -= dt * 3; g.setTransform(1, 0, 0, 1, sh, 0); g.drawImage(bg(this.bg).c, 0, 0);
      this.lunge = Math.max(0, this.lunge - dt * 2.4); this.hurt = Math.max(0, this.hurt - dt * 1.8); this.shown += (this.hp - this.shown) * Math.min(1, dt * 6 + (S ? 1 : 0));
      const px = 22 + Math.round(Math.sin(this.lunge * Math.PI) * 16) - Math.round(this.hurt * 4), py = 24 + Math.round(Math.sin(t * 3)); g.fillStyle = 'rgba(34,28,58,.28)'; g.fillRect(px + 8, 76, 32, 3);
      g.drawImage(Art.pet(st?.pet || 'woody', st?.wear || {}, this.mood || (Math.floor(t * 2) % 9 === 8 ? 'blink' : '')).c, px, py);
      const m = Art.monster(this.mon), gone = this.dead && this.t > this.dead, k = gone ? Math.min(1, (this.t - this.dead) * 1.6) : 0; if (k < 1) { const mx = 156 + (this.mhit > this.t ? Math.round(Math.sin(this.t * 70) * 3) : 0), my = 32 + Math.round(Math.sin(t * 2.4 + 1) * 1.5) + Math.round(k * 34); g.fillRect(162, 76, 34, 3); g.globalAlpha = 1 - k; g.drawImage(m.c, 0, 0, 46, Math.round(46 * (1 - k)), mx, my, 46, Math.round(46 * (1 - k))); if (this.mhit > this.t) { g.globalCompositeOperation = 'lighter'; g.drawImage(m.c, mx, my); g.globalCompositeOperation = 'source-over'; } g.globalAlpha = 1; }
      const bar = (x, w, v, c) => { g.fillStyle = Art.INK; g.fillRect(x - 1, 21, w + 2, 6); g.fillStyle = '#5d5878'; g.fillRect(x, 22, w, 4); g.fillStyle = c; g.fillRect(x, 22, Math.round(w * Math.max(0, v)), 4); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x, 22, Math.round(w * Math.max(0, v)), 1); }; if (!this.nohp) { bar(154, 50, this.shown, this.shown > .5 ? '#3fae62' : this.shown > .25 ? '#f2b632' : '#e4483b'); for (let i = 0; i < 3; i++) { g.globalAlpha = i < this.hearts ? 1 : .28; g.drawImage(Art.icon('heart').c, 6 + i * 13, 4, 12, 12); } g.globalAlpha = 1; }
      this.fx = this.fx.filter(f => { f.a += dt * (S ? 4 : 1.9); if (f.k === 'star') { const x = 62 + Math.min(1, f.a) * 112, y = 44 - Math.sin(Math.min(1, f.a) * Math.PI) * 24; if (f.a < 1) { g.drawImage(Art.icon('star').c, Math.round(x) - 9, Math.round(y) - 9); for (let i = 1; i < 4; i++) { g.fillStyle = '#fff3b0'; g.fillRect(Math.round(x - i * 9), Math.round(y + i * 2), 2, 2); } } else if (!f.b) { f.b = 1; this.mhit = this.t + .35; this.shake = .8; } return f.a < 1.9 && (f.a < 1 || this.pop(f)); } const x = 160 - Math.min(1, f.a) * 108; g.fillStyle = '#8453c4'; if (f.a < 1) { g.fillRect(Math.round(x), 44, 8, 8); g.fillStyle = '#e0c0ff'; g.fillRect(Math.round(x) + 2, 46, 3, 3); } return f.a < 1; });
    }
    pop(f) { const g = this.g, y = 30 - Math.round((f.a - 1) * 14); g.font = '16px Kasaba,sans-serif'; g.textAlign = 'center'; g.fillStyle = Art.INK; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillText(f.txt, 180 + a, y + b); g.fillStyle = '#ffd84a'; g.fillText(f.txt, 180, y); return true; }
  }
  return {init, load, save, fresh, get st() { return st; }, get C() { return C; }, LV, SK, ACH, byEn, today, levelOf, streak, topic, wordQ, rebuild, words, skillItems, mixed, kindFor, reviewPlan, mistakes, parts, stars, pathItems, nextStop, estimate, nextTest, advice, answered, award, badges, Scene, bg};
})();
