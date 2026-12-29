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

  // Имя без переводов строк и невидимых знаков
  const tidy = name => String(name ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME);

  // Из старого сохранения или чужого кода собирает исправный профиль, всё незнакомое отбрасывает
  function clean(raw, CFG) {
    const q = obj(raw), p = { v: 3, name: tidy(q.name), face: 'cuke', points: int(q.points), lids: {}, best: {}, kit: [], sum: {} };
    if (faces(p.points).includes(q.face)) p.face = q.face;
    for (const l of CFG.levels) { const lids = int(obj(q.lids)[l.id]) & 7, best = int(obj(q.best)[l.id]); if (lids) p.lids[l.id] = lids; if (best) p.best[l.id] = best; }
    if (Array.isArray(q.kit)) p.kit = [...new Set(q.kit)].filter(k => typeof k === 'string' && Object.hasOwn(CFG.shelf.things, k));
    for (const k of [...SUMS, ...TOPS]) p.sum[k] = int(obj(q.sum)[k]);
    p.sum.nights = Math.max(p.sum.nights, int(q.nights)); // раньше рекорд ночей лежал отдельно
    return p;
  }

  // Записывает бой в профиль. Очки идут в копилку даже за проигрыш, а рекорд сцены ставит только снятый дубль; в долгой зиме любой
  function add(p, g, S) {
    const lv = S.CFG.levels[g.level], q = S.points(g), won = g.status === 'won', had = p.best[lv.id] || 0, was = rank(p.points);
    p.points += q.sum;
    for (const k of ['killed', 'salted', 'raised', 'opened']) p.sum[k] += g.stats[k];
    p.sum.fights++; p.sum.wins += +won; p.sum.time += Math.round(g.t);
    p.sum.series = Math.max(p.sum.series, g.stats.series); if (lv.endless) p.sum.nights = Math.max(p.sum.nights, g.night - 1);
    const top = q.sum > had && (won || !!lv.endless); if (top) p.best[lv.id] = q.sum;
    p.lids[lv.id] = (p.lids[lv.id] || 0) | S.lids(g).reduce((m, on, i) => m | (on ? 1 << i : 0), 0); if (!p.lids[lv.id]) delete p.lids[lv.id];
    return { ...q, had, top, was, now: rank(p.points) };
  }

  // Сливает два профиля: из каждой пары берётся большее, поэтому ничего не теряется и один код можно загружать сколько угодно раз
  function merge(a, b) {
    const p = structuredClone(a), most = (x, y) => { for (const k of Object.keys(y)) x[k] = Math.max(x[k] || 0, y[k]); };
    p.points = Math.max(a.points, b.points); most(p.best, b.best); most(p.sum, b.sum);
    for (const k of Object.keys(b.lids)) p.lids[k] = (p.lids[k] || 0) | b.lids[k];
    if (b.name) p.name = b.name; if (b.points >= a.points) p.face = b.face; if (!p.kit.length) p.kit = [...b.kit];
    return p;
  }

  function pack(p) { return PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p)))); }
  // Возвращает профиль или null, если это не код профиля
  function unpack(text, CFG) {
    const code = String(text).replace(/\s+/g, ''); if (!code.startsWith(PREFIX) || code.length > 20000) return null;
    try { const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.slice(PREFIX.length)), c => c.charCodeAt(0)))); return raw && typeof raw === 'object' && !Array.isArray(raw) ? clean(raw, CFG) : null; } catch { return null; }
  }

  const api = { RANKS, NAME, rank, faces, tidy, clean, add, merge, pack, unpack };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RassolProfile = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
