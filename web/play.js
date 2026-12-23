'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ic = (id, k = 2) => Art.img(Art.icon(id), k);

// Kendi pencerelerimiz: tarayıcı kutuları yerine
const UI = {
  toast(t, icon = 'star') { const d = document.createElement('div'); d.innerHTML = ic(icon, 1.5) + '<span>' + esc(t) + '</span>'; $('#toast').append(d); while ($('#toast').children.length > 2) $('#toast').firstChild.remove(); setTimeout(() => d.remove(), 2600); },
  modal(html, bind) { const m = $('#modal'), back = document.activeElement; m.innerHTML = '<div>' + html + '</div>'; m.hidden = false; const close = () => { m.hidden = true; m.innerHTML = ''; m.onkeydown = null; back?.isConnected && back.focus(); }; m.onkeydown = e => trap(e, m); bind?.(m, close); ($('[autofocus]', m) || $('button,input', m))?.focus(); return close; },
  ask(title, text, yes, no = 'Vazgeç') { return new Promise(res => UI.modal(`<h2 id="mtitle">${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn" data-y>${esc(yes)}</button><button class="btn alt" data-n autofocus>${esc(no)}</button></div>`, (m, close) => { const end = v => { close(); res(v); }; $('[data-y]', m).onclick = () => end(true); $('[data-n]', m).onclick = () => end(false); const old = m.onkeydown; m.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } else old(e); }; })); }
};
function trap(e, root) { if (e.key !== 'Tab') return; const f = $$('button:not([disabled]),input,select,a[href]', root).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }

const Play = (() => {
  const box = $('#battle'); let R = null, scene = null, tick = 0, cleanup = null;
  const S = () => Game.st, petName = () => S().pet === 'teddy' ? 'Teddy' : 'Woody';
  const show = () => { box.hidden = false; box.scrollTop = 0; document.body.classList.add('savas'); App.pause(true); };
  function close(to) { clearInterval(tick); cleanup?.(); cleanup = null; scene?.stop(); scene = null; R = null; Sfx.hush(); box.hidden = true; box.innerHTML = ''; document.body.classList.remove('savas'); App.pause(false); App.back(to); }
  const head = (title, pct, extra = '') => `<header><button class="icb" data-x aria-label="Çık">${ic('left')}</button><div class="grow" style="flex:1"><b>${esc(title)}</b><div class="bar" style="--c:#f2b632"><i id="prog" style="width:${pct * 100}%"></i></div></div>${extra}</header>`;

  /* ---------- Ses düğmeleri ---------- */
  async function speak(text, slow) { const ok = await Sfx.say(text, slow); if (!ok) { const n = $('.nosound', box); if (n) n.hidden = false; } }
  const sayBtns = t => `<div class="row"><button class="btn" data-say>${ic('sound')}Dinle</button><button class="btn alt" data-slow>Yavaş dinle</button><button class="btn alt nosound" data-text hidden>Ses yok, metni göster</button></div><p class="passage saytext" hidden>${esc(t)}</p>`;
  const bindSay = t => { const a = $('[data-say]', box); if (!a) return; a.onclick = () => speak(t); $('[data-slow]', box).onclick = () => speak(t, true); $('[data-text]', box).onclick = () => { $('.saytext', box).hidden = false; }; if (!Sfx.cfg.voice) $('[data-text]', box).hidden = false; };

  /* ---------- Cümle parçaları ---------- */
  function chips(parts, onDone, label = 'Kontrol et') {
    const root = $('.opts', box); root.className = 'opts one'; const ans = [];
    const paint = () => { root.innerHTML = `<div class="chips ans" aria-label="Kurduğun cümle">${ans.map((k, i) => `<button class="chip" data-out="${i}" lang="en">${esc(parts[k])}</button>`).join('') || '<span class="mute" style="align-self:center;padding:6px">Parçalara sırayla dokun.</span>'}</div><div class="chips">${parts.map((p, i) => `<button class="chip" data-in="${i}" lang="en" ${ans.includes(i) ? 'disabled' : ''}>${esc(p)}</button>`).join('')}</div><button class="btn full" data-ok ${ans.length > 1 ? '' : 'disabled'}>${label}</button>`; };
    root.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.in) ans.push(+b.dataset.in); else if (b.dataset.out) ans.splice(+b.dataset.out, 1); else { root.onclick = null; return onDone(ans.map(k => parts[k]).join(' ')); } Sfx.play('click'); paint(); ($('[data-in]:not([disabled])', root) || $('[data-ok]', root))?.focus(); };
    paint();
  }
  function typed(onDone, ph = 'İngilizce yaz') { const root = $('.opts', box); root.className = 'opts one'; root.innerHTML = `<form class="stack"><input type="text" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="120" aria-label="Cevabın" placeholder="${ph}"><button class="btn full">Kontrol et</button></form>`; const f = $('form', root), i = $('input', root); i.focus({preventScroll: true}); f.onsubmit = e => { e.preventDefault(); if (!i.value.trim()) return i.focus(); i.disabled = true; $('button', f).disabled = true; onDone(i.value.trim()); }; }
  const optsHtml = (o, en) => o.map((x, i) => `<button class="opt" data-o="${i}" ${en ? 'lang="en"' : ''}><i>${i + 1}</i><span>${esc(x)}</span></button>`).join('');

  /* ---------- Savaş ---------- */
  function start(r) { // {type,title,bg,mon,items,key,timed,i,ok,missed,test}
    if (!r.items?.length) return UI.toast('Bu tur için soru bulunamadı.', 'ask');
    clearInterval(tick); scene?.stop(); R = {i: 0, ok: 0, cleared: 0, missed: [], mon: 'baykus', ...r, total: r.total || r.items.length, queue: [...r.items]}; R.first = R.first || new Set(R.queue.map(q => q.id));
    box.innerHTML = `<div class="bt">${head(R.title, 0, `<b class="num" id="cnt"></b>`)}<canvas class="scene" aria-hidden="true"></canvas><div id="qz" class="stack"></div></div>`; show();
    scene = new Game.Scene($('.scene', box), {bg: R.bg || 'town', mon: R.mon, nohp: !!R.test}); scene.hp = scene.shown = 1 - R.cleared / R.total;
    $('[data-x]', box).onclick = leave; ask();
  }
  async function leave() {
    if (!R) return close(); const r = R; if (r.over) return close(r.from);
    clearInterval(tick);
    const keep = r.test || ['path', 'daily', 'mix', 'review', 'skill', 'hunt'].includes(r.type);
    if (await UI.ask('Turdan çıkılsın mı?', keep ? 'Kaldığın yeri kaydediyorum. Sonra buradan devam edebilirsin.' : 'Bu turun puanı sayılmaz.', 'Çık', 'Oyuna dön')) { if (!r.test && keep) { stash(); } else Game.save(); close(r.from); }
    else if (r.timed && R === r && !$('.fb', box)) clock(r.left);
  }
  function stash() { const r = R; Game.st.resume = {type: r.type, title: r.title, bg: r.bg, mon: r.mon, key: r.key, from: r.from, ids: r.queue.slice(r.answered ? r.i + 1 : r.i).map(q => q.id), total: r.total, ok: r.ok, cleared: r.cleared, missed: r.missed.map(q => q.id), first: [...r.first]}; if (!Game.st.resume.ids.length) Game.st.resume = null; Game.save(); }
  function resume() { const s = Game.st.resume; Game.st.resume = null; if (!s) return; const items = s.ids.map(Game.rebuild).filter(Boolean); if (!items.length) { Game.save(); return UI.toast('Kayıtlı tur bulunamadı.', 'ask'); } start({...s, items, missed: s.missed.map(Game.rebuild).filter(Boolean), first: new Set(s.first)}); }
  const cur = () => R.queue[R.i];
  function clock(from) { const b = $('#tbar', box), t0 = Date.now(); clearInterval(tick); tick = setInterval(() => { R.left = from - (Date.now() - t0); if (b) b.style.width = Math.max(0, R.left / R.timed * 100) + '%'; if (R.left <= 0) { clearInterval(tick); done(null); } }, 100); }
  function ask() {
    const q = cur(), n = R.test ? Game.st.test.list.length : R.cleared; R.answered = false; R.hinted = false; scene.idle();
    $('#prog', box).style.width = n / R.total * 100 + '%'; $('#cnt', box).textContent = Math.min(R.total, n + 1) + '/' + R.total;
    const sk = Game.SK[q.sk], en = !q.trq && !/[çğışöüÇĞİŞÖÜ]/.test(q.q), again = !R.first.has(q.id);
    $('#qz', box).innerHTML = `<section class="q">${R.timed ? '<div class="bar" style="--c:#e2503c" aria-label="Kalan süre"><i id="tbar" style="width:100%;transition:none"></i></div>' : ''}<div class="row"><span class="tag">${sk ? sk[0] : 'Soru'}</span>${again ? '<span class="tag gold">İkinci şans</span>' : ''}</div>${q.text ? `<p class="passage" lang="en">${esc(q.text)}</p>` : ''}<h2 tabindex="-1" ${en ? 'lang="en"' : ''}>${esc(q.q)}</h2>${q.sub ? `<p class="sub" ${/[çğışöü]/.test(q.sub) ? '' : 'lang="en"'}>${esc(q.sub)}</p>` : ''}${q.say ? sayBtns(q.say) : ''}</section><div class="opts"></div><div class="row">${R.test ? `<button class="btn alt" data-skip>Bilmiyorum</button>` : R.timed ? '' : `<button class="btn alt" data-hint>${ic('bulb')}İpucu</button>`}</div><p class="passage" id="hint" hidden></p>`;
    const o = $('.opts', box);
    if (q.build) chips(q.opts, done); else if (q.accept) typed(done);
    else { if (q.opts.some(x => x.length > 34)) o.classList.add('one'); o.innerHTML = optsHtml(q.opts, !/[çğışöü]/.test(q.opts.join('')) && !q.word); o.onclick = e => { const b = e.target.closest('[data-o]'); if (b && !b.disabled) done(q.opts[+b.dataset.o]); }; }
    const h = $('[data-hint]', box); if (h) h.onclick = () => { $('#hint', box).textContent = q.hint; $('#hint', box).hidden = false; h.disabled = true; };
    const s = $('[data-skip]', box); if (s) s.onclick = () => done(null);
    if (q.say) { bindSay(q.say); speak(q.say); }
    if (!q.accept) $('.q h2', box).focus({preventScroll: true}); if (R.timed) clock(R.timed);
  }
  function done(given) {
    if (!R || R.answered) return; R.answered = true; clearInterval(tick);
    const q = cur(), ok = given != null && (q.accept ? q.accept.some(a => Rules.norm(a) === Rules.norm(given)) : q.build ? Rules.norm(given) === Rules.norm(q.a) : given === q.a), first = R.first.has(q.id);
    if (R.test) return testStep(q, ok);
    Game.answered(q, ok, given ?? 'Süre doldu', R.type, first); R.first.delete(q.id);
    if (ok) { R.cleared++; if (first) R.ok++; } else if (first) { R.missed.push(q); R.queue.push(Game.rebuild(q.id) || q); } else R.cleared++;
    if (ok) { scene.hit(1 - R.cleared / R.total, first ? '+10' : ''); Sfx.play('ok'); setTimeout(() => Sfx.play('hit'), 480); } else { scene.ouch(); Sfx.play('bad'); }
    $$('.opt', box).forEach((b, i) => { b.disabled = true; const v = q.opts[i]; if (v === q.a) b.classList.add('ok'); else if (v === given) b.classList.add('no'); else b.classList.add('off'); });
    $$('[data-hint],.chip,[data-ok]', box).forEach(b => b.disabled = true); $('#hint', box).hidden = true;
    const why = given != null && q.why?.[given], w = q.word && Game.byEn[q.word], good = ['Harika!', 'Doğru!', 'Tam isabet!', 'Süpersin!'][R.i % 4];
    const f = document.createElement('div'); f.className = 'fb ' + (ok ? 'ok' : 'no'); f.setAttribute('role', 'status');
    f.innerHTML = `<b>${ok ? good : given == null ? 'Süre doldu.' : 'Olmadı, ama artık biliyorsun.'}</b>${ok ? (w ? `<span lang="en">${esc(w.ex)}</span>` : why ? `<span>${esc(why)}</span>` : '') : `<span>Doğrusu: <b lang="en">${esc(q.a)}</b></span>${why ? `<span>${esc(why)}</span>` : ''}<span>${esc(q.why?.[q.a] || q.hint)}</span>`}${q.say ? `<span class="mute" lang="en">${esc(q.say)}</span>` : ''}<div><button class="btn ${ok ? 'green' : ''}" data-next>Devam</button></div>`;
    $('#qz', box).append(f); $('[data-next]', f).onclick = next; $('[data-next]', f).focus({preventScroll: true}); f.scrollIntoView({block: 'nearest'});
    if (Sfx.cfg.voice && !ok && w && !q.say) Sfx.say(w.en);
  }
  function next() { if (!R) return; R.i++; if (R.i < R.queue.length) return ask(); finish(); }
  function resultHtml(a, extra = '') { return `<div class="stack center"><div class="starsrow">${[1, 2, 3].map(i => Art.img(Art.icon(i <= a.stars ? 'star' : 'star0'), i === 2 ? 4 : 3, i <= a.stars ? 'yıldız' : '')).join('')}</div><h2 tabindex="-1" id="rt">${a.stars === 3 ? 'Muhteşem tur!' : a.stars === 2 ? 'İyi savaştın!' : 'Bitirdin, bu da bir zafer!'}</h2>${extra}<div class="row"><span class="tag gold" style="font-size:1.2rem">+${a.xp} XP</span><span class="tag gold" style="font-size:1.2rem">+${a.coins} altın</span></div>${a.up ? `<p><b>Seviye atladın: ${a.up}. seviye!</b> +25 altın</p>` : ''}${a.mile ? `<div class="row">${ic(a.mile >= 10 ? 'flame2' : 'flame', 3)}<b>${a.mile === 1 ? 'Serin başladı!' : a.mile + ' günlük seri!'}</b></div>` : ''}${a.bonus ? `<p><b>${esc(a.bonus)}</b></p>` : ''}${a.ach.map(x => `<div class="row box">${ic(x[3], 2)}<span>Rozet: <b>${x[1]}</b> (+20 altın)</span></div>`).join('')}</div>`; }
  const missList = l => l.length ? `<div class="stack"><h3>Tekrar edilecekler</h3><ul class="list">${l.map(q => `<li class="box"><span class="mute sm">${esc(q.word || q.q)}</span><br><b>${esc(q.a)}</b></li>`).join('')}</ul></div>` : '';
  function finish() {
    const r = R; r.over = true; const a = Game.award({type: r.type, ok: r.ok, n: r.total, key: r.key}); scene.mood = 'happy'; scene.hp = 0; scene.dead ||= scene.t; Sfx.play('win'); $('#prog', box).style.width = '100%'; $('#cnt', box).textContent = '';
    let probe = ''; if (r.type === 'probe') { const i = Game.LV.indexOf(S().level), up = r.ok >= 6 && i < 3, dn = r.ok <= 2 && i > 0; probe = `<p>${r.ok}/7 doğru. ${up ? `${Game.LV[i + 1]} seviyesini denemeye hazırsın.` : dn ? `${Game.LV[i - 1]} seviyesiyle temeli güçlendirebilirsin.` : `${S().level} seviyesi şu an sana uygun.`}</p>${up || dn ? `<button class="btn green" data-lv="${Game.LV[i + (up ? 1 : -1)]}">${Game.LV[i + (up ? 1 : -1)]} seviyesine geç</button>` : ''}`; }
    const nx = r.type === 'path' && nextPart(r.key);
    $('#qz', box).innerHTML = resultHtml(a, `<p>${r.total} sorudan ${r.ok} tanesini ilk denemede bildin.</p>` + probe) + missList(r.missed) + `<div class="row center">${nx ? `<button class="btn green" data-nx>Sıradaki bölüm</button>` : ''}<button class="btn" data-done>Tamam</button>${r.redo ? `<button class="btn alt" data-re>Yeni tur</button>` : ''}</div>`; box.scrollTop = 0;
    $('[data-done]', box).onclick = () => close(r.from); const n = $('[data-nx]', box); if (n) n.onclick = () => path(nx[0], nx[1]); const re = $('[data-re]', box); if (re) re.onclick = r.redo; const lv = $('[data-lv]', box); if (lv) lv.onclick = () => { App.setLevel(lv.dataset.lv, 'yoklama'); close(r.from); }; $('#rt', box).focus({preventScroll: true});
  }
  const nextPart = key => { const [t, i] = key.split('-'), n = Game.parts(Game.topic(t)).length; return +i + 1 < n ? [t, +i + 1] : null; };
  const path = (t, i) => { const T = Game.topic(t), p = Game.parts(T)[i]; start({type: 'path', from: 'ship', title: T.tr + ': ' + p.n, bg: t, mon: p.boss ? Art.TOPICMON[t] : ['slime', 'ayna', 'baykus', 'mantar'][(i + t.length) % 4], key: t + '-' + i, items: Game.pathItems(T, i)}); };

  /* ---------- Seviye testi (35 soru) ---------- */
  function test() { const T = S().test ||= {list: [], cur: null}; const q = (T.cur && Game.rebuild(T.cur)) || Game.nextTest(T.list); T.cur = q.id; Game.save(); start({type: 'test', from: 'tower', test: true, title: 'Seviye testi', bg: 'questions', mon: 'baykus', items: [q], total: 35}); }
  function testStep(q, ok) {
    const T = S().test; T.list.push({id: q.id, lv: Game.LV.indexOf(q.lv), n: q.opts && !q.build ? q.opts.length : 0, ok: ok ? 1 : 0, sk: q.sk}); T.cur = null; API.log({src: 'test', sk: q.sk, id: q.id, q: q.q, a: '', ok, ex: q.a}); Sfx.play('click');
    if (T.list.length >= 35) return testEnd(); const n = Game.nextTest(T.list); T.cur = n.id; Game.save(); R.queue = [n]; R.i = 0; ask(); box.scrollTop = 0;
  }
  function testEnd() {
    const T = S().test, e = Game.estimate(T.list), lv = Game.LV[e.best], by = {}; for (const a of T.list) { const x = by[a.sk] ||= [0, 0]; x[1]++; x[0] += a.ok; }
    S().test = null; App.setLevel(lv, 'test'); R.over = true; scene.mood = 'happy'; Sfx.play('win');
    $('#prog', box).style.width = '100%'; $('#cnt', box).textContent = '';
    $('#qz', box).innerHTML = `<div class="stack center"><p>Önerilen seviyen</p><h2 style="font-size:3.4rem" tabindex="-1" id="rt">${lv}</h2><p>${T.list.filter(a => a.ok).length}/35 doğru. ${e.p[e.best] > .75 ? 'Sonuç oldukça net.' : 'İki seviyenin arasındasın. Çalıştıkça öneriyi güncelleyeceğim.'}</p></div><div class="stack box">${Object.entries(Game.SK).map(([k, [n]]) => `<div><div class="row"><span class="grow">${n}</span><b class="num">${by[k]?.[0] || 0}/${by[k]?.[1] || 0}</b></div><div class="bar"><i style="width:${by[k] ? by[k][0] / by[k][1] * 100 : 0}%"></i></div></div>`).join('')}</div><p class="mute sm">Bu test kasaba içindir, resmî bir seviye belgesi yerine geçmez.</p><button class="btn big" data-done>Kasabaya dön</button>`;
    $('[data-done]', box).onclick = () => close('test-end'); $('#rt', box).focus({preventScroll: true});
  }

  /* ---------- Ortak mini oyun çerçevesi ---------- */
  function frame(title, body, from = 'arcade') { clearInterval(tick); scene?.stop(); scene = null; R = {over: false, from}; box.innerHTML = `<div class="bt">${head(title, 0, '<b class="num" id="cnt"></b>')}<div id="qz" class="stack">${body}</div></div>`; show(); $('[data-x]', box).onclick = async () => { if (R?.over || await UI.ask('Oyundan çıkılsın mı?', 'Bu oyunun puanı sayılmaz.', 'Çık', 'Oyuna dön')) close(from); }; }
  function mini(type, ok, n, text, redo) { cleanup?.(); cleanup = null; clearInterval(tick); R.over = true; const a = Game.award({type, ok, n}); Sfx.play('win'); $('#prog', box).style.width = '100%'; $('#qz', box).innerHTML = `<div class="center">${Art.img(Art.pet(S().pet || 'woody', S().wear, 'happy'), 3)}</div>` + resultHtml(a, `<p>${text}</p>`) + `<div class="row center"><button class="btn" data-done>Tamam</button><button class="btn alt" data-re>Tekrar oyna</button></div>`; $('[data-done]', box).onclick = () => close('arcade'); $('[data-re]', box).onclick = redo; }
  const distinct = (l, n) => { const out = []; for (const w of l) if (!out.some(x => x.tr === w.tr || x.en === w.en)) { out.push(w); if (out.length === n) break; } return out; };

  function pairs(src) {
    const list = distinct(src || Game.words(40), 6); if (list.length < 3) return UI.toast('Önce en az 3 kelime kaydet.', 'heart');
    const L = Rules.shuffle(list), T = Rules.shuffle(list), miss = new Set(); let a = null, b = null, left = list.length;
    frame('Kelime çiftleri', `<h2>İngilizcesini Türkçesiyle eşleştir.</h2><div class="pairs"><div>${L.map((w, i) => `<button class="opt" data-l="${i}" lang="en">${esc(w.en)}</button>`).join('')}</div><div>${T.map((w, i) => `<button class="opt" data-r="${i}">${esc(w.tr)}</button>`).join('')}</div></div>`);
    $('.pairs', box).onclick = e => { const x = e.target.closest('.opt'); if (!x || x.disabled) return; const side = x.dataset.l != null ? 'l' : 'r'; $$(`[data-${side}]`, box).forEach(y => y.classList.remove('sel')); x.classList.add('sel'); side === 'l' ? a = x : b = x; Sfx.play('click'); if (!a || !b) return; const w = L[+a.dataset.l], t = T[+b.dataset.r], ok = w === t; [a, b].forEach(y => y.classList.remove('sel')); const f = !miss.has(w.en); Game.answered(Game.wordQ(w, 'tr'), ok, t.tr, 'pairs', f); if (ok) { [a, b].forEach(y => { y.disabled = true; y.classList.add('ok'); }); Sfx.play('ok'); left--; $('#prog', box).style.width = (1 - left / list.length) * 100 + '%'; } else { miss.add(w.en); const [p, q] = [a, b]; [p, q].forEach(y => y.classList.add('no')); setTimeout(() => [p, q].forEach(y => y.classList.remove('no')), 500); Sfx.play('bad'); } a = b = null; if (!left) setTimeout(() => R && mini('pairs', list.length - miss.size, list.length, `${list.length} çiftin ${list.length - miss.size} tanesini hatasız buldun.`, () => pairs(src)), 600); };
  }
  function memory() {
    const w = distinct(Game.words(40), 6), cards = Rules.shuffle(w.flatMap((x, i) => [[i, x.en, 1], [i, x.tr, 0]])); let open = [], moves = 0, found = 0, lock = false;
    frame('Hafıza', `<h2>Aynı anlama gelen iki kartı bul.</h2><p id="mv" class="mute" role="status">Hamle: 0</p><div class="mem">${cards.map((c, i) => `<button data-c="${i}" aria-label="Kapalı kart ${i + 1}">?</button>`).join('')}</div>`);
    $('.mem', box).onclick = e => { const b = e.target.closest('[data-c]'); if (!b || lock || b.classList.contains('on')) return; const i = +b.dataset.c; b.classList.add('on'); b.textContent = cards[i][1]; b.removeAttribute('aria-label'); if (cards[i][2]) { b.lang = 'en'; Sfx.say(cards[i][1]); } Sfx.play('click'); open.push([b, i]); if (open.length < 2) return; $('#mv', box).textContent = 'Hamle: ' + ++moves; const [[p, x], [q, y]] = open; open = []; if (cards[x][0] === cards[y][0]) { [p, q].forEach(z => z.classList.add('done')); found++; Sfx.play('ok'); $('#prog', box).style.width = found / 6 * 100 + '%'; const k = w[cards[x][0]]; Game.answered(Game.wordQ(k, 'tr'), true, k.tr, 'memory', true); if (found === 6) setTimeout(() => R && mini('memory', Math.max(2, 6 - Math.max(0, Math.floor((moves - 10) / 3))), 6, `Bütün çiftleri ${moves} hamlede buldun.`, memory), 700); } else { lock = true; setTimeout(() => { [p, q].forEach((z, j) => { z.classList.remove('on'); z.textContent = '?'; z.setAttribute('aria-label', 'Kapalı kart ' + (+z.dataset.c + 1)); }); lock = false; }, 1100); } };
  }
  function rain() {
    let pts = 0, life = 3, w, y = 0, last = 0, on = true, raf, wait = 0; const pool = Game.words(264);
    frame('Kelime Yağmuru', `<p class="row"><span>Kelime yere düşmeden Türkçesini seç.</span><b class="tag gold num" id="pt">0 puan</b><span id="lf" aria-label="Kalan can"></span></p><div class="rain"><div class="p">${Art.img(Art.pet(S().pet || 'woody', S().wear), 2)}</div><div class="drop" lang="en"></div></div><div class="opts"></div>`);
    const H = $('.rain', box), D = $('.drop', box); H.style.backgroundImage = `url(${Art.url(Game.bg('town'))})`;
    const hearts = () => { $('#lf', box).innerHTML = ic('heart', 1.5).repeat(life); };
    const spawn = () => { w = pool[(pts + 3 - life + Math.floor(Math.random() * 3)) % pool.length]; pool.splice(pool.indexOf(w), 1); pool.push(w); y = -40; const o = Rules.shuffle([w, ...Rules.others(w, Game.C.words.filter(x => x.t === w.t), 2)]); D.textContent = w.en; const span = Math.max(0, H.clientWidth - D.offsetWidth - 20); D.style.left = 10 + Math.random() * span + 'px'; const r = $('.opts', box); r.className = 'opts one'; r.innerHTML = optsHtml(o.map(x => x.tr)); r.onclick = e => { const b = e.target.closest('[data-o]'); if (b && !wait) hit(o[+b.dataset.o]); }; };
    const hit = v => { const ok = v === w; Game.answered(Game.wordQ(w, 'tr'), ok, v?.tr || 'Yere düştü', 'rain', true); if (ok) { pts++; Sfx.play('ok'); D.style.background = '#8ff0ae'; } else { life--; hearts(); Sfx.play('bad'); D.style.background = '#ffb4a6'; D.textContent = w.en + ' = ' + w.tr; y = Math.max(10, y); D.style.transform = `translateY(${Math.round(y)}px)`; const over = 10 + H.clientWidth - D.offsetWidth - 24; if (parseFloat(D.style.left) > over) D.style.left = Math.max(4, over) + 'px'; } $('#pt', box).textContent = pts + ' puan'; $('#prog', box).style.width = Math.min(100, pts * 5) + '%'; wait = ok ? .35 : 1.6; };
    const loop = t => { if (!on) return; const dt = Math.min(.05, (t - last) / 1000); last = t; if (!$('#modal').hidden) { raf = requestAnimationFrame(loop); return; } if (wait) { wait -= dt; if (wait <= 0) { wait = 0; D.style.background = ''; if (life <= 0) { on = false; const best = S().best.rain || 0; if (pts > best) S().best.rain = pts; mini('rain', Math.min(12, pts), Math.min(12, pts) + (pts >= 12 ? 0 : 3), `${pts} kelime yakaladın.${pts > best ? ' Yeni rekor!' : ` Rekorun: ${best}`}`, rain); return; } spawn(); } } else { y += dt * (H.clientHeight / 8.5) * (1 + pts * .055); D.style.transform = `translateY(${Math.round(y)}px)`; if (y > H.clientHeight - 42) hit(null); } raf = requestAnimationFrame(loop); };
    cleanup = () => { on = false; cancelAnimationFrame(raf); }; hearts(); spawn(); raf = requestAnimationFrame(t => { last = t; loop(t); });
  }

  /* ---------- Arena ---------- */
  let A = null;
  async function arena(code, mode, turn, tut) {
    clearInterval(tick); scene?.stop(); A = {code, mode, tut, t: turn, n: 0, busy: false}; if (tut) { A.q = Rules.question(mode, Game.C); A.t = {q: A.q.pub, score: 0, combo: 0, mode}; }
    R = {over: false, from: 'arena'}; box.innerHTML = `<div class="bt">${head(Rules.MODES[mode][0] + (tut ? ': örnek tur' : ''), 1, tut ? '' : `<button class="icb" data-p aria-label="Duraklat"><b>II</b></button>`)}<canvas class="scene" aria-hidden="true"></canvas><div class="row"><b class="tag gold num" id="sc" style="font-size:1.2rem">0 puan</b><b class="tag" id="cb" hidden></b><span class="grow"></span><b class="num" id="tm" style="font-size:1.3rem"></b></div><div id="qz" class="stack"></div><p id="ar" class="err" role="status"></p></div>`; show();
    scene = new Game.Scene($('.scene', box), {bg: 'arena', mon: 'golem', nohp: true}); $('[data-x]', box).onclick = quit; const p = $('[data-p]', box); if (p) p.onclick = pause; sync(A.t); if (A.t.paused) return paused(); paintQ();
  }
  function sync(t) { A.t = t; $('#sc', box).textContent = t.score + ' puan'; const c = $('#cb', box); c.hidden = !(t.combo > 1); c.textContent = t.combo + ' seri'; if (A.tut) return; const end = Date.now() + t.left; clearInterval(tick); const f = () => { const l = Math.max(0, end - Date.now()); if (!A || !$('#tm', box)) return clearInterval(tick); $('#tm', box).textContent = Math.min(t.total / 1000, Math.ceil(l / 1000)) + ' sn'; $('#prog', box).style.width = l / t.total * 100 + '%'; if (!l) { clearInterval(tick); over(); } }; if (!t.paused) { tick = setInterval(f, 200); f(); } }
  function paintQ() {
    const q = A.t.q, m = A.mode, z = $('#qz', box); if (!q) return; const h = (t, s = '') => `<section class="q"><h2 tabindex="-1">${t}</h2>${s}</section><div class="opts"></div>`; scene?.idle();
    if (m === 'words') { z.innerHTML = `<section class="q"><h2 tabindex="-1">Üç çifti eşleştir</h2></section><div class="pairs"><div>${q.left.map((x, i) => `<button class="opt" data-l="${i}" lang="en">${esc(x)}</button>`).join('')}</div><div>${q.right.map((x, i) => `<button class="opt" data-r="${i}">${esc(x)}</button>`).join('')}</div></div>`; const ans = []; let a = null, b = null, n = 0; $('.pairs', box).onclick = e => { const x = e.target.closest('.opt'); if (!x || x.disabled) return; const s = x.dataset.l != null ? 'l' : 'r'; $$(`[data-${s}]`, box).forEach(y => y.disabled || y.classList.remove('sel')); x.classList.add('sel'); s === 'l' ? a = x : b = x; Sfx.play('click'); if (a && b) { ans[+a.dataset.l] = +b.dataset.r; a.disabled = b.disabled = true; a.append(' ' + (n + 1)); b.append(' ' + (n + 1)); a = b = null; if (++n === 2) { const l = [0, 1, 2].find(i => ans[i] == null), r = [0, 1, 2].find(i => !ans.includes(i)); ans[l] = r; answer(ans); } } }; }
    else if (m === 'sentences') { z.innerHTML = h('Cümleyi kur', `<p class="sub">${esc(q.tr)}</p>`); chips(q.parts, answer, 'Gönder'); }
    else if (m === 'typing') { z.innerHTML = h(esc(q.tr), `<p class="passage" lang="en">${esc(q.ex)}</p><p class="sub" lang="en">${esc(q.hint)}</p>`); typed(answer); }
    else if (m === 'detective') { z.innerHTML = h('Hangi satırın çevirisi yanlış?'); const o = $('.opts', box); o.className = 'opts one'; o.innerHTML = q.rows.map((r, i) => `<button class="opt" data-o="${i}"><i>${i + 1}</i><span><span lang="en">${esc(r[0])}</span> = ${esc(r[1])}</span></button>`).join(''); }
    else { z.innerHTML = h(m === 'sorting' ? `<span lang="en">“${esc(q.en)}”</span> hangi konudan?` : 'Duyduğun kelimenin anlamı ne?', m === 'listening' ? sayBtns(q.say) : ''); $('.opts', box).innerHTML = optsHtml(q.opts); if (m === 'listening') { bindSay(q.say); speak(q.say); } }
    if (['detective', 'sorting', 'listening'].includes(m)) $('.opts', box).onclick = e => { const b = e.target.closest('[data-o]'); if (b) answer(+b.dataset.o); };
    if (m !== 'typing') $('.q h2', box)?.focus({preventScroll: true});
  }
  async function answer(v) {
    if (!A || A.busy) return; A.busy = true; $$('.opt,.chip', box).forEach(b => b.disabled = true); const me = A; let r;
    if (A.tut) { const ok = Rules.same(v, A.q.ans); r = {ok, show: A.q.show}; A.n++; A.t.score += ok ? 100 : 0; A.q = Rules.question(A.mode, Game.C); A.t.q = A.q.pub; r.turn = A.t; }
    else try { r = await API.call('arena/answer', {id: A.t.id, answer: v}); } catch (e) { if (A !== me) return; A.busy = false; $('#ar', box).textContent = e.message; return paintQ(); }
    if (A !== me) return; if (r.ok == null) { sync(r.turn); return over(r.turn); }
    r.ok ? (scene?.hit(1, '+' + (A.tut ? 100 : r.turn.gave)), Sfx.play('ok')) : (scene?.ouch(), Sfx.play('bad'));
    const a = $('#ar', box); a.style.color = r.ok ? 'var(--good)' : ''; a.textContent = (r.ok ? 'Doğru! ' : 'Doğrusu: ') + r.show; sync(r.turn);
    setTimeout(() => { if (A !== me || R?.over) return; A.busy = false; if (A.tut && A.n >= 3) { R.over = true; $('#qz', box).innerHTML = `<div class="stack center"><h2>Örnek tur bitti</h2><p>Gerçek turda süre işler. Art arda doğrular 100, 110, 120, 130 puan getirir.</p><button class="btn" data-done>Arenaya dön</button></div>`; $('[data-done]', box).onclick = () => { A = null; close('arena'); }; return; } if (A.t.paused) return; paintQ(); }, r.ok ? 420 : 1300);
  }
  async function over(t) { const me = A; if (!A || R.over) return; R.over = true; clearInterval(tick); Sfx.hush(); if (!t?.done) try { t = (await API.call('arena/end', {id: A.t.id})).turn; } catch { t = A.t; } if (A !== me) return; A = null;
    let won = ''; if (t.correct) { const s = Game.award({type: 'arena', ok: Math.min(12, t.correct), n: Math.min(12, Math.max(t.tried, 1))}); won = `<div class="row"><span class="tag gold">+${s.xp} XP</span><span class="tag gold">+${s.coins} altın</span></div>`; } Sfx.play(t.correct ? 'win' : 'lose'); $('#ar', box)?.remove(); const miss = t.miss.map(x => Game.byEn[x]).filter(Boolean); $('[data-p]', box)?.remove();
    $('#qz', box).innerHTML = `<div class="stack center"><h2 style="font-size:2.6rem" tabindex="-1" id="rt">${t.score} puan</h2><p>${t.tried} denemede ${t.correct} doğru.</p>${won}</div>${miss.length ? `<div class="box stack"><h3>İkinci Şans</h3><p>Kaçırdığın ${miss.length} kelimeyi süre baskısı olmadan dene.</p><p>${miss.map(w => `<span class="tag" lang="en">${esc(w.en)}</span>`).join(' ')}</p><button class="btn green" data-s2>İkinci şansı kullan</button></div>` : ''}<button class="btn" data-done>Arenaya dön</button>`;
    $('[data-done]', box).onclick = () => close('arena'); const b = $('[data-s2]', box); if (b) b.onclick = () => start({type: 'second', from: 'arena', title: 'İkinci Şans', bg: 'arena', mon: 'golem', items: miss.flatMap(w => [Game.wordQ(w, 'tr'), ...(miss.length < 6 ? [Game.wordQ(w, 'en')] : [])])}); $('#rt', box).focus({preventScroll: true}); }
  async function pause() { if (!A || A.busy || R.over) return; try { const r = await API.call('arena/pause', {id: A.t.id}); if (r.turn.done) return over(r.turn); sync(r.turn); paused(); } catch (e) { UI.toast(e.message, 'ask'); } }
  function paused() { clearInterval(tick); Sfx.hush(); $('#tm', box).textContent = Math.ceil(A.t.left / 1000) + ' sn'; $('#qz', box).innerHTML = `<div class="stack center"><h2>Duraklatıldı</h2><button class="btn big" data-r>Devam et</button><button class="btn alt" data-q>Turu bırak</button></div>`; $('[data-r]', box).onclick = async () => { try { const r = await API.call('arena/resume', {id: A.t.id}); sync(r.turn); r.turn.done ? over(r.turn) : paintQ(); } catch (e) { UI.toast(e.message, 'ask'); } }; $('[data-q]', box).onclick = quit; $('[data-r]', box).focus(); }
  async function quit() { if (!A) return close('arena'); if (A.tut || R.over) { A = null; return close('arena'); } if (!await UI.ask('Tur bırakılsın mı?', 'Bu turun puanı yazılmaz ve hakkın geri gelmez. Ara vermek için duraklatabilirsin.', 'Turu bırak', 'Oyuna dön')) return; try { await API.call('arena/quit', {id: A.t.id}); } catch {} A = null; close('arena'); }

  addEventListener('keydown', e => { if (box.hidden || !$('#modal').hidden) return; if (e.key === 'Escape') { e.preventDefault(); return $('[data-x]', box)?.click(); } if (e.target.closest('input')) return; if (/^[1-9]$/.test(e.key)) $$('.opt[data-o]', box)[+e.key - 1]?.click(); trap(e, box); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && A && !A.tut && !R?.over && !A.t.paused) pause(); });
  return {start, resume, path, test, pairs, memory, rain, arena, close, petName};
})();
