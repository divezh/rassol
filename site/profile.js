// Профиль игрока: имя, портрет, очки, звание и рекорды. Не знает ни про браузер, ни про отрисовку.
// Хранится одним объектом, а код для переноса на другое устройство это тот же объект, записанный буквами.
(function (root) {
  'use strict';

  // Звания растут от суммы очков за все бои, и каждое открывает новые портреты
  const RANKS = [
    { name: 'Гость погреба',     at: 0,      faces: ['cuke', 'cab', 'spore'] },
    { name: 'Мойщик банок',      at: 700,    faces: ['horse', 'bee'] },
    { name: 'Дегустатор',        at: 2500,   faces: ['dill', 'mole'] },
    { name: 'Подмастерье',       at: 6000,   faces: ['cat', 'mouse'] },
    { name: 'Засольщик',         at: 11000,  faces: ['honey', 'puff'] },
    { name: 'Укротитель хрена',  at: 18000,  faces: ['magpie', 'spiky'] },
    { name: 'Гроза плесени',     at: 27000,  faces: ['adj', 'frost'] },
    { name: 'Магистр рассола',   at: 40000,  faces: ['ghost', 'snowman'] },
    { name: 'Легенда погреба',   at: 60000,  faces: ['yeti'] },
    { name: 'Хозяин погреба',    at: 100000, faces: ['crown'] },
  ];
  // Заказы: маленькие цели, которые копятся из боя в бой. Открыты всегда slots штук, и вместо готового сразу приходит новый.
  // stat: что считать, n: сколько надо на первом круге, from: после какой сцены заказ может выпасть, top: считается лучший бой, а не сумма
  const ORDERS = {
    raised:   { text: 'Закатано банок', n: 12 },
    opened:   { text: 'Вскрыто банок', n: 10 },
    salted:   { text: 'Засолено врагов', n: 15 },
    killed:   { text: 'Побито врагов', n: 80 },
    cleaned:  { text: 'Клеток отмыто от плесени', n: 8 },
    series:   { text: 'Засолено подряд', n: 5, top: true },
    lamplit:  { text: 'Побито под фонарём', n: 12, from: 'dark' },
    crowned:  { text: 'Банок в короне', n: 4, from: 'cab' },
    stoked:   { text: 'Подкинуто поленьев', n: 4, from: 'stove' },
    paw:      { text: 'Сбито котом за забег', n: 5, top: true, from: 'cat' },
    caught:   { text: 'Кот поймал кротов и сорок', n: 3, from: 'mole' },
    plugged:  { text: 'Заткнуто нор', n: 5, from: 'mole' },
    melted:   { text: 'Растоплено снеговиков', n: 4, from: 'snow' },
    returned: { text: 'Отбито у сороки', n: 3, from: 'thief' },
    tricks:   { text: 'Взято хитростей', n: 5, from: 'storm' },
  };
  const ORDER = { slots: 3, round: 5, grow: 0.3, most: 6, pay: 250, more: 50 }; // каждые round заказов начинается новый круг: цели и плата растут, но не дольше most кругов
  // Альбом: сколько раз надо победить врага или поставить банку, чтобы бабушка вписала туда заметку. За каждую дают pay очков
  const ALBUM = { foe: 20, jar: 15, pay: 100, own: { yeti: 1, kara: 1, magpie: 4, mole: 6, snowman: 8, ghost: 10, finch: 10, sled: 12, goat: 12 } };
  const need = (k, CFG) => (CFG.jars[k] ? ALBUM.jar : ALBUM.own[k] || ALBUM.foe), count = (p, k, CFG) => (CFG.jars[k] ? p.made : p.beat)[k] || 0, noted = (p, k, CFG) => count(p, k, CFG) >= need(k, CFG);
  // Враг знаком, если его уже били или пережили ночь, где он приходил
  const met = (p, k, CFG) => !!p.beat[k] || CFG.levels.some(l => p.lids[l.id] && (l.mix[k] || l.foe === k));
  const NAME = 20, PREFIX = 'RASSOL1.';
  const SUMS = ['fights', 'wins', 'killed', 'salted', 'raised', 'opened', 'time'], TOPS = ['series', 'nights']; // первые складываются, во вторых хранится лучшее

  const int = v => Math.min(1e9, Math.max(0, Math.floor(Number(v)) || 0));
  const obj = v => (v && typeof v === 'object' ? v : {});

  // Звание по очкам: какое сейчас, какое следующее и какая доля пути до него пройдена
  function rank(points) {
    let i = 0; while (RANKS[i + 1] && points >= RANKS[i + 1].at) i++;
    const now = RANKS[i], next = RANKS[i + 1] || null;
    return { i, name: now.name, next, left: next ? next.at - points : 0, part: next ? (points - now.at) / (next.at - now.at) : 1 };
  }
  const faces = points => RANKS.filter(r => points >= r.at).flatMap(r => r.faces);

  const circle = p => Math.min(ORDER.most, Math.floor(p.orders.done / ORDER.round));
  // Дописывает недостающие заказы: по кругу из тех, что уже по силам
  function refill(p) {
    const o = p.orders, open = Object.keys(ORDERS).filter(k => !ORDERS[k].from || p.lids[ORDERS[k].from]);
    while (o.list.length < ORDER.slots) {
      let i = o.next % open.length; while (o.list.some(q => q.k === open[i]) || (o.last === open[i] && open.length > ORDER.slots)) i = (i + 1) % open.length;
      const q = ORDERS[open[i]], c = circle(p); o.next = i + 1; o.list.push({ k: open[i], n: q.top ? Math.min(12, q.n + c) : Math.round(q.n * (1 + ORDER.grow * c)), have: 0, pay: ORDER.pay + ORDER.more * c });
    }
  }
  // Сколько набрано по заказу вместе с текущим боем
  const got = (q, g) => { const n = (g.stats[q.k] || 0) - (g.lent?.[q.k] || 0); return ORDERS[q.k].top ? Math.max(q.have, n) : q.have + n; };

  // Рецепты новых банок, открытые за выполненные заказы
  const known = (p, CFG) => Object.keys(CFG.jars).filter(k => CFG.jars[k].after <= p.orders.done);

  // Дни подряд с победой в вызове дня. Серия жива, пока не пропущен целый день
  const before = date => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
  const run = (p, today) => (p.day.won === today || p.day.won === before(today) ? p.day.run : 0);
  const DATE = /^\d{4}-\d\d-\d\d$/;

  // Имя без переводов строк и невидимых знаков
  const tidy = name => String(name ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME);

  // Печати остаются в книге навсегда. Условия проверяем после подсчёта крышек.
  const stamps = {
    garden: ['Огуречный магнат', 'Выиграй, ставя только огурцы.', 'cuke'],
    salt: ['Соль земли', 'Собери в запасе 2 000 соли за один бой.', 'salt'],
    chain: ['Ни капли мимо', 'Засоли 15 врагов одной серией.', 'ladle'],
    cellar: ['Бабушкина гордость', 'Собери все 45 крышек сюжетных ночей погреба.', 'keg'],
    cat: ['Котострофа', 'Пусть кот одолеет 10 врагов за один забег.', 'cat.run'],
    last: ['Последняя банка', 'Выиграй с одной бочкой и одной банкой на поле.', 'cab'],
    sealed: ['Не трогай, это на Новый год', 'Выиграй, ни разу не вскрыв банку.', 'adj'],
    king: ['Царь-огурец', 'За бой доведи пять огурцов до короны.', 'crown']
  };
  function collect(p, CFG, g) {
    const s = g?.stats, won = g?.status === 'won';
    const met = {
      garden: won && s.placed > 0 && s.placed === g.made?.cuke,
      salt: Math.max(s?.peak || 0, g?.salt || 0) >= 2000,
      chain: p.sum.series >= 15,
      cellar: CFG.levels.every(l => l.yard || l.endless || (p.lids[l.id] & 7) === 7),
      cat: s?.catKills >= 10,
      last: won && g.barrel === 1 && g.jars.filter(Boolean).length === 1,
      sealed: won && !s.opened,
      king: s?.kings >= 5
    };
    const fresh = Object.keys(stamps).filter(k => met[k] && !p.stamps.includes(k));
    p.stamps.push(...fresh);
    return fresh;
  }

  // Из старого сохранения или чужого кода собирает исправный профиль, всё незнакомое отбрасывает
  function clean(raw, CFG) {
    const q = obj(raw), p = { v: 3, era: int(q.era), name: tidy(q.name), face: 'cuke', points: int(q.points), lids: {}, best: {}, kit: [], deck: [], home: { n: 0 }, beat: {}, made: {}, riddles: 0, sum: {}, day: { on: '', best: 0, won: '', run: 0, most: 0 }, orders: { done: 0, next: 0, last: '', list: [] } };
    if (faces(p.points).includes(q.face)) p.face = q.face;
    for (const l of CFG.levels) { const lids = int(obj(q.lids)[l.id]) & 15, best = int(obj(q.best)[l.id]); if (lids) p.lids[l.id] = lids; if (best) p.best[l.id] = best; }
    if (Array.isArray(q.kit)) p.kit = [...new Set(q.kit)].filter(k => typeof k === 'string' && Object.hasOwn(CFG.shelf.things, k));
    if (Array.isArray(q.deck)) p.deck = [...new Set(q.deck)].filter(k => typeof k === 'string' && Object.hasOwn(CFG.jars, k));
    for (const [to, from, all] of [[p.beat, obj(q.beat), CFG.foes], [p.made, obj(q.made), CFG.jars]]) for (const k of Object.keys(all)) { const n = int(from[k]); if (n) to[k] = n; }
    p.riddles = int(q.riddles) & ((1 << CFG.puzzles.length) - 1); // решённые расклады «Последнего рассола»
    p.home.n = int(obj(q.home).n); for (const k of Object.keys(CFG.home)) { const n = Math.min(CFG.home[k].price.length, int(obj(q.home)[k])); if (n) p.home[k] = n; }
    for (const k of [...SUMS, ...TOPS]) p.sum[k] = int(obj(q.sum)[k]);
    p.sum.nights = Math.max(p.sum.nights, int(q.nights)); // раньше рекорд ночей лежал отдельно
    const d = obj(q.day), o = obj(q.orders); for (const k of ['on', 'won']) if (DATE.test(d[k])) p.day[k] = d[k]; for (const k of ['best', 'run', 'most']) p.day[k] = int(d[k]);
    p.orders.done = int(o.done); p.orders.next = int(o.next); if (typeof o.last === 'string' && Object.hasOwn(ORDERS, o.last)) p.orders.last = o.last;
    for (const w of Array.isArray(o.list) ? o.list : []) if (p.orders.list.length < ORDER.slots && typeof obj(w).k === 'string' && Object.hasOwn(ORDERS, w.k) && !p.orders.list.some(z => z.k === w.k)) p.orders.list.push({ k: w.k, n: Math.max(1, int(w.n)), have: int(w.have), pay: Math.min(ORDER.pay + ORDER.more * ORDER.most, int(w.pay)) });
    p.stamps = Object.keys(stamps).filter(k => Array.isArray(q.stamps) && q.stamps.includes(k));
    collect(p, CFG);
    p.stamp = p.stamps.includes(q.stamp) ? q.stamp : '';
    refill(p); return p;
  }

  // Записывает бой в профиль: очки, счётчики, заказы. У вызова дня свой рекорд на день и своя серия, рекорды и крышки сцен он не трогает.
  // Очки идут в копилку даже за проигрыш, а рекорд сцены ставит только выигранный бой; в долгой зиме любой
  function add(p, g, S) {
    const lv = S.CFG.levels[g.level], q = S.points(g), won = g.status === 'won', D = S.CFG.day, day = g.day, had = day ? (p.day.on === day ? p.day.best : 0) : p.best[lv.id] || 0, was = rank(p.points);
    const orders = p.orders.list.map(o => ({ ...o, was: o.have, now: Math.min(o.n, got(o, g)) })), ready = orders.filter(o => o.now >= o.n); q.orders = ready.reduce((s, o) => s + o.pay, 0); q.day = 0;
    const knew = known(p, S.CFG);
    if (day && won && p.day.won < day) { p.day.run = run(p, day) + 1; p.day.won = day; p.day.most = Math.max(p.day.most, p.day.run); q.day = D.prize + D.more * Math.min(D.most, p.day.run - 1); }
    const all = [...Object.keys(S.CFG.foes), ...Object.keys(S.CFG.jars)], open = all.filter(k => noted(p, k, S.CFG));
    for (const [to, from] of [[p.beat, g.beat], [p.made, g.made]]) for (const k of Object.keys(from || {})) to[k] = (to[k] || 0) + from[k];
    const notes = all.filter(k => !open.includes(k) && noted(p, k, S.CFG)); q.notes = notes.length * ALBUM.pay;
    p.points += q.sum + q.orders + q.day + q.notes;
    for (const k of ['killed', 'salted', 'raised', 'opened']) p.sum[k] += g.stats[k];
    p.sum.fights++; p.sum.wins += +won; p.sum.time += Math.round(g.t);
    p.sum.series = Math.max(p.sum.series, g.stats.series); if (lv.endless) p.sum.nights = Math.max(p.sum.nights, g.night - 1);
    const top = q.sum > had && (won || !!lv.endless);
    if (day) { if (top) { p.day.on = day; p.day.best = q.sum; } } else {
      if (top) p.best[lv.id] = q.sum;
      const lids = (p.lids[lv.id] || 0) | S.lids(g).reduce((m, on, i) => m | (on ? 1 << i : 0), won && g.mode === 'hard' ? 8 : 0); if (lids) p.lids[lv.id] = lids;
    }
    p.orders.list = orders.filter(o => o.now < o.n).map(({ k, n, now, pay }) => ({ k, n, have: now, pay })); if (ready.length) { p.orders.last = ready[ready.length - 1].k; p.orders.done += ready.length; } refill(p);
    return { ...q, all: q.sum + q.orders + q.day + q.notes, list: orders, newNotes: notes, newStamps: collect(p, S.CFG, g), recipes: known(p, S.CFG).filter(k => !knew.includes(k)), had, top, was, now: rank(p.points) };
  }

  // Ремонт погреба. Очки для звания не убывают: свободные считаются как разница с потраченным. home.n растёт с каждой переделкой, по нему видно, чья копия новее
  const paid = (p, CFG) => Object.keys(CFG.home).reduce((s, k) => s + CFG.home[k].price.slice(0, p.home[k] || 0).reduce((a, b) => a + b, 0), 0);
  const purse = (p, CFG) => Math.max(0, p.points - paid(p, CFG));
  const price = (p, k, CFG) => CFG.home[k].price[p.home[k] || 0] || 0; // ноль: ступени кончились
  function build(p, k, CFG) { const n = price(p, k, CFG); if (!n || purse(p, CFG) < n) return false; p.home[k] = (p.home[k] || 0) + 1; p.home.n++; return true; }
  function unbuild(p) { p.home = { n: p.home.n + 1 }; }

  // Сливает два профиля: из каждой пары берётся большее, поэтому ничего не теряется и один код можно загружать сколько угодно раз
  // Игрок начал с нуля: у нового профиля эра больше, и прежние копии с других устройств его не воскрешают
  function merge(a, b) {
    if (a.era !== b.era) return structuredClone(a.era > b.era ? a : b);
    const p = structuredClone(a), rise = (x, y) => { for (const k of Object.keys(y)) x[k] = Math.max(x[k] || 0, y[k]); };
    p.stamps = [...new Set([...a.stamps, ...b.stamps])];
    p.stamp = a.stamp || b.stamp;
    p.points = Math.max(a.points, b.points); rise(p.best, b.best); rise(p.sum, b.sum); rise(p.beat, b.beat); rise(p.made, b.made); p.riddles |= b.riddles;
    for (const k of Object.keys(b.lids)) p.lids[k] = (p.lids[k] || 0) | b.lids[k];
    if (b.name) p.name = b.name; if (b.points >= a.points) p.face = b.face; if (!p.kit.length) p.kit = [...b.kit]; if (!p.deck.length) p.deck = [...b.deck]; if (b.home.n > a.home.n) p.home = { ...b.home };
    const x = p.day, y = b.day, most = Math.max(x.most, y.most); if (y.won > x.won || (y.won === x.won && y.run > x.run)) { x.won = y.won; x.run = y.run; } if (y.on > x.on || (y.on === x.on && y.best > x.best)) { x.on = y.on; x.best = y.best; } x.most = most; if (b.orders.done > p.orders.done) p.orders = structuredClone(b.orders);
    return p;
  }

  function pack(p) { return PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p)))); }
  // Возвращает профиль или null, если это не код профиля
  function unpack(text, CFG) {
    const code = String(text).replace(/\s+/g, ''); if (!code.startsWith(PREFIX) || code.length > 20000) return null;
    try { const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.slice(PREFIX.length)), c => c.charCodeAt(0)))); return raw && typeof raw === 'object' && !Array.isArray(raw) ? clean(raw, CFG) : null; } catch { return null; }
  }

  const api = { stamps, ALBUM, need, count, noted, met, paid, purse, price, build, unbuild, known, ORDERS, ORDER, got, run, RANKS, NAME, rank, faces, tidy, clean, add, merge, pack, unpack };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RassolProfile = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
