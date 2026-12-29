// Прогон баланса: node tests/balance.js [боёв на стратегию] [уровни через запятую]
// Боты играют по жёстким правилам и не заменяют живых игроков.
//   stand: только ставит банки; open: ставит и вскрывает; raise: ставит и закатывает; smart: делает всё по ситуации
//   cold: как smart, но забыл про печь. Все, кроме stand и cold, топят печь в метель
//   mono: как smart, но ставит одни огурцы. Если он выигрывает, остальные банки не нужны
//   bombs: как smart, но никогда не закатывает. Если он выигрывает, не нужна прокачка
//   hoard: как smart, но никогда не вскрывает: по нему видно, чего стоит вскрытие
//   nomelt: как smart, но на снеговика не реагирует, пока тот не прижмёт банку
//   nolamp: как smart, но не трогает фонарь; noplug: как smart, но не затыкает норы; nocat: как smart, но забыл про кота
// Четвёртым аргументом (- значит ничего) можно дать вещи из кладовой через запятую: node tests/balance.js 24 13 smart,mono garlic,press
'use strict';
const S = require('../site/sim.js');
const { ROWS, LEFT, COLS, CFG, idx, rowOf, colOf } = S;
const N = +process.argv[2] || 200, APM = 30;
const has = (g, k) => g.deck.includes(k);
const each = (g, fn) => g.jars.forEach((j, i) => { if (j) fn(j, rowOf(i), colOf(i)); });

function threatened(g, r, c, many = 2) {
  let dirty = 0, foes = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (r + a >= 0 && r + a < ROWS && c + b >= LEFT && c + b < COLS && g.mold[idx(r + a, c + b)]) dirty++;
  }
  for (const f of g.foes) if (Math.abs(f.row - r) <= 1 && Math.abs(f.x - c - 0.5) <= 1.5) foes++;
  return dirty >= 3 || foes >= many;
}

// Сорока уже ковыряет крышку где-то рядом: брызги её достанут
const robbed = (g, r, c) => g.foes.some(f => f.kind === 'magpie' && !f.high && !f.away && Math.abs(f.row - r) <= 1 && Math.abs(f.x - c - 0.5) <= 1.5);

// Полено: против метели и льда, а если дров много, то просто чтобы банки быстрее дозрели
function tryStoke(g, policy) {
  if (policy === 'stand' || policy === 'cold' || S.canStoke(g)) return false;
  let exposed = 0, frozen = 0, fresh = 0;
  each(g, (j, r, c) => { if (c >= S.coldFrom(g) && !S.warmed(g, r, c)) exposed++; if (j.ice > 0) frozen++; if (!S.ripe(j)) fresh++; });
  const icy = g.foes.reduce((s, f) => s + (CFG.foes[f.kind].icy ? Math.min(f.hp, 144) : 0), 0);
  const go = ((g.warn > 0 || g.storm > 0) && exposed >= 1) || frozen >= 2 || (g.logs >= 2 && (fresh >= 6 || icy >= 350)) || (g.logs >= 3 && fresh >= 3);
  return go && !S.stoke(g);
}

// Вскрыть: заражённую почти до взрыва, прижатую врагами или просто ради соли
function tryOpen(g, policy) {
  if (policy === 'stand' || policy === 'hoard') return false;
  let best = null;
  each(g, (j, r, c) => {
    if (S.canOpen(g, r, c)) return;
    let want = j.rot > 0.6 ? 3 : 0;
    if (policy === 'open' && S.ripe(j) && S.progress(j) >= 0.9) want = Math.max(want, 1);
    // прокачанную банку, которую вот-вот сгрызут, вскрывают в последний момент
    if (policy !== 'open' && j.lv > 1 && S.ripe(j) && j.hp < S.full(g, j) * 0.45 && pressed(g, r, c)) want = Math.max(want, 4);
    if ((policy === 'smart' || policy === 'cold' || policy === 'bombs') && j.lv === 1 && S.ripe(j)) {
      if (threatened(g, r, c, policy === 'bombs' ? 2 : 3) || robbed(g, r, c) || (policy !== 'bombs' && pressed(g, r, c) && j.hp < S.full(g, j) * 0.45)) want = Math.max(want, 2);
      else if (policy === 'bombs' && S.progress(j) >= 0.85 && g.salt < 60) want = Math.max(want, 1);
    }
    if (want && (!best || want > best.want || (want === best.want && j.age > best.age))) best = { r, c, want, age: j.age };
  });
  return !!best && !S.open(g, best.r, best.c);
}

// Снеговик подошёл вплотную: вскрыть зрелую банку, которая его достанет. Лучше та, что растопит больше, а стоит меньше
function tryMelt(g, policy) {
  const men = policy === 'stand' || policy === 'hoard' || policy === 'open' || policy === 'nomelt' ? [] : g.foes.filter(f => CFG.foes[f.kind].snow);
  if (!men.some(f => { const c = Math.floor(f.x - 1); return f.x < 1.4 || (c >= 0 && g.jars[idx(f.row, c)]); })) return false;
  let best = null;
  each(g, (j, r, c) => {
    if (S.canOpen(g, r, c)) return;
    const n = j.lv - 1, reach = CFG.open.reach[n], power = S.spec(j).open.damage * CFG.open.power[n] * CFG.snow.open + CFG.brine.len[n] * CFG.snow.pool * 0.8;
    const v = men.reduce((s, f) => s + (Math.abs(f.row - r) > Math.floor(reach) || Math.abs(f.x - c - 0.5) > reach ? 0 : Math.min(f.hp, power)), 0) - (S.spent(g, j) - S.refund(g, j)) * 0.5 - n * 60;
    if (v > 40 && (!best || v > best.v)) best = { v, r, c };
  });
  return !!best && !S.open(g, best.r, best.c);
}

const load = (g, r) => g.foes.filter(f => !CFG.foes[f.kind].snow && f.row === r || (CFG.foes[f.kind].boss && Math.abs(f.row - r) <= 1)).reduce((s, f) => s + Math.min(f.hp, 600), 0);

// Врага, который уже грызёт банку, отбросит хлопок крышкой
const pressed = (g, r, c) => g.foes.some(f => Math.abs(f.row - r) <= 1 && Math.abs(f.x - c - 0.5) <= 1.3 && !CFG.foes[f.kind].flies && !CFG.foes[f.kind].slips);

function tryRaise(g, policy) {
  if (policy === 'stand' || policy === 'open' || policy === 'bombs') return false;
  let best = null;
  each(g, (j, r, c) => {
    const why = S.canRaise(g, r, c); if (why && why !== 'salt') return;
    const base = { cuke: 5, cab: 2.5, horse: g.foes.some(f => f.kind === 'spiky' && f.row === r) ? 6 : 3, dill: g.foes.some(f => CFG.foes[f.kind].flies) ? 4 : 2, honey: 1.5, adj: 0, mush: 3, apple: 3.5, kvas: 3.5, tomato: 4, onion: 2.5, clove: 3 }[j.kind];
    const v = base + Math.min(3, load(g, r) / 200) - j.lv * 0.5 + (pressed(g, r, c) ? 4 : 0); if (base && (!best || v > best.v)) best = { v, r, c };
  });
  return !!best && !S.raise(g, best.r, best.c);
}

// Против врага нужна своя банка: сначала она, потом всё остальное. Возвращает 'save', если соли пока не хватает
const PLAN = { dill: [-1, 0, 3, 4], horse: [4, 3, 5], cab: [5, 6, 4] };
function tryNeed(g) {
  const list = S.needs(g).map(n => ({ ...n, row: n.kind === 'dill' ? (n.row < 2 ? 1 : n.row > 2 ? 3 : g.jars.some((j, i) => j && j.kind === 'dill' && rowOf(i) < 2) ? 3 : 1) : n.row }));
  // про мух и ежей вступление предупредило заранее: первый укроп и первый хрен стоят до гостей
  const mix = CFG.levels[g.level].mix, total = k => g.jars.filter(j => j && j.kind === k).length;
  if ((mix.bee || mix.ghost) && has(g, 'dill') && g.t > 8 && total('dill') < 2) for (const row of [1, 3]) if (!g.jars.some((j, i) => j && j.kind === 'dill' && rowOf(i) === row)) list.push({ kind: 'dill', row, x: 9 });
  for (const n of list) {
    const c = PLAN[n.kind].find(c => c < n.x + 0.5 && !g.jars[idx(n.row, c)] && !g.mold[idx(n.row, c)] && !g.drifts[idx(n.row, c)]); if (c === undefined) continue;
    const why = S.place(g, n.kind, n.row, c); if (!why) return 'yes'; if (why === 'salt') return 'save';
  }
  return '';
}

// Прижали зрелую банку: если есть соль, её закатывают. Хлопок отбросит врагов, и банка снова цела
function trySave(g) {
  let best = null;
  each(g, (j, r, c) => { if (!S.canRaise(g, r, c) && pressed(g, r, c) && (!best || j.hp < best.hp)) best = { r, c, hp: j.hp }; });
  return !!best && !S.raise(g, best.r, best.c);
}

function tryPlace(g, basic, only) {
  if (!only && !basic && !g.offer) for (const [k, most, cols] of [['mush', 4, [-1, 0]], ['tomato', 5, [1, 0, -1]], ['onion', 3, [2, 3, 4]], ['clove', 3, [4, 5, 3]], ['kvas', 5, [0, 1, -1]], ['apple', 5, [3, 4, 2]]]) {
    if (!has(g, k) || g.jars.filter(j => j && j.kind === k).length >= most || (k !== 'mush' && g.t < 25)) continue;
    const rows = [...Array(ROWS).keys()].filter(r => k === 'mush' || !g.jars.some((j, i) => j && j.kind === k && rowOf(i) === r)).sort((a, b) => load(g, b) - load(g, a));
    for (const c of cols) for (const r of rows) if (!g.jars[idx(r, c)] && !g.mold[idx(r, c)] && !g.drifts[idx(r, c)]) return !S.place(g, k, r, c);
  }
  const need = r => load(g, r) - 60 * g.jars.reduce((s, j, i) => s + (j && j.kind === 'cuke' && rowOf(i) === r ? [1, 2, 4][j.lv - 1] : 0), 0);
  const rows = [...Array(ROWS).keys()].map(r => [need(r), r]).sort((a, b) => b[0] - a[0]);
  const total = k => g.jars.filter(j => j && j.kind === k).length;
  const put = (kind, r, cols) => {
    const c = cols.find(c => !g.jars[idx(r, c)] && !g.mold[idx(r, c)] && !g.drifts[idx(r, c)]);
    return c === undefined ? 0 : S.place(g, kind, r, c) ? -1 : 1;
  };
  for (const [, r] of rows) {
    const row = g.jars.filter((j, i) => j && rowOf(i) === r).map(j => j.kind), n = k => row.filter(x => x === k).length;
    let kind = null, cols;
    if (n('cuke') < (basic ? 1 : 2)) [kind, cols] = ['cuke', [1, 2, 0, 3]];
    else if (basic) continue;
    else if (!only && has(g, 'honey') && r % 2 && !n('honey') && total('honey') < 2 && g.t > 30) [kind, cols] = ['honey', [4, 5]];
    else if (n('cuke') < 5) [kind, cols] = ['cuke', [2, 1, 3, 0, -1]];
    else continue;
    const done = put(kind, r, cols);
    if (done) return done > 0;
  }
  return false;
}

// Фонарь вешают туда, где под ним окажется больше всего врагов, по которым сейчас некому стрелять
const homely = (g, f) => !g.dim || f.x < CFG.dark.stove || f.x >= CFG.dark.door;
function tryLamp(g, policy) {
  if (!g.lamp || policy === 'stand' || policy === 'nolamp') return false;
  // во дворе жаровню держат там, где она греет больше банок и топит нужные сугробы
  if (!g.dim) {
    const heat = (r, c) => { let v = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const R = r + a, C = c + b; if (R < 0 || R >= ROWS || C < LEFT || C >= COLS) continue; const j = g.jars[idx(R, C)]; if (j) v += (S.ripe(j) ? 0.6 : 1.2) * (g.warn > 0 || g.storm > 0 ? 3 : 1); if (g.drifts[idx(R, C)] && C < 5) v += 1.5; } return v; };
    let best = null; for (let r = 0; r < ROWS; r++) for (let c = 0; c < 7; c++) { const v = heat(r, c); if (!best || v > best.v) best = { v, r, c }; }
    return best.v > heat(g.lamp.tr, g.lamp.tc) * 1.3 + 1.2 && !S.carry(g, best.r, best.c);
  }
  const value = (r, c) => g.foes.reduce((s, f) => s + (f.under || f.high > 0.15 || homely(g, f) || Math.abs(f.row - r) > 1 || Math.abs(f.x - c - 0.5) > 1.5 ? 0 : Math.min(f.hp, 400) * (1.4 - f.x / 12)), 0) - (g.foes.some(f => f.kind === 'ghost' && f.row === r && Math.abs(f.x - c - 0.5) < 1.6) ? 400 : 0);
  let best = null; for (let r = 0; r < ROWS; r++) for (let c = 3; c < 8; c++) { const v = value(r, c); if (!best || v > best.v) best = { v, r, c }; }
  if (g.lamp.out <= CFG.dark.relight && best.v < value(g.lamp.tr, g.lamp.tc) * 1.35 + 40) return false;
  return !S.carry(g, best.r, best.c);
}
// Нору затыкают первой попавшейся банкой: лучше капустой
function tryPlug(g, policy) {
  if (policy === 'stand' || policy === 'noplug') return false;
  const i = g.holes.findIndex(Boolean); if (i < 0) return false;
  return !S.place(g, has(g, 'cab') ? 'cab' : 'cuke', rowOf(i), colOf(i));
}

// Кота спускают на ряд, где он собьёт побольше: толпу, крота, сороку с добычей или того, кто уже у бочек. Об ежа он уколется
function tryCat(g, policy) {
  if (policy === 'stand' || policy === 'nocat' || S.canCat(g)) return false;
  let best = null;
  for (let r = 0; r < ROWS; r++) {
    let v = 0;
    for (const f of g.foes.filter(f => f.row === r && f.high !== undefined ? !(f.high > 0.15) : f.row === r).sort((a, b) => a.x - b.x)) {
      if (f.kind === 'spiky') break; if (f.kind === 'ghost') continue;
      v += CFG.foes[f.kind].boss ? 60 : f.kind === 'mole' ? 260 : f.kind === 'magpie' ? (f.loot ? 300 : 120) : Math.min(f.hp, CFG.cat.hit) + (f.x < 2 ? 220 : 0);
    }
    if (!best || v > best.v) best = { v, r };
  }
  return best.v >= 260 && !S.cat(g, best.r);
}

// Хитрости берут по списку: сначала то, что спасает, потом то, что сильнее помогает этому стилю игры
const WISH = ['ready', 'keg', 'bottom', 'knife', 'warm', 'shaker', 'glass', 'sill', 'giving', 'hand', 'brew', 'broom', 'acid', 'grater', 'clap', 'mint', 'logs', 'fame'];
function turn(g, policy) {
  if (g.offer) return !S.take(g, policy === 'stand' ? g.offer[0] : WISH.find(k => g.offer.includes(k)));
  if (tryLamp(g, policy) || tryPlug(g, policy) || tryCat(g, policy)) return true; if (tryMelt(g, policy)) return true; if (['nolamp', 'noplug', 'nocat', 'nomelt'].includes(policy)) policy = 'smart';
  const only = policy === 'mono';
  if (tryStoke(g, policy) || (['smart', 'cold', 'mono', 'raise', 'hoard'].includes(policy) && trySave(g)) || tryOpen(g, only ? 'smart' : policy) || tryPlace(g, true, only)) return true;
  const need = policy === 'stand' || only ? '' : tryNeed(g);
  if (need) return need === 'yes';
  return tryRaise(g, only ? 'smart' : policy) || tryPlace(g, false, only);
}

// HOME_LV=2 в окружении: весь ремонт погреба куплен до второй ступени
const HOME = Object.fromEntries(Object.keys(CFG.home).map(k => [k, +(typeof process === 'object' && process.env.HOME_LV) || 0]));
// MODE=easy|norm|hard в окружении: сложность боя
const MODE = (typeof process === 'object' && process.env.MODE) || 'norm';
function play(policy, level, seed, kit, day, deck) {
  const g = S.create(day ? S.daily(day) : { seed, level, kit, deck, home: HOME, mode: MODE }); level = g.level;
  let budget = 0, acts = 0;
  while (g.status === 'play' && g.t < (CFG.levels[level].endless ? 3000 : 500)) {
    S.step(g); g.events.length = 0;
    budget = Math.min(4, budget + APM / 60 * S.STEP);
    if (budget >= 1 && turn(g, policy)) { budget--; acts++; }
  }
  return { win: g.status === 'won', barrel: g.barrel, apm: acts / g.t * 60, t: g.t, raised: g.stats.raised, opened: g.stats.opened, burst: g.stats.burst, top: g.jars.filter(j => j && j.lv === 3).length, lids: S.lids(g), stats: g.stats, night: g.night, points: S.points(g) };
}

module.exports = { turn, play };
const KIT = process.argv[5] ? process.argv[5].split(',') : [];
// Пятый аргумент: новые рецепты, которые добавить к банкам сцены, а через минус те, что оставить дома: mush,kvas-honey
const [ADD, DROP = ''] = (process.argv[6] || '').split('-'), DECK = process.argv[6] && (l => S.pool(l, ADD.split(',')).filter(k => !DROP.split(',').includes(k)));
if (require.main === module) {
  const only = process.argv[3] === undefined ? Object.keys(CFG.levels) : process.argv[3].split(',');
  for (const level of only) for (const policy of (process.argv[4] || 'stand,open,raise,smart,mono,bombs,cold').split(',').filter(p => p !== 'cold' || CFG.levels[level].logs !== undefined)) {
    const L = Array.from({ length: N }, (_, i) => play(policy, +level, i + 1, KIT, '', DECK && DECK(+level)));
    const avg = f => L.reduce((s, x) => s + f(x), 0) / N;
    console.log(`${+level + 1} ${CFG.levels[level].name}`.padEnd(20), policy.padEnd(6), `побед ${(avg(x => +x.win) * 100).toFixed(0)}%`.padEnd(11),
      `бочек ${avg(x => x.barrel).toFixed(1)}`, `дейст/мин ${avg(x => x.apm).toFixed(0)}`.padEnd(13), `${avg(x => x.t).toFixed(0)} с`, `закатано ${avg(x => x.raised).toFixed(1)}`, `вскрыто ${avg(x => x.opened).toFixed(1)}`, `лопнуло ${avg(x => x.burst).toFixed(1)}`, `засолено ${avg(x => x.stats.salted).toFixed(1)}`, `топил ${avg(x => x.stats.stoked).toFixed(1)}`, `замёрзло ${avg(x => x.stats.frozen).toFixed(1)}`, `украдено ${avg(x => x.stats.stolen).toFixed(1)}`, CFG.levels[level].endless ? `ночей ${avg(x => x.night).toFixed(1)}` : '', CFG.levels[level].dark || CFG.levels[level].dusk ? `под фонарём ${avg(x => x.stats.lamplit).toFixed(1)}, гас ${avg(x => x.stats.blown).toFixed(1)}` : '', CFG.levels[level].cat ? `кот ${avg(x => x.stats.runs).toFixed(1)}, за раз ${avg(x => x.stats.paw).toFixed(1)}` : '', CFG.levels[level].mix.mole ? `заткнул ${avg(x => x.stats.plugged).toFixed(1)}, вылезло ${avg(x => x.stats.crawled).toFixed(1)}` : '', `очков ${avg(x => x.points.sum).toFixed(0)}, за врагов ${avg(x => x.points.foes).toFixed(0)}, серия ${avg(x => x.stats.series).toFixed(1)}`, `крышки ${[0, 1, 2].map(i => (avg(x => +x.lids[i]) * 100).toFixed(0)).join('/')}`);
  }
}
