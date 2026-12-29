// Музыка погреба. Готовых записей нет: ноты лежат здесь, а гусли, гармошку, ложки и бубен считает сам браузер.
// Темы меняются только на границе такта, а громкость боя решает, сколько инструментов играет.

const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const midi = name => NOTE[name[0]] + (name.includes('#') ? 1 : name.includes('&') ? -1 : 0) + 12 * (+name.at(-1) + 1);
const freq = n => 440 * 2 ** ((n - 69) / 12);

// Аккорд: басовая нота и три голоса для гуслей и гармошки
export const CHORDS = {
  Dm: ['d2', 'd4', 'f4', 'a4'], Gm: ['g2', 'd4', 'g4', 'b&4'], A7: ['a2', 'c#4', 'g4', 'a4'], A: ['a2', 'c#4', 'e4', 'a4'], Bb: ['b&1', 'd4', 'f4', 'b&4'],
  F: ['f2', 'c4', 'f4', 'a4'], C: ['c2', 'c4', 'e4', 'g4'], Eb: ['e&2', 'e&4', 'g4', 'b&4'], Cm: ['c2', 'c4', 'e&4', 'g4'],
};
// Такт мелодии: восьмые через пробел, точка означает паузу
export const THEMES = {
  // Титры: неторопливый вальс с колокольчиками
  menu: { bpm: 92, beats: 3, lead: 'bell', chords: 'Dm Gm C F Bb Gm A7 Dm F C Gm Dm Bb Gm A7 A7',
    tune: 'a4 . d5 . f5 .|g5 . f5 . d5 .|e5 . g5 . c5 .|f5 . . . a4 .|b&4 . d5 . f5 .|g5 . b&5 . g5 .|a5 . g5 . e5 .|d5 . . . . .|c5 . f5 . a5 .|g5 . e5 . c5 .|b&4 . d5 . g5 .|f5 . . . d5 .|d5 . f5 . b&5 .|b&5 . g5 . d5 .|e5 . c#5 . a4 .|c#5 . e5 . a4 .' },
  // Бой: крадущаяся полька
  cellar: { bpm: 104, beats: 4, lead: 'pluck', chords: 'Dm Dm Gm A7 Dm Bb A7 Dm F C Gm Dm Bb Gm A7 A7',
    tune: 'd5 . f5 e5 d5 . a4 .|d5 . f5 g5 a5 . . .|b&5 . a5 g5 d5 . g5 .|a5 . e5 . c#5 . a4 .|d5 . f5 e5 d5 . a4 .|f5 . b&5 a5 f5 . d5 .|g5 . f5 e5 c#5 . e5 .|d5 . a4 . d5 . . .|c5 . f5 . a5 . f5 .|g5 . e5 . c5 . e5 .|d5 . g5 . b&5 a5 g5 .|f5 . e5 f5 d5 . . .|d5 . f5 . b&5 . a5 .|g5 . b&5 a5 g5 . d5 .|e5 . g5 . c#5 . e5 .|a5 . g5 . e5 . c#5 .' },
  // Свет погас: редкие ноты и чужой второй пониженный аккорд
  dark: { bpm: 80, beats: 4, lead: 'bell', chords: 'Dm Dm Eb Dm Gm Eb A Dm',
    tune: 'd5 . . . a4 . . .|. . f5 . e5 . d5 .|e&5 . . . b&4 . . .|. . a4 . d5 . . .|g5 . . f5 d5 . . .|. . e&5 . g5 . . .|e5 . . . c#5 . . .|d5 . . . . . . .' },
  // Хозяин зимы: тяжёлый марш, гармошка внизу
  boss: { bpm: 126, beats: 4, lead: 'reed', chords: 'Dm Dm Eb Dm Dm Gm A Dm Bb F Eb Dm Gm Dm A A',
    tune: 'd4 . d4 . f4 . d4 .|d4 . a4 . f4 e4 d4 .|e&4 . e&4 . g4 . e&4 .|d4 . a3 . d4 . . .|d4 . d4 . f4 . a4 .|g4 . b&4 a4 g4 . d4 .|e4 . a4 . c#4 . e4 .|d4 . . . a3 . d4 .|d5 . b&4 . f4 . b&4 .|c5 . a4 . f4 . a4 .|b&4 . g4 . e&4 . g4 .|a4 . f4 . d4 . . .|g4 . b&4 . d5 . b&4 .|a4 . f4 . d4 . f4 .|e4 . c#4 . e4 . a4 .|c#5 . a4 . e4 . c#4 .' },
};
for (const t of Object.values(THEMES)) { t.bars = t.tune.split('|').map(b => b.trim().split(/\s+/)); t.chords = t.chords.split(' '); t.steps = t.beats * 2; }
const STING = { won: [['d5', 0], ['f5', 1], ['a5', 2], ['d6', 3], ['a5', 4], ['d6', 5], ['f#5', 5], ['a5', 5]], lost: [['a4', 0], ['g4', 2], ['f4', 4], ['e4', 6], ['d4', 9], ['a3', 9]] };

export function createMusic(ac, out) {
  const rate = ac.sampleRate, bus = ac.createGain(), tone = ac.createBiquadFilter(), room = ac.createConvolver(), wet = ac.createGain(), duck = ac.createGain();
  bus.gain.value = 0; tone.type = 'lowpass'; tone.frequency.value = 5200; wet.gain.value = 0.3;
  // Каменный погреб: короткое гулкое эхо
  const echo = ac.createBuffer(2, rate * 1.5, rate);
  for (let ch = 0; ch < 2; ch++) { const d = echo.getChannelData(ch); let low = 0; for (let i = 0; i < d.length; i++) { low += (Math.random() * 2 - 1 - low) * 0.35; d[i] = low * Math.exp(-4.2 * i / d.length); } }
  room.buffer = echo; bus.connect(tone); tone.connect(duck); tone.connect(room).connect(wet).connect(duck); duck.connect(out);

  // Струна: щипок шума в петле с затуханием. Каждая нота считается один раз
  const strings = new Map(), warm = new Set();
  function string(n) {
    if (strings.has(n)) return strings.get(n);
    const period = Math.max(2, Math.round(rate / freq(n))), len = Math.round(rate * (n < 50 ? 1.6 : 1.3)), b = ac.createBuffer(1, len, rate), d = b.getChannelData(0), hold = n < 50 ? 0.994 : 0.9965;
    let low = 0; for (let i = 0; i < period; i++) { low += (Math.random() * 2 - 1 - low) * 0.55; d[i] = low; }
    let mean = 0; for (let i = 0; i < period; i++) mean += d[i] / period; for (let i = 0; i < period; i++) d[i] -= mean;
    for (let i = period; i < len; i++) d[i] = hold * 0.5 * (d[i - period] + d[i - period + (i > period ? -1 : 0)]);
    let top = 0; for (let i = 0; i < len; i++) top = Math.max(top, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] *= Math.min(1, (len - i) / (rate * 0.1)) / top;
    // в петле целое число отсчётов, поэтому точный строй даёт скорость
    const q = { b, speed: freq(n) / (rate / (period + 0.5)) }; strings.set(n, q); return q;
  }
  const env = (t, vol, len, soft = 0.004) => { const v = ac.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + soft); v.gain.exponentialRampToValueAtTime(0.0001, t + len); v.connect(bus); return v; };
  function osc(type, f, t, len, to, slide) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len); o.connect(to); o.start(t); o.stop(t + len + 0.02); return o; }
  let hissing = null;
  function hiss(t, len, vol, f, q = 1.2) {
    if (!hissing) { hissing = ac.createBuffer(1, rate, rate); const d = hissing.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), p = ac.createBiquadFilter(); s.buffer = hissing; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; s.connect(p).connect(env(t, vol, len, 0.002)); s.start(t, Math.random() * 0.5, len + 0.02);
  }
  const PLAY = {
    pluck(n, t, vol) { const s = ac.createBufferSource(), q = string(n); s.buffer = q.b; s.playbackRate.value = q.speed; s.connect(env(t, vol, 1.25, 0.002)); s.start(t); },
    bell(n, t, vol) { osc('sine', freq(n), t, 1.5, env(t, vol * 0.62, 1.5)); osc('sine', freq(n) * 2.76, t, 0.4, env(t, vol * 0.14, 0.4)); osc('sine', freq(n) * 2, t, 0.8, env(t, vol * 0.18, 0.8)); },
    // гармошка: два язычка с лёгкой расстройкой
    reed(n, t, vol, len = 0.34) { const v = ac.createGain(), p = ac.createBiquadFilter(); p.type = 'lowpass'; p.frequency.value = Math.min(2600, freq(n) * 5); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol * 0.36, t + 0.03); v.gain.setValueAtTime(vol * 0.36, t + len * 0.7); v.gain.linearRampToValueAtTime(0.0001, t + len); p.connect(v).connect(bus); osc('sawtooth', freq(n) * 1.0025, t, len, p); osc('square', freq(n) * 0.9975, t, len, p); },
    bass(n, t, vol) { PLAY.pluck(n, t, vol); osc('triangle', freq(n), t, 0.3, env(t, vol * 0.5, 0.3)); },
    spoon(t, vol) { hiss(t, 0.035, vol, 2300, 5); osc('sine', 1250, t, 0.03, env(t, vol * 0.35, 0.03), 900); },
    shaker(t, vol) { hiss(t, 0.05, vol, 6200, 0.8); },
    drum(t, vol) { osc('sine', 105, t, 0.26, env(t, vol, 0.26, 0.003), 46); hiss(t, 0.07, vol * 0.3, 420, 0.8); },
  };

  let theme = null, want = null, bar = 0, step = 0, at = 0, heat = 0, live = 0, shift = 0, still = 0;
  // Одна восьмая: бас, аккомпанемент, мелодия и ударные, каждый включается со своего накала
  function eighth(t) {
    const T = THEMES[theme], i = bar % T.bars.length, ch = CHORDS[T.chords[i % T.chords.length]].map(n => midi(n) + shift), human = () => (Math.random() - 0.5) * 0.012, v = (n, w = 0.12) => n * (1 - w / 2 + Math.random() * w);
    const waltz = T.beats === 3, big = theme === 'boss', dark = theme === 'dark', on = step % 2 === 0, half = T.steps / 2;
    if (step === 0) PLAY.bass(ch[0] < 36 + shift ? ch[0] + 12 : ch[0], t, v(big ? 0.62 : 0.5)); else if (!waltz && step === half && !dark) PLAY.bass(ch[0] + 7 + (ch[0] < 41 + shift ? 0 : -12), t, v(big ? 0.5 : 0.36));
    if (big && step % 4 === 2) PLAY.bass(ch[0] + 12, t, v(0.32));
    if (waltz) { if (on && step) ch.slice(1).forEach((n, k) => PLAY.pluck(n, t + k * 0.014, v(0.13))); }
    else if (dark) { if (step % 4 === 2) PLAY.pluck(ch[1 + (bar + step) % 3], t, v(0.14)); }
    else if (!on || (live > 1 && !big)) PLAY.pluck(ch[1 + (step >> 1) % 3], t + human(), v(live > 0 ? 0.16 : 0.12));
    // мелодия в спокойном бою вступает через круг: ждать нападения под неё одну и ту же надоест
    const note = T.bars[i][step], round = Math.floor(bar / T.bars.length), sings = theme !== 'cellar' || live > 0 || round % 2 === 1 || i >= 8;
    if (note !== '.' && sings) { const n = midi(note) + shift, lead = theme === 'cellar' && round % 3 === 2 ? 'bell' : T.lead; PLAY[lead](n, t + human() / 2, v(lead === 'pluck' ? 0.34 : lead === 'reed' ? 0.21 : 0.24)); if (theme === 'cellar' && live > 1) PLAY.reed(n - 12, t, v(0.16), 0.26); }
    if (live > 1 && !waltz && !dark && !on) ch.slice(1).forEach(n => PLAY.reed(n, t, v(0.085), 0.13));
    if (big && step % 4 === 0) ch.slice(1).forEach(n => PLAY.reed(n - 12, t, v(0.06), 0.4));
    if (!waltz && !dark) { if (live > 0 || big) { if (step % 4 === 2) PLAY.spoon(t, v(0.3)); if (!on) PLAY.shaker(t + human() / 2, v(0.07)); } if (live > 1 && step % 4 === 3) { PLAY.spoon(t, v(0.16)); PLAY.spoon(t + 15 / T.bpm, v(0.2)); } if ((live > 1 || big) && step % 4 === 0) PLAY.drum(t, v(big ? 0.6 : 0.4)); }
    if (dark && live > 0 && (step === 0 || step === 1)) PLAY.drum(t, v(step ? 0.2 : 0.32)); // в темноте стучит сердце
  }
  return {
    // имя темы или null, накал 0…2 и сдвиг тональности; всё это вступит со следующего такта
    play(name, level = 0, key = 0) { want = { name, key }; heat = level; if (name !== 'menu') still = 0; },
    volume(k, cut = 5200, soon = 0.35) { bus.gain.setTargetAtTime(k, ac.currentTime, soon); tone.frequency.setTargetAtTime(cut, ac.currentTime, soon); },
    // громкий удар в бою ненадолго приглушает музыку
    dip(k = 0.35, len = 0.5) { const t = ac.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(k, t, 0.02); duck.gain.setTargetAtTime(1, t + len, 0.35); },
    sting(won) { const t = ac.currentTime + 0.3; theme = null; want = { name: null, key: 0 }; still = t + 3.4; for (const [n, k] of STING[won ? 'won' : 'lost']) { PLAY.pluck(midi(n), t + k * 0.15, 0.42); PLAY[won ? 'bell' : 'reed'](midi(n), t + k * 0.15, 0.2, 0.5); } if (won) [0, 3, 5].forEach(k => PLAY.drum(t + k * 0.15, 0.45)); },
    // зовётся каждый кадр и дописывает ноты на полсекунды вперёд
    pump(ahead = 0.45, now = ac.currentTime) {
      if (!theme && want?.name && now >= still) { theme = want.name; shift = want.key; live = heat; bar = step = 0; at = now + 0.08; }
      if (theme && at < now - 0.2) at = now + 0.05; // вкладка спала: не догонять пропущенное
      while (theme && at < now + ahead) {
        if (step === 0) { if (!want.name) { theme = null; break; } if (want.name !== theme || want.key !== shift) { theme = want.name; shift = want.key; bar = 0; } live = heat; }
        eighth(at); at += 30 / THEMES[theme].bpm; if (++step >= THEMES[theme].steps) { step = 0; bar++; }
      }
      // струны досчитываются по одной за кадр, чтобы первая нота темы не дёргала картинку
      const next = want?.name; if (next && !warm.has(next + want.key)) { const all = new Set([...THEMES[next].bars.flat().filter(n => n !== '.').map(midi), ...THEMES[next].chords.flatMap(c => CHORDS[c].slice(1).map(midi))]); const n = [...all].map(n => n + want.key).find(n => !strings.has(n)); if (n) string(n); else warm.add(next + want.key); }
    },
    get now() { return { theme, bar, step, live, shift }; },
  };
}
