// Управление, экраны и звук. Правила боя живут в sim.js, картинка — в view.js.
import { createView } from './view.js';
import { createMusic } from './music.js';
import { createSave } from './save.js';

const S = window.Rassol, P = window.RassolProfile, { ROWS, LEFT, COLS, CFG } = S, $ = id => document.getElementById(id), cv = $('stage');
const ABOUT = { // что делает банка на каждом из трёх уровней и что даёт вскрытие
  cuke: { up: ['Стреляет кружочками по всему своему ряду.', 'Два кружочка за выстрел.', 'Четыре кружочка за выстрел, и они пробивают врага насквозь.'], open: 'Брызги ранят врагов рядом, а в луже они еле ползут.' },
  cab: { up: ['Живая стена: враги грызут её, а не стрелков. Держит удар мерзляка с разбега.', 'Вдвое крепче и сама заживает.', 'Ещё вдвое крепче, и летучим её не перелететь.'], open: 'Отбрасывает врагов назад и оставляет скользкую лужу.' },
  horse: { up: ['Рубит вплотную, одну-две клетки перед собой. Колет лёд.', 'Достаёт на клетку дальше и бьёт сильнее.', 'Рубит сразу три ряда.'], open: 'Мощный удар по врагам рядом, а лужа их жжёт.' },
  dill: { up: ['Сбивает летучих в своём ряду и двух соседних.', 'Сбивает двоих за раз.', 'Достаёт любого врага по всему погребу.'], open: 'Сдувает летучих назад, а над лужей они вязнут.' },
  honey: { up: ['Греет клетки вокруг: мороз их не берёт, банки зреют быстрее.', 'Соседи бьют на треть быстрее.', 'Кружочки, пролетая над ним, загораются и бьют вдвое сильнее.'], open: 'Чинит соседние банки, а липкая лужа греет их, как печь.' },
  adj: { up: ['Мина. Пока стоит, ничего не делает.', 'Обжигает всех, кто подошёл вплотную.', 'Жжёт сильнее, а при вскрытии выжигает весь ряд.'], open: 'Взрыв и горящая лужа. Заодно вскрывает все зрелые банки рядом.' },
  mush: { up: ['Каждые восемь секунд приносят немного соли. Сами не дерутся.', 'Соли вдвое больше.', 'Соли вчетверо больше, чем вначале.'], open: 'Удар слабый, зато на скользкой луже враги почти стоят.' },
  apple: { up: ['Раз в пять секунд катит яблоко по ряду: оно сбивает всех по очереди и отбрасывает. Мышей тоже.', 'Яблоко почти вдвое тяжелее.', 'Три яблока сразу: по своему ряду и двум соседним.'], open: 'Три яблока катятся по трём рядам.' },
  tomato: { up: ['Кидает помидор навесом в самую гущу врагов своего ряда.', 'Бьёт сильнее, брызги летят дальше.', 'Накрывает ещё и соседние ряды.'], open: 'Оставляет жгучую лужу. Пока враг в ней, теряет здоровье.' },
  clove: { up: ['Раз в пять секунд отбрасывает гостей вокруг. Боссы и снеговики запаха не боятся.', 'Отталкивает дальше и бьёт сильнее.', 'Достаёт на две клетки во все стороны.'], open: 'Отбрасывает врагов далеко назад и оставляет скользкую лужу.' },
  onion: { up: ['От слёз гости вокруг грызут банки на 30% слабее. Снеговик по-прежнему их давит.', 'Ослабляет укусы на 45%.', 'Ослабляет на 55% в радиусе двух клеток.'], open: 'Оглушает на две секунды, с короной на три. На боссов слёзы не действуют.' },
  kvas: { up: ['Стреляет пробкой навесом туда, где в ряду гуще всего. Достаёт и летучих, а в пене все идут почти вдвое медленнее.', 'Бьёт сильнее, пена держится дольше.', 'Накрывает сразу три ряда.'], open: 'Фонтан пены отбрасывает врагов далеко назад.' },
};
const FOES = {
  spore: 'Обычная плесень. Медленно идёт к бочкам и грызёт всё на пути.',
  frost: 'Раненный наполовину, срывается на бег и сносит первую банку. Удар держит только капуста, а в луже рассола он поскользнётся.',
  spiky: 'От ледяных иголок кружочки отскакивают. Лёд колют хрен и вскрытие, а жар печи его топит.',
  bee: 'Летит к бочкам выше кружочков и капусты. Укроп собьёт её, а квас достанет навесом.',
  puff: 'Лопается на двух плесневиков в соседних рядах. Если погибнет в рассоле, не лопнет.',
  ghost: 'Летит выше кружочков и замораживает банки. Сбивает его укроп, а рядом со сбитнем он не страшен.',
  magpie: 'Пикирует на самую прокачанную банку, срывает корону и улетает. Собьёшь по дороге, корона вернётся. Помогают укроп и вскрытие рядом.',
  snowman: 'Кружочки, хрен и когти вязнут в снегу, а он давит любую банку за пару секунд. Тает только от рассола и огня: вскрой рядом зрелую банку или подкинь полено.',
  mouse: 'Бегут стаей за солью. Кружочки свистят над ними, банки им не помеха, зато бочки их не волнуют. Спусти в их ряд кота или вскрой банку, когда пробегают мимо.',
  yeti: 'Занимает три ряда и кидает снежки. Дойдёт до бочек и разнесёт все сразу.',
  goat: 'Перемахивает первую банку на пути и скачет дальше к бочкам. Только капусту не перепрыгнет: остановится и примется жевать.',
  sled: 'Летит с горы, пока не врежется, и банке от этого сильно достаётся. Капуста удар держит, а на луже рассола или в сугробе санки опрокинутся.',
  finch: 'Летит высоко и роняет снежок на первую же банку: та замерзает. Рядом с жаровней или сбитнем снежок тает на лету. Сбивает снегиря укроп.',
  kara: 'Занимает три ряда. Пока на нём ледяной доспех, обычные удары почти не проходят: плавь его рассолом и огнём. Стучит посохом, и поднимается ветер, а на грядках вырастают сугробы.',
  mole: 'Роет ход прямо под банками и вылезает у них за спиной. Из норы раз в пять секунд лезет плесневик, пока её не заткнёшь любой банкой. Вскрой банку над бугром, и рассол выгонит крота наверх оглушённым.',
};
// Заметки бабушки. Открываются в альбоме, когда врага побил или банку поставил достаточно раз
const NOTES = {
  spore: 'Это ещё ничего. Вот в семьдесят восьмом плесень с соседкой здоровалась.', frost: 'Спорить с ним без толку. Подставь капусту, пусть остынет. Хотя куда ему ещё.', spiky: 'Гладить не советую. Дед погладил. Дед теперь вилкой ест левой рукой.',
  bee: 'Мёда не даёт, зато гудит, как холодильник «Саратов». Укропом его, укропом.', puff: 'Наступать нельзя: был один, станет два. Как с родственниками на праздники.', ghost: 'Говорила я деду: заткни щель. Он говорит: сама вылетит. Не вылетела.',
  yeti: 'Приходил просить соли. Я не дала. С тех пор и ходит каждую зиму, обижается.', mole: 'Весь огород мне перекопал. Одна польза: картошку сажать не надо, она сама проваливается.', magpie: 'Чайную ложку верни. Я всё помню.',
  snowman: 'Морковку мою верни, ведро верни, а сам можешь таять.', mouse: 'Соль им зачем? Огурцы, говорят, сами засолим. Конкуренты.', goat: 'Не моя коза. Чья, не признаётся никто, а она уже третий шарф доедает.',
  sled: 'В моём детстве на санках катались с горы. А этот катается по банкам. Вот и вся разница поколений.', finch: 'Красивый, глаз не оторвать. Пока не прицелится.', kara: 'Старый знакомый. Звал меня на танцы в пятьдесят третьем. Я выбрала деда, и правильно: дед хотя бы оттаивает.',
  cuke: 'Огурец должен хрустеть так, чтобы соседи завидовали через стенку.', cab: 'Капусту мни с характером. Чем больше обиды вложишь, тем крепче стоит.', horse: 'Если от хрена не плачешь, значит, это редька.', dill: 'Укропа много не бывает. Бывает мало остального.',
  tomato: 'Банку подписала «Осторожно, спелые». Подоконник до сих пор в крапинку.',
  clove: 'Чеснок у меня с усами. Дед говорит, в молодости был на него похож.',
  onion: 'Сказала ему, что вырос красавцем. А он опять за своё.',
  honey: 'От простуды, от тоски и от мороза. От глупости не помогает, проверено.', adj: 'Рецепт из одного слова: терпи.', mush: 'Собирала там, где не скажу. И ты не спрашивай.', apple: 'Одно мочёное яблоко, и любой гость сам покатится домой.', kvas: 'Пробку держи от себя. Люстру мы так и не починили.',
};
const MODES = { easy: 'Гости слабее и медленнее, соль капает быстрее. Очков на четверть меньше.', norm: 'Как задумано.', hard: 'Гости крепче, быстрее, и их больше, а соли меньше. Очков в полтора раза больше, и за победу на карточке ночи останется снежинка.' };
const LAMP = 'Выбери его и нажми на клетку: он переедет туда. Освещает три клетки на три, а враги под ним щурятся и идут вдвое медленнее.';
const COALS = 'Выбери её и нажми на клетку: она переедет туда. В трёх клетках на три вокруг неё тепло: банки зреют на треть быстрее и не мёрзнут, а сугробы тают.';
const CAT = 'Выбери его и нажми на ряд: он спрыгнет с печи, собьёт всех на пути и отбросит назад. Крота и сороку поймает, а об ежа уколется. Потом спит, и у горячей печи высыпается втрое быстрее.';
const THINGS = { // что даёт вещь из кладовой
  sack: 'Ещё 75 соли в начале боя.',
  garlic: 'Плесень расползается и портит банки вдвое медленнее.',
  logs: 'Ещё одно полено, и каждое горит в полтора раза дольше.',
  cream: 'Кот высыпается вдвое быстрее.',
  ladle: 'Лужи рассола держатся вдвое дольше.',
  wick: 'Фонарь и жаровня достают не на три клетки в ряду, а на пять.',
  boots: 'Метель морозит банки только с девятого места, а во дворе с шестого.',
  press: 'Закатка на пятую часть дешевле.',
  broom: 'Первого, кто дойдёт до бочек, выметет вместе со всем его рядом. Один раз за бой.',
};

const TRICKS = { // бабушкины хитрости: что дают, без чисел из правил, но с размером
  brew: 'Вскрытие бьёт на треть сильнее.', acid: 'Любая лужа ещё и жжёт врагов.', knife: 'Огуречные кружочки бьют на четверть сильнее.', grater: 'Все банки, кроме огурца, бьют на четверть сильнее.',
  glass: 'Банки на две пятых крепче.', warm: 'Банки зреют на пятую часть быстрее.', shaker: 'Соль сама прибывает в полтора раза быстрее.', giving: 'Засоленный враг отдаёт вдвое больше соли.',
  hand: 'Закатка дешевле.', mint: 'Кот высыпается на треть быстрее.', sill: 'Враги идут чуть медленнее.', clap: 'Хлопок при закатке отбрасывает дальше и бьёт всех рядом.',
  keg: 'Разбитая бочка снова цела.', broom: 'Выметет первого, кто дойдёт до бочек, со всем его рядом.', logs: 'Полный запас дров у печи.',
  ready: 'Новые банки сразу встают закатанными, на втором уровне.', bottom: 'Каждая четвёртая вскрытая банка тут же появляется снова.', fame: 'За каждого врага на четверть больше очков.',
};
const TWISTS = {
  swift: 'Враги идут на пятую часть быстрее.', tough: 'Враги на треть крепче.', dark: 'Темно, светит только фонарь.', blizzard: 'Метель приходит трижды.', mice: 'Пять мышиных стай за солью.',
  stingy: 'Соль сама прибывает почти вдвое медленнее.', catless: 'Кота сегодня не будет.', crowd: 'Врагов на треть больше.',
};
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const GOALS = ['Переживи ночь', 'Сбереги все пять бочек']; // третья крышка за бабушкино задание, оно у каждой ночи своё
const LEVEL = ['', 'первый уровень', 'второй уровень', 'третий уровень'];

let view = null, pics = {}, g = S.create({ level: 0 }), mode = 'load', pick = 'cuke', jarPick = 'cuke', dragging = null, acc = 0, last = 0, hover = null, picked = null, slow = 1, cutTimer = 0, keys = false, hinted = {}, shown = {}, lull = null, brew = null; // lull: замедление у первого удачного вскрытия, brew: его итог
// Профиль: имя, портрет, очки и рекорды, а ещё крышки по имени сцены (1 снята, 2 бочки целы, 4 задание выполнено) и вещи из кладовой
let saved = P.clean(null, CFG);
try {
  const old = JSON.parse(localStorage.getItem('rassol-progress'));
  if (old?.v === 3) saved = P.clean(old, CFG); else if (old?.done) ['first', 'open', 'cab', 'horse', 'fly', 'storm', 'adj', 'boss'].forEach((id, i) => { if (old.done[i]) saved.lids[id] = old.done[i] >= CFG.barrel ? 3 : 1; });
} catch { /* без сохранений */ }
const build = document.documentElement.dataset.build; // номер сборки ставит сайт при выкладке
const keepHere = () => { try { localStorage.setItem('rassol-progress', JSON.stringify(saved)); } catch { /* без сохранений */ } };
const store = () => { keepHere(); save.touch(); };
// Вторая копия профиля вне браузера. Найденная копия сливается с нынешним профилем, и открытое меню перерисовывается
const save = createSave({ read: () => saved, take(other, hand) { if (hand) saved.era = other.era = Math.max(saved.era, other.era); saved = P.merge(saved, other); keepHere(); if (mode === 'menu') { if ($('name')) profile(); else if ($('sheet').querySelector('.nights')) menu(); } },
  merge: P.merge, pack: P.pack, unpack: text => P.unpack(text, CFG), clean: raw => P.clean(raw, CFG), changed() { const e = $('keep'); if (e) e.innerHTML = keep(); } });
const mask = i => saved.lids[CFG.levels[i].id] || 0, levelOf = id => CFG.levels.findIndex(l => l.id === id);
// Две локации: погреб и двор над ним. У двора свой счёт ночей
const YARD = CFG.levels.findIndex(l => l.yard), nightOf = i => (i >= YARD ? `Двор, ночь ${i - YARD + 1}` : `Ночь ${i + 1}`), warmer = () => (S.outside(g) ? { name: 'Жаровня', text: COALS, pic: 'brazier' } : { name: 'Фонарь', text: LAMP, pic: 'lantern' });
// Кладовая: вещи открываются за собранные крышки, а в бой идут две последние выбранные из тех, что на этой сцене пригодятся
const total = () => CFG.levels.reduce((n, l, i) => n + [1, 2, 4].filter(b => mask(i) & b).length, 0), opened = k => total() >= CFG.shelf.things[k].at;
const num = n => n.toLocaleString('ru-RU'), esc = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// Настройки игрока. Пока он не решил сам, тряска и мерцание зависят от настроек системы
const system = matchMedia('(prefers-reduced-motion: reduce)'), DEFAULTS = { bright: 0, quality: 'auto', bars: 'all', motion: null, hints: true, leave: true, speed: 1, mode: 'norm' }, opts = { ...DEFAULTS };
try {
  const old = JSON.parse(localStorage.getItem('rassol-settings')) || {};
  if (old.bright >= -1 && old.bright <= 1) opts.bright = +old.bright; if (['low', 'high'].includes(old.quality)) opts.quality = old.quality; if (['hurt', 'nums'].includes(old.bars)) opts.bars = old.bars; if (old.speed === 2) opts.speed = 2; if (Object.hasOwn(MODES, old.mode)) opts.mode = old.mode;
  for (const k of ['motion', 'hints', 'leave']) if (typeof old[k] === 'boolean') opts[k] = old[k];
} catch { /* без сохранений */ }
const calm = { get matches() { return opts.motion === null ? system.matches : !opts.motion; } };
function apply() { view?.tune(opts); $('speed').setAttribute('aria-pressed', opts.speed === 2); try { localStorage.setItem('rassol-settings', JSON.stringify(opts)); } catch { /* без сохранений */ } }
const kitFor = level => saved.kit.filter(k => opened(k) && S.useful(level, k)).slice(-CFG.shelf.slots);

// ---------- звук ----------
let ac = null, sfx = null, music = null, noiseBuf = null, lastShot = 0, lastPoof = 0;
// Громкость своя у музыки и у звуков, помнится отдельно от профиля
const VOLUME = { music: 0.6, sfx: 1 }, loud = { ...VOLUME, mute: false };
try { const old = JSON.parse(localStorage.getItem('rassol-sound')); for (const k of ['music', 'sfx']) if (old?.[k] >= 0 && old[k] <= 1) loud[k] = old[k]; loud.mute = old?.mute === true; } catch { /* без сохранений */ }
let mute = loud.mute;
// Браузер даёт звук только после первого нажатия
function wake() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const end = ac.createDynamicsCompressor(); end.threshold.value = -9; end.ratio.value = 5; end.connect(ac.destination); sfx = ac.createGain(); sfx.connect(end); music = createMusic(ac, end); level(); }
    if (ac.state !== 'running') ac.resume();
  } catch { ac = music = null; }
}
function level() { if (sfx) sfx.gain.value = loud.sfx ** 1.6; loud.mute = mute; $('sound').setAttribute('aria-pressed', !mute); const e = $('sheet').querySelector('[data-opt=sound]'); if (e) e.checked = !mute; try { localStorage.setItem('rassol-sound', JSON.stringify(loud)); } catch { /* без сохранений */ } }
const hush = () => { mute = !mute; level(); };
function tone(f0, f1, len, vol, type = 'sine', delay = 0) {
  if (!ac || mute) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), v = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(v).connect(sfx); o.start(t); o.stop(t + len);
}
function hiss() {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return noiseBuf;
}
function noise(len, vol, f0, f1 = f0, delay = 0) {
  if (!ac || mute) return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = hiss(); s.loop = true; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(v).connect(sfx); s.start(t); s.stop(t + len);
}
const SFX = {
  place() { tone(190, 90, 0.12, 0.25, 'triangle'); tone(1900, 1500, 0.09, 0.05); },
  raise(e) { noise(0.12, 0.35, 3200, 1400); tone(210, 120, 0.1, 0.25, 'triangle'); (e.lv === 3 ? [523, 659, 784, 1046, 1318] : [523, 659, 784]).forEach((f, i) => tone(f, f, 0.26, 0.11, 'triangle', 0.1 + i * 0.075)); },
  open(e) { tone(260, 760, 0.09, 0.3); noise(0.35, 0.2, 4200); tone(980, 1480, 0.16, 0.07, 'sine', 0.08); if (e.kind === 'adj') SFX.burst(); if (e.kind === 'dill') noise(0.6, 0.25, 600, 2600); },
  burst() { noise(0.6, 0.45, 700, 120); tone(150, 38, 0.45, 0.4, 'sawtooth'); },
  eaten() { noise(0.3, 0.3, 2600); tone(1200, 300, 0.2, 0.1, 'triangle'); },
  kill(e) {
    if (e.kind === 'mouse') { tone(2900, 1500, 0.09, 0.07, 'triangle'); return; } tone(320, 80, 0.14, 0.12, 'square'); noise(0.12, 0.12, 900); if (e.kind !== 'snowman') return;
    noise(0.6, 0.3, 700, 220, 0.05); [0.62, 0.92, 1.1].forEach((d, i) => { tone(880 - i * 60, 700 - i * 60, 0.22 - i * 0.05, 0.12 - i * 0.03, 'square', d); tone(1420, 1290, 0.3 - i * 0.07, 0.07 - i * 0.02, 'triangle', d); }); // ведро падает и катится
  },
  leak() { tone(120, 45, 0.5, 0.5, 'triangle'); noise(0.3, 0.3, 300); },
  wave() { [0, 0.22, 0.44].forEach(d => tone(330, 300, 0.2, 0.13, 'sawtooth', d)); },
  warn() { noise(3, 0.12, 300, 900); }, storm() { noise(9, 0.22, 500, 1100); },
  stoke() { noise(1.1, 0.5, 180, 900); tone(60, 130, 0.5, 0.35, 'triangle'); for (let i = 0; i < 9; i++) noise(0.03, 0.28, 2600 + i * 120, 1500, 0.25 + i * 0.11 + Math.random() * 0.06); },
  log() { tone(260, 180, 0.07, 0.3, 'triangle'); tone(200, 140, 0.09, 0.3, 'triangle', 0.75); noise(0.05, 0.2, 1200, 600, 0.75); },
  thief() { for (let i = 0; i < 5; i++) { tone(1500, 900, 0.05, 0.07, 'square', i * 0.085); noise(0.04, 0.16, 2600, 1700, i * 0.085); } },
  theft() { SFX.thief(); [880, 740, 587].forEach((f, i) => tone(f, f, 0.14, 0.12, 'triangle', 0.1 + i * 0.1)); },
  returned() { [587, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.2, 0.12, 'triangle', 0.35 + i * 0.07)); },
  rush() { for (let i = 0; i < 7; i++) noise(0.05, 0.3, 500 + i * 60, 260, i * 0.075); tone(300, 620, 0.4, 0.08, 'sawtooth'); },
  bump(e) { if (e.how === 'slip') { tone(1400, 260, 0.42, 0.16); noise(0.16, 0.4, 420, 160, 0.4); } else { noise(0.22, 0.55, 380, 110); tone(130, 48, 0.3, 0.45, 'triangle'); if (e.how === 'cab') [1318, 1568, 1318].forEach((f, i) => tone(f, f, 0.1, 0.05, 'sine', 0.12 + i * 0.1)); } },
  mice() { for (let i = 0; i < 9; i++) tone(2300 + Math.random() * 900, 3300 + Math.random() * 700, 0.05, 0.05, 'triangle', i * 0.09 + Math.random() * 0.05); noise(0.9, 0.07, 2600, 3400, 0.1); },
  nicked() { noise(0.12, 0.16, 4200, 2600); tone(1500, 2300, 0.07, 0.05, 'triangle', 0.05); }, sack() { noise(0.14, 0.2, 5200, 3600); [1318, 1760].forEach((f, i) => tone(f, f, 0.12, 0.07, 'triangle', i * 0.06)); },
  poof() { const n = performance.now(); if (n - lastPoof > 140) { lastPoof = n; noise(0.09, 0.14, 420, 200); } },
  crushed() { noise(0.16, 0.5, 300, 120); noise(0.4, 0.35, 3000, 1700, 0.05); tone(120, 50, 0.3, 0.4, 'triangle'); },
  split() { tone(700, 180, 0.12, 0.2, 'triangle'); noise(0.12, 0.3, 1500, 500); },
  salted(e) { const k = 2 ** ((e.times - 2) / 5); tone(1850 * k, 2500 * k, 0.09, 0.06); tone(2500 * k, 3100 * k, 0.12, 0.05, 'sine', 0.07); },
  gust() { noise(1.6, 0.34, 500, 1500); noise(1.2, 0.2, 1500, 700, 0.9); }, leap() { [2300, 2900, 2500].forEach((f, i) => tone(f, f, 0.09, 0.05, 'triangle', i * 0.11)); tone(240, 420, 0.16, 0.12, 'triangle'); },
  crash(e) { noise(0.3, e.how === 'jar' ? 0.5 : 0.34, 900, 200); tone(150, 60, 0.22, 0.3, 'triangle'); if (e.how === 'jar') noise(0.2, 0.3, 4200, 2400, 0.04); }, bomb(e) { noise(0.16, 0.24, 700, 240, 0.28); if (e.ok && e.jar) { tone(2100, 3200, 0.14, 0.06, 'sine', 0.3); } },
  spell() { tone(90, 50, 0.4, 0.5, 'triangle'); [1200, 1610, 2140].forEach((f, i) => tone(f, f * 0.98, 0.7, 0.05, 'sine', 0.08 + i * 0.07)); noise(1.4, 0.3, 500, 1600, 0.2); }, shatter() { noise(0.5, 0.5, 5200, 1800); [2600, 1900, 3100, 2300].forEach((f, i) => tone(f, f * 0.8, 0.2, 0.09, 'triangle', i * 0.05)); tone(110, 40, 0.5, 0.45, 'triangle'); },
  thaw() { tone(900, 1500, 0.09, 0.06); tone(1200, 1900, 0.08, 0.05, 'sine', 0.08); },
  boss() { tone(70, 34, 0.7, 0.5, 'triangle'); tone(120, 42, 1.4, 0.45, 'sawtooth', 0.75); tone(171, 58, 1.3, 0.2, 'square', 0.75); noise(1.4, 0.4, 420, 160, 0.75); },
  ice() { tone(2100, 3200, 0.14, 0.07); tone(2700, 1800, 0.2, 0.05, 'sine', 0.06); }, snowball() { noise(0.4, 0.15, 900, 300); }, clang() { tone(1750, 1300, 0.08, 0.05, 'square'); }, hoop() { tone(160, 70, 0.25, 0.4, 'triangle'); tone(1300, 900, 0.2, 0.06, 'square'); },
  shoot(e) { const n = performance.now(); if (n - lastShot > 90) { lastShot = n; e.kind === 'horse' ? noise(0.1, 0.16, 1700, 500) : e.kind === 'kvas' ? (tone(180, 620, 0.07, 0.24), noise(0.12, 0.12, 2600, 1200)) : e.kind === 'apple' ? tone(130, 90, 0.3, 0.16, 'triangle') : tone(520, 260, 0.06, 0.045, 'triangle'); } },
  end() { if (music && loud.music > 0) return mute || music.sting(g.status === 'won'); (g.status === 'won' ? [523, 659, 784, 1046] : [392, 330, 262, 196]).forEach((f, i) => tone(f, f, 0.32, 0.16, 'triangle', i * 0.16)); },
  carry() { tone(620, 480, 0.09, 0.07, 'triangle'); tone(910, 700, 0.12, 0.05, 'triangle', 0.06); noise(0.2, 0.08, 900, 1600); },
  blown() { noise(0.7, 0.35, 1400, 260); tone(420, 120, 0.5, 0.12, 'triangle'); }, relit() { noise(0.18, 0.3, 3200, 1200); tone(300, 520, 0.25, 0.09, 'triangle', 0.08); },
  mole() { for (let i = 0; i < 6; i++) { noise(0.16, 0.3, 160, 90, i * 0.17); tone(70, 48, 0.12, 0.2, 'triangle', i * 0.17); } },
  dig() { noise(0.5, 0.55, 420, 110); tone(110, 46, 0.35, 0.4, 'triangle'); tone(520, 300, 0.16, 0.08, 'square', 0.3); }, crawl() { noise(0.25, 0.25, 500, 200); tone(240, 420, 0.16, 0.08, 'triangle', 0.08); },
  plug() { tone(150, 70, 0.14, 0.35, 'triangle'); noise(0.12, 0.3, 700, 260); }, flood() { noise(0.6, 0.4, 900, 2600); tone(260, 760, 0.18, 0.14); }, night() { [196, 233, 294].forEach((f, i) => tone(f, f, 0.5, 0.1, 'triangle', i * 0.18)); },
  cat() { tone(560, 1050, 0.17, 0.13, 'sawtooth'); tone(1050, 480, 0.34, 0.12, 'sawtooth', 0.17); noise(0.2, 0.12, 900, 2200, 0.3); }, wake() { for (let i = 0; i < 9; i++) noise(0.05, 0.22, 190, 130, i * 0.075); tone(520, 760, 0.16, 0.07, 'triangle', 0.7); },
  paw(e) { if (e.how === 'ouch') { tone(900, 1500, 0.1, 0.16, 'sawtooth'); noise(0.5, 0.3, 5200, 3000, 0.08); } else { noise(0.07, 0.4, 2600, 900); tone(240, 90, 0.12, 0.3, 'triangle'); } },
  broom() { for (let i = 0; i < 5; i++) noise(0.19, 0.4, 900 + i * 300, 2600 + i * 200, i * 0.19); },
  take() { [392, 523, 659, 988].forEach((f, i) => tone(f, f * 1.01, 0.22, 0.11, 'triangle', i * 0.07)); }, order() { [880, 1175, 1568].forEach((f, i) => tone(f, f, 0.3, 0.08, 'sine', i * 0.09)); }, grow() { tone(980, 1240, 0.07, 0.04); }, plop() { noise(0.16, 0.3, 1900, 500); tone(260, 90, 0.12, 0.18, 'triangle'); }, bonk() { tone(210, 80, 0.11, 0.26, 'triangle'); noise(0.05, 0.2, 900, 400); }, refill() { tone(300, 620, 0.16, 0.14, 'triangle'); },
  no() { tone(170, 130, 0.12, 0.14, 'square'); }, lid() { noise(0.12, 0.35, 3200, 1400); tone(210, 120, 0.12, 0.25, 'triangle'); },
};

// Погреб дышит сам: наверху воет ветер, в печи трещат дрова, с потолка капает
let wind = null, nextCrack = 0, nextDrop = 6;
function ambience(now) {
  if (!ac) return;
  if (!wind) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = hiss(); s.loop = true; f.type = 'bandpass'; f.Q.value = 2.4; s.connect(f).connect(v).connect(sfx); v.gain.value = 0; s.start(); wind = { f, v }; }
  const quiet = mute || mode !== 'play', storm = g.storm > 0 || g.wind.t > 0 ? 1 : 0; wind.v.gain.setTargetAtTime(quiet ? 0 : 0.05 + 0.03 * Math.sin(now * 0.31) + storm * 0.16, ac.currentTime, 0.7); wind.f.frequency.setTargetAtTime(330 + 150 * Math.sin(now * 0.23) + 90 * Math.sin(now * 0.71) + storm * 260, ac.currentTime, 0.5);
  if (quiet) return;
  if (now > nextCrack) { nextCrack = now + 0.2 + Math.random() * (g.heat > 0 ? 0.25 : 1.6); noise(0.02 + Math.random() * 0.02, 0.05 + Math.random() * 0.07, 1500 + Math.random() * 2200, 900); }
  if (now > nextDrop) { nextDrop = now + 5 + Math.random() * 9; const f = 900 + Math.random() * 500; [1, 0.45, 0.2].forEach((v, i) => tone(f, f * 1.7, 0.06, 0.05 * v, 'sine', i * 0.19)); }
}

// Что играть: в меню светлый фон, в бою спокойный, без света почти тишина, при хозяине зимы низкий пульс. Чем теснее в погребе, тем больше инструментов
let pressed = 0, hotTill = 0;
const KEYS = [0, -2, 3];
function score(now) {
  if (!music || (mode === 'play' && g.status !== 'play')) return; // бой решён: звучит последняя фраза
  const fight = mode === 'play' || mode === 'pause' || mode === 'trick';
  if (mode === 'play') { const near = g.foes.filter(f => !f.away), k = near.length > 6 || near.some(f => f.x < 2.5) || g.storm > 0 ? 2 : near.length > 1 ? 1 : 0; if (k >= pressed || now > hotTill) { pressed = k; hotTill = now + 5; } }
  music.play(!fight ? 'menu' : g.foes.some(f => CFG.foes[f.kind].boss) ? 'boss' : g.dim ? 'dark' : 'cellar', fight ? pressed : 0, fight ? KEYS[(g.night || g.level) % 3] : 0);
  const quiet = mode === 'pause' || mode === 'trick'; music.volume(mute ? 0 : loud.music ** 1.6 * (quiet ? 0.45 : 1), quiet ? 700 : g.storm > 0 && fight ? 2400 : 5200); if (!mute && loud.music > 0) music.pump();
}

let toastTimer = 0;
function toast(text, cls = '', ms = 3200) { const t = $('toast'); t.textContent = text; t.className = 'on ' + cls; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = cls; }, ms); }
function fly(r, x, text, look = '', ms = 1100) { const [px, py] = view.project(r, x), e = document.createElement('div'); e.className = 'fly ' + look; e.textContent = text; e.style.left = (look === 'brew' ? Math.max(150, Math.min(innerWidth - 150, px)) : px) + 'px'; e.style.top = py + 'px'; $('flies').append(e); setTimeout(() => e.remove(), ms); }

const tip = (text, ms) => { if (opts.hints) toast(text, '', ms); }; // совет: его можно выключить в настройках

// Объявление ночи: номер и чем она плоха
function dusk() {
  const n = g.night, dark = g.dim, storm = n % 4 === 0, what = n % 5 === 0 ? 'хозяин зимы' : dark && storm ? 'темнота и метель' : dark ? 'погас свет' : storm ? 'метель' : '';
  toast(`Ночь ${n}${what ? ': ' + what : ''}`, 'big', 3000);
}
const LOUD = new Set(['burst', 'boss', 'leak', 'eaten', 'crushed', 'theft', 'broom']);
function react(e) {
  SFX[e.type]?.(e); view.react(e, g); if (music && LOUD.has(e.type)) music.dip();
  if (e.type === 'wave') { pressed = 2; hotTill = performance.now() / 1000 + 12; }
  if (e.type === 'turn' && e.n > 1) toast('Вторая волна!', 'big', 2200);
  if (e.type === 'open' && !g.puzzle) { fly(e.r, e.c + 0.5, '+' + e.salt); lull = null; if (!hinted.brew && !saved.sum.salted) brew = { r: e.r, c: e.c, salt: e.salt, n: 0, till: g.t + 6 }; }
  if (e.type === 'salted' && brew && Math.abs(e.r - brew.r) < 2.5 && Math.abs(e.x - brew.c - 0.5) < 3) { brew.n++; brew.salt += e.salt; brew.till = Math.min(brew.till, g.t + 1.4); }
  if (e.type === 'pair') { fly(e.r,e.c+0.5,'Пара!', 'times'); tip(CFG.pairs.find(([a]) => a === e.kind)[2], 3200); }
  if (e.type === 'raise') { fly(e.r, e.c + 0.5, e.lv === 3 ? 'Корона!' : 'Закатана!'); hinted.raise = 1; }
  const once = (key, text, ms) => { if (!hinted[key]) { hinted[key] = 1; tip(text, ms); return true; } };
  if (e.type === 'wave') toast('Идёт толпа, и вся по одному ряду!', 'big', 2800);
  if (e.type === 'mice') { toast('Мыши бегут за солью!', 'big', 2600); setTimeout(() => mode === 'play' && once('mice', 'Кружочки мышей не достают. Спусти в этот ряд кота или вскрой банку, когда побегут мимо.', 5500), 2700); }
  if (e.type === 'nicked' && e.salt) { fly(e.r, CFG.gate + 0.4, '−' + e.salt, 'loss'); once('nicked', 'Мыши тащат соль! Прибьёшь по дороге, и мешок вернётся.', 4500); }
  if (e.type === 'sack') fly(e.r, e.x, '+' + e.salt, 'salt');
  if (e.type === 'poof') once('poof', NEED.brine, 6500);
  if (e.type === 'crushed') { fly(e.r, e.c + 0.5, 'Хрусть!'); once('crushed', 'Снеговик раздавил банку. Вскрывай ту, вокруг которой мигает рыжее кольцо: её рассол до него достанет.', 6000); }
  if (e.type === 'kill' && e.kind === 'snowman') fly(e.r, e.x, 'Растаял!');
  if (e.type === 'warn') toast(g.logs > 0 ? 'Надвигается метель. Подкинь полено, и она отступит!' : S.outside(g) ? 'Надвигается метель. Замёрзнет всё, что не в тепле!' : 'Надвигается метель. Правая половина замёрзнет!', 'cold', 3600);
  if (e.type === 'gust') { toast(`Сейчас подует! Дольки снесёт на ряд ${e.way > 0 ? 'ниже' : 'выше'}.`, 'cold', 3400); setTimeout(() => mode === 'play' && once('gust', 'Стреляй из соседнего ряда или ставь огурцы ближе к врагу: первые клетки долька летит прямо.', 5500), 3600); }
  if (e.type === 'leap') { fly(e.r, e.x, 'Гоп!'); once('leap', 'Коза перемахнула банку! Капусту она не перепрыгнет: остановится и будет жевать.', 5000); }
  if (e.type === 'crash') { if (e.how !== 'stop') fly(e.r, e.x, { snow: 'В сугроб!', slip: 'Кувырк!', cab: 'Бамс!', jar: 'Бабах!' }[e.how]); if (e.how === 'jar') once('crash', 'Санки врезались в банку. Держи первой капусту или оставь на пути сугроб: санки в нём опрокинутся.', 5500); }
  if (e.type === 'bomb' && e.ok && e.jar) once('bomb', 'Снегирь заморозил банку. У жаровни и сбитня банки не мёрзнут, а самого снегиря собьёт укроп.', 5500);
  if (e.type === 'thaw') once('thaw', 'Сугроб растаял, место свободно. Жаровню можно двигать сколько угодно.', 4500);
  if (e.type === 'spell') toast('Карачун стукнул посохом: ветер и сугробы!', 'cold', 2800);
  if (e.type === 'shatter') { toast('Ледяной доспех раскололся! Бей его!', 'big', 3000); scene(1700); }
  if (e.type === 'carrier') once('carrier', 'Враг тащит светящееся полено. Свали его, и дрова твои.', 5000);
  if (e.type === 'log') once('log', 'Полено у печки. Нажми на печь: лёд растает, а банки начнут зреть втрое быстрее.', 6500);
  if (e.type === 'salted' && !g.puzzle) { fly(e.r, e.x, '+' + e.salt, 'salt'); if (e.times > 2) fly(e.r, e.x, '×' + e.times, 'times x' + e.times); if (!calm.matches) $('times').animate?.([{ transform: 'scale(1.7)' }, { transform: 'none' }], 260); once('salted', 'Засолил! Враг погиб в рассоле, отдал соль, и очков за него вдвое больше. Засоли толпу подряд, и множитель дорастёт до ×5.', 7500); }
  if (e.type === 'thief') once('thief', 'Сорока метит на банку в красном кольце. Сбей её или вскрой банку рядом!', 5000);
  if (e.type === 'theft') toast(['', 'Крышка украдена!', 'Шарф украден!', 'Корона украдена!'][e.lv] + ' Сбей сороку, пока не улетела.', 'big', 2600);
  if (e.type === 'returned') fly(e.r, e.c + 0.5, e.lv === 3 ? 'Корона дома!' : 'Вернулось!');
  if (e.type === 'stolen') toast('Улетела с добычей. Держи укроп поближе к коронам.', '', 3600);
  if (e.type === 'boss') { toast(lvTaskHint() || (e.kind === 'kara' ? 'Карачун вышел из леса!' : g.dim ? 'Хозяин зимы рявкнул, и свет погас!' : 'Хозяин зимы проснулся!'), 'big', 3000); scene(2600); if (g.lamp) hinted.carry = 1; if (e.kind === 'kara') setTimeout(() => mode === 'play' && once('armor', 'Голубая полоска над ним это доспех. Плавь его рассолом и огнём, остальное почти не берёт.', 6500), 3400); }
  if (e.type === 'carry') hinted.carry = 1;
  if (e.type === 'blown') once('blown', g.storm > 0 ? 'Метель задула фонарь. Подкинь полено, и метель уйдёт.' : 'Сквозняк задул фонарь! Перевесь его в сторону, и он загорится снова.', 5500);
  if (e.type === 'mole') once('mole', 'Земля шевелится: крот роет ход. Вскрой банку над бугром, и рассол выгонит его наверх.', 5500);
  if (e.type === 'dig') once('dig', 'Крот вырыл нору! Поставь на неё любую банку, пока оттуда не полезла плесень.', 6000);
  if (e.type === 'plug') fly(e.r, e.c + 0.5, e.how === 'jar' ? 'Заткнул!' : 'Залил!');
  if (e.type === 'flood') { fly(e.r, e.x, 'Буль!'); }
  if (e.type === 'grow') fly(e.r, e.c + 0.5, '+' + e.salt, 'salt');
  if (e.type === 'refill') { fly(e.r, e.c + 0.5, 'Двойное дно!'); view.react({ ...e, type: 'place' }, g); }
  if (e.type === 'night' && !g.offer) dusk();
  if (e.type === 'wake' && mode === 'play') once('wake', 'Кот выспался! Нажми на него, а потом на ряд, где врагов побольше.', 6000);
  if (e.type === 'paw' && e.how !== 'swipe') fly(e.r, e.x, { ouch: 'Колется!', catch: 'Поймал!', stare: 'Замер!' }[e.how]);
  if (e.type === 'paw' && e.how === 'ouch') once('ouch', 'Кот укололся и убежал греться. На ежа нужен хрен.', 4500);
  if (e.type === 'home' && e.n) fly(e.r, Math.min(8.2, e.x), `Сбил: ${e.n}`);
  if (e.type === 'hoop') toast('Обруч выдержал! Бочка цела.', 'big', 2600);
  if (e.type === 'broom') toast('Метла вымела весь ряд!', 'big', 2600);
  if (e.type === 'burst' && !hinted.burst) { hinted.burst = 1; tip('Плесень испортила банку, и она лопнула. Закатай или вскрой такую, пока таймер над ней не дошёл до нуля.', 6000); }
  if (e.type === 'clang') once('horse', NEED.horse, 5000);
  if (e.type === 'rush') once('rush', 'Мерзляк разбежался! Удар держит капуста, а на рассоле он поскользнётся.', 4500);
  if (e.type === 'bump' && e.how !== 'smash') fly(e.r, e.x, e.how === 'cab' ? 'Бамс!' : 'Поскользнулся!');
  if (e.type === 'split') once('split', 'Споровик лопнул на двух плесневиков. Погибнет в рассоле, и лопаться будет нечему.', 5000);
  if (e.type === 'end') setTimeout(finish, 1100);
}

// ---------- интерфейс ----------
const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
// Врагу нужна своя банка: её карточка зовёт к себе, а при первой встрече появляется подсказка
const NEED = { dill: 'Летучих кружочки не достают. Сбивает их только укроп.', horse: 'От ледяного ежа кружочки отскакивают. Поставь в его ряд хрен.', cab: 'Раненый мерзляк разбежится и снесёт первую банку. Удар держит капуста.', brine: 'Кружочки вязнут в снегу. Снеговика топит рассол: вскрой банку, как только вокруг неё замигает рыжее кольцо.' };
function advise() {
  const list = g.status === 'play' ? S.needs(g) : [], key = list.map(n => n.kind).join(); if (shown.needs === key) return; shown.needs = key;
  for (const k of g.deck) $('card-' + k)?.classList.toggle('want', list.some(n => n.kind === k));
  const first = list.find(n => !hinted[n.kind]); if (first && mode === 'play') { hinted[first.kind] = 1; tip(first.kind === 'cab' && S.outside(g) ? 'Санки сомнут первую банку на пути. Удар держит капуста.' : NEED[first.kind], 5000); }
}
// Заказ выполнен прямо в бою: радуемся сразу, а очки запишутся после боя
let rung = new Set();
function ring() { for (const o of saved.orders.list) if (!rung.has(o.k) && P.got(o, g) >= o.n) { rung.add(o.k); SFX.order(); toast(`Заказ готов: ${P.ORDERS[o.k].text.toLowerCase()}: ${o.n}. После боя +${o.pay} очков`, '', 3600); } }
function hud() {
  advise(); if (mode === 'play') ring();
  const lv = CFG.levels[g.level]; put('salt', Math.floor(g.salt)); put('barrel', g.barrel);
  if (lv.logs !== undefined) { // печь: сколько поленьев, сколько ещё жара и не пора ли подкинуть
    put('logs', g.logs); const why = S.canStoke(g), need = !why && (g.storm > 0 || g.warn > 0 || g.jars.some(j => j && j.ice > 0)), look = 'stat ' + (g.heat > 0 ? 'hot' : why ? 'cold' : need ? 'need' : ''), left = Math.round(g.heat / S.heatLen(g) * 40) * 2.5;
    if (shown.stove !== look) $('stoke').className = shown.stove = look; if (shown.left !== left) { shown.left = left; $('stoke').style.setProperty('--left', left + '%'); }
  }
  const lamp = g.lamp ? (g.lamp.out > 0 ? 'out' : 'on') : 'off';
  if (shown.lamp !== lamp && $('card-lamp')) { shown.lamp = lamp; $('card-lamp').hidden = lamp === 'off'; $('card-lamp').classList.toggle('want', lamp === 'out'); if (lamp === 'off' && pick === 'lamp') choose(jarPick); }
  if (g.cat) { // кот: спит, готов бежать или уже бежит
    const look = g.cat.on ? 'run' : g.cat.nap > 0 ? 'nap' : 'ready'; put('cat-nap', look === 'nap' ? Math.ceil(g.cat.nap) : '');
    if (shown.cat !== look) { shown.cat = look; const e = $('card-cat'); e.className = 'card cat ' + look; e.firstChild.src = pics['cat.' + look]; if (look !== 'ready' && pick === 'cat') choose(jarPick); }
  }
  $('mission').hidden = mode !== 'play';
  if (mode === 'play') {
    const left = S.comboLeft(g);
    const label = left > 0 && !g.puzzle ? `Цепь ×${g.combo.n} · ${num(Math.ceil(left*10)/10)} с` : progressText();
    if (shown.mission !== label) {
      put('mission', label);
      $('mission').style.color = label.startsWith('✕') ? '#972310' : label.startsWith('✓') ? '#304c13' : '';
    }
  }
  count(); if (lv.endless) put('nights', `Ночь ${g.night}`);
  const p = lv.endless ? Math.min(100, Math.round((g.t - g.dawn) / (lv.time + 4) * 100)) : Math.min(100, Math.round(g.t / (g.puzzle ? 45 : g.trial ? 60 : lv.time) * 500) / 5);
  if (shown.p !== p) { shown.p = p; $('fill').style.width = p + '%'; $('wave').setAttribute('aria-valuenow', Math.round(p)); }
  if (shown.lv !== g.level) { shown.lv = g.level; $('marks').innerHTML = (g.puzzle ? [CFG.puzzles[g.puzzle.i].waves[1][0] / 45] : g.trial ? [0.6] : lv.big).map(x => `<i style="left:${x * 100}%"></i>`).join('') + (S.plan(g).storms || []).map(t => `<i class="storm" style="left:${t / lv.time * 100}%"></i>`).join(''); }
  const cold = g.storm > 0; if (shown.cold !== cold) { shown.cold = cold; $('frost').className = cold ? 'on' : ''; }
  for (const k of g.deck) { const poor = g.salt < CFG.jars[k].cost, el = $('card-' + k); if (el && shown[k] !== poor) { shown[k] = poor; el.classList.toggle('poor', poor); } }
}
// Очки докручиваются до настоящих, а множитель виден, пока тянется серия засола
let counted = 0;
function count() {
  const tally = g.score + (g.stats.bonus || 0);
  counted = tally <= counted ? tally : Math.min(tally, counted + Math.max(1, (tally - counted) * 0.12)); put('points', num(Math.round(counted)));
  const n = S.times(g), left = Math.ceil(g.hot / CFG.points.gap * 20) * 5; if (shown.times !== n) { shown.times = n; $('times').textContent = '×' + n; $('times').className = n > 1 ? 'on x' + n : ''; } if (n > 1 && shown.hot !== left) { shown.hot = left; $('times').style.setProperty('--left', left + '%'); }
}
// Строка с описанием. На широком экране она лежит поверх пола, поэтому через несколько секунд тает
let aboutTimer = 0;
function about(html, ms = 7000) { if (shown.about !== html) { shown.about = html; $('about').innerHTML = html; } $('about').className = ''; clearTimeout(aboutTimer); aboutTimer = setTimeout(() => { $('about').className = 'idle'; }, ms); }
function describe(k, ms) { if (!k) return about(''); about(k === 'lamp' ? `<b>${warmer().name}</b><span>${warmer().text}</span>` : k === 'cat' ? `<b>Кот</b><span>${CAT}</span>` : `<b>${CFG.jars[k].name}</b><span><em>Стоит:</em> ${ABOUT[k].up[0]}</span><span><em>Вскрыть:</em> ${ABOUT[k].open}</span>`, ms); }
function choose(k) {
  if (k === 'cat') { if (S.canCat(g)) { if (mode === 'play' && !g.cat.on) { SFX.no(); toast(`Кот ещё спит, осталось ${Math.ceil(g.cat.nap)} с. У горячей печи он выспится втрое быстрее.`, '', 2800); } return; } }
  else if (k !== 'lamp') { if (!g.deck.includes(k)) k = g.deck[0]; jarPick = k; } else if (!g.lamp) return;
  pick = k; dismiss(); for (const q of [...g.deck, 'lamp', 'cat']) $('card-' + q)?.setAttribute('aria-pressed', q === k);
  describe(k);
}
function cards() {
  shown = {}; document.querySelector('main').classList.toggle('puzzle', !!g.puzzle); $('stoke').hidden = CFG.levels[g.level].logs === undefined; $('cards').innerHTML = g.deck.map((k, i) => `<button class="card" id="card-${k}" aria-label="${CFG.jars[k].name}, ${CFG.jars[k].cost} соли" title="Клавиша ${i + 1}"><img src="${pics[k]}" alt=""><div><b>${CFG.jars[k].name}</b><span>${CFG.jars[k].cost}</span></div></button>`).join('') + `<button class="card lamp" id="card-lamp" aria-label="${warmer().name}" title="Клавиша L" hidden><img src="${pics[warmer().pic]}" alt=""><div><b>${warmer().name}</b></div></button>` + (g.cat ? `<button class="card cat" id="card-cat" aria-label="Кот" title="Клавиша C"><img src="${pics['cat.nap']}" alt=""><div><b>Кот</b><span id="cat-nap"></span></div></button>` : '');
  for (const k of [...g.deck, 'lamp', ...(g.cat ? ['cat'] : [])]) { const e = $('card-' + k); e.onclick = () => choose(k); e.onpointerenter = q => { if (q.pointerType === 'mouse') describe(k, 60000); }; e.onpointerleave = q => { if (q.pointerType === 'mouse') describe(pick, 1500); }; } $('nights').hidden = !CFG.levels[g.level].endless;
}
// ---------- что делать с банкой ----------
const WHY = { spent: 'Все три вскрытия уже потрачены.', snow: 'Тут сугроб. Подвинь жаровню поближе или вскрой рядом банку.', ice: 'Замёрзла. Оттает сама или рядом со сбитнем.', mold: 'Тут плесень. Вскрой рядом зрелую банку, рассол её смоет.', fresh: 'Ещё дозревает. Жди жёлтого кольца.' };
function act(r, c) {
  if (mode !== 'play') return;
  if (pick === 'lamp') return hangLamp(r, c); if (pick === 'cat') return sendCat(r);
  if (g.jars[S.idx(r, c)]) return picked && picked.r === r && picked.c === c ? dismiss() : select(r, c);
  if (picked) return dismiss();
  const why = S.place(g, pick, r, c); if (!why) return;
  SFX.no(); if (WHY[why]) toast(WHY[why], '', 2600);
  if (why === 'salt') { const e = $('card-' + pick); e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); }
}
// Фонарь перевешивают куда угодно, хоть над банкой. После этого снова выбрана банка
function hangLamp(r, c) { if (mode === 'play' && !S.carry(g, r, c) && pick === 'lamp') choose(jarPick); }
function sendCat(r) { if (mode === 'play' && !S.cat(g, r)) choose(jarPick); }
function select(r, c) {
  const jar = g.jars[S.idx(r, c)], top = jar.lv >= S.topOf(g); picked = { r, c, id: jar.id, look: '' }; hinted.ripe = 1;
  $('jar-name').textContent = CFG.jars[jar.kind].name; $('jar-lv').innerHTML = '<i></i>'.repeat(jar.lv) + '<i class="off"></i>'.repeat(S.topOf(g) - jar.lv); $('jar-lv').setAttribute('aria-label', LEVEL[jar.lv]);
  $('raise-text').textContent = top ? (jar.lv < 3 ? 'На этом уровне выше пока нельзя.' : 'Выше некуда, она уже в короне.') : ABOUT[jar.kind].up[jar.lv];
  $('raise-cost').textContent = top ? '' : S.upCost(g, jar.kind, jar.lv); $('pop').hidden = false; fresh(); seat();
}
function dismiss() { if (!picked) return; picked = null; $('pop').hidden = true; if (document.activeElement === document.body) cv.focus({ preventScroll: true }); }
// Цена, прибыль и секунды до зрелости меняются на ходу
function fresh() {
  const { r, c } = picked, jar = g.jars[S.idx(r, c)], up = S.canRaise(g, r, c), out = S.canOpen(g, r, c), left = Math.ceil(S.wait(g, r, c));
  put('raise-name', up === 'top' ? 'Лучшая' : up === 'fresh' ? `Через ${left} с` : 'Закатать'); put('open-name', out === 'fresh' ? `Через ${left} с` : 'Вскрыть'); put('open-gain', '+' + S.refund(g, jar)); put('open-text', `${S.melts(g, r, c) ? 'Снеговика достанет! ' : ''}${g.puzzle ? '' : `Вложено ${S.spent(g, jar)}. `}${ABOUT[jar.kind].open}`); $('open-gain').className = S.refund(g, jar) >= S.spent(g, jar) ? 'plus' : '';
  for (const [id, why] of [['raise', up], ['open', out]]) if (shown[id + 'why'] !== why) { shown[id + 'why'] = why; $(id).setAttribute('aria-disabled', !!why); $(id).className = why; }
}
function seat() {
  const { r, c } = picked, pop = $('pop'), w = pop.offsetWidth, h = pop.offsetHeight, W = cv.clientWidth, H = cv.clientHeight, foot = H - $('dock').offsetHeight, [x, head] = view.project(r, c + 0.5, 1.4), feet = view.project(r, c + 0.5, 0)[1], half = view.project(r, c + 1, 0)[0] - x;
  let left = x - w / 2, top = head - h - 4;
  if (W >= 700) { left = x + half * 1.25; if (left + w > W - 8) left = x - half * 1.25 - w; top = (head + feet) / 2 - h / 2; } else if (top < 50) top = feet + 12;
  if (g.puzzle) { left = W > H ? W - w - 6 : (W - w) / 2; top = W > H ? (foot - h) / 2 : Math.max(120, view.project(0, 4, 1.4)[1] - h - 14); } // в мини-игре поле вокруг банки должно быть видно
  pop.style.left = Math.max(6, Math.min(W - w - 6, left)) + 'px'; pop.style.top = Math.max(6, Math.min(foot - h - 2, top)) + 'px';
}
function deed(name) { // name: raise или open
  const at = picked || hover; if (mode !== 'play' || !at || !g.jars[S.idx(at.r, at.c)]) return;
  const why = S[name](g, at.r, at.c); if (!why) return dismiss();
  SFX.no(); if (why === 'salt') { const e = $('salt').parentNode; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); } else if (!picked && WHY[why]) toast(WHY[why], '', 1800);
}
for (const id of ['raise', 'open']) {
  $(id).onclick = () => deed(id);
  $(id).onpointerenter = $(id).onfocus = () => { if (picked) picked.look = id; }; $(id).onpointerleave = $(id).onblur = () => { if (picked) picked.look = ''; };
}
function stoke() {
  if (mode !== 'play') return; const why = S.stoke(g); if (!why || why === 'no') return;
  SFX.no(); const e = $('stoke'); e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); shown.stove = ''; toast(why === 'hot' ? 'Печь и так пышет жаром.' : 'Дров нет. Полено несёт враг со светящейся ношей.', '', 2600);
}
$('stoke').onclick = stoke;
// Врезка: чёрные поля сверху и снизу, кадр замедлен
function scene(ms) {
  if (calm.matches) return;
  const m = document.querySelector('main'); dismiss(); slow = 0.3; m.classList.add('cut'); clearTimeout(cutTimer); cutTimer = setTimeout(uncut, ms);
}
function uncut() { slow = 1; view?.skip(); clearTimeout(cutTimer); document.querySelector('main').classList.remove('cut'); }

const ART = { snow: 'snowman', dark: 'lantern', mole: 'mole', den: 'ghost', long: 'ice', first: 'cuke', open: 'spore', cab: 'cab', stove: 'log', cat: 'cat', horse: 'horse', fly: 'bee', storm: 'honey', thief: 'magpie', adj: 'adj', boss: 'yeti', yard: 'brazier', goat: 'goat', wind: 'cock', sled: 'sled', finch: 'finch', purga: 'ice', coals: 'log', kara: 'kara' };
const PLACE = { first: [40, 30], open: [57, 31], dark: [8, 42], cab: [56, 20], stove: [23.7, 31], cat: [27, 14], horse: [46, 62], mole: [62, 72], snow: [72, 62], fly: [64, 26], storm: [75, 40], thief: [44, 16], den: [30, 66], adj: [23.7, 24], boss: [81, 27], long: [79, 12],
  yard: [72, 34], goat: [57, 40], wind: [88, 20], sled: [84, 66], finch: [55, 14], purga: [96, 34], coals: [23.7, 38], kara: [78, 14] }; // какой угол погреба виден на полке, в процентах
const caps = m => `<em class="caps" role="img" aria-label="Крышек: ${[1, 2, 4].filter(b => m & b).length} из 3">${[1, 2, 4].map(b => `<u class="${m & b ? 'on' : ''}"></u>`).join('')}${m & 8 ? '<u class="cold" title="Пережита в стужу">❄</u>' : ''}</em>`;
function show(html, look = 'slate') { dismiss(); uncut(); $('panel').hidden = false; $('panel').className = look; $('sheet').className = 'sheet ' + look; $('sheet').innerHTML = html; $('panel').scrollTop = 0; $('sheet').querySelector('.main')?.focus({ preventScroll: true }); }
// Полка с ночами: погреб или двор
const inWing = (i, k) => (i >= YARD) === (k === 'yard'), lids = k => { const all = CFG.levels.map((l, i) => i).filter(i => inWing(i, k)); return `${all.reduce((n, i) => n + [1, 2, 4].filter(b => mask(i) & b).length, 0)} из ${all.length * 3}`; };
function wing(k) {
  if (typeof k === 'boolean') k = k ? 'yard' : 'cellar'; if (k === 'yard') view.preload(); const next = CFG.levels.findIndex((l, i) => !mask(i) && !l.endless);
  for (const b of $('sheet').querySelectorAll('[data-wing]')) b.setAttribute('aria-selected', b.dataset.wing === k); $('nightlist').className = 'nights ' + k;
  $('nightlist').innerHTML = CFG.levels.map((l, i) => (inWing(i, k) ? `<button data-level="${i}" class="${i === next ? 'next' : mask(i) ? 'won' : ''}"><i style="background-position:${PLACE[l.id].map(v => Math.max(0, Math.min(100, (v - 10) / 0.8))).join('% ')}%"><img src="${pics[ART[l.id]]}" alt=""></i><small>${l.endless ? '' : i >= YARD ? i - YARD + 1 : i + 1}</small><span>${l.name}${l.endless && saved.sum.nights ? `<em class="best">Ночей: ${saved.sum.nights}</em>` : ''}</span>${mask(i) ? caps(mask(i)) : ''}</button>` : '')).join('');
}
// Бабушкин альбом. Используем те же портреты и правила, что в бою.
const chapters = { jars: 'Банки', foes: 'Враги', recipes: 'Рецепты', pairs: 'Пары', stamps: 'Достижения' };
const counter = {
  spore: 'cuke', frost: 'cab', spiky: 'horse', bee: 'dill', puff: 'adj',
  ghost: 'honey', yeti: 'adj', magpie: 'cat', mole: 'cat', snowman: 'adj',
  mouse: 'cat', goat: 'cab', sled: 'cab', finch: 'dill', kara: 'adj'
};
const notes = {
  tomato: 'За спиной у лука помидоры бьют сильнее. Не ставь их у самой двери, в упор им не размахнуться.',
  clove: 'Ставь рядом с капустой. Она задержит гостей, а чеснок отбросит их обратно.',
  onion: 'Поставь за стенкой из банок. Слёзы ослабят тех, кто её грызёт. Вскрой лук, если нужно выиграть пару секунд.',
  mush: 'Поставь их в тылу за капустой. Чем раньше закатаешь грузди, тем больше соли успеешь собрать.',
  apple: 'Ставь яблоки во втором, третьем или четвёртом ряду. Под короной они будут бить и по обоим соседним рядам.',
  kvas: 'Собери толпу перед капустой. Квас сам выберет, куда бросить пробку. Когда враги подойдут вплотную, вскрой его.'
};
let bookBack;
function closeBook() {
  const backTo = bookBack;
  bookBack = null;
  backTo();
}
function book(tab = 'jars', key) {
  if (!bookBack) bookBack = mode === 'pause' ? () => pause(true) : $('name') ? profile : menu;
  if (tab === 'pairs') return pairBook(key);
  const foe = tab === 'foes', medal = tab === 'stamps', recipePage = tab === 'recipes';
  const keys = recipePage ? S.recipes : Object.keys(medal ? P.stamps : foe ? CFG.foes : CFG.jars);
  const catalog = !recipePage && !medal;
  const locked = id => catalog && !knownTo(id) && !(mode === 'pause' && g.deck.includes(id));
  const first = catalog && (keys.find(id => knownTo(id) && !P.noted(saved, id, CFG)) || keys.find(knownTo));
  const k = key || first || keys[0], name = id => locked(id) ? 'Пока не знакомы' : medal ? P.stamps[id][0] : (foe ? CFG.foes : CFG.jars)[id].name;
  const pic = id => pics[medal ? P.stamps[id][2] : id], has = id => saved.stamps.includes(id);
  const list = keys.map(id => `<button data-entry="${id}" aria-pressed="${id === k}" aria-label="${name(id)}" title="${name(id)}" class="${locked(id) ? 'unknown' : medal && !has(id) ? 'dim' : ''}" ><img src="${pic(id)}" alt="">${(medal && has(id)) || (catalog && P.noted(saved,id,CFG)) ? '<b>✓</b>' : catalog && !locked(id) ? bar(P.count(saved,id,CFG) / P.need(id,CFG)) : ''}</button>`).join('');
  let body;
  if (locked(k)) {
    body = foe ? '<p>Одолей этого гостя или переживи ночь, в которую он приходит. Тогда бабушка откроет страницу.</p>' :
      `<p>Выполняй заказы, чтобы открыть рецепт. Осталось заказов — ${CFG.jars[k].after - saved.orders.done}.</p><button class="inkbtn" data-chapter="recipes" data-key="${k}">К рецепту</button>`;
  } else if (medal) {
    const progress = k === 'chain' ? `Лучшая серия — ${saved.sum.series} из 15` :
      k === 'cellar' ? `Крышек в погребе — ${CFG.levels.filter(l => !l.yard && !l.endless).reduce((n,l) => n + [1,2,4].filter(bit => saved.lids[l.id] & bit).length, 0)} из 45` : 'Печать откроется после боя';
    body = `<p>${P.stamps[k][1]}</p>${has(k) ? `<p>Печать получена!</p><button id="wear" class="inkbtn">${saved.stamp === k ? 'Снять печать' : 'На портрет профиля'}</button>` : `<em>${progress}</em>`}`;
  } else if (foe) {
    const f = CFG.foes[k], ally = CFG.jars[f.weak] ? f.weak : counter[k];
    body = `<em>На «Морозе» · Здоровье ${f.hp} · ${f.pts} очков${f.armor ? ' · Доспех ' + f.armor : ''}</em><p>${FOES[k]}</p>
      <div class="ally"><img src="${pics[ally]}" alt="">В помощь — ${faceName(ally)}</div>${f.boss ? '<p>Для третьей крышки добей босса, пока он в рассоле.</p>' : ''}`;
  } else {
    const jar = CFG.jars[k], need = jar.after, done = saved.orders.done;
    const unlock = need ? `<em>${done >= need ? 'Рецепт открыт' : `Выполнено заказов ${done} из ${need}${bar(done / need)}`}</em>` : '';
    body = unlock + (recipePage ? `<p>${ABOUT[k].up[0]}</p><p><strong>Бабушкин совет</strong><br>${notes[k]}</p><button class="inkbtn" data-chapter="jars" data-key="${k}">Про закатку</button>` :
      ABOUT[k].up.map((line,i) => `<p><strong>${['Поставить','Закатать','До короны'][i]} · ${jar.tiers[i].cost} соли</strong><br>${line}</p>`).join('') + `<p><strong>Вскрыть</strong> · ${ABOUT[k].open}</p>`);
  }
  if (catalog && !locked(k)) {
    const n = P.count(saved, k, CFG), need = P.need(k, CFG);
    body += `<div class="memo">${foe ? 'Побито' : 'Поставлено'} ${num(n)}${n >= need
      ? ` · Заметка открыта<blockquote>${NOTES[k]}</blockquote>`
      : ` из ${need} · За заметку +${P.ALBUM.pay} очков${bar(n / need)}`}</div>`;
  }
  show(`<div id="book" data-tab="${tab}" data-key="${k}">
    ${bookTabs(tab)}
    <div class="leaves"><div class="leaf"><h2>Бабушкин альбом</h2><div class="portraits">${list}</div>
    <small>${medal ? `Печатей ${saved.stamps.length} из ${keys.length}` : recipePage ? `Открыто ${P.known(saved,CFG).length} из ${keys.length}` : `Заметок ${notedAll()} из ${Object.keys(NOTES).length}`}</small>${medal ? `<div class="stickers" aria-label="Наклейки">${CFG.puzzles.map((q, i) => sticker(i, ` title="${q.name}"`)).join('')}</div>` : ''}</div>
    <article class="leaf" aria-live="polite"><img class="drawing ${locked(k) ? 'unknown' : medal && !has(k) ? 'dim' : ''}" src="${pic(k)}" alt=""><h3>${name(k)}</h3>${body}</article></div>
    <div class="turn"><button data-entry="${keys.at(keys.indexOf(k)-1)}" aria-label="Предыдущий лист">←</button><button id="closeBook" class="main">Закрыть альбом</button><button data-entry="${keys[(keys.indexOf(k)+1)%keys.length]}" aria-label="Следующий лист">→</button></div></div>`, 'album');
}
const bookTabs = tab => `<nav>${Object.entries(chapters).map(([id,t]) => `<button data-chapter="${id}" aria-pressed="${tab === id}">${t}</button>`).join('')}</nav>`;
function pairBook(key) {
  const list = CFG.pairs, i = Math.max(0,list.findIndex(([k]) => k === key));
  const [a,b,bonus] = list[i], label = (x,y) => CFG.jars[x].name + ' + ' + CFG.jars[y].name;
  const art = (x,y) => `<img src="${pics[x]}" alt="">+<img src="${pics[y]}" alt="">`;
  show(`<div id="book" data-tab="pairs" data-key="${a}">${bookTabs('pairs')}
    <div class="leaves"><div class="leaf"><h2>Соседи по полке</h2>
      <div class="duets">${list.map(([x,y],n) => `<button data-entry="${x}" title="${label(x,y)}" aria-label="${label(x,y)}" aria-pressed="${n===i}">${art(x,y)}</button>`).join('')}</div>
      <small>Ставь бок о бок или друг за другом.</small></div>
      <article class="leaf"><div class="duet">${art(a,b)}</div><h3>${label(a,b)}</h3><p>${bonus}</p>
        <p>Бирюзовое кольцо отмечает усиленную банку. На морозе пара не работает, пока одна из банок во льду.</p>
        <div class="memo"><strong>Цепочка вскрытий</strong><p>Вскрой следующую банку за 2,5 секунды. Каждый шаг даёт ещё 15% к удару, 5 соли и 10 очков. С четвёртой банки бонус не растёт.</p>
        <p>Гость на пересечении луж теряет ещё 6 здоровья в секунду, если нет доспеха.</p></div>
      </article></div>
    <div class="turn"><button data-entry="${list.at(i-1)[0]}" aria-label="Предыдущая пара">←</button><button id="closeBook" class="main">Закрыть альбом</button><button data-entry="${list[(i+1)%list.length][0]}" aria-label="Следующая пара">→</button></div></div>`, 'album');
}

function bookClick(b) {
  const { tab, key } = $('book').dataset;
  if (b.id === 'closeBook') return closeBook();
  if (b.id === 'wear') { saved.stamp = saved.stamp === key ? '' : key; store(); book(tab,key); $('wear').focus(); }
  else if (b.dataset.chapter) book(b.dataset.chapter,b.dataset.key);
  else if (b.dataset.entry) book(tab,b.dataset.entry);
  else return;
  if (b.id !== 'wear') $('book').querySelector('[data-entry][aria-pressed=true]').focus({preventScroll:true});
}

const taskNames = { raised:'Закатано', salted:'Засолено', lamplit:'На свету', crowned:'Корон', frozen:'Замёрзло', paw:'За забег', eaten:'Сгрызли', plugged:'Нор закрыто', crushed:'Раздавлено', burst:'Лопнуло', stolen:'Украдено', blown:'Погас', chain:'Цепочка', pickled:'Босс в рассоле', thawed:'Сугробов', leapt:'Прыжков', bent:'По ветру', spilled:'Опрокинуто' };
function lvTaskHint() {
  if (!opts.hints || CFG.levels[g.level].task?.stat !== 'pickled') return '';
  return (S.outside(g) ? 'Карачун' : 'Йети') + ' здесь! Для крышки добей его в рассоле.';
}
function progressText() {
  if (g.puzzle) return `Вскрытий осталось: ${g.puzzle.left}`;
  if (g.trial) return `${g.stats.volley >= 3 ? '✓ ' : ''}Цепочка ${g.stats.volley || 0}/3`;
  const l = CFG.levels[g.level], t = l.task;
  if (!t) return `Ночей ${g.night - 1} / ${l.goals.find(n => n >= g.night) || l.goals.at(-1)}`;
  const n = g.stats[t.stat], limit = t.most !== undefined;
  const mark = limit ? (n > t.most ? '✕ ' : g.status === 'won' ? '✓ ' : '') : n >= t.least ? '✓ ' : '';
  return `${mark}${taskNames[t.stat]} ${n}${limit ? ' (макс. ' + t.most + ')' : '/' + t.least}`;
}
function taskLine() {
  if (g.puzzle) return `<p>${RIDDLES[CFG.puzzles[g.puzzle.i].id].text} Осталось вскрытий: ${g.puzzle.left}.</p>`;
  if (g.trial) return `<p>Вскрой три банки подряд. Лучшая цепочка — ${g.stats.volley || 0}.</p>`;
  const t = CFG.levels[g.level].task;
  return `<p class="taskline">${t ? t.text : 'Продержись как можно дольше'} · <strong>${progressText()}</strong></p>`;
}
function report(q) {
  const s = g.stats, leak = g.lastLeak, t = CFG.levels[g.level].task;
  const hint = g.status === 'lost' && leak && Object.hasOwn(FOES, leak.kind) ? `<p>Последний прорыв — ${CFG.foes[leak.kind].name}, ряд ${leak.row+1}, ${leak.at} с. ${FOES[leak.kind]} В помощь — ${faceName(counter[leak.kind])}.</p>` :
    t?.stat === 'pickled' && !s.pickled ? '<p>Чтобы засолить босса, вскрой банку под ним перед последним ударом.</p>' : '';
  return `${g.status === 'won' ? '' : taskLine()}${hint}${!g.day && !CFG.levels[g.level].endless && g.status === 'lost' && g.mode !== 'easy' ? '<p class="fine">Перед ночью можно выбрать «Оттепель», если хочется передышки.</p>' : ''}${q.newStamps.map(k => `<div class="prize"><img src="${pics[P.stamps[k][2]]}" alt="">Новая печать «${P.stamps[k][0]}»</div>`).join('')}
    ${q.newStamps.length ? '<p class="fine">Выбери печать для портрета в разделе «Достижения».</p>' : ''}
    <p class="fine">Время боя ${Math.floor(g.t/60)} мин ${Math.floor(g.t%60)} с · Поставлено ${s.placed} · Сгрызли ${s.eaten} · Замёрзло ${s.frozen}</p>`;
}
function retry() {
  g = S.create({ seed: g.seed, level: g.level, mode: g.mode, kit: g.kit, home: g.home, deck: g.deck, loan: g.loan });
  view.reset(); cards(); choose(g.deck[0]); hover = null; start();
}


// ---------- «Последний рассол» ----------
// Мини-игра после пятой ночи: банки уже зрелые, вскрыть можно три. Крышки, заказы и незаконченный бой не трогает
const RIDDLES = {
  near: { pic: 'tomato', text: 'Гости идут вразнобой. Вскроешь рано, и половина убежит.', hint: 'Одна из банок достаёт сразу три ряда. Дождись, пока все трое первых гостей окажутся у неё в кругу.' },
  fire: { pic: 'adj', text: 'Аджика вскрывает всех соседей, и на счёт это не идёт.', hint: 'Во второй волне одной аджики мало. Сначала придержи толпу луком или прореди её хреном, потом добивай.' },
  crown: { pic: 'crown', text: 'Квас вскрывает огурцы рядом, и на счёт это не идёт.', hint: 'Обойдись в первой волне без корон: они нужны квасу, когда придут мерзляки.' },
};
const solvedAt = i => !!(saved.riddles >> i & 1), riddleOpen = () => !!(saved.lids.stove || saved.riddles), sticker = (i, more = '') => `<img class="sticker ${solvedAt(i) ? '' : 'dim'}" src="${pics[RIDDLES[CFG.puzzles[i].id].pic]}" alt="${CFG.puzzles[i].name}${solvedAt(i) ? '' : ', ещё не решено'}"${more}>`;
const unsolved = () => CFG.puzzles.findIndex((q, i) => !solvedAt(i));
function riddle(i = Math.max(0, unsolved())) {
  g = S.puzzle(i); mode = 'brief'; hover = null; view.reset(); cards(); choose(); const q = CFG.puzzles[i];
  const crowd = list => Object.entries(list.reduce((n, [k]) => ({ ...n, [k]: (n[k] || 0) + 1 }), {})).map(([k, n]) => `<li><img src="${pics[k]}" alt="">${CFG.foes[k].name}${n > 1 ? ` ×${n}` : ''}</li>`).join('');
  show(`<div class="cloth"></div><h2><small>Последний рассол</small>${q.name}</h2><div class="modes" role="group" aria-label="Расклад">${CFG.puzzles.map((q, n) => `<button data-riddle="${n}" aria-pressed="${n === i}" aria-label="${q.name}${solvedAt(n) ? ', решён' : ''}">${n + 1}${solvedAt(n) ? ' ✓' : ''}</button>`).join('')}</div>
    <p>${RIDDLES[q.id].text}</p><p>Банки уже зрелые, сами они не дерутся. Вскрыть можно три. Не пусти к бочкам никого из двух волн.</p>
    <div class="turns">${q.waves.map(([, ...list], n) => `<section><h3>${n ? 'Вторая' : 'Первая'} волна</h3><ul>${crowd(list)}</ul></section>`).join('')}</div>
    <p class="fine">${solvedAt(i) ? 'Уже решено, наклейка в альбоме.' : 'За первое решение бабушка вклеит в альбом наклейку.'} Крышки и заказы тут не считаются, незаконченный бой не пропадёт.</p>
    <div class="go"><button class="main" id="start">Начать</button><button id="tomenu">В меню</button></div>`);
}
const replay = () => { g = S.puzzle(g.puzzle.i); view.reset(); cards(); choose(); hover = null; start(); };
function solved() {
  const i = g.puzzle.i, q = CFG.puzzles[i], won = g.status === 'won', fresh = won && !solvedAt(i), leak = g.lastLeak; if (fresh) { saved.riddles |= 1 << i; store(); }
  const next = unsolved(), why = leak ? `${CFG.foes[leak.kind].name} прорвался к бочкам в ряду ${leak.row + 1}.` : 'Вскрывать больше нечем, а гости ещё идут.';
  show(`<div class="cloth"></div><h2><small>Последний рассол · ${q.name}</small>${won ? 'Ни капли мимо!' : 'Рассол кончился'}</h2>${won ? `<div class="stuck">${sticker(i)}</div><p>${fresh ? 'Новая наклейка в альбоме, на странице «Достижения».' : 'Наклейка за этот расклад у тебя уже есть.'}</p>${next < 0 ? '<p><strong>Все расклады решены.</strong></p>' : ''}` : `<p>${why}</p><p><strong>Бабушка подсказывает.</strong> ${RIDDLES[q.id].hint}</p>`}
    <div class="go">${won && next >= 0 ? `<button class="main" data-riddle="${next}">Следующий расклад</button>` : ''}<button id="replay"${won && next >= 0 ? '' : ' class="main"'}>${won ? 'Ещё раз' : 'Попробовать снова'}</button>${won ? '' : '<button id="riddle">Другой расклад</button>'}<button id="tomenu">В меню</button></div>`);
}

function taste() {
  g = S.trial(); mode = 'brief'; hover = null; view.reset(); cards(); choose('tomato');
  const samples = [['tomato','Помидоры','Бросают по дуге. Рядом с луком бьют на 30% сильнее.'],
    ['onion','Лук','Ослабляет укусы врагов вокруг. Вскрой, чтобы оглушить их.'],
    ['clove','Чеснок','Отпугивает гостей. С капустой делает это на треть чаще.']];
  show(`<div class="cloth"></div><h2><small>Пробная ночь · 0.4</small>Ядрёный рассол</h2>
    <div class="samples">${samples.map(([k,title,desc])=>`<div><img src="${pics[k]}" alt=""><b>${title}</b><p>${desc}</p></div>`).join('')}</div>
    <p>Первые гости идут по середине. Поставь помидоры в третьем ряду, а лук прямо перед ними. Бирюзовое кольцо покажет, что пара работает.</p>
    <p><strong>Задание</strong> · Вскрой три зрелые банки подряд с перерывами до 2,5 секунды.</p>
    <p class="fine">Проба не меняет профиль и не заменяет сохранённую ночь.</p>
    <div class="go"><button id="start" class="main">Попробовать</button><button id="tomenu">В меню</button></div>`);
}
function menu() {
  mode = 'menu'; tableau(); view.reset(); cards(); choose('cuke'); const next = CFG.levels.findIndex((l, i) => !mask(i) && !l.endless), half = halted();
  show(`<h1><img src="assets/ui/logo.webp" alt="Рассол"></h1><p class="tagline">Погреб глубоко под землёй, наверху зима, и снегом выбило дверь. Отбей бочки, потом выбирайся во двор. Банки можно закатывать до короны или вскрывать врагам прямо под нос.</p>
    <div class="own">${badge()}${larder()}${jobs()}${today()}</div>${!saved.points && save.where === 'browser' ? '<p class="risk">Уже играл раньше? <button id="safe">Верни профиль</button></p>' : ''}${saved.points > 0 && ['browser', 'file-ask', 'file-off'].includes(save.where) ? `<p class="risk">${save.where === 'browser' ? 'Профиль лежит только в этом браузере.' : 'Профиль сейчас не пишется в файл.'} <button id="safe">Сберечь его</button></p>` : ''}<div class="go">${half ? `<button class="main" id="goon">Продолжить<small>${place(half.g)}</small></button>` : `<button class="main" data-level="${Math.max(next, 0)}">Играть</button>`}<button id="works" class="gear${afford() ? ' due' : ''}" aria-label="Ремонт погреба">${HAMMER}<span>Ремонт</span></button><button id="album" class="gear" aria-label="Альбом">${BOOK}<span>Альбом</span></button><button id="settings" class="gear" aria-label="Настройки">${GEAR}<span>Настройки</span></button></div>
    <div class="ways" role="tablist" aria-label="Локация">${[['cellar', 'Погреб'], ['yard', 'Двор']].map(([k, name]) => `<button role="tab" data-wing="${k}">${name}<em>${lids(k)}</em></button>`).join('')}<button id="taste" title="Пробная ночь «Ядрёный рассол»"><img alt="" src="${pics.tomato}">Проба 0.4</button>${riddleOpen() ? `<button id="riddle" title="Мини-игра «Последний рассол»"><img alt="" src="${pics.adj}">Мини-игра</button>` : ''}</div><div class="nights" id="nightlist"></div>`, 'poster'); wing(half ? S.outside(half.g) : came < 0 || next === YARD ? next >= YARD : came >= YARD);
}
// ---------- профиль ----------
const FACE = { cat: 'Кот', crown: 'Огурец в короне' }, faceName = k => FACE[k] || (CFG.jars[k] || CFG.foes[k]).name;
const bar = part => `<i class="bar"><u style="width:${(part * 100).toFixed(1)}%"></u></i>`, ahead = r => (r.next ? `До звания «${r.next.name}» ещё ${num(r.left)}` : 'Выше звания нет');
// Где лежит профиль и что с этим можно сделать
function keep() {
  const b = (id, text, main) => `<button id="${id}"${main ? ' class="main"' : ''}>${text}</button>`, line = (text, ...buttons) => `<p>${text}</p>${buttons.length ? `<div class="pairbtn">${buttons.join('')}</div>` : ''}`;
  switch (save.where) {
    case 'wait': return line('Ищем копию профиля в твоём аккаунте…');
    case 'cloud': return line('<strong>Профиль хранится в твоём аккаунте Claude.</strong> Очистка браузера его не тронет, а на другом устройстве он подхватится сам.');
    case 'cloud-off': return line('До аккаунта сейчас не достучаться, поэтому прогресс пишется только в браузер. Обнови страницу, и он уйдёт в аккаунт.');
    case 'file': return line('<strong>Профиль сам пишется в файл на твоём диске.</strong> После очистки браузера открой этот файл здесь, и всё вернётся.', b('filenew', 'Другой файл'));
    case 'file-ask': return line('Профиль привязан к файлу, но браузер просит разрешить запись ещё раз.', b('fileallow', 'Разрешить', true), b('fileopen', 'Открыть файл'));
    case 'file-off': return line('<i class="red">Не получилось записать файл.</i> Может, его переместили или удалили.', b('fileopen', 'Открыть файл', true), b('filenew', 'Новый файл'));
  }
  const text = '<i class="gold">Сейчас профиль живёт только в этом браузере.</i> Очистишь данные сайта, и он пропадёт. ';
  return window.claude ? line(text + 'Сохрани себе код профиля: кнопка «Перенести» внизу.') : save.canPick ? line(text + 'Привяжи его к файлу, и он будет сохраняться туда сам.', b('filenew', 'Сохранять в файл', true), b('fileopen', 'Открыть файл')) : line(text + 'Время от времени скачивай его файлом.', b('filedown', 'Скачать файл', true), b('fileup', 'Загрузить файл'));
}
async function toFile(act) { let ok = false; try { ok = await act(); } catch (e) { console.warn(e); ok = null; } if (ok === null) { SFX.no(); $('kept').textContent = 'Не вышло: это не файл профиля или его нельзя открыть.'; } else if (ok && $('kept')) $('kept').textContent = 'Готово.'; }
function fileup() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.txt,text/plain'; i.onchange = () => i.files[0] && toFile(async () => await save.upload(i.files[0]) || null); i.click(); }
function safe() { back = null; profile(); $('keep').scrollIntoView({ block: 'center' }); }
// Карточка игрока в меню
function badge() {
  const r = P.rank(saved.points), name = esc(saved.name) || 'Профиль';
  return `<button class="who" id="profile" aria-label="Профиль: ${name}, ${r.name}, очков ${num(saved.points)}"><img src="${pics[saved.face]}" alt="">${saved.stamp ? `<img class="seal" src="${pics[P.stamps[saved.stamp][2]]}" alt="${P.stamps[saved.stamp][0]}">` : ''}<span><b>${name}</b><em>${r.name}</em>${bar(r.part)}<small>${num(saved.points)} очков</small></span></button>`;
}
// Карточка кладовой: сколько вещей открыто и далеко ли до следующей
function larder() {
  const n = total(), most = CFG.levels.length * 3, all = Object.values(CFG.shelf.things), open = all.filter(q => q.at <= n), next = all[open.length], from = open.length ? open[open.length - 1].at : 0;
  return `<button class="who" id="pantry" aria-label="Кладовая: вещей открыто ${open.length} из ${all.length}, крышек ${n} из ${most}"><img src="${pics.garlic}" alt=""><span><b>Кладовая</b><em>Вещей: ${open.length} из ${all.length}</em>${bar(next ? (n - from) / (next.at - from) : 1)}<small class="lids">${n} из ${most}</small></span></button>`;
}
// Карточка заказов: ближайший к концу
function jobs() {
  const o = [...saved.orders.list].sort((a, b) => b.have / b.n - a.have / a.n)[0], text = P.ORDERS[o.k].text;
  return `<button class="who" id="orders" aria-label="Заказы. ${text}: ${o.have} из ${o.n}"><img src="${pics.press}" alt=""><span><b>Заказы</b><em>${text}</em>${bar(o.have / o.n)}<small>${o.have} из ${o.n}</small></span></button>`;
}
const order = (o, live) => { const have = live ? o.now : o.have, ready = have >= o.n; return `<li class="${ready ? 'on' : ''}"><span>${P.ORDERS[o.k].text}${P.ORDERS[o.k].top ? ', лучший бой' : ''}</span><b>${ready ? `+${o.pay}` : `${num(have)} из ${num(o.n)}`}</b><i class="bar"><u style="width:${((live ? o.was : have) / o.n * 100).toFixed(1)}%"${live ? ` data-to="${(have / o.n * 100).toFixed(1)}%"` : ''}></u></i></li>`; };
// Следующий рецепт за заказы
function recipe() {
  const n = saved.orders.done, k = S.recipes.find(k => CFG.jars[k].after > n);
  return `<div class="pair recipes">${S.recipes.map(k => row(pics[k], CFG.jars[k].name, [ABOUT[k].up[0], ...(CFG.jars[k].after > n ? [`<i class="gold">Ещё заказов: ${CFG.jars[k].after - n}</i>`] : [])], CFG.jars[k].after > n ? 'shut' : '')).join('')}</div>${k ? '' : '<p>Все новые рецепты уже твои.</p>'}`;
}
function orders() {
  const n = saved.orders.done, left = P.ORDER.round - n % P.ORDER.round;
  show(`<div class="cloth"></div><h2><small>Выполнено: ${num(n)}</small>Заказы</h2><p>Копятся сами из боя в бой, даже если погреб не удержал. За каждый дают очки, а на его место сразу приходит новый. Выполненные заказы открывают рецепты новых банок.</p><ul class="orders page">${saved.orders.list.map(o => order(o)).join('')}</ul>${recipe()}
    <p class="fine">${n < P.ORDER.round * P.ORDER.most ? `Ещё заказов до следующего круга: ${left}. Там цели больше, но и платят щедрее.` : 'Последний круг: цели и плата уже самые большие.'}</p><div class="go"><button class="main" id="tomenu">В меню</button></div>`);
}

// ---------- вызов дня ----------
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const shot = () => CFG.levels.filter((l, i) => !l.endless && mask(i) & 1).length, days = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'дня' : 'дней'}`;
function today() {
  const date = stamp(), q = S.daily(date), lack = CFG.day.need - shot(), run = P.run(saved, date), won = saved.day.won === date, hours = 24 - new Date().getHours();
  const text = lack > 0 ? `Переживи ещё ночей: ${lack}` : won ? `Отбились! Новый через ${hours} ч` : CFG.levels[q.level].name, foot = run ? `Подряд: ${days(run)}` : 'Начни серию дней';
  return `<button class="who day ${lack > 0 ? 'shut' : won ? '' : 'new'}" id="daily" aria-label="Вызов дня. ${text}. ${foot}"><img src="${pics[ART[CFG.levels[q.level].id]]}" alt=""><span><b>Вызов дня</b><em>${text}</em><i class="week">${Array.from({ length: 7 }, (_, i) => `<u class="${i < Math.min(7, run) ? 'on' : ''}"></u>`).join('')}</i><small>${foot}</small></span></button>`;
}
const TPIC = { brew: 'adj', acid: 'ladle', knife: 'cuke', grater: 'horse', glass: 'cab', warm: 'honey', shaker: 'salt', giving: 'sack2', hand: 'press', mint: 'cat.ready', sill: 'ice', clap: 'dill', keg: 'keg', broom: 'broom', logs: 'logs', ready: 'cuke2', bottom: 'crown', fame: 'yeti' };
const WPIC = { swift: 'spore', tough: 'frost', dark: 'lantern', blizzard: 'ice', mice: 'mouse', stingy: 'salt', catless: 'cat.nap', crowd: 'puff' };
function daily() {
  if (shot() < CFG.day.need) { SFX.no(); return; }
  const date = stamp(), q = S.daily(date), lv = CFG.levels[q.level], run = P.run(saved, date), won = saved.day.won === date, prize = CFG.day.prize + CFG.day.more * Math.min(CFG.day.most, run);
  g = S.create(q); view.reset(); cards(); choose('cuke'); mode = 'brief'; hover = null; const [, m, d] = date.split('-').map(Number);
  show(`<div class="cloth"></div><h2><small>Вызов дня, ${d} ${MONTHS[m - 1]}${saved.day.on === date ? `, рекорд ${num(saved.day.best)}` : ''}</small>${lv.name}</h2>
    <p>Сегодня этот бой у всех одинаковый. Переиграть можно сколько угодно раз, завтра будет другой. Ремонт погреба здесь не действует.</p>
    <div class="pair">${q.twist.map(k => row(pics[WPIC[k]], CFG.twists[k].name, [TWISTS[k]], 'bad')).join('')}${Object.keys(q.tricks).map(k => row(pics[TPIC[k]], CFG.tricks[k].name, [TRICKS[k]], 'good')).join('')}${q.deck.filter(k => CFG.jars[k].after).map(k => row(pics[k], `В гостях: ${CFG.jars[k].name.toLowerCase()}`, [ABOUT[k].up[0]], 'good')).join('')}</div>
    <p class="streak">${won ? `<strong>Сегодня отбились.</strong> Дней подряд: ${run}. Теперь можно бить рекорд.` : `За первую победу <strong>+${num(prize)} очков</strong>. ${run ? `Дней подряд: ${run}, не прерви серию.` : 'Каждый следующий день подряд приносит на 100 больше.'}`}</p>
    <ul class="goals">${[...GOALS, lv.task.text].map(t => `<li><u></u>${t}</li>`).join('')}</ul>${warning()}<div class="go"><button class="main" id="start">В погреб!</button><button id="tomenu">В меню</button></div>`);
}

// ---------- бабушкины хитрости ----------
let dealt = 0;
const owned = () => Object.entries(g.tricks).map(([k, n]) => `<li title="${TRICKS[k]}"><img src="${pics[TPIC[k]]}" alt="">${CFG.tricks[k].name}${n > 1 ? ` ×${n}` : ''}</li>`).join('');
function offer() {
  mode = 'trick'; dealt = performance.now(); const have = owned(), n = g.night - 1;
  show(`<div class="cloth"></div><h2><small>Ночь ${n} позади</small>Бабушкина хитрость</h2><p>Возьми одну. Она останется с тобой до конца зимовки.</p>
    <div class="deal">${g.offer.map((k, i) => { const q = CFG.tricks[k], had = g.tricks[k] || 0; return `<button data-trick="${k}" class="${q.rare ? 'rare' : ''}" style="--n:${i}">${q.rare ? '<small>Редкая</small>' : ''}<img src="${pics[TPIC[k]]}" alt=""><b>${q.name}</b><span>${TRICKS[k]}</span>${q.now ? '<em>Один раз, сразу</em>' : q.max > 1 ? `<i aria-label="Взято ${had} из ${q.max}">${Array.from({ length: q.max }, (_, j) => `<u class="${j < had ? 'on' : j === had ? 'plus' : ''}"></u>`).join('')}</i>` : ''}</button>`; }).join('')}</div>${have ? `<ul class="owned">${have}</ul>` : ''}`, 'slate');
}
function takeTrick(k) {
  if (mode !== 'trick' || performance.now() - dealt < 450 || S.take(g, k)) return; // первые полсекунды клик ещё относится к полю, а не к карточкам
  mode = 'play'; acc = 0; $('panel').hidden = true; cv.focus({ preventScroll: true }); dusk();
}
function profile() {
  const q = saved.sum, r = P.rank(saved.points), hours = Math.floor(q.time / 3600), mins = Math.floor(q.time / 60) % 60;
  const cells = [['Боёв', q.fights], ['Из них побед', q.wins], ['Времени в погребе', hours ? `${hours} ч ${mins} м` : `${mins} мин`], ['Крышек', `${total()} из ${CFG.levels.length * 3}`], ['Врагов побито', q.killed], ['Из них засолено', q.salted], ['Банок закатано', q.raised], ['Банок вскрыто', q.opened], ['Лучшая серия засола', q.series], ['Ночей в долгой зиме', q.nights], ['Заказов выполнено', saved.orders.done], ['Дней вызова подряд', saved.day.most]];
  show(`<div class="cloth"></div><h2>Профиль</h2><button class="medalLink" id="medals">${saved.stamp ? `<img src="${pics[P.stamps[saved.stamp][2]]}" alt="">${P.stamps[saved.stamp][0]}` : `Печати · ${saved.stamps.length} из 8`}</button>
    <div class="me"><img id="face" src="${pics[saved.face]}" alt=""><div><label for="name">Имя</label><input id="name" maxlength="${P.NAME}" placeholder="Как тебя зовут?" autocomplete="off" spellcheck="false" enterkeyhint="done"><p><b>${r.name}</b><span>${num(saved.points)} очков</span></p>${bar(r.part)}<small>${ahead(r)}</small></div></div>
    <div class="faces" role="group" aria-label="Портрет">${P.RANKS.flatMap(rank => rank.faces.map(k => `<button data-face="${k}" class="${saved.points < rank.at ? 'shut' : ''}" aria-pressed="${k === saved.face}" aria-label="${faceName(k)}"><img src="${pics[k]}" alt=""></button>`)).join('')}</div><p class="fine" id="about-face">Портреты открываются вместе со званиями.</p>
    <dl class="five">${cells.map(([name, n]) => `<div><dd>${typeof n === 'number' ? num(n) : n}</dd><dt>${name}</dt></div>`).join('')}</dl>
    <h3>Рекорды по ночам</h3><ol class="tops">${CFG.levels.map((l, i) => `<li class="${saved.best[l.id] ? '' : 'none'}"><button data-level="${i}"><small>${l.endless ? '∞' : i + 1}</small><span>${l.name}</span>${caps(mask(i))}<b>${saved.best[l.id] ? num(saved.best[l.id]) : 'нет'}</b></button></li>`).join('')}</ol>
    <h3>Где хранится профиль</h3><section id="keep">${keep()}</section><p id="kept" class="fine" role="status"></p>
    <section id="move" hidden><h3>Перенос профиля</h3><p>Скопируй код, открой игру на другом устройстве, вставь его в это же поле и нажми «Загрузить». При загрузке ничего не теряется: из двух профилей берутся лучшие результаты.</p>
      <textarea id="code" rows="3" spellcheck="false" autocomplete="off" aria-label="Код профиля"></textarea><div class="pairbtn"><button id="copy">Скопировать</button><button id="paste">Загрузить</button></div><p id="moved" role="status"></p></section>
    <div class="go"><button class="main" id="tomenu">В меню</button><button id="tomove">Перенести</button></div><p class="fine">0.5.1 · Последний рассол${build ? ` · Сборка ${build}` : ''}</p>`);
  $('name').value = saved.name;
}
function takeFace(k) {
  const at = P.RANKS.find(r => r.faces.includes(k));
  if (saved.points < at.at) { SFX.no(); $('about-face').textContent = `${faceName(k)}: откроется за звание «${at.name}», ещё ${num(at.at - saved.points)} очков.`; return; }
  saved.face = k; store(); $('face').src = pics[k]; $('about-face').textContent = faceName(k); for (const b of $('sheet').querySelectorAll('[data-face]')) b.setAttribute('aria-pressed', b.dataset.face === k);
}
function tomove() { const box = $('move'); box.hidden = !box.hidden; if (!box.hidden) { $('code').value = P.pack(saved); $('moved').textContent = ''; box.scrollIntoView({ block: 'nearest' }); $('code').select(); } }
async function copy() {
  const code = $('code'); code.value = P.pack(saved); code.select(); let ok = false;
  try { await navigator.clipboard.writeText(code.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* браузер не дал */ } }
  $('moved').textContent = ok ? 'Код скопирован.' : 'Браузер не дал скопировать сам. Код выделен, скопируй его вручную.';
}
function paste() {
  const other = P.unpack($('code').value, CFG); if (!other) { SFX.no(); $('moved').textContent = 'Это не код профиля. Он начинается с RASSOL1.'; return; }
  other.era = saved.era = Math.max(saved.era, other.era); saved = P.merge(saved, other); store(); profile(); $('about-face').textContent = 'Профиль загружен.'; $('panel').scrollTop = 0;
}
// Очки за бой: из чего сложились, рекорд и насколько подвинули звание
function scored(q) {
  const parts = [['враги', q.foes], ['цепочки', q.volley], ['целые бочки', q.kegs], ['задание', q.task], ['ночи', q.nights]].filter(([, n]) => n).map(([name, n]) => `${name} ${num(n)}`).join(', '), up = q.now.i > q.was.i, open = up ? P.RANKS.slice(q.was.i + 1, q.now.i + 1).flatMap(r => r.faces) : [];
  const record = q.top ? (q.had ? `<strong>Новый рекорд!</strong> Прошлый был ${num(q.had)}.` : g.day ? '' : '<strong>Первый рекорд этой ночи.</strong>') : q.had ? `Рекорд ${g.day ? 'дня' : 'ночи'}: ${num(q.had)}.` : '';
  return `<div class="scored"><p class="sum"><b id="sum">${num(q.sum)}</b> очков</p><p>${parts ? parts[0].toUpperCase() + parts.slice(1) + '. ' : ''}${q.k !== 1 ? `${CFG.modes[g.mode].name}: ×${num(q.k)}. ` : ''}${record}</p>${q.day ? `<p class="streak"><strong>+${num(q.day)}</strong> за вызов дня. Дней подряд: ${saved.day.run}.</p>` : ''}
    ${q.newNotes.length ? `<div class="pair gift">${q.newNotes.map(k => row(pics[k], `Новая заметка: ${(CFG.jars[k] || CFG.foes[k]).name}`, [NOTES[k], `<i class="gold">+${P.ALBUM.pay} очков</i>`])).join('')}</div>` : ''}<ul class="orders" aria-label="Заказы">${q.list.map(o => order(o, true)).join('')}</ul>${q.recipes.length ? `<div class="pair gift prizes">${q.recipes.map(k => prize(k)).join('')}</div>` : ''}
    <div class="rank"><img src="${pics[up ? open[0] : saved.face]}" alt=""><div><b>${up ? `Новое звание: ${q.now.name}` : q.now.name}</b>${bar(up ? 0 : q.was.part)}<small>${ahead(q.now)}${open.length ? `. ${open.length > 1 ? 'Открыты портреты' : 'Открыт портрет'}: ${open.map(faceName).join(', ').toLowerCase()}` : ''}</small></div></div></div>`;
}
// Новый рецепт: когда он поедет в бой, с кем дружит и кого ради него оставить дома
const upcoming = () => (g.day || CFG.levels[g.level].endless ? (i => (i < 0 ? levelOf('long') : i))(CFG.levels.findIndex((l, i) => !mask(i) && !l.endless)) : g.status === 'won' ? nextLevel() : g.level);
const nightName = i => `«${CFG.levels[i].name}»`;
function prize(k, swap) {
  const next = upcoming(), at = Math.max(next, CFG.deck.from), deck = deckFor(at), pair = CFG.pairs.filter(([a, b]) => a === k || b === k).map(([a, b, text]) => `<p><strong>Пара · ${CFG.jars[a === k ? b : a].name}.</strong> ${text}</p>`).join('');
  const when = deck.includes(k) ? `<p class="gold">${at > next ? `Возьмёшь с собой с ночи ${nightName(at)}, раньше новые рецепты не берут.` : `Уже на полке. Следующая ночь: ${nightName(at)}.`}</p>`
    : swap ? `<p>Мест шесть. Кого оставить дома?</p><div class="things swap">${deck.map(q => `<button data-swap="${k}" data-out="${q}" aria-label="Оставить дома: ${CFG.jars[q].name}"><img src="${pics[q]}" alt=""></button>`).join('')}</div><button class="soft" data-keep="${k}">Не менять</button>`
      : `<button class="soft" data-ask="${k}">Взять в ${at > next ? `ночь ${nightName(at)}` : 'следующую ночь'}</button>`;
  return `<div id="prize-${k}"><img src="${pics[k]}" alt=""><span><b>Новый рецепт: ${CFG.jars[k].name}</b><p>${ABOUT[k].up[0]}</p>${pair}${when}</span></div>`;
}
function reprize(k, swap) { $('prize-' + k).outerHTML = prize(k, swap); $('prize-' + k).querySelector('button')?.focus({ preventScroll: true }); }
function swapIn(k, out) {
  const at = Math.max(upcoming(), CFG.deck.from), all = poolFor(at); saved.deck = [...deckFor(at).map(q => (q === out ? k : q)), ...saved.deck.filter(q => !all.includes(q))]; store();
  for (const e of $('sheet').querySelectorAll('[id^=prize-]')) reprize(e.id.slice(6));
}
// Счётчик докручивается, полоска звания доезжает до нового места
function roll(q) {
  for (const u of $('sheet').querySelectorAll('.orders u')) requestAnimationFrame(() => requestAnimationFrame(() => { u.style.width = u.dataset.to; }));
  const el = $('sum'), fill = $('sheet').querySelector('.rank u'), from = performance.now(), to = `${(q.now.part * 100).toFixed(1)}%`; if (calm.matches) { fill.style.width = to; return; }
  const tick = now => { if (!el.isConnected) return; const k = Math.min(1, (now - from) / 900); el.textContent = num(Math.round(q.sum * (1 - (1 - k) ** 3) / 5) * 5); if (k < 1) requestAnimationFrame(tick); else fill.style.width = to; }; requestAnimationFrame(tick);
}
const row = (pic, name, text, look = '') => `<div class="${look}"><img src="${pic}" alt=""><span><b>${name}</b>${text.map(t => `<p>${t}</p>`).join('')}</span></div>`;
// Кладовая целиком: что уже открыто и сколько крышек до остального
function pantry() {
  const n = total();
  show(`<div class="cloth"></div><h2><small>Крышек: ${n} из ${CFG.levels.length * 3}</small>Кладовая</h2><p>Вещи открываются за собранные крышки, сами крышки не тратятся. Перед каждой ночью выбираешь две.</p>
    <div class="pair">${Object.entries(CFG.shelf.things).map(([k, q]) => row(pics[k], q.name, [THINGS[k], ...(n < q.at ? [`<i class="gold">Ещё крышек: ${q.at - n}</i>`] : [])], n < q.at ? 'shut' : '')).join('')}</div><div class="go"><button class="main" id="tomenu">В меню</button></div>`);
}
// Полка перед сценой: выбранные вещи, закрытые и те, что тут не пригодятся
function shelf() {
  const kit = kitFor(g.level), n = total(), all = Object.entries(CFG.shelf.things); if (n < all[0][1].at) return '';
  return `<b>Возьми из кладовой две вещи</b><div class="things">${all.map(([k, q]) => `<button data-thing="${k}" class="${n < q.at ? 'shut' : S.useful(g.level, k) ? '' : 'idle'}" aria-pressed="${kit.includes(k)}" aria-label="${q.name}"><img src="${pics[k]}" alt="">${n < q.at ? `<small>${q.at - n}</small>` : ''}</button>`).join('')}</div><p id="thing">${thingText(kit)}</p>`;
}
function thingText(kit, k) {
  const q = CFG.shelf.things[k], n = total(); if (!k) return kit.length ? 'В бой: ' + kit.map(k => `<strong>${CFG.shelf.things[k].name}</strong>. ${THINGS[k]}`).join(' ') : 'Пока ничего не взято.';
  return `<strong>${q.name}</strong>. ${THINGS[k]}${n < q.at ? ` Ещё крышек: ${q.at - n}.` : S.useful(g.level, k) ? '' : ' Этой ночью не пригодится.'}`;
}
function takeThing(k) {
  const kit = kitFor(g.level), free = opened(k) && S.useful(g.level, k);
  if (free) { saved.kit = [...saved.kit.filter(q => !S.useful(g.level, q)), ...(kit.includes(k) ? kit.filter(q => q !== k) : [...kit, k].slice(-CFG.shelf.slots))]; store(); deal(g.level, g.seed, g.deck); for (const b of $('shelf').querySelectorAll('button')) b.setAttribute('aria-pressed', g.kit.includes(b.dataset.thing)); } else SFX.no();
  $('thing').innerHTML = thingText(g.kit, k);
}
// Набор банок на бой. Прошлый выбор помнится, а пустые места добираются сами
const poolFor = level => S.pool(level, P.known(saved, CFG));
function deckFor(level) { const all = poolFor(level); if (all.length <= CFG.deck.slots) return all; const mine = [...saved.deck.filter(k => all.includes(k)), ...all.filter(k => !saved.deck.includes(k))].slice(0, CFG.deck.slots); return all.filter(k => mine.includes(k)); }
// Во второй ночи бабушка одалживает грузди, пока ночь не пройдена и свой рецепт не открыт
const TASTE = 'mush', loanFor = level => (CFG.levels[level].id === 'open' && !(mask(level) & 1) && !P.known(saved, CFG).includes(TASTE) ? TASTE : '');
const deal = (level, seed = Math.floor(Math.random() * 1e9), deck = deckFor(level)) => { g = S.create({ seed, level, kit: kitFor(level), deck, home: saved.home, mode: opts.mode, loan: loanFor(level) }); };
// Сложность выбирается перед боем и помнится
const modes = () => `<div class="modes" role="group" aria-label="Сложность">${Object.entries(CFG.modes).map(([k, q]) => `<button data-mode="${k}" aria-pressed="${g.mode === k}">${q.name}</button>`).join('')}</div><p>${MODES[g.mode]}</p>`;
function takeMode(k) { opts.mode = k; apply(); deal(g.level, g.seed, g.deck); $('mode').innerHTML = modes(); $('mode').querySelector(`[data-mode=${k}]`).focus({ preventScroll: true }); }
// Полка с банками показывается, когда есть новые рецепты: лишние остаются дома
function rack() {
  const all = poolFor(g.level); if (all.length === CFG.levels[g.level].jars.length) return '';
  return `<b>${all.length > CFG.deck.slots ? `Возьми с собой ${CFG.deck.slots} банок из ${all.length}` : 'С собой берёшь'}</b><div class="things rack">${all.map(k => `<button data-jar="${k}" aria-pressed="${g.deck.includes(k)}" aria-label="${CFG.jars[k].name}"><img src="${pics[k]}" alt=""></button>`).join('')}</div><p id="jartext">${rackText()}</p>`;
}
// Кому из врагов сцены в этом наборе нечем ответить
function rackText(k) {
  const mix = Object.keys(CFG.levels[g.level].mix), bare = [...new Set(mix.map(f => CFG.foes[f].weak).filter(w => w && !g.deck.includes(w) && CFG.levels[g.level].jars.includes(w)))].map(w => `«${CFG.jars[w].name}»: ${mix.filter(f => CFG.foes[f].weak === w).map(f => CFG.foes[f].name.toLowerCase()).join(', ')}`);
  const pairs = CFG.pairs.filter(([a,b]) => k ? a === k || b === k : g.deck.includes(a) && g.deck.includes(b));
  const advice = pairs.map(([a,b,desc]) => k ? `Сосед — ${CFG.jars[a === k ? b : a].name}. ${desc}` : `${CFG.jars[a].name} + ${CFG.jars[b].name}`).join(k ? ' ' : ', ');
  return (k ? `<strong>${CFG.jars[k].name}</strong>. ${ABOUT[k].up[0]} ` : '') + (advice ? k ? `${advice} ` : `<strong>Пары</strong> · ${advice}. ` : '') + (g.deck.length < CFG.deck.slots && poolFor(g.level).length > g.deck.length ? `Свободных мест: ${Math.min(CFG.deck.slots, poolFor(g.level).length) - g.deck.length}. ` : '') + (bare.length ? `<i class="red">Дома осталось то, что нужно против гостей. ${bare.join('; ')}.</i>` : k ? '' : 'Нажми на банку, чтобы убрать её или взять.');
}
function takeJar(k) {
  const on = g.deck.includes(k), deck = on ? g.deck.filter(q => q !== k) : poolFor(g.level).filter(q => q === k || g.deck.includes(q));
  if (!deck.length || deck.length > CFG.deck.slots) { SFX.no(); $('jartext').textContent = deck.length ? 'Мест больше нет. Сначала убери какую-нибудь банку.' : 'Совсем без банок не пустим.'; return; }
  saved.deck = [...deck, ...saved.deck.filter(q => !poolFor(g.level).includes(q))]; store(); deal(g.level, g.seed, deck); cards(); choose(g.deck[0]);
  for (const b of $('rack').querySelectorAll('button')) b.setAttribute('aria-pressed', g.deck.includes(b.dataset.jar)); $('jartext').innerHTML = rackText(k);
}
let came = -1; // какую ночь открывали последней: меню вернётся на ту же полку
function brief(level) {
  came = level;  deal(level); view.reset(); cards(); const lv = CFG.levels[level]; choose(lv.fresh || 'cuke'); mode = 'brief'; hover = null;
  // новая банка показана сразу на всех уровнях: видно, ради чего её растить
  const k = lv.fresh, top = S.topOf(g), jar = k && `<section><b>${CFG.jars[k].name}</b><div class="tree">${ABOUT[k].up.slice(0, top).map((text, i) => `<figure><img src="${view.portrait(k, 192, 'idle', i + 1)}" alt=""><figcaption><strong>${i ? `Закатать за ${CFG.jars[k].up[i - 1].cost}` : `Стоит ${CFG.jars[k].cost}`}</strong>${text}</figcaption></figure>`).join('')}</div><p><strong>Вскрыть:</strong> ${ABOUT[k].open}${lv.id === 'cab' ? ' <strong>Новое:</strong> теперь банки закатываются дважды, до короны.' : ''}</p></section>`;
  const news = { // что нового, кроме банки и врага
    first: [row(pics.cuke2, 'Кольцо под банкой', ['<i class="blue">Синее</i>: дозревает. <i class="gold">Жёлтое</i>: готова, нажми на банку. Закатай её: станет сильнее, а хлопок крышкой отбросит врагов рядом. Или вскрой и облей врагов рассолом.'])],
    open: [row(pics.salt, 'Засол', ['Вскрытая банка оставляет на полу лужу рассола. Враги в ней вязнут, а кто в ней погиб, отдаёт соль и приносит вдвое больше очков. Засоли нескольких подряд, и множитель дорастёт до ×5.', 'Молодую банку вскрывать в убыток, прокачанную с прибылью.']),
      row(pics.mold, 'Плесень', ['Вырастает там, где упал враг, и заражает банки рядом. <i class="red">Таймер на банке</i> покажет, через сколько секунд она лопнет. Рассол смывает плесень и не даёт ей расти.'])],
    dark: [row(pics.lantern, 'Фонарь', [LAMP, 'Банки бьют только по тем, кого видно. Без фонаря светло лишь у печи да у самой двери, а в темноте блестят одни глаза.', ...(matchMedia('(hover:hover)').matches ? ['Мышью фонарь можно просто утащить, а правая кнопка вешает его в пустую клетку.'] : [])])],
    den: [row(pics.lantern, 'Что ещё светит', ['Сбитень и свежая лужа рассола освещают клетки вокруг, а полено в печи освещает весь погреб. Хрен бьёт на ощупь, ему свет не нужен.', 'Сквозняк задувает фонарь, если пролетит прямо под ним. Метель тоже.'])],
    boss: [row(pics.lantern, 'Свет погаснет', ['Йети рявкнет так, что останется один фонарь. Держи его там, где твои лучшие стрелки.'])],
    long: [row(pics.lantern, 'Сколько ночей продержишься?', ['После каждой ночи выбираешь одну бабушкину хитрость из трёх. Собери из них такой погреб, который переживёт всё остальное.', 'Каждая третья ночь тёмная, каждая четвёртая с метелью, каждую пятую приходит хозяин зимы.', 'После пятой ночи враги крепчают. Крышки дают за пять, десять и пятнадцать ночей.'])],
    stove: [row(pics.log, 'Печь', ['Подкинь полено: нажми на печь или на дрова наверху. Лёд растает, метель уйдёт, банки будут зреть втрое быстрее, а ледяным врагам поплохеет.', 'Дрова приносят враги со светящейся ношей. Больше трёх поленьев у печи не помещается.'])],
    cat: [row(pics['cat.ready'], 'Кот', [CAT])],
    snow: [row(pics.cuke2, 'Рыжее кольцо', ['Замигало вокруг банки, значит, её рассол достанет снеговика. Вскрывай, пока он её не раздавил.'])],
    storm: [row(pics.ice, 'Метель', ['Банки в правой половине замерзают и не работают. Спасают печь и сбитень.'])],
    yard: [row(pics.brazier, 'Жаровня', [COALS]), row(pics.drift, 'Сугробы и мороз', ['В сугроб банку не поставишь. Он тает от жаровни, сбитня, рассола и жара печи.', 'Под открытым небом банки зреют чуть медленнее, а метель морозит всё, кроме двух левых мест.'])],
    wind: [row(pics.cock, 'Ветер', ['Перед порывом по земле побегут стрелки. Далёкие дольки снесёт на соседний ряд, а с крайнего они улетят за забор.', 'Вблизи дольки летят прямо. Хрену, укропу и рассолу ветер не помеха.'])],
    purga: [row(pics.ice, 'Четыре метели за ночь', ['Каждая наметает новые сугробы. Береги поленья и держи стрелков поближе к жаровне и сбитню.'])],
    coals: [row(pics.brazier, 'Светят только угли', ['Банки бьют только по тем, кого видно. Светло у печи, у калитки, вокруг жаровни, сбитня и свежей лужи рассола.', 'Жаровню не задует ни метель, ни сквозняк. Враги рядом с ней щурятся и идут вдвое медленнее.'])],
  }[lv.id] || [];
  const foe = lv.foe || (level === 0 && 'spore'), bad = foe && row(pics[foe], CFG.foes[foe].name, [FOES[foe]]);
  const goals = `<ul class="goals">${(lv.endless ? lv.goals.map(n => `Продержись ${n} ночей`) : [...GOALS, lv.task.text]).map((text, i) => `<li class="${mask(level) >> i & 1 ? 'on' : ''}"><u></u>${text}</li>`).join('')}</ul>`;
  show(`<div class="cloth"></div><h2><small>${lv.endless ? 'Зима без конца' : nightOf(level)}${saved.best[lv.id] ? `, рекорд ${num(saved.best[lv.id])}` : ''}</small>${lv.name}</h2><div class="pair">${[jar, ...news, bad, g.loan && row(pics[g.loan], `${CFG.jars[g.loan].name} на пробу`, [`Бабушка одолжила на одну ночь. ${ABOUT[g.loan].up[0]} Закатай пораньше, и соли хватит на лишний огурец.`])].filter(Boolean).join('')}</div>${goals}${lv.endless ? '' : `<section id="mode">${modes()}</section>`}<section id="rack" class="shelf">${rack()}</section><section id="shelf" class="shelf">${shelf()}</section>${warning()}<div class="go"><button class="main" id="start">${lv.yard ? 'Во двор!' : 'В погреб!'}</button><button id="tomenu">В меню</button></div>`);
}
function start() {
  wake(); if (!g.trial) drop(); pressed = hotTill = 0;
  SFX.lid(); mode = 'play'; acc = 0; lull = brew = null; hinted.opening = hinted.brew = 0; rung = new Set(); view.intro(); $('panel').hidden = true; $('pause').setAttribute('aria-pressed', false); cv.focus({ preventScroll: true });
  scene(2900);
  if (g.puzzle) return tip('Нажми на банку, посмотри, кого она достанет, и реши, вскрывать или подождать.', 5500);
  if (g.trial) tip('Начни с помидоров и лука в третьем ряду.', 4600);
  if (g.level === 0 && !g.day) tip('Выбери клетку слева и поставь огурец. Враги придут справа.', 5000);
  if (g.cat && !g.day && CFG.levels[g.level].id === 'cat') tip('Кот ещё спит на печи. Подкинь полено, и он выспится втрое быстрее.', 6000);
  if (g.lamp && !hinted.carry) tip(S.outside(g) ? 'Выбери карточку с жаровней, а потом клетку: она переедет туда и растопит сугробы вокруг.' : 'Выбери карточку с фонарём, а потом клетку: он переедет туда.', 6000);
}
const nextLevel = () => g.level === levelOf('boss') ? YARD : g.level === levelOf('kara') ? levelOf('long') : g.level + 1;
function nextButton() {
  const l = CFG.levels[nextLevel()];
  const lead = {open:'Вскрой банку у толпы', dark:'Зажги фонарь', stove:'Разожги печь', cat:'Выпусти кота', yard:'Согрей грядки', long:'Сколько ночей продержишься?'};
  const text = lead[l.id] || (l.fresh ? 'Новая банка · ' + CFG.jars[l.fresh].name : l.foe ? 'В гостях · ' + CFG.foes[l.foe].name : l.name);
  return `<button class="main" id="next"><img src="${pics[l.fresh || ART[l.id]]}" alt=""><span>${l.id === 'yard' ? 'Во двор!' : l.endless ? l.name : 'Следующая ночь'}<small>${text}</small></span></button>`;
}
function finish() {
  if (g.status === 'play' || mode !== 'play') return; mode = 'over'; if (g.puzzle) return solved();
  if (g.trial) {
    show(`<div class="cloth"></div><h2><small>Пробная ночь</small>${g.status === 'won' ? 'Отбились!' : 'Погреб не удержали'}</h2>
      <p>${g.stats.volley >= 3 ? 'Три банки подряд! Бабушка одобряет.' : 'В следующий раз дай трём банкам созреть и вскрой их одну за другой.'}</p>
      ${facts()}<p>Выполняй заказы, чтобы взять новинки в обычный бой. Помидоры откроются за 3 заказа, чеснок за 6, лук за 10.</p>
      <div class="go"><button id="taste">Повторить пробу</button><button class="main" id="tomenu">В меню</button></div>`);
    return;
  }
  drop();
  const lv = CFG.levels[g.level]; if (lv.endless) return tally();
  const won = g.status === 'won', last = lv.id === 'boss' || lv.id === 'kara', got = S.lids(g), had = total(), q = P.add(saved, g, S); store();
  show(`<div class="cloth"></div><h2><small>${g.day ? 'Вызов дня' : nightOf(g.level)}. ${lv.name} · ${CFG.modes[g.mode || 'norm'].name}</small>${won ? (last && !g.day ? lv.yard ? 'Карачун отступил!' : 'Отбились! Зима отступила' : `Отбились${saved.name ? ', ' + esc(saved.name) : ''}!`) : lv.yard ? 'Двор не удержали' : 'Погреб не удержали'}</h2>${won || g.lastLeak ? '' : '<p>Все бочки разбиты. Закатывай стрелков пораньше, а банку, которую вот-вот сгрызут, вскрывай прямо под носом у врага.</p>'}
    ${won ? `<ul class="goals big">${['Ночь позади', `Бочек уцелело: ${g.barrel}\u00a0из\u00a0${CFG.barrel}`, lv.task.text + ' · ' + progressText()].map((text, i) => `<li class="${got[i] ? 'on' : ''}" style="--n:${i}"><u></u>${text}</li>`).join('')}</ul>` : ''}
    ${report(q)}${scored(q)}${facts()}${g.loan && CFG.jars[g.loan].after > saved.orders.done ? `<p class="fine">${CFG.jars[g.loan].name} вернулись к бабушке. До своего рецепта ещё заказов: ${CFG.jars[g.loan].after - saved.orders.done}.</p>` : ''}${won && !g.day && lv.id === 'stove' && unsolved() >= 0 ? `<div class="bonus"><img src="${pics.adj}" alt=""><p><strong>Мини-игра «Последний рассол».</strong> Две волны, зрелые банки и всего три вскрытия.</p><button class="soft" id="riddle">Сыграть</button></div>` : ''}${gift(had)}
    <div class="go">${won && !g.day ? nextButton() : ''}<button ${won && !g.day ? '' : 'class="main"'} id="again">${g.day ? 'Ещё раз' : 'Новый расклад'}</button>${g.day ? '' : '<button id="retry">Тот же расклад</button>'}${mend()}<button id="tomenu">В меню</button></div>`); roll(q);
}
function facts() { const s = g.stats; return `<dl>${[['Врагов побито', s.killed], ['Из них засолено', s.salted], ['Лучшая серия засола', s.series], ['Цепочка вскрытий', s.volley || 0], ['Закатано и вскрыто', `${s.raised} / ${s.opened}`]].map(r => `<div><dd>${r[1]}</dd><dt>${r[0]}</dt></div>`).join('')}</dl>`; }
// Что открылось в кладовой с тех пор, как крышек было had
function gift(had) {
  const n = total(), all = Object.entries(CFG.shelf.things), fresh = all.filter(([, q]) => q.at > had && q.at <= n), next = all.find(([, q]) => q.at > n);
  return fresh.length ? `<div class="pair gift">${fresh.map(([k, q]) => row(pics[k], `Новое в кладовой: ${q.name}`, [THINGS[k]])).join('')}</div>` : next && n > had ? `<p class="fine">До новой вещи в кладовой ещё крышек: ${next[1].at - n}</p>` : '';
}
// Долгая зима: считаются ночи, которые продержался до конца
function tally() {
  const lv = CFG.levels[g.level], n = g.night - 1, best = saved.sum.nights, had = total(), q = P.add(saved, g, S); store();
  const word = n % 10 === 1 && n % 100 !== 11 ? 'ночь' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'ночи' : 'ночей';
  show(`<div class="cloth"></div><h2><small>${lv.name}</small>${n} ${word}</h2><p>${n > best ? (best ? `Дольше, чем раньше: было ${best}.` : 'Первая зимовка. Теперь есть что бить.') : `Дольше всего ты держался ${best}.`}</p>
    <ul class="goals big">${lv.goals.map((q, i) => `<li class="${n >= q ? 'on' : ''}" style="--n:${i}"><u></u>Ночей: ${q}</li>`).join('')}</ul>${report(q)}${scored(q)}${facts()}${owned() ? `<ul class="owned">${owned()}</ul>` : ''}${gift(had)}
    <div class="go"><button class="main" id="again">${g.day ? 'Ещё раз' : 'Новый расклад'}</button>${g.day ? '' : '<button id="retry">Тот же расклад</button>'}${mend()}<button id="tomenu">В меню</button></div>`); roll(q);
}
function pause(on = mode === 'play') {
  if ((mode !== 'play' && mode !== 'pause') || g.status !== 'play') return; back = null;
  mode = on ? 'pause' : 'play'; $('pause').setAttribute('aria-pressed', on); $('panel').hidden = !on;
  if (on) show(`<div class="cloth"></div><h2>Передышка</h2><p>Все замерли, печка греет, банки дозреют потом.</p>${taskLine()}${g.puzzle ? '<div class="pairbtn"><button id="replay">Сначала</button></div>' : ''}${owned() ? `<ul class="owned">${owned()}</ul>` : ''}<div class="go"><button class="main" id="resume">Продолжить</button><button id="album">Альбом</button><button id="settings">Настройки</button><button id="tomenu">В меню</button></div>`);
}

// ---------- альбом ----------
const BOOK = '<svg viewBox="0 0 22 22" aria-hidden="true"><path fill-rule="evenodd" d="M3 3.500C3 2.700 3.700 2 4.500 2H17a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4.500C3.700 20 3 19.300 3 18.500zM6 5v12h2V5zM10.500 6h5.500v3.500h-5.500z"/></svg>';
const knownTo = k => (CFG.jars[k] ? poolFor(CFG.levels.length - 1).includes(k) : P.met(saved, k, CFG)), notedAll = () => [...Object.keys(CFG.foes), ...Object.keys(CFG.jars)].filter(k => P.noted(saved, k, CFG)).length;

// ---------- ремонт погреба ----------
const HAMMER = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M2 5.500h9.500L14 3h2.500v7H14l-2.500-1.500H9.500V20h-4V8.500H2z"/></svg>';
const WORKS = { // картинка и что даёт каждая ступень
  salt: ['salt', n => `+${n * CFG.home.salt.add} соли в начале боя`], edge: ['horse', n => `банки бьют на ${pc('edge', n)} сильнее`], warm: ['honey', n => `банки зреют на ${pc('warm', n)} быстрее`], glass: ['cab', n => `здоровья у банок на ${pc('glass', n)} больше`],
  brine: ['adj', n => `вскрытие бьёт на ${pc('brine', n)} сильнее`], drip: ['ladle', n => `соль капает на ${Math.round(n * CFG.home.drip.add / CFG.drip * 100)}% быстрее`], stove: ['log', n => `жар в печи дольше на ${num(Math.round(n * CFG.home.stove.add * 10) / 10)} с`], cat: ['cat.nap', n => `кот спит на ${pc('cat', n)} меньше`],
  hoop: ['keg', () => 'раз за бой спасает бочку от первого, кто до неё дошёл'],
};
const pc = (k, n) => `${Math.round(n * CFG.home[k].add * 100)}%`, afford = () => Object.keys(CFG.home).some(k => { const n = P.price(saved, k, CFG); return n && n <= P.purse(saved, CFG); });
const mend = () => (afford() ? '<button id="works">Ремонт</button>' : ''); // в итогах боя: есть на что
const upper = t => t[0].toUpperCase() + t.slice(1);
function works() {
  const purse = P.purse(saved, CFG), done = P.paid(saved, CFG);
  show(`<div class="cloth"></div><h2>Ремонт погреба</h2><p>Действует каждую ночь, кроме вызова дня: там все в равных условиях. Звание от трат не падает.</p><p class="purse"><b>${num(purse)}</b> свободных очков</p>
    <div class="works">${Object.entries(CFG.home).map(([k, q]) => { const n = saved.home[k] || 0, cost = P.price(saved, k, CFG), [pic, text] = WORKS[k];
      return `<button data-build="${k}" class="${!cost ? 'full' : cost > purse ? 'poor' : ''}" aria-label="${q.name}, ступень ${n} из ${q.price.length}${cost ? `, следующая стоит ${num(cost)}` : ''}"><img src="${pics[pic]}" alt=""><span><b>${q.name}</b><i>${q.price.map((_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i><small>${n ? `Сейчас: ${text(n)}.` : ''}${n && cost ? `<br>Дальше: ${text(n + 1)}.` : cost ? upper(text(1)) + '.' : ''}</small></span><em>${cost ? num(cost) : 'Готово'}</em></button>`; }).join('')}</div>
    <p id="worked" class="fine" role="status"></p><div class="go"><button class="main" id="tomenu">В меню</button>${done ? '<button id="unbuild">Разобрать всё</button>' : ''}</div>`);
}
const again = text => { const y = $('panel').scrollTop; works(); $('panel').scrollTop = y; $('worked').textContent = text; };
function construct(k) {
  if (P.build(saved, k, CFG)) { SFX.raise({ lv: 2 }); store(); again(`${CFG.home[k].name}: сделано.`); $('sheet').querySelector(`[data-build=${k}]`).focus({ preventScroll: true }); return; }
  SFX.no(); const cost = P.price(saved, k, CFG); $('worked').textContent = cost ? `${CFG.home[k].name}: не хватает ${num(cost - P.purse(saved, CFG))} очков.` : `${CFG.home[k].name}: лучше уже не сделать.`;
}
function unbuild() { const n = P.paid(saved, CFG); P.unbuild(saved); store(); again(`Разобрано. Вернулось очков: ${num(n)}.`); }

// ---------- незаконченный бой ----------
// Бой пишется в браузер каждые пару секунд, поэтому обновление страницы его не убивает. left: игрок ушёл в меню сам
const FIGHT = 'rassol-fight'; let kept = 0;
function hold(left = false) {
  if (g.trial || g.tableau || g.status !== 'play' || !['play', 'pause', 'trick'].includes(mode)) return;
  try { localStorage.setItem(FIGHT, JSON.stringify({ g: { ...g, events: [] }, hinted, rung: [...rung], left })); } catch { /* без сохранений */ }
}
const drop = () => { try { localStorage.removeItem(FIGHT); } catch { /* без сохранений */ } };
function halted() { try { const q = JSON.parse(localStorage.getItem(FIGHT)); return q?.g?.v === S.VERSION && q.g.status === 'play' && CFG.levels[q.g.level] && Array.isArray(q.g.jars) ? q : null; } catch { return null; } }
const place = q => (q.day ? 'Вызов дня' : CFG.levels[q.level].name) + (q.night ? `, ночь ${q.night}` : '');
function goon(q = halted()) { if (!q) return menu(); g = S.restore(q.g); hinted = q.hinted || {}; lull = brew = null; rung = new Set(q.rung || []); view.reset(); cards(); choose(g.deck[0]); mode = 'play'; pause(true); }
const leave = () => { hold(true); menu(); };
const warning = () => { const q = halted(); return q ? `<p class="fine">Незаконченный бой пропадёт: ${place(q.g)}.</p>` : ''; };

// ---------- настройки ----------
const GEAR = '<svg viewBox="0 0 22 22" aria-hidden="true"><path fill-rule="evenodd" d="M9.2 4.3L9.4 1.4L12.6 1.4L12.8 4.3L14.4 5.0L16.6 3.1L18.9 5.4L17.0 7.6L17.7 9.2L20.6 9.4L20.6 12.6L17.7 12.8L17.0 14.4L18.9 16.6L16.6 18.9L14.4 17.0L12.8 17.7L12.6 20.6L9.4 20.6L9.2 17.7L7.6 17.0L5.4 18.9L3.1 16.6L5.0 14.4L4.3 12.8L1.4 12.6L1.4 9.4L4.3 9.2L5.0 7.6L3.1 5.4L5.4 3.1L7.6 5.0zM11 7.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/></svg>';
let back = null; // откуда открыли настройки: menu, pause или play
const flip = (k, name, text, on) => `<label class="opt"><span>${name}<small>${text}</small></span><input type="checkbox" role="switch" data-opt="${k}"${on ? ' checked' : ''}></label>`;
const pickOne = (k, name, text, list) => `<div class="opt${list.length > 2 ? ' wide' : ''}" role="radiogroup" aria-label="${name}"><span>${name}<small>${text}</small></span><span class="seg">${list.map(([v, t]) => `<label><input type="radio" name="${k}" data-opt="${k}" value="${v}"${String(opts[k]) === String(v) ? ' checked' : ''}><b>${t}</b></label>`).join('')}</span></div>`;
const slide = (attr, name, v, min, max) => `<label class="opt">${name}<input type="range" min="${min}" max="${max}" step="5" value="${Math.round(v * 100)}" ${attr}><output>${percent(v)}</output></label>`;
const percent = v => `${Math.round(v * 100)}%`, bright = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v * 100));
const HOTKEYS = [['1–9', 'выбрать рецепт'], ['Стрелки, Enter', 'клетка и банка на ней'], ['E', 'закатать банку'], ['Q', 'вскрыть банку'], ['F', 'полено в печь'], ['L', 'фонарь'], ['C', 'кот'], ['M', 'звук'], ['P, Esc', 'пауза']];
function settings() {
  if (mode === 'play') { pause(true); back = 'play'; } else if (mode === 'menu' || mode === 'pause') back = back === 'play' ? 'play' : mode; else return;
  show(`<div class="cloth"></div><h2>Настройки</h2><div class="opts">
    <section><h3>Звук</h3>${flip('sound', 'Включён', 'Музыка и эффекты сразу', !mute)}${slide('data-loud="music"', 'Музыка', loud.music, 0, 100)}${slide('data-loud="sfx"', 'Эффекты', loud.sfx, 0, 100)}</section>
    <section><h3>Картинка</h3>${slide('data-opt="bright"', 'Яркость', opts.bright, -100, 100).replace(/<output>.*?<\/output>/, `<output>${bright(opts.bright)}</output>`)}${pickOne('quality', 'Качество', 'Тормозит? Ставь «Экономное»', [['low', 'Экономное'], ['auto', 'Авто'], ['high', 'Высокое']])}${flip('motion', 'Тряска и мерцание', 'Удары, пламя, приближения', !calm.matches)}${document.fullscreenEnabled ? flip('full', 'Весь экран', 'Выйти можно и по Esc', !!document.fullscreenElement) : ''}</section>
    <section><h3>Игра</h3>${pickOne('bars', 'Полоски здоровья', 'У банок и врагов', [['hurt', 'При уроне'], ['all', 'Всегда'], ['nums', 'С числами']])}${pickOne('speed', 'Скорость боя', 'Запомнится на все ночи', [[1, '×1'], [2, '×2']])}${flip('hints', 'Подсказки', 'Советы при первой встрече', opts.hints)}${flip('leave', 'Пауза при уходе', 'Когда переключаешь вкладку', opts.leave)}</section>
    <section class="hot"><h3>Клавиши</h3><dl>${HOTKEYS.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl></section>
    ${back === 'menu' ? `<section><h3>Профиль</h3><div class="pairbtn"><button id="safe">Где он хранится</button></div><div id="wipe">${wiper()}</div></section>` : ''}</div>
    <div class="go"><button class="main" id="done">${back === 'play' ? 'В бой' : 'Готово'}</button><button id="reset">Сбросить</button></div>`);
}
function done() { const to = back; back = null; if (to === 'play') pause(false); else if (to === 'pause') pause(true); else menu(); }
function reset() { Object.assign(opts, DEFAULTS); Object.assign(loud, VOLUME); mute = false; level(); apply(); const y = $('panel').scrollTop; settings(); $('panel').scrollTop = y; }
function tuned(e) {
  const k = e.dataset.opt; if (!k) return;
  if (k === 'sound') { mute = !e.checked; return level(); }
  if (k === 'full') { (e.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { e.checked = !!document.fullscreenElement; }); return; }
  opts[k] = k === 'bright' ? e.value / 100 : k === 'speed' ? +e.value : k === 'quality' || k === 'bars' ? e.value : e.checked;
  if (k === 'bright') e.nextElementSibling.textContent = bright(opts.bright); apply();
}
document.addEventListener('fullscreenchange', () => { const e = $('sheet').querySelector('[data-opt=full]'); if (e) e.checked = !!document.fullscreenElement; });
// Начать с нуля: прежний профиль остаётся в браузере, его можно вернуть
const former = () => { try { return P.unpack(localStorage.getItem('rassol-before') || '', CFG); } catch { return null; } };
function wiper(sure) {
  if (sure) return `<p>Сотрутся очки, крышки, вещи, рецепты и рекорды. Имя останется.</p><div class="pairbtn"><button id="wipeout" class="bad">Стереть</button><button id="nowipe">Не надо</button></div>`;
  const old = former(); return `<div class="pairbtn"><button id="wipeask">Начать с нуля</button>${old ? `<button id="unwipe">Вернуть прежний</button>` : ''}</div>${old ? `<p>Прежний профиль: очков ${num(old.points)}.</p>` : ''}`;
}
const wiping = sure => { $('wipe').innerHTML = wiper(sure); $('wipe').scrollIntoView({ block: 'nearest' }); };
function wipeout() {
  try { localStorage.setItem('rassol-before', P.pack(saved)); } catch { /* без сохранений */ }
  saved = P.clean({ v: 3, era: saved.era + 1, name: saved.name }, CFG); drop(); store(); save.flush(); wiping();
}
function unwipe() { const old = former(); if (!old) return; old.era = saved.era; saved = P.merge(saved, old); store(); save.flush(); try { localStorage.removeItem('rassol-before'); } catch { /* без сохранений */ } wiping(); }

$('sheet').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ($('book')) return bookClick(b);
  if (b.id === 'taste') return taste();
  if (b.id === 'riddle') return riddle(g.puzzle?.i); if (b.id === 'replay') return replay(); if (b.dataset.riddle) return riddle(+b.dataset.riddle);
  if (b.id === 'album') return book();
  if (b.id === 'medals') return book('stamps', saved.stamp);
  if (b.id === 'retry') return retry();
  if (b.dataset.level) brief(+b.dataset.level); else if (b.dataset.wing) wing(b.dataset.wing); else if (b.dataset.mode) takeMode(b.dataset.mode); else if (b.dataset.ask) reprize(b.dataset.ask, true); else if (b.dataset.keep) reprize(b.dataset.keep); else if (b.dataset.swap) swapIn(b.dataset.swap, b.dataset.out); else if (b.dataset.build) construct(b.dataset.build); else if (b.dataset.thing) takeThing(b.dataset.thing); else if (b.dataset.jar) takeJar(b.dataset.jar); else if (b.dataset.face) takeFace(b.dataset.face); else if (b.dataset.trick) takeTrick(b.dataset.trick); else ({ settings, done, reset, wipeask: () => wiping(true), nowipe: () => wiping(), wipeout, unwipe, start, pantry, profile, orders, daily, tomove, copy, paste, resume: () => pause(false), safe, fileup, filenew: () => toFile(save.create), fileopen: () => toFile(save.open), fileallow: () => toFile(save.allow), filedown: () => save.download(), tomenu: leave, goon: () => goon(), works, unbuild, next: () => brief(nextLevel()), again: () => { if (g.day) daily(); else brief(g.level); start(); } })[b.id]?.();
});
for (const type of ['pointerover', 'focusin']) $('sheet').addEventListener(type, e => { const k = e.target.closest('button')?.dataset.thing; if (k && (type === 'focusin' || e.pointerType === 'mouse')) $('thing').innerHTML = thingText(g.kit, k); const j = e.target.closest('button')?.dataset.jar; if (j && (type === 'focusin' || e.pointerType === 'mouse')) $('jartext').innerHTML = rackText(j); });
$('sheet').addEventListener('input', e => { if (e.target.id === 'name') { saved.name = P.tidy(e.target.value); store(); } });
$('pause').onclick = () => pause();
$('speed').onclick = () => { opts.speed = opts.speed === 1 ? 2 : 1; apply(); };
$('gear').onclick = () => (back ? done() : settings());
$('sound').onclick = hush; $('sound').setAttribute('aria-pressed', !mute);
for (const type of ['pointerup', 'keydown']) document.addEventListener(type, wake, true);
$('sheet').addEventListener('input', e => { const k = e.target.dataset.loud; if (k) { loud[k] = e.target.value / 100; mute = false; level(); e.target.nextElementSibling.textContent = percent(loud[k]); } else tuned(e.target); });
$('sheet').addEventListener('change', e => { if (e.target.dataset.loud === 'sfx') SFX.place(); });
const at = e => { const b = cv.getBoundingClientRect(); return view?.cell(e.clientX - b.left, e.clientY - b.top, (r, c) => c >= LEFT && c < COLS && g?.jars[S.idx(r, c)]); };
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || dragging) { hover = at(e); keys = false; } });
cv.addEventListener('pointerleave', () => { if (!keys) hover = null; });
cv.addEventListener('pointerdown', e => {
  uncut(); const p = at(e), b = cv.getBoundingClientRect();
  if (e.button === 0 && mode === 'play' && g.lamp && pick !== 'lamp' && !(p && g.jars[S.idx(p.r, p.c)]) && view.lantern(e.clientX - b.left, e.clientY - b.top)) { dragging = { x: e.clientX, y: e.clientY }; choose('lamp'); cv.setPointerCapture?.(e.pointerId); return; }
  if (e.button === 2 && g.lamp && mode === 'play' && p && !g.jars[S.idx(p.r, p.c)]) { dismiss(); return hangLamp(p.r, p.c); }
  if (!p) { dismiss(); if (e.button !== 0) return; if (g.cat && view.cat(e.clientX - b.left, e.clientY - b.top)) choose(pick === 'cat' ? jarPick : 'cat'); else if (!$('stoke').hidden && view.stove(e.clientX - b.left, e.clientY - b.top)) stoke(); return; } if (e.button === 0) act(p.r, p.c);
  if (e.button === 2) { dismiss(); hover = p; deed('open'); }
});
cv.addEventListener('pointerup', e => { if (!dragging) return; const far = Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) > 24, p = at(e); dragging = null; if (far && p) hangLamp(p.r, p.c); });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.target.matches?.('input:not([type=range],[type=checkbox],[type=radio]),textarea')) { if (e.key === 'Enter' && e.target.id === 'name') e.target.blur(); return; } // печатают имя или код, а не играют
  if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey) return hush();
  if ($('book')) {
    if (e.key === 'Escape') { e.preventDefault(); closeBook(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); $('book').querySelectorAll('.turn [data-entry]')[+(e.key === 'ArrowRight')].click(); }
    return;
  }
  if (back) { if (e.key === 'Escape') { e.preventDefault(); done(); } return; } // открыты настройки
  if (mode === 'trick') { if (g.offer[+e.key - 1]) takeTrick(g.offer[+e.key - 1]); return; }
  const k = g.deck[+e.key - 1]; if (k && mode === 'play') return choose(k);
  if (e.key === 'Escape' && picked) { e.preventDefault(); dismiss(); return cv.focus({ preventScroll: true }); }
  if (e.code === 'KeyL' && mode === 'play' && g.lamp) return choose(pick === 'lamp' ? jarPick : 'lamp');
  if (e.code === 'KeyC' && mode === 'play' && g.cat && !e.ctrlKey && !e.metaKey) return choose(pick === 'cat' ? jarPick : 'cat');
  if (e.code === 'KeyF') return stoke(); if (e.code === 'KeyE') return deed('raise'); if (e.code === 'KeyQ') return deed('open');
  if (e.code === 'KeyP' || e.key === 'Escape' || (e.code === 'Space' && e.target === cv)) { e.preventDefault(); return pause(); }
  if (mode !== 'play' || e.target !== cv) return;
  const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (d) { e.preventDefault(); keys = true; hover = hover ? { r: Math.min(ROWS - 1, Math.max(0, hover.r + d[0])), c: Math.min(COLS - 1, Math.max(LEFT, hover.c + d[1])) } : { r: 2, c: 1 }; }
  if (e.key === 'Enter' && hover) { e.preventDefault(); act(hover.r, hover.c); if (picked) $('raise').focus({ preventScroll: true }); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { hold(); if (opts.leave) pause(true); } });
addEventListener('pagehide', () => hold());

function advance(dt) {
  dt *= slow;
  // Пока игрок решается вскрыть первую банку, бой идёт медленно, но не дольше шести секунд
  if (lull) { lull.t += dt; const mine = picked?.id === lull.id; if (lull.t > (mine ? 6 : 2.8) || !g.jars.some(j => j?.id === lull.id)) lull = null; else dt *= 0.3; }
  acc += dt * opts.speed; while (acc >= S.STEP) { acc -= S.STEP; S.step(g); }
  for (const e of g.events.splice(0)) react(e);
  if (g.offer) return offer();
  if (!hinted.mold && g.status === 'play' && g.mold.some(Boolean)) { hinted.mold = 1; tip('Плесень! Она заражает банки рядом. Вскрой по соседству зрелую: рассол всё смоет.', 6000); }
  if (opts.hints && !hinted.opening && !saved.sum.opened) {
    const chance = S.opening(g);
    if (chance) {
      hinted.opening = true; lull = { id: chance.id, t: 0 };
      view.react({ type: 'opening', ...chance }, g);
      tip((chance.n > 1 ? 'Гости сбились в кучу! ' : 'Гость ослаб! ') + 'Нажми на банку в рыжем кольце и выбери «Вскрыть».', 4200);
    }
  }
  if (brew && g.t > brew.till) { if (brew.n) { hinted.brew = 1; fly(brew.r, brew.c + 0.5, `Засолено ${brew.n} · +${brew.salt} соли`, 'brew', 3200); } brew = null; }
  if (!hinted.ripe && g.level === 0 && g.jars.some(j => j && S.stage(j) === 'ripe')) { hinted.ripe = 1; tip('Кольцо пожелтело: банка созрела. Нажми на неё и выбери, закатать или вскрыть.', 7000); }
}
function frame(now) {
  requestAnimationFrame(frame); // первым делом: ошибка в одном кадре не должна останавливать игру
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (mode === 'play') { advance(dt); if (now - kept > 2000) { kept = now; hold(); } }
  if (picked) { const j = g.jars[S.idx(picked.r, picked.c)]; if (!j || j.id !== picked.id) dismiss(); else fresh(); }
  view.frame(g, mode === 'pause' ? 0 : dt, mode === 'play' ? hover : null, pick, picked); hud(); ambience(now / 1000); score(now / 1000);
}

// Заставка для меню: бой уже идёт
function tableau() {
  g = S.create({ seed: 7, level: levelOf('boss') }); g.tableau = true; g.salt = 0; g.dim = true; g.lamp = { r: 2, c: 4, tr: 2, tc: 4, out: 0 };
  [['cuke', 0, 1, 40, 2], ['cuke', 1, 1, 10, 1], ['cuke', 2, 1, 60, 3], ['cuke', 3, 1, 90, 1], ['cuke', 4, 1, 30, 2], ['dill', 1, 0, 50, 1], ['dill', 3, 0, 40, 2], ['honey', 2, 3, 40, 2], ['horse', 0, 4, 45, 1], ['horse', 3, 4, 30, 3], ['cab', 1, 5, 50, 3], ['cab', 4, 5, 30, 1], ['adj', 2, 5, 50, 2]]
    .forEach(([kind, r, c, age, lv], i) => { g.jars[S.idx(r, c)] = { id: 900 + i, kind, lv, age, rot: 0, hp: CFG.jars[kind].tiers[lv - 1].hp, cd: 1, hurt: 0, ice: 0 }; });
  [[0, 7], [4, 7]].forEach(([r, c]) => { g.mold[S.idx(r, c)] = { age: 8 }; });
  [['spore', 0, 5.9], ['frost', 1, 6.6], ['spiky', 3, 6.2], ['puff', 4, 6.4], ['bee', 0, 7.6], ['ghost', 4, 7.9]].forEach(a => S.spawn(g, ...a)); S.spawn(g, 'yeti', 2, 8.2); S.spawn(g, 'mole', 3, 7.4);
}

async function boot(state) {
  try { view = await createView(cv, k => { $('load').firstChild.style.width = k * 100 + '%'; }, calm); apply(); }
  catch (e) { console.error(e); $('boot').textContent = 'Не удалось открыть погреб. Проверь, что в браузере включён WebGL 2, и обнови страницу.'; return; }
  for (const k of [...Object.keys(CFG.jars), ...Object.keys(CFG.foes)]) pics[k] = view.portrait(k, 192);
  pics.cuke2 = view.portrait('cuke', 192, 'idle', 2); pics.crown = view.portrait('cuke', 192, 'idle', 3); pics.mold = view.portrait('mold.0', 192); pics.ice = view.portrait('cuke', 192, 'ice'); pics.log = view.portrait('log', 192); pics.salt = 'assets/ui/salt.webp'; pics.lantern = pics.wick = view.portrait('lantern', 192); pics.sack = pics.salt; pics.sack2 = view.portrait('spore', 192); pics.keg = 'assets/ui/barrel.webp'; pics.logs = 'assets/ui/logs.webp';
  for (const k of ['garlic', 'cream', 'ladle', 'boots', 'press', 'broom', 'brazier', 'drift', 'slice', 'cock']) pics[k] = view.portrait(k, 192); pics.cat = pics['cat.ready'] = view.portrait('cat', 192); pics['cat.nap'] = view.portrait('cat', 192, 'sleep'); pics['cat.run'] = view.portrait('cat', 192, 'run');
  // На широком экране карточки стоят столбцом слева, как на полке, и весь погреб виден до потолка
  const wide = matchMedia('(min-aspect-ratio:5/4)'), fit = () => { if (wide.matches) view.resize(Math.min(30, innerHeight * 0.04), innerHeight < 900 && innerHeight > 560 ? 16 : 0, $('cards').offsetWidth + 20); else view.resize($('dock').offsetHeight, Math.min(54, innerHeight * 0.08)); if (picked) seat(); }; fit(); new ResizeObserver(fit).observe(cv); new ResizeObserver(fit).observe($('dock'));
  if (state?.g?.v === S.VERSION && state.g.status === 'play') { goon(state); } else { const q = halted(); if (q && !q.left) goon(q); else menu(); }
  requestAnimationFrame(frame); save.init();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => (!g.trial && (mode === 'play' || mode === 'pause') ? { g: { ...g, events: [] }, hinted } : {}));
window.RassolGame = { save, music: () => music && { ...music.now, state: ac.state }, state: () => g, mode: () => mode, advance, brief, start, view: () => view };
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
