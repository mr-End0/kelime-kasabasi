'use strict';
// Veri katmanı. Sunucu varsa /api adreslerini, yoksa bu cihazdaki kaydı kullanır. İki tarafın yanıt biçimi aynıdır.
const Rules = (() => {
  const MODES = {words: ['Kelime eşleştir', 60, 'Üç İngilizce kelimeyi Türkçesiyle eşleştir.', 'pair'], sentences: ['Cümle diz', 90, 'Parçalara doğru sırayla dokun.', 'blocks'], listening: ['Dinle ve seç', 60, 'Kelimeyi dinle, anlamını seç.', 'ears'],
    typing: ['Hızlı yaz', 75, 'İpucundan İngilizce ifadeyi bul ve yaz.', 'pencil'], sorting: ['Konuya ayır', 45, 'Kelimeyi doğru konuya gönder.', 'cards'], detective: ['Çeviri dedektifi', 60, 'Yanlış çevrilmiş tek satırı bul.', 'tele']};
  const day = (ms = Date.now()) => new Date(ms + 108e5).toISOString().slice(0, 10); // İstanbul günü (UTC+3)
  const week = (d = day()) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10); };
  const plus = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const shuffle = (a, r = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const norm = s => String(s).toLowerCase().replace(/[’‘`´]/g, "'").replace(/[.,!?;:“”"]/g, '').replace(/\s+/g, ' ').trim();
  const others = (w, words, n) => { const out = [], tr = new Set([w.tr]), en = new Set([w.en]); for (const x of shuffle(words)) if (!tr.has(x.tr) && !en.has(x.en)) { tr.add(x.tr); en.add(x.en); out.push(x); if (out.length === n) break; } return out; };
  const blank = w => { const i = w.ex.toLowerCase().indexOf(w.en.toLowerCase()); return i < 0 ? null : w.ex.slice(0, i) + '___' + w.ex.slice(i + w.en.length); };
  function question(mode, C) { // {pub, ans, show, en}
    const words = C.words, w = words[Math.floor(Math.random() * words.length)], pick = f => { let x; do x = words[Math.floor(Math.random() * words.length)]; while (!f(x)); return x; };
    if (mode === 'words') { const l = [w, ...others(w, words, 2)], r = shuffle(l); return {pub: {left: l.map(x => x.en), right: r.map(x => x.tr)}, ans: l.map(x => r.indexOf(x)), show: l.map(x => x.en + ' = ' + x.tr).join(' · '), en: w.en}; }
    if (mode === 'sentences') { const s = pick(x => { const n = x.ex.split(' ').length; return n > 3 && n < 9; }), p = s.ex.split(' '); let q; do q = shuffle(p); while (q.join() === p.join()); return {pub: {parts: q, tr: s.en + ' = ' + s.tr}, ans: s.ex, show: s.ex, en: s.en}; }
    if (mode === 'typing') { const s = pick(x => x.en.length < 22 && !x.en.includes('?') && blank(x)); return {pub: {tr: s.tr, ex: blank(s), hint: s.en.split(' ').map(x => x[0] + ' _'.repeat(x.length - 1)).join('   ')}, ans: s.en, show: s.en, en: s.en}; }
    if (mode === 'sorting') { const ts = C.topics.filter(t => t.id !== 'transfer'), s = pick(x => x.t !== 'transfer'), t = ts.find(x => x.id === s.t), o = shuffle([t, ...shuffle(ts.filter(x => x !== t)).slice(0, 3)]); return {pub: {en: s.en, opts: o.map(x => x.tr)}, ans: o.indexOf(t), show: s.en + ' → ' + t.tr, en: s.en}; }
    if (mode === 'detective') { const l = [w, ...others(w, words, 4)], k = Math.floor(Math.random() * 4); return {pub: {rows: l.slice(0, 4).map((x, i) => [x.en, i === k ? l[4].tr : x.tr])}, ans: k, show: l[k].en + ' = ' + l[k].tr, en: l[k].en}; }
    const o = shuffle([w, ...others(w, words, 3)]); return {pub: {say: w.en, opts: o.map(x => x.tr)}, ans: o.indexOf(w), show: w.en + ' = ' + w.tr, en: w.en};
  }
  const same = (a, b) => Array.isArray(b) ? Array.isArray(a) && b.every((x, i) => a[i] === x) : typeof b === 'number' ? a === b : norm(a) === norm(b);
  const ODDS = [[['efsanevi', 95], ['ozel', 5]], [['destansi', 69], ['efsanevi', 30], ['ozel', 1]], [['destansi', 100]]];
  return {MODES, day, week, plus, shuffle, norm, others, blank, question, same, ODDS, LIMIT: 6, GOAL: 100};
})();

const API = (() => {
  const KEY = 'kelime-kasabasi-v1', server = document.documentElement.dataset.backend === 'server';
  let C, db = {v: 1, saved: 0, cur: null, profiles: {}, classes: {}, turns: {}}, cloud = null, onCloud = null, ctimer;
  const fail = (m, status = 400) => { throw Object.assign(Error(m), {status}); };
  const {day, week, plus} = Rules, uid = () => Math.random().toString(36).slice(2, 10);
  try { const s = localStorage.getItem(KEY); if (s) db = JSON.parse(s); } catch {}
  const persist = () => { db.saved = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} pushCloud(); };
  let pushing = false, again = false;
  const pushCloud = () => { if (!cloud) return; clearTimeout(ctimer); ctimer = setTimeout(async () => { if (pushing) { again = true; return; } pushing = true; try { await cloud.set({saved: db.saved, json: JSON.stringify(db)}); } catch {} pushing = false; if (again) { again = false; pushCloud(); } }, 3000); };
  async function connectCloud(cb) { // Yalnızca claude.ai üzerinde: kayıt kullanıcının kendi hesabında saklanır
    onCloud = cb; if (server || !window.claude?.use) return;
    try {
      const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]); const id = await u?.id(); if (!d || !id) return;
      const ref = d.doc('data/users/' + id + '/save'), snap = await ref.get(); if (!snap.exists && snap.metadata?.fromCache) return;
      const c = snap.exists ? snap.data() : null; cloud = ref;
      if (c && c.saved > db.saved) { db = JSON.parse(c.json); try { localStorage.setItem(KEY, c.json); } catch {} onCloud?.(); } else if (db.saved) pushCloud();
    } catch {}
  }

  const BOTS = [['Bot Ada', 5200], ['Bot Mert', 4100], ['Bot Zeynep', 2900], ['Bot Kaan', 1700], ['Bot Elif', 800]];
  const me = () => db.profiles[db.cur] || fail('Önce bir kayıt seç.', 401);
  const cls = (code, need = true) => { const c = db.classes[code]; if (!c || need && !c.members[db.cur] && c.owner !== db.cur) fail('Bu sınıfa erişimin yok.', 404); return c; };
  const kasaba = () => db.classes.KASABA ||= {code: 'KASABA', name: 'Antrenman Sınıfı', owner: 'bot', made: plus(week(), -7), members: {}, turns: [], story: {}, rewards: [], bots: 1};
  const seed = s => { let h = 9; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 9 ** 9); return ((h ^ h >>> 9) >>> 0) / 4294967296; };
  const botScore = (i, w) => { const full = Math.round(BOTS[i][1] * (.7 + seed(w + i) * .7) / 10) * 10, now = week(), el = w < now ? 1 : (Date.parse(day()) - Date.parse(w)) / 864e5 / 7 + .1; return Math.round(full * Math.min(1, el) / 10) * 10; };
  function board(c, w) {
    const m = {}; for (const t of c.turns) if (!w || t.week === w) { const x = m[t.p] ||= {score: 0, at: 0}; x.score += t.score; x.at = Math.max(x.at, t.at); }
    const rows = Object.entries(m).filter(([p]) => c.members[p]).map(([p, x]) => ({alias: c.members[p].alias, score: x.score, at: x.at, me: p === db.cur, p}));
    if (c.bots) BOTS.forEach(([n], i) => { let s = 0; if (w) s = botScore(i, w); else for (let x = c.made; x <= week(); x = plus(x, 7)) s += botScore(i, x); rows.push({alias: n, score: s, at: i, bot: true, p: 'bot' + i}); });
    return rows.filter(r => r.score > 0).sort((a, b) => b.score - a.score || a.at - b.at);
  }
  function settle(c) { // Biten haftaların ödülleri
    for (let w = week(day(Date.parse(c.made))); w < week(); w = plus(w, 7)) if (!c.rewards.some(r => r.week === w)) {
      board(c, w).slice(0, 3).forEach((r, i) => { let k = Math.random() * 100, rar = 'destansi'; for (const [n, p] of Rules.ODDS[i]) { if ((k -= p) < 0) { rar = n; break; } } const pool = Art.ITEMS.filter(x => x.rar === rar); c.rewards.push({p: r.p, alias: r.alias, bot: r.bot, score: r.score, week: w, rank: i + 1, item: pool[Math.floor(Math.random() * pool.length)].id}); });
      if (!c.rewards.some(r => r.week === w)) c.rewards.push({week: w, none: 1});
    }
  }
  const storyOf = w => C.stories[Math.floor(Date.parse(w) / 6048e5) % C.stories.length];
  function story(c, w = week()) {
    const s = storyOf(w), done = c.story[w] || {}; let open = true;
    return {title: s.title, tr: s.tr, open: s.open, week: w, pages: s.pages.map((p, i) => { const n = p.tasks.filter((_, j) => done[i + '-' + j]).length, state = n === 3 ? 'done' : open ? 'active' : 'locked'; if (n < 3) open = false; return {title: p.title, state, n, text: state === 'locked' ? '' : p.text, tasks: state === 'active' ? p.tasks.map((t, j) => ({q: t.q, opts: t.opts ? [...t.opts].sort((a, b) => seed(a + w) - seed(b + w)) : null, hint: t.hint, by: done[i + '-' + j] ? (done[i + '-' + j] === db.cur ? 'me' : 'class') : ''})) : []}; }), mine: Object.values(done).filter(p => p === db.cur).length, who: new Set(Object.values(done)).size};
  }
  const goalOf = c => { const w = week(), set = new Set(), who = new Set(); let mine = 0; for (const p in c.members) for (const l of db.profiles[p]?.log || []) if (l.ok && week(day(l.at)) === w) { const k = p + l.id; if (!set.has(k)) { set.add(k); who.add(p); if (p === db.cur) mine++; } } return {n: set.size, target: Rules.GOAL, who: who.size, mine}; };
  function finish(t) { if (t.done) return; t.done = true; t.pausedAt = null; const c = db.classes[t.code]; const at = Date.now(); c?.turns.push({p: t.p, mode: t.mode, score: t.score, correct: t.correct, tried: t.tried, at, week: week(), day: t.day}); }
  const left = t => Math.max(0, t.ends - (t.pausedAt || Date.now()));
  const pub = t => t && {id: t.id, mode: t.mode, left: left(t), total: Rules.MODES[t.mode][1] * 1000, paused: !!t.pausedAt, score: t.score, combo: t.combo, correct: t.correct, tried: t.tried, q: t.done ? null : t.cur.pub, done: !!t.done, miss: t.miss, gave: t.gave};
  const turnOf = id => { const t = db.turns[db.cur]; if (!t || id && t.id !== id) fail('Bu tur bulunamadı.', 404); if (!t.done && !left(t)) finish(t); return t; };
  const used = () => (me().used?.day === day() ? me().used.n : 0);

  const L = { // yerel arka uç
    boot() { const p = db.profiles[db.cur]; return {user: p && {id: p.id, name: p.name, role: p.role}, state: p?.state || null, profiles: Object.values(db.profiles).map(x => ({id: x.id, name: x.name, role: x.role, pet: x.state?.pet, wear: x.state?.wear, look: x.state?.look, xp: x.state?.xp || 0})), classes: p ? L.classes() : []}; },
    classes() { return Object.values(db.classes).filter(c => c.members[db.cur] || c.owner === db.cur).map(c => ({code: c.code, name: c.name, own: c.owner === db.cur, n: Object.keys(c.members).length})); },
    create({name, role}) { name = String(name || '').trim().slice(0, 20); if (name.length < 2) fail('Adın en az 2 harf olsun.'); if (Object.keys(db.profiles).length >= 6) fail('En fazla 6 kayıt olabilir.'); const id = uid(); db.profiles[id] = {id, name, role: role === 'teacher' ? 'teacher' : 'student', state: null, log: []}; db.cur = id; persist(); return L.boot(); },
    pick({id}) { if (!db.profiles[id]) fail('Kayıt bulunamadı.'); db.cur = id; persist(); return L.boot(); },
    remove({id}) { delete db.profiles[id]; delete db.turns[id]; for (const c of Object.values(db.classes)) delete c.members[id]; for (const k in db.classes) if (db.classes[k].owner === id) delete db.classes[k]; if (db.cur === id) db.cur = null; persist(); return L.boot(); },
    logout() { db.cur = null; persist(); return {}; },
    save({state}) { me().state = state; persist(); return {}; },
    log({items}) { const p = me(); p.log.push(...items); if (p.log.length > 500) p.log = p.log.slice(-500); persist(); return {}; },
    history({offset = 0}) { const l = [...me().log].reverse(); return {items: l.slice(offset, offset + 20), more: l.length > offset + 20}; },
    'class/create'({name}) { if (me().role !== 'teacher') fail('Sınıfı öğretmen açar.'); name = String(name || '').trim().slice(0, 40); if (name.length < 2) fail('Sınıf adı en az 2 harf olsun.'); let code = ''; const s = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; for (let i = 0; i < 6; i++) code += s[Math.floor(Math.random() * s.length)]; db.classes[code] = {code, name, owner: db.cur, made: day(), members: {}, turns: [], story: {}, rewards: []}; persist(); return {code}; },
    'class/join'({code, alias}) { code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code === 'KASABA') kasaba(); const c = db.classes[code]; if (!c) fail('Bu kodla bir sınıf bulunamadı.'); alias = String(alias || '').trim().slice(0, 18); if (alias.length < 2) fail('Takma adın en az 2 harf olsun.'); if (Object.entries(c.members).some(([p, m]) => p !== db.cur && m.alias.toLowerCase() === alias.toLowerCase())) fail('Bu takma ad sınıfta kullanılıyor.'); c.members[db.cur] = {alias, at: Date.now()}; persist(); return {code}; },
    'class/leave'({code}) { delete cls(code).members[db.cur]; persist(); return {}; },
    'class/view'({code}) {
      const c = cls(code); settle(c); persist(); const w = week(), mine = c.turns.filter(t => t.p === db.cur), sum = k => mine.filter(t => t.week === k).reduce((a, t) => a + t.score, 0), records = {};
      for (const m in Rules.MODES) { const l = mine.filter(t => t.mode === m); records[m] = {best: [...l].filter(t => t.tried).sort((a, b) => b.correct / b.tried - a.correct / a.tried || b.tried - a.tried)[0] || null, recent: l.slice(-3).reverse()}; }
      const clean = r => ({alias: r.alias, score: r.score, me: r.me, bot: r.bot}), wk = {}; for (const r of c.rewards) if (!r.none) (wk[r.week] ||= []).push({alias: r.alias, score: r.score, rank: r.rank, item: r.item, bot: r.bot, me: r.p === db.cur});
      return {code: c.code, name: c.name, alias: c.members[db.cur]?.alias, ends: Date.parse(plus(w, 7)) - 108e5, weekStart: w, weekly: board(c, w).map(clean), overall: board(c).map(clean), winners: Object.entries(wk).sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 8).map(([k, rows]) => ({week: k, rows})), rewards: c.rewards.filter(r => r.p === db.cur).map(r => ({week: r.week, rank: r.rank, item: r.item})), activity: {cur: sum(w), prev: sum(plus(w, -7)), recent: mine.slice(-8).reverse()}, records, goal: goalOf(c), story: story(c)};
    },
    'story/answer'({code, page, task, answer}) { const c = cls(code), w = week(), s = storyOf(w), t = s.pages[page]?.tasks[task], v = story(c); if (!t || v.pages[page].state !== 'active') fail('Bu ipucu artık açık değil.', 409); const good = t.accept ? t.accept.some(a => Rules.norm(a) === Rules.norm(answer)) : answer === t.a; if (good) { (c.story[w] ||= {})[page + '-' + task] ||= db.cur; persist(); } return {ok: good, hint: t.hint, story: story(c)}; },
    'arena/status'({code}) { const c = cls(code), t = db.turns[db.cur]; if (t && !t.done && !left(t)) { finish(t); persist(); } const best = {}, top = {}; for (const x of c.turns) { if (x.p === db.cur) best[x.mode] = Math.max(best[x.mode] || 0, x.score); if (x.day === day()) top[x.mode] = Math.max(top[x.mode] || 0, x.score); } return {left: Rules.LIMIT - used(), limit: Rules.LIMIT, best, top, turn: t && t.code === code && !t.done ? pub(t) : null}; },
    'arena/start'({code, mode}) { cls(code); const o = db.turns[db.cur]; if (o && !o.done && left(o)) fail('Önce yarım kalan turunu bitir.', 409); if (!Rules.MODES[mode]) fail('Oyun bulunamadı.'); if (used() >= Rules.LIMIT) fail('Bugünkü Arena hakların bitti.'); me().used = {day: day(), n: used() + 1}; const t = db.turns[db.cur] = {id: uid(), p: db.cur, code, mode, day: day(), ends: Date.now() + Rules.MODES[mode][1] * 1000 + 800, score: 0, combo: 0, correct: 0, tried: 0, miss: [], cur: Rules.question(mode, C)}; persist(); return {turn: pub(t)}; },
    'arena/answer'({id, answer}) { const t = turnOf(id); if (t.done) { persist(); return {turn: pub(t)}; } if (t.pausedAt) fail('Tur duraklatıldı.'); const ok = Rules.same(answer, t.cur.ans), show = t.cur.show; t.tried++; if (ok) { t.gave = 100 + 10 * Math.min(3, t.combo); t.score += t.gave; t.combo++; t.correct++; } else { t.combo = 0; t.gave = 0; if (!t.miss.includes(t.cur.en)) t.miss.push(t.cur.en); } t.cur = Rules.question(t.mode, C); persist(); return {ok, show, turn: pub(t)}; },
    'arena/pause'({id}) { const t = turnOf(id); if (!t.done) t.pausedAt ||= Date.now(); persist(); return {turn: pub(t)}; },
    'arena/resume'({id}) { const t = turnOf(id); if (t.pausedAt && !t.done) { t.ends += Date.now() - t.pausedAt; t.pausedAt = null; t.cur = Rules.question(t.mode, C); } persist(); return {turn: pub(t)}; },
    'arena/quit'({id}) { const t = turnOf(id); t.done = true; persist(); return {}; },
    'arena/end'({id}) { const t = turnOf(id); persist(); return {turn: pub(t)}; },
    'teacher/view'({code}) {
      const c = cls(code); if (c.owner !== db.cur) fail('Bu sınıfın öğretmeni değilsin.', 403); settle(c); const w = week(), hard = {};
      const students = Object.entries(c.members).map(([id, m]) => { const p = db.profiles[id], l = p?.log || [], acts = {}; for (const x of l) { const a = acts[x.sk] ||= [0, 0]; a[1]++; if (x.ok) a[0]++; else (hard[x.q] ||= {q: x.q, ex: x.ex, n: 0}).n++; } const s = p?.state || {}; return {id, alias: m.alias, week: c.turns.filter(t => t.p === id && t.week === w).reduce((a, t) => a + t.score, 0), acts, last: l.at(-1)?.at || null, xp: s.xp || 0, level: s.level || null, streak: s.streak?.n || 0, words: Object.keys(s.known || {}).length}; });
      persist(); return {code, name: c.name, students, goal: goalOf(c), hard: Object.values(hard).sort((a, b) => b.n - a.n).slice(0, 8), story: story(c)};
    },
    'teacher/kick'({code, id}) { const c = cls(code); if (c.owner !== db.cur) fail('Yetkin yok.', 403); delete c.members[id]; persist(); return {}; },
    'teacher/rename'({code, name}) { const c = cls(code); if (c.owner !== db.cur) fail('Yetkin yok.', 403); name = String(name || '').trim().slice(0, 40); if (name.length < 2) fail('Sınıf adı en az 2 harf olsun.'); c.name = name; persist(); return {}; }
  };
  async function call(name, body = {}) {
    if (!server) { if (!L[name]) fail('Bilinmeyen işlem.'); return JSON.parse(JSON.stringify(await L[name](body) ?? {})); }
    let r, j; try { r = await fetch('/api/' + name, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Kasaba': '1'}, credentials: 'same-origin', body: JSON.stringify(body), signal: AbortSignal.timeout(15000)}); j = await r.json(); } catch { fail(navigator.onLine === false ? 'İnternet bağlantısı yok.' : 'Sunucuya ulaşılamadı.', 0); }
    if (!r.ok) fail(j.error || 'İşlem tamamlanamadı.', r.status); return j;
  }
  // Durum ve cevap kayıtlarını biriktirip gönderir
  let pendingState = null, logs = [], timer, busy = false, notify = () => {}, ver = 0;
  async function flush() {
    clearTimeout(timer); if (busy || !pendingState && !logs.length) return; busy = true; const s = pendingState, l = logs; pendingState = null; logs = [];
    try { if (l.length) await call('log', {items: l}); } catch (e) { logs = [...l, ...logs]; }
    try { if (s) { const r = await call('save', {state: s, ver}); ver = r.ver ?? ver; } notify(logs.length ? 'bekliyor' : 'tamam'); }
    catch (e) { if (e.status === 409) notify('cakisma', e.message); else if (e.status !== 401) { pendingState ||= s; notify('bekliyor'); } }
    busy = false; if (pendingState || logs.length) timer = setTimeout(flush, 5000);
  }
  return {server, call, connectCloud, init: c => { C = c; }, setVer: v => { ver = v || 0; }, onSave: f => { notify = f; }, flush,
    save(s) { pendingState = JSON.parse(JSON.stringify(s)); clearTimeout(timer); timer = setTimeout(flush, 500); }, log(x) { logs.push({...x, at: Date.now()}); clearTimeout(timer); timer = setTimeout(flush, 500); }};
})();
addEventListener('pagehide', () => API.flush()); document.addEventListener('visibilitychange', () => document.hidden && API.flush());
