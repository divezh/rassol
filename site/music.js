// Музыка погреба: тихий фон, который можно слушать часами. Записей нет, всё считает сам браузер.
// Заученной мелодии тоже нет: тянутся мягкие аккорды, а поверх изредка звучат несколько нот, каждый раз новые.
// Темы меняются только на границе такта, накал боя добавляет перебор и глухой пульс, но не громкость.

const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const midi = name => NOTE[name[0]] + (name.includes('#') ? 1 : name.includes('&') ? -1 : 0) + 12 * (+name.at(-1) + 1);
const freq = n => 440 * 2 ** ((n - 69) / 12);

// Аккорд: басовая нота и голоса. Соседние аккорды отличаются на шаг-другой, поэтому переходов почти не слышно
export const CHORDS = {
  F: ['f2', 'g3', 'a3', 'c4', 'e4'], Dm: ['d2', 'f3', 'a3', 'c4', 'e4'], Bb: ['b&1', 'f3', 'a3', 'c4', 'd4'], Gm: ['g2', 'f3', 'b&3', 'd4', 'a4'],
  Am: ['a2', 'g3', 'c4', 'e4'], C: ['c2', 'g3', 'a3', 'd4', 'e4'], Dn: ['d2', 'f3', 'a3', 'e4'], Eb: ['e&2', 'g3', 'b&3', 'd4'], As: ['a2', 'g3', 'a3', 'd4', 'e4'],
};
// rest: как часто вместо фразы тишина, soft: насколько приглушён звук аккордов
export const THEMES = {
  menu: { bpm: 56, rest: 0.3, soft: 1500, lead: 'felt', ways: ['F Am Bb C', 'Dm Bb F C', 'Bb F Gm Am', 'F Dm Gm C'] }, // титры: тепло и светло
  cellar: { bpm: 64, rest: 0.45, soft: 1250, lead: 'thumb', ways: ['Dm Bb F C', 'Dm F Gm Am', 'Bb Gm Dm Am', 'Dm C Bb F', 'Gm Bb Dm C'] }, // бой: спокойный погреб
  dark: { bpm: 52, rest: 0.6, soft: 700, lead: 'glass', ways: ['Dn Eb Dn Gm', 'Dn Gm Eb Dn', 'Gm Dn Eb As'] }, // погас свет: пусто и глухо
  boss: { bpm: 72, rest: 0.7, soft: 950, lead: 'felt', ways: ['Dn Bb Gm As', 'Dn Eb Gm As', 'Gm Dn Bb As'] }, // хозяин зимы: низкий пульс
};
const BAR = 8, HOLD = 2, LADDER = ['c4', 'd4', 'f4', 'g4', 'a4', 'c5', 'd5', 'f5', 'g5', 'a5'].map(midi); // лад без острых ступеней: любая нота подходит к любому аккорду
const any = list => list[Math.floor(Math.random() * list.length)];

export function createMusic(ac, out) {
  const rate = ac.sampleRate, bus = ac.createGain(), tone = ac.createBiquadFilter(), room = ac.createConvolver(), wet = ac.createGain(), duck = ac.createGain();
  bus.gain.value = 0; tone.type = 'lowpass'; tone.frequency.value = 5200; wet.gain.value = 0.55;
  // Длинное мягкое эхо под каменным сводом
  const echo = ac.createBuffer(2, rate * 3.2, rate);
  for (let ch = 0; ch < 2; ch++) { const d = echo.getChannelData(ch); let low = 0; for (let i = 0; i < d.length; i++) { low += (Math.random() * 2 - 1 - low) * 0.22; d[i] = low * Math.min(1, i / (rate * 0.02)) * Math.exp(-5.5 * i / d.length); } }
  room.buffer = echo; bus.connect(tone); tone.connect(duck); tone.connect(room).connect(wet).connect(duck); duck.connect(out);

  const env = (t, vol, len, soft, to) => { const v = ac.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + soft); v.gain.exponentialRampToValueAtTime(0.0001, t + len); v.connect(to); return v; };
  const osc = (type, f, t, len, to, cents = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; o.connect(to); o.start(t); o.stop(t + len + 0.02); };
  const side = k => { const p = ac.createStereoPanner(); p.pan.value = k; p.connect(bus); return p; };
  const PLAY = {
    // войлочное пианино, калимба и стекло: у каждого свой набор призвуков, все с мягким началом
    felt(n, t, vol) { const f = freq(n), p = side((n - 69) / 40); osc('sine', f, t, 2.8, env(t, vol, 2.8, 0.012, p)); osc('sine', f * 2, t, 1.4, env(t, vol * 0.3, 1.4, 0.01, p), 3); osc('sine', f * 3, t, 0.6, env(t, vol * 0.1, 0.6, 0.008, p)); },
    thumb(n, t, vol) { const f = freq(n), p = side((69 - n) / 36); osc('sine', f, t, 1.6, env(t, vol, 1.6, 0.006, p)); osc('triangle', f, t, 0.35, env(t, vol * 0.25, 0.35, 0.004, p), 4); osc('sine', f * 5.4, t, 0.07, env(t, vol * 0.05, 0.07, 0.003, p)); },
    glass(n, t, vol) { const f = freq(n), p = side(Math.random() - 0.5); osc('sine', f, t, 4, env(t, vol * 0.8, 4, 0.09, p)); osc('sine', f * 2.01, t, 2.4, env(t, vol * 0.12, 2.4, 0.12, p)); },
    bass(n, t, vol, len) { osc('sine', freq(n), t, len, env(t, vol, len, 0.12, bus)); osc('triangle', freq(n), t, len * 0.6, env(t, vol * 0.16, len * 0.6, 0.1, bus)); },
    // два чуть расстроенных голоса на ноту, наплывают и уходят внахлёст со следующим аккордом
    pad(notes, t, len, vol, cut) {
      const p = ac.createBiquadFilter(), thin = ac.createBiquadFilter(), v = ac.createGain(), end = len + 3.2; thin.type = 'highpass'; thin.frequency.value = 230; p.type = 'lowpass'; p.Q.value = 0.4; p.frequency.setValueAtTime(cut * 0.6, t); p.frequency.linearRampToValueAtTime(cut, t + len * 0.5); p.frequency.linearRampToValueAtTime(cut * 0.55, t + end);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 2.6); v.gain.setValueAtTime(vol, t + Math.max(2.7, len - 0.4)); v.gain.linearRampToValueAtTime(0, t + end); p.connect(thin).connect(v).connect(bus);
      for (const n of notes) { osc('triangle', freq(n), t, end, p, 5); osc('sawtooth', freq(n), t, end, p, -6); }
    },
    pulse(t, vol) { const o = ac.createOscillator(); o.frequency.setValueAtTime(74, t); o.frequency.exponentialRampToValueAtTime(43, t + 0.3); o.connect(env(t, vol, 0.42, 0.012, bus)); o.start(t); o.stop(t + 0.45); },
  };

  let theme = null, want = null, bar = 0, step = 0, at = 0, heat = 0, live = 0, shift = 0, still = 0;
  let way = [], chord = [], phrase = [], rhythm = null, place = 4, picks = [], voice = 'felt';
  // Фраза на один аккорд: ритм иногда повторяется, чтобы ноты держались вместе, а высоты всегда новые
  function compose(T) {
    phrase = []; const breath = bar % 32 >= 26; if (breath || Math.random() < T.rest) return;
    if (!rhythm || Math.random() < 0.6) { rhythm = []; let s = any([0, 0, 2, 3, 4]); for (let i = any([2, 3, 3, 4, 5]); i && s < 14; i--) { rhythm.push(s); s += any([1, 2, 2, 3, 4]); } }
    rhythm.forEach((s, i) => {
      place += any([-2, -1, -1, 1, 1, 2]); if (place < 0) place = 1; if (place >= LADDER.length) place = LADDER.length - 2;
      let n = LADDER[place]; if (i === rhythm.length - 1) { const home = LADDER.filter(q => chord.some(c => (c - q) % 12 === 0)); n = home.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), home[0] ?? n); place = LADDER.indexOf(n); }
      phrase[s] = n;
    });
  }
  function eighth(t) {
    const T = THEMES[theme], turn = 30 / T.bpm, s = bar % HOLD * BAR + step, v = n => n * (0.82 + Math.random() * 0.3), late = () => Math.random() * 0.025;
    if (s === 0) {
      if (!way.length) way = any(T.ways).split(' '); chord = CHORDS[way.shift()].map(midi); const len = BAR * HOLD * turn;
      PLAY.pad(chord.slice(1).map(n => n + shift), t, len, 0.04, T.soft * (live > 1 ? 0.8 : 1)); PLAY.bass(chord[0] + shift + (chord[0] < 36 ? 12 : 0), t, 0.09, len * 0.9); compose(T);
      if (bar % 16 === 0) voice = bar ? any(['felt', 'thumb', 'glass']) : T.lead; picks = Array.from({ length: BAR }, (_, i) => (i % 2 ? Math.random() < 0.7 : Math.random() < 0.25) ? any(chord.slice(1)) : null);
    }
    if (phrase[s]) PLAY[voice](phrase[s] + shift, t + late(), v(0.17));
    // враги близко: тихий перебор, толпа: ещё и глухой пульс
    if (live > 0 && theme !== 'dark' && picks[step]) PLAY.thumb(picks[step] + shift, t + late(), v(live > 1 ? 0.08 : 0.06));
    if (theme === 'boss' || live > 1) { if (step === 0 || step === 4) PLAY.pulse(t, v(theme === 'boss' ? 0.24 : 0.15)); if (theme === 'boss' && step === 7) PLAY.pulse(t, v(0.15)); }
    else if (theme === 'dark' && live > 0 && step < 2) PLAY.pulse(t, v(step ? 0.1 : 0.17)); // в темноте стучит сердце
  }
  return {
    // имя темы или null, накал 0…2 и сдвиг тональности; всё это вступит со следующего такта
    play(name, level = 0, key = 0) { want = { name, key }; heat = level; if (name !== 'menu') still = 0; },
    volume(k, cut = 5200, soon = 0.35) { bus.gain.setTargetAtTime(k, ac.currentTime, soon); tone.frequency.setTargetAtTime(cut, ac.currentTime, soon); },
    // громкий удар в бою ненадолго приглушает музыку
    dip(k = 0.5, len = 0.5) { const t = ac.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(k, t, 0.03); duck.gain.setTargetAtTime(1, t + len, 0.5); },
    // конец боя: несколько мягких нот вверх или вниз
    sting(won) { const t = ac.currentTime + 0.3, notes = (won ? ['f4', 'a4', 'c5', 'e5', 'g5'] : ['a4', 'f4', 'e4', 'd4']).map(midi); theme = null; want = { name: null, key: 0 }; still = t + 3.4; PLAY.bass(midi(won ? 'f2' : 'd2'), t, 0.2, 3.4); notes.forEach((n, i) => PLAY.felt(n, t + i * (won ? 0.17 : 0.34), 0.2)); },
    // зовётся каждый кадр и дописывает ноты на полсекунды вперёд
    pump(ahead = 0.45, now = ac.currentTime) {
      const enter = () => { theme = want.name; shift = want.key; bar = step = 0; way = []; rhythm = null; };
      if (!theme && want?.name && now >= still) { enter(); live = heat; at = now + 0.08; }
      if (theme && at < now - 0.2) at = now + 0.05; // вкладка спала: не догонять пропущенное
      while (theme && at < now + ahead) {
        if (step === 0) { if (!want.name) { theme = null; break; } if (want.name !== theme || want.key !== shift) enter(); live = heat; }
        eighth(at); at += 30 / THEMES[theme].bpm; if (++step >= BAR) { step = 0; bar++; }
      }
    },
    get now() { return { theme, bar, step, live, shift }; },
  };
}
