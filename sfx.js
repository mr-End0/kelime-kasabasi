'use strict';
// 8-bit ses efektleri, müzik ve İngilizce seslendirme
const Sfx = (() => {
  let ac, master, musicGain, timer, step = 0, next = 0;
  const cfg = {sfx: true, music: false, voice: true};
  const boot = () => { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; try { ac = new C(); } catch { return false; } master = ac.createGain(); master.gain.value = .16; master.connect(ac.destination); musicGain = ac.createGain(); musicGain.gain.value = .3; musicGain.connect(master); } if (ac.state === 'suspended') ac.resume().catch(() => {}); return true; };
  function tone(f, t, d, type = 'square', v = .5, to, slide) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.linearRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(to || master); o.start(t); o.stop(t + d + .02);
  }
  const FX = {
    click: t => tone(520, t, .05, 'square', .25), ok: t => { tone(660, t, .08); tone(880, t + .08, .16); }, bad: t => tone(200, t, .25, 'sawtooth', .4, null, 90),
    hit: t => { tone(180, t, .12, 'square', .6, null, 60); tone(900, t, .05, 'sawtooth', .3); }, coin: t => { tone(988, t, .07); tone(1319, t + .07, .25); },
    win: t => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * .11, .18)), lose: t => [392, 330, 262].forEach((f, i) => tone(f, t + i * .16, .22, 'triangle')),
    open: t => { tone(330, t, .06); tone(494, t + .06, .1); }, talk: t => tone(400 + Math.random() * 200, t, .04, 'square', .2), tick: t => tone(1200, t, .03, 'square', .2), power: t => tone(300, t, .5, 'square', .4, null, 1400)
  };
  const play = n => { if (cfg.sfx && boot()) FX[n]?.(ac.currentTime + .005); };
  // Kasaba ezgisi: 32 adımlık döngü, kendi bestem
  const N = {C: 261.6, D: 293.7, E: 329.6, F: 349.2, G: 392, A: 440, B: 493.9, c: 523.3, d: 587.3, e: 659.3, g: 784};
  const MEL = 'E.G.A.G.E.D.C.D.E.G.c.B.A.G.....F.A.c.A.G.E.C.E.D.F.E.D.C.......'.split(''), BAS = ['C', 'A', 'F', 'G', 'F', 'C', 'G', 'C'];
  function sched() {
    while (next < ac.currentTime + .25) { const n = MEL[step % 64], b = BAS[Math.floor(step % 64 / 8)]; if (N[n]) tone(N[n], next, .2, 'square', .3, musicGain); if (step % 4 === 0) tone(N[b] / (step % 8 ? 2 : 4), next, .3, 'triangle', .9, musicGain); step++; next += .15; }
  }
  function music(on) { cfg.music = on; clearInterval(timer); if (on && boot()) { next = ac.currentTime + .1; timer = setInterval(sched, 90); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInterval(timer); hush(); } else if (cfg.music && ac) music(true); });

  /* Seslendirme: önce cihazın İngilizce sesi, yoksa Claude sesi */
  const synth = window.speechSynthesis; let voices = [], claudeTts = null;
  const load = () => { voices = (synth?.getVoices() || []).filter(v => /^en[-_]/i.test(v.lang)).sort((a, b) => rank(b) - rank(a)); };
  const rank = v => (/natural|premium|enhanced|google|neural/i.test(v.name) ? 4 : 0) + (/en[-_](GB|US)/i.test(v.lang) ? 2 : 0) + (v.default ? 1 : 0);
  synth?.addEventListener?.('voiceschanged', load); load();
  const hush = () => { try { synth?.cancel(); claudeTts?.stop(); } catch {} };
  async function say(text, slow = false) { // true: çalındı, false: ses yok
    if (!cfg.voice) return false; hush();
    if (voices.length || synth && !claudeTts) {
      const ok = await new Promise(res => { const u = new SpeechSynthesisUtterance(text); if (voices[0]) u.voice = voices[0]; u.lang = voices[0]?.lang || 'en-GB'; u.rate = slow ? .62 : .92; let started = false; u.onstart = () => { started = true; }; u.onend = () => res(started); u.onerror = e => res(started || e.error === 'interrupted' || e.error === 'canceled'); setTimeout(() => started || res(false), 2500); synth.speak(u); });
      if (ok || !claudeTts) return ok; hush();
    }
    if (!claudeTts) return false;
    try { await claudeTts.speak(text, {rate: slow ? .7 : 1, language: 'en'}); return true; } catch (e) { return e?.code !== 'not_granted'; }
  }
  return {cfg, play, music, say, hush, setTts: t => { claudeTts = t; }};
})();
