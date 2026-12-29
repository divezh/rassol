// Логика боя «Рассола». Не знает ни про браузер, ни про отрисовку.
// Состояние игры — обычный JSON, поэтому бой воспроизводится по сиду и прогоняется в Node.
(function (root) {
  'use strict';

  // Столбцы поля идут от LEFT до COLS - 1. Столбец у самых бочек появился позже остальных и получил номер -1, чтобы волны, свет и метель остались на своих местах
  const ROWS = 5, LEFT = -1, COLS = 9, SPAN = COLS - LEFT, STEP = 1 / 30, VERSION = 13; // VERSION растёт, когда старое сохранение боя уже не подходит

  const CFG = {
    drip: 5, barrel: 5, gate: LEFT,              // бочки стоят за первым столбцом: пройдя его, враг до них добрался
    ripen: [16, 24, 30],                         // секунд до зрелости на каждом уровне банки
    // соль за вскрытие: доля всего, что вложено в банку, сразу после созревания и ещё через time секунд. Молодую вскрывать в убыток, прокачанную с прибылью
    refund: { from: [0.5, 0.8, 1], to: [0.9, 1.3, 1.6], time: 45, young: 0.4, up: 0.7 },
    clap: 1.2,                                   // закатывание: хлопок крышкой отбрасывает врагов рядом на столько клеток
    open: { power: [0.5, 1.4, 2.6], reach: [1.5, 1.5, 2.5] },      // сила и радиус вскрытия по уровням
    rot: { time: 26, heal: 9, guard: [1, 0.75, 0.5] },           // заражение от соседней плесени
    burst: { damage: 120 },
    tough: { from: 5, grow: 1.22 },              // долгая зима: после пятой ночи враги каждую ночь крепче на пятую часть, иначе хитрости их обгонят
    // очки: за каждого врага даётся его pts. Погибший в рассоле стоит вдвое дороже, а если засолить следующего не позже чем через gap секунд, множитель растёт до most.
    // После победы к ним прибавляются целые бочки и бабушкино задание, в долгой зиме вместо них пережитые ночи
    points: { gap: 4, most: 5, barrel: 100, task: 300, night: 150 },
    crowd: 5,                                    // за сколько секунд до толпы становится виден её ряд
    zones: [1.15, 1, 0.8],                       // слева у печи тепло, справа у пролома холодно
    mold: { chance: 0.35, spread: 20 },
    storm: { len: 10, warn: 3, from: 5, rush: 1.2 }, // метель морозит банки с седьмого места от бочек
    warm: 1.35,
    brine: { len: [5, 9, 13], salt: 0.08, most: 60 },   // лужа после вскрытия: сколько держится по уровням банки; павший в ней враг отдаёт солью долю своего здоровья
    stove: { len: 8, ripen: 3, burn: 18, most: 3, every: 30 }, // полено в печь: сколько секунд жара, во сколько раз быстрее зреют банки, урон ледяным врагам, запас поленьев, как часто враг несёт полено
    thief: { dive: 2.4, peck: 3.5, flee: 1.2 },          // сорока: пикирует, ковыряет крышку, улетает (клеток в секунду)
    // темнота: видно в трёх клетках у печи, у самой двери, под фонарём, рядом с горячим сбитнем и первые flash секунд вокруг вскрытой банки. Под фонарём враги щурятся и идут медленнее.
    // Вплотную (touch) банка видит и так. Задутый фонарь сам загорается через out секунд
    dark: { stove: 2, door: 8, near: 1.5, touch: 1.3, glare: 0.5, flash: 2, out: 8, relight: 0.6, speed: 7, home: [2, 5] },
    dig: { speed: 0.55, from: 3, to: 4, climb: 1.1, dizzy: 3, every: 5, left: 6 }, // крот: роет ход под банками и вылезает в пятой-шестой клетке от бочек; из норы раз в every секунд лезет плесневик, всего left
    // кот спит на печи, а проснувшись, один раз пробегает по выбранному ряду: run клеток в секунду, hit урон, push и dizzy тем, кого сбил, stare секунд йети не сводит с него глаз.
    // Отдыхает nap секунд, в начале сцены first. У жаркой печи высыпается втрое быстрее
    cat: { run: 6.5, hit: 60, push: 1.5, dizzy: 2, stare: 3, spot: 4, nap: 75, first: 30 },
    // снеговик: кружочки, хрен и когти вязнут в снегу, тает он только от рассола и огня. Вскрытие и огонь бьют его во столько раз сильнее, лужа отнимает pool здоровья в секунду. Любую банку он давит за crush секунд
    snow: { open: 3, fire: 2, pool: 30, crush: 2.5 },
    // мыши: стая бежит по одному ряду, кружочки свистят над ними, банки им не помеха, и каждая уносит из погреба steal соли. Бочки им не нужны
    mice: { pack: 6, gap: 0.6, warn: 2.5, steal: 15, flee: 1 },
    // двор: открытое небо. Банки зреют медленнее, метель морозит почти всё поле и наметает drop сугробов, а вместо фонаря ходит жаровня: греет три клетки на три и топит снег
    yard: { zones: [1, 0.88, 0.75], from: 1, boots: 4, drop: 4, melt: 4 },
    // ветер: после warn секунд дует len секунд и за bend клеток полёта сносит дольку на соседний ряд
    wind: { warn: 3, len: 11, bend: 2.5 },
    goat: { leap: 1.5, time: 0.6 },              // коза перемахивает первую банку, но капусту сперва съест
    sled: { speed: 1.5, hit: 140, dizzy: 2, stop: 1.6 }, // саночник летит, пока не врежется; ближе stop клеток к бочкам снег стоптан, и санки встают
    finch: { ice: 5, drop: 3 },                  // снегирь роняет снежок на первую же банку, а не найдёт её до drop клеток, наметёт сугроб
    kara: { dull: 0.25, sharp: 1.5, every: 10 }, // пока цел ледяной доспех, обычные удары по Карачуну вчетверо слабее, а рассол и огонь его плавят
    // кладовая: вещь открывается, когда на всех сценах набрано at крышек; use: без чего на сцене она бесполезна. В бой берут slots штук
    shelf: { slots: 2, things: {
      sack:   { name: 'Мешок соли', at: 3, salt: 75 },
      garlic: { name: 'Связка чеснока', at: 6, slow: 2 },                  // плесень расползается и портит банки во столько раз медленнее
      logs:   { name: 'Сухие дрова', at: 9, use: 'logs', more: 1, len: 4 },
      cream:  { name: 'Миска сметаны', at: 12, use: 'cat', nap: 0.5 },
      ladle:  { name: 'Черпак', at: 16, len: 2 },                          // лужи держатся во столько раз дольше
      wick:   { name: 'Новый фитиль', at: 20, use: 'dark', wide: 2.5 },    // фонарь светит на столько клеток влево и вправо
      boots:  { name: 'Валенки', at: 25, use: 'storms', from: 7 },
      press:  { name: 'Закаточная машинка', at: 30, price: 0.8 },
      broom:  { name: 'Метла', at: 36, sweeps: 1 },
    } },
    // ремонт погреба: покупается за очки и действует во всех сценах, кроме вызова дня. price: цена каждой ступени, add: прибавка за ступень
    home: {
      salt:  { name: 'Соляной ларь', add: 20, price: [600, 2200, 6000] },
      edge:  { name: 'Точильный камень', add: 0.04, price: [600, 2200, 6000] },
      warm:  { name: 'Утеплённые стены', add: 0.05, price: [600, 2200, 6000] },
      glass: { name: 'Калёное стекло', add: 0.08, price: [600, 2200, 6000] },
      brine: { name: 'Семейный рецепт', add: 0.08, price: [900, 3000, 8000] },
      drip:  { name: 'Большая солонка', add: 0.2, price: [900, 3000, 8000] },
      stove: { name: 'Новая печь', add: 1.2, price: [900, 3000, 8000] },
      cat:   { name: 'Мягкая лежанка', add: 0.08, price: [900, 3000, 8000] },
      hoop:  { name: 'Дубовый обруч', add: 1, price: [12000] },
    },
    // бабушкины хитрости: после каждой пережитой ночи долгой зимы предлагают cards штук, берут одну. max: сколько раз её можно взять, add: прибавка за каждый раз,
    // now: срабатывает сразу и не копится, rare: попадается втрое реже
    offer: { cards: 3, rare: 0.35 },
    tricks: {
      brew:   { name: 'Крутой рассол', max: 3, add: 0.35 },
      acid:   { name: 'Уксус', max: 2, add: 10 },
      knife:  { name: 'Острый нож', max: 3, add: 0.25 },
      grater: { name: 'Новая тёрка', max: 3, add: 0.25 },
      glass:  { name: 'Толстое стекло', max: 3, add: 0.4 },
      warm:   { name: 'Тёплый погреб', max: 3, add: 0.2 },
      shaker: { name: 'Солонка', max: 3, add: 2.5 },
      giving: { name: 'Щедрый засол', max: 2, add: 1 },
      hand:   { name: 'Лёгкая рука', max: 2, add: 0.15 },
      mint:   { name: 'Кошачья мята', max: 2, add: 0.3 },
      sill:   { name: 'Скользкий порог', max: 3, add: 0.08 },
      clap:   { name: 'Громкий хлопок', max: 2, add: 0.6, damage: 60 },
      keg:    { name: 'Запасная бочка', now: true },
      broom:  { name: 'Бабушкина метла', now: true },
      logs:   { name: 'Вязанка дров', now: true },
      ready:  { name: 'Сразу с шарфом', max: 1, rare: true },
      bottom: { name: 'Двойное дно', max: 1, rare: true, every: 4 },
      fame:   { name: 'Слава о погребе', max: 2, rare: true, add: 0.25 },
    },
    // вызов дня: сцена, две помехи и две хитрости выпадают по дате и у всех одинаковы. need: сколько ночей надо пережить, чтобы он открылся.
    // Первая победа за день приносит prize очков и ещё more за каждый день подряд, но не больше most дней
    day: { from: 4, prize: 500, more: 100, most: 6 },
    // «Последний рассол»: сколько вскрытий дают и сами расклады. jars: банка, ряд, место, уровень; waves: секунда, потом гости: кто, ряд, где появится
    brines: 3,
    puzzles: [
      { id: 'near', name: 'Подпусти поближе',
        jars: [['tomato', 2, 3, 2], ['tomato', 1, 4, 2], ['tomato', 3, 4, 2], ['cuke', 2, 1, 2], ['cab', 0, 2, 1]],
        waves: [[1, ['spore', 1, 6], ['spore', 2, 6.9], ['spore', 3, 7.8]], [15, ['spore', 0, 7], ['spore', 1, 7.6], ['spore', 2, 8.4], ['spore', 3, 8.6], ['spore', 4, 7.8], ['spore', 4, 8.7]]] },
      { id: 'fire', name: 'Острая полка',
        jars: [['adj', 2, 3, 2], ['horse', 2, 4, 2], ['onion', 1, 4, 2], ['tomato', 0, 2, 2], ['clove', 4, 1, 2]],
        waves: [[1, ['spore', 0, 5.6], ['spore', 0, 6.4], ['spore', 1, 6.2]], [14, ['puff', 1, 6.6], ['puff', 3, 6.6], ['puff', 2, 8], ['spiky', 1, 10.4], ['spiky', 3, 10.4], ['spiky', 2, 10.8]]] },
      { id: 'crown', name: 'Короны на потом',
        jars: [['kvas', 2, 2, 2], ['cuke', 1, 2, 3], ['cuke', 3, 2, 3], ['tomato', 0, 4, 2], ['tomato', 4, 4, 2]],
        waves: [[1, ['spore', 0, 6.4], ['spore', 0, 7], ['spore', 1, 6.8], ['spore', 4, 6], ['spore', 4, 6.3], ['spore', 3, 6.4]], [20, ['spore', 1, 6.6], ['frost', 2, 7], ['frost', 2, 7.2], ['spore', 3, 6.6], ['spore', 0, 7], ['spore', 4, 7.3]]] },
    ],
    // сложность боя: odds меняют врагов и соль, score множит очки. Вызов дня и долгая зима всегда обычные
    modes: {
      easy: { name: 'Оттепель', score: 0.75, odds: { hp: 0.8, speed: 0.92, pace: 0.9, drip: 1.25 } },
      norm: { name: 'Мороз',    score: 1,    odds: {} },
      hard: { name: 'Стужа',    score: 1.5,  odds: { hp: 1.25, speed: 1.06, pace: 1.12, drip: 0.92 } },
    },
    twists: {
      swift:    { name: 'Резвая плесень', speed: 1.2 },
      tough:    { name: 'Толстая шкура', hp: 1.3 },
      dark:     { name: 'Перегорела лампочка' },
      blizzard: { name: 'Вьюжный день', storms: [0.22, 0.5, 0.78] },
      mice:     { name: 'Мышиный год', mice: [0.15, 0.33, 0.51, 0.69, 0.87] },
      stingy:   { name: 'Соль по талонам', drip: 0.6, not: 'crowd' },
      catless:  { name: 'Кот ушёл гулять' },
      crowd:    { name: 'Полон погреб гостей', pace: 1.3 },
    },
    // up: что меняется на втором и третьем уровне и сколько это стоит
    jars: {
      cuke:  { name: 'Огурец',  cost: 50,  hp: 100, every: 1,   damage: 10, range: 9,   shots: 1, open: { damage: 60 }, pool: { slow: 0.5 },
        up: [{ cost: 35, hp: 160, shots: 2, damage: 14 }, { cost: 75, hp: 240, shots: 4, damage: 16, pierce: 1 }] },
      cab:   { name: 'Капуста', cost: 50,  hp: 600, every: 0,   damage: 0,  range: 0,   open: { damage: 30, push: 1.5 }, pool: { slow: 0.5 },
        up: [{ cost: 50, hp: 1300, mend: 16 }, { cost: 90, hp: 2600, mend: 30, tall: true }] },
      horse: { name: 'Хрен',    cost: 100, hp: 260, every: 0.7, damage: 28, range: 1.7, open: { damage: 160 }, pool: { burn: 14 },
        up: [{ cost: 60, hp: 440, damage: 50, range: 2.7 }, { cost: 100, hp: 700, damage: 64, range: 2.7, sweep: true }] },
      dill:  { name: 'Укроп',   cost: 75,  hp: 100, every: 0.8, damage: 16, range: 9,   rows: 1, air: true, multi: 1, open: { damage: 40, gust: 3 }, pool: { slow: 0.4, air: true },
        up: [{ cost: 50, hp: 160, multi: 2 }, { cost: 90, hp: 240, multi: 2, damage: 20, rows: 4, air: false }] },
      honey: { name: 'Сбитень', cost: 60,  hp: 120, every: 0,   damage: 0,  range: 0,   warms: true, open: { damage: 80, heal: true }, pool: { slow: 0.5, warm: true },
        up: [{ cost: 45, hp: 200, haste: 1.35 }, { cost: 90, hp: 300, haste: 1.35, torch: 2 }] },
      adj:   { name: 'Аджика',  cost: 100, hp: 120, every: 0,   damage: 0,  range: 0,   open: { damage: 220, chain: true }, pool: { burn: 26, glow: true },
        up: [{ cost: 60, hp: 200, burn: 18 }, { cost: 110, hp: 300, burn: 30, open: { damage: 220, chain: true, row: 500 } }] },
      mush:  { name: 'Грузди',  cost: 50,  hp: 90,  every: 8,   damage: 0,  range: 0,   from: 'open', salt: 8, open: { damage: 20 }, pool: { slow: 0.3 },
        up: [{ cost: 45, hp: 150, salt: 17 }, { cost: 85, hp: 220, salt: 32 }] },
      apple: { name: 'Яблоки',  cost: 75,  hp: 160, every: 5,   damage: 45, range: 9,   from: 'stove', roll: 1, open: { damage: 50, roll: true }, pool: { slow: 0.5 },
        up: [{ cost: 55, hp: 260, damage: 80, every: 4.5 }, { cost: 95, hp: 380, damage: 95, every: 4.5, roll: 3 }] },
      tomato: { name: 'Помидоры', cost: 100, hp: 110, every: 3.4, damage: 32, range: 9, from: 'cab', lob: 0.95, tomato: true,
        open: { damage: 85 }, pool: { burn: 14 },
        up: [{ cost: 65, hp: 180, damage: 48, lob: 1.15 }, { cost: 110, hp: 240, damage: 64, lob: 1.45 }] },
      clove: { name: 'Чеснок', cost: 75, hp: 155, every: 5, damage: 9, range: 1.5, from: 'horse', repel: 0.53,
        open: { damage: 42, push: 2.1 }, pool: { slow: 0.56 },
        up: [{ cost: 55, hp: 240, damage: 14, repel: 0.85 }, { cost: 85, hp: 310, damage: 21, repel: 1.15, range: 2.5 }] },
      onion: { name: 'Лук', cost: 65, hp: 190, every: 0, damage: 0, range: 1.5, from: 'storm', tears: 0.3,
        open: { damage: 35, stun: 2 }, pool: { slow: 0.65 },
        up: [{ cost: 45, hp: 280, tears: 0.45 }, { cost: 85, hp: 380, tears: 0.55, range: 2.5, open: { damage: 55, stun: 3 } }] },
      kvas:  { name: 'Квас',    cost: 100, hp: 120, every: 4, damage: 26, range: 9,   from: 'mole', lob: 1, foam: 1.2, open: { damage: 70, push: 2.5 }, pool: { slow: 0.4 },
        up: [{ cost: 60, hp: 200, damage: 38, foam: 1.4 }, { cost: 100, hp: 300, damage: 50, foam: 1.6, lob: 1.5 }] },
    },
    // новые рецепты: открываются за победу на уровне (from) и годятся на любой сцене начиная с from. В бой берут не больше slots банок
    pairs: [
      ['cuke', 'dill', 'Огурец стреляет на 25% чаще.'],
      ['cab', 'mush', 'Капуста восстанавливает 12 здоровья в секунду.'],
      ['horse', 'adj', 'При вскрытии хрена вспыхивает весь ряд.'],
      ['kvas', 'cuke', 'Вскрой квас, и соседние зрелые огурцы тоже откроются.'],
      ['tomato', 'onion', 'Помидоры бьют на 30% сильнее.'],
      ['clove', 'cab', 'Чеснок отпугивает гостей на треть чаще.']
    ],
    deck: { slots: 6, from: 2 },
    // Дорога: уровни идут подряд, следующий открывается за победу. Знак вопроса помечает расклад «Последнего рассола»
    road: [
      ['Погреб', ['first', 'open', 'dark', 'cab', 'stove', '?near', 'cat', 'horse', 'mole', 'snow']],
      ['Глубокая зима', ['fly', 'storm', 'thief', 'den', 'adj', '?fire', 'boss']],
      ['Двор', ['yard', 'goat', 'wind', 'sled', 'finch', '?crown', 'purga', 'coals', 'kara']],
    ],
    toss: { speed: 9, foam: 0.6, roll: 5.5, bump: 0.5 }, // пробка летит столько клеток в секунду, в пене враг во столько раз медленнее; яблоко катится с такой скоростью и отбрасывает на столько клеток
    foes: {
      spore: { name: 'Плесневик', pts: 10, hp: 110,  speed: 0.2,  bite: 20 },
      frost: { name: 'Мерзляк',   pts: 30, hp: 420,  speed: 0.16, bite: 25, icy: true, charges: true, weak: 'cab' },
      spiky: { name: 'Ледяной ёж', pts: 25, hp: 220, speed: 0.18, bite: 22, hard: true, icy: true, weak: 'horse' },
      bee:   { name: 'Мушка',     pts: 15, hp: 70,   speed: 0.4,  bite: 0,  flies: true, lofty: true, weak: 'dill' },
      puff:  { name: 'Споровик',  pts: 20, hp: 200,  speed: 0.17, bite: 20, splits: true },
      ghost: { name: 'Сквозняк',  pts: 25, hp: 140,  speed: 0.26, bite: 0,  flies: true, lofty: true, chills: 5, icy: true, weak: 'dill' },
      yeti:  { name: 'Йети',      pts: 500, hp: 4200, speed: 0.045, bite: 90, boss: true, icy: true },
      magpie: { name: 'Сорока',   pts: 30, hp: 90,   speed: 0,    bite: 0,  flies: true, thief: true },
      mole:  { name: 'Крот',      pts: 30, hp: 300,  speed: 0.17, bite: 26, digs: true, shines: true },
      snowman: { name: 'Снеговик', pts: 35, hp: 300, speed: 0.15, bite: 0,  icy: true, snow: true },
      mouse: { name: 'Мышь',      pts: 5,  hp: 28,   speed: 0.7,  bite: 0,  slips: true },
      goat:  { name: 'Коза',      pts: 25, hp: 330,  speed: 0.19, bite: 26, leaps: true },
      sled:  { name: 'Саночник',  pts: 25, hp: 260,  speed: 0.16, bite: 22, sleds: true, weak: 'cab' },
      finch: { name: 'Снегирь',   pts: 20, hp: 110,  speed: 0.3,  bite: 0,  flies: true, lofty: true, bombs: true, weak: 'dill' },
      kara:  { name: 'Карачун',   pts: 800, hp: 4200, speed: 0.042, bite: 100, boss: true, icy: true, armor: 1500 },
    },
    // Мерзляк, раненный наполовину, срывается на бег и сносит первую банку. Останавливают капуста и лужа: в ней он поскользнётся
    rush: { at: 0.5, speed: 5.5, hit: 180, dizzy: 3 },
    // weak: какая банка нужна против врага; lofty: летит выше кружочков и хрена; hard: кружочки от него отскакивают
    // mix: вес врага и доля сцены, с которой он появляется; logs: сколько поленьев на старте, без него печь не топится; task: бабушкино задание
    // dark: свет погас с самого начала, dusk: гаснет, когда приходит хозяин зимы
    levels: [
      { id: 'first', name: 'Первая банка',   time: 70,  salt: 200, pace: 1.6, top: 2,   jars: ['cuke'], fresh: 'cuke', mix: { spore: [1, 0] }, big: [0.85],
        task: { text: 'Закатай две банки', stat: 'raised', least: 2 } },
      { id: 'open', name: 'Вскрой вовремя', time: 110, salt: 200, pace: 3, top: 2, jars: ['cuke'], mix: { spore: [1, 0] }, big: [0.55, 0.9],
        task: { text: 'Засоли трёх врагов', stat: 'salted', least: 3 } },
      { id: 'dark', name: 'Свет погас', time: 125, salt: 225, pace: 2.2, top: 2, dark: true, jars: ['cuke'], mix: { spore: [1, 0] }, big: [0.5, 0.9],
        task: { text: 'Побей восемь врагов в свете фонаря', stat: 'lamplit', least: 8 } },
      { id: 'cab', name: 'Капустный заслон', time: 140, salt: 275, pace: 1.5, jars: ['cuke', 'cab'], fresh: 'cab', foe: 'frost', mix: { spore: [1, 0], frost: [0.6, 0.15] }, big: [0.5, 0.9],
        task: { text: 'Дорасти банку до короны', stat: 'crowned', least: 1 } },
      { id: 'stove', name: 'Подкинь дров',  time: 150, salt: 225, pace: 2, logs: 1, jars: ['cuke', 'cab'], mix: { spore: [1, 0], frost: [0.7, 0.1] }, big: [0.5, 0.9], storms: [40, 84, 128],
        task: { text: 'Не дай метели заморозить ни одной банки', stat: 'frozen', most: 0 } },
      { id: 'cat', name: 'Кот на печи',   time: 155, salt: 250, pace: 1.7, logs: 1, cat: true, jars: ['cuke', 'cab'], foe: 'mouse', mix: { spore: [1, 0], frost: [0.5, 0.2] }, big: [0.6, 0.9], mice: [32, 70, 112],
        task: { text: 'Сбей котом пятерых за один забег', stat: 'paw', least: 5 } },
      { id: 'horse', name: 'Хрен в бой',     time: 160, salt: 250, pace: 1.8, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse'], fresh: 'horse', foe: 'spiky', mix: { spore: [1, 0], spiky: [1, 0.08], frost: [0.3, 0.4] }, big: [0.5, 0.9],
        task: { text: 'Не дай сгрызть ни одной банки', stat: 'eaten', most: 0 } },
      { id: 'mole', name: 'Кто-то роет',   time: 165, salt: 250, pace: 1.7, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse'], foe: 'mole', mix: { spore: [1, 0], mole: [0.35, 0.06], frost: [0.25, 0.35] }, big: [0.5, 0.9],
        task: { text: 'Заткни четыре норы', stat: 'plugged', least: 4 } },
      { id: 'snow', name: 'Гость с морковкой', time: 165, salt: 275, pace: 1.6, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse'], foe: 'snowman', mix: { spore: [1, 0], snowman: [0.3, 0.06], frost: [0.25, 0.4] }, big: [0.5, 0.9], mice: [88],
        task: { text: 'Не дай снеговику раздавить ни одной банки', stat: 'crushed', most: 0 } },
      { id: 'fly', name: 'Мушиный налёт',  time: 170, salt: 250, pace: 2.5, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill'], fresh: 'dill', foe: 'bee', mix: { spore: [1, 0], bee: [0.9, 0.12], spiky: [0.3, 0.3], frost: [0.4, 0.4] }, big: [0.5, 0.9],
        task: { text: 'Пусть от плесени не лопнет ни одна банка', stat: 'burst', most: 0 } },
      { id: 'storm', name: 'Метель',         time: 190, salt: 275, pace: 2.2, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey'], fresh: 'honey', foe: 'puff', mix: { spore: [1, 0], puff: [0.6, 0.15], frost: [0.4, 0.3], snowman: [0.2, 0.35], bee: [0.4, 0.4] }, big: [0.5, 0.9], storms: [45, 95, 145],
        task: { text: 'Засоли пятнадцать врагов', stat: 'salted', least: 15 } },
      { id: 'thief', name: 'Сорока-воровка', time: 185, salt: 300, pace: 1.9, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey'], foe: 'magpie', mix: { spore: [1, 0], spiky: [0.5, 0.1], frost: [0.5, 0.25], bee: [0.4, 0.4] }, big: [0.5, 0.9], thief: [48, 76, 100, 122, 142, 160, 176], mice: [62, 130],
        task: { text: 'Не отдай сороке ни одной крышки', stat: 'stolen', most: 0 } },
      { id: 'den', name: 'Тьма шевелится',  time: 190, salt: 300, pace: 2.1, logs: 1, cat: true, dark: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey'], foe: 'ghost', mix: { spore: [1, 0], ghost: [0.6, 0.06], bee: [0.25, 0.3], mole: [0.3, 0.15], spiky: [0.4, 0.25], frost: [0.4, 0.35] }, big: [0.4, 0.68, 0.92], storms: [96], mice: [58, 144],
        task: { text: 'Пусть фонарь погаснет не больше трёх раз', stat: 'blown', most: 3 } },
      { id: 'adj', name: 'Острый момент',  time: 200, salt: 300, pace: 2, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], fresh: 'adj', mix: { spore: [1, 0], bee: [0.3, 0.1], ghost: [0.6, 0.12], spiky: [0.5, 0.2], snowman: [0.3, 0.25], frost: [0.5, 0.3], puff: [0.4, 0.4] }, big: [0.35, 0.65, 0.92], storms: [70, 140], thief: [110, 165], mice: [88],
        task: { text: 'Вскрой одной аджикой ещё три банки', stat: 'chain', least: 3 } },
      { id: 'boss', name: 'Хозяин зимы',    time: 220, salt: 350, pace: 2, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], foe: 'yeti', mix: { spore: [1, 0], spiky: [0.4, 0.1], frost: [0.5, 0.2], bee: [0.4, 0.25], snowman: [0.3, 0.3], ghost: [0.4, 0.35], puff: [0.4, 0.4] }, big: [0.4], storms: [60, 150], thief: [80, 185], mice: [122], boss: 0.45, dusk: true,
        task: { text: 'Засоли йети', stat: 'pickled', least: 1 } },
      // Сцена без конца: time это длина одной ночи, а в mix вместо доли сцены номер ночи, с которой враг приходит
      { id: 'long', name: 'Долгая зима', endless: true, goals: [5, 10, 15], time: 42, salt: 350, pace: 1.1, logs: 2, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], mix: { spore: [1, 1], frost: [0.5, 2], spiky: [0.4, 3], bee: [0.4, 3], puff: [0.4, 4], mole: [0.3, 5], ghost: [0.4, 6], snowman: [0.35, 7] }, big: [] },
      // Двор над погребом: восемь ночей под открытым небом. drifts: сколько сугробов лежит с самого начала, winds: когда налетает ветер
      { id: 'yard', name: 'За порогом', yard: true, drifts: 8, time: 160, salt: 300, pace: 2.8, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], mix: { spore: [1, 0], frost: [0.4, 0.12], spiky: [0.3, 0.25], bee: [0.25, 0.35], snowman: [0.22, 0.3] }, big: [0.5, 0.9], storms: [70, 132],
        task: { text: 'Растопи восемь сугробов', stat: 'thawed', least: 8 } },
      { id: 'goat', name: 'Коза-дереза', yard: true, drifts: 5, time: 165, salt: 300, pace: 2.6, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], foe: 'goat', mix: { spore: [1, 0], goat: [0.65, 0.05], bee: [0.25, 0.3], frost: [0.3, 0.25], spiky: [0.3, 0.35] }, big: [0.5, 0.9], storms: [100],
        task: { text: 'Пусть козы перепрыгнут не больше трёх банок', stat: 'leapt', most: 3 } },
      { id: 'wind', name: 'Злой ветер', yard: true, drifts: 5, time: 170, salt: 300, pace: 2, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], mix: { spore: [1, 0], goat: [0.35, 0.15], bee: [0.3, 0.2], frost: [0.4, 0.3] }, big: [0.5, 0.9], winds: [28, 62, 98, 136],
        task: { text: 'Попади десять раз дольками, которые снёс ветер', stat: 'bent', least: 10 } },
      { id: 'sled', name: 'С горки', yard: true, drifts: 6, time: 170, salt: 325, pace: 1.85, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], foe: 'sled', mix: { spore: [1, 0], sled: [0.55, 0.04], goat: [0.3, 0.3], puff: [0.3, 0.3] }, big: [0.45, 0.9], winds: [80], mice: [118],
        task: { text: 'Опрокинь четырёх саночников лужей или сугробом', stat: 'spilled', least: 4 } },
      { id: 'finch', name: 'Снегириный налёт', yard: true, drifts: 5, time: 175, salt: 300, pace: 2.1, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], foe: 'finch', mix: { spore: [1, 0], finch: [0.7, 0.05], sled: [0.3, 0.2], spiky: [0.35, 0.25], frost: [0.3, 0.35] }, big: [0.5, 0.9], winds: [120], thief: [90, 150],
        task: { text: 'Пусть замёрзнет не больше трёх банок', stat: 'frozen', most: 3 } },
      { id: 'purga', name: 'Пурга', yard: true, drifts: 9, time: 185, salt: 325, pace: 2, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], mix: { spore: [1, 0], goat: [0.4, 0.1], sled: [0.4, 0.15], finch: [0.35, 0.2], snowman: [0.3, 0.3], frost: [0.4, 0.3] }, big: [0.45, 0.9], storms: [38, 82, 126, 164], winds: [60, 146],
        task: { text: 'Засоли двенадцать врагов', stat: 'salted', least: 12 } },
      { id: 'coals', name: 'Ни огонька', yard: true, dark: true, drifts: 5, time: 190, salt: 325, pace: 2, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], mix: { spore: [1, 0], ghost: [0.4, 0.08], sled: [0.35, 0.15], goat: [0.4, 0.2], mole: [0.25, 0.25], finch: [0.3, 0.35], puff: [0.3, 0.4] }, big: [0.4, 0.68, 0.92], storms: [104], winds: [70, 150], mice: [54],
        task: { text: 'Побей двадцать врагов в свете жаровни', stat: 'lamplit', least: 20 } },
      { id: 'kara', name: 'Карачун', yard: true, drifts: 6, time: 225, salt: 375, pace: 1.9, logs: 1, cat: true, jars: ['cuke', 'cab', 'horse', 'dill', 'honey', 'adj'], foe: 'kara', mix: { spore: [1, 0], goat: [0.4, 0.08], sled: [0.4, 0.15], finch: [0.35, 0.2], frost: [0.4, 0.25], snowman: [0.25, 0.3], puff: [0.3, 0.4] }, big: [0.4], storms: [66, 170], winds: [36], mice: [130], boss: 0.45,
        task: { text: 'Засоли Карачуна', stat: 'pickled', least: 1 } },
    ],
  };

  // mulberry32: состояние генератора лежит в самой игре
  function rnd(g) {
    g.rng = (g.rng + 0x6d2b79f5) | 0;
    let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Свойства банки по уровням: каждый следующий дополняет предыдущий
  for (const j of Object.values(CFG.jars)) j.tiers = [j, ...j.up].reduce((out, t) => [...out, { ...out[out.length - 1], ...t, up: undefined }], []);
  const spec = jar => CFG.jars[jar.kind].tiers[jar.lv - 1];
  const trick = (g, k) => (g.tricks[k] || 0) * (CFG.tricks[k].add || 1);    // сколько хитрость прибавляет сейчас, ноль, если её не брали
  const home = (g, k) => (g.home[k] || 0) * CFG.home[k].add;               // сколько прибавляет ремонт погреба
  const thick = g => 1 + trick(g, 'glass') + home(g, 'glass');
  const full = (g, jar) => spec(jar).hp * thick(g);         // здоровье целой банки
  const topOf = g => CFG.levels[g.level].top || 3;

  // Вещь из кладовой: сама вещь, если её взяли в бой, иначе false
  const has = (g, k) => g.kit.includes(k) && CFG.shelf.things[k];
  // Пригодится ли вещь на этой сцене
  function useful(level, k) {
    const lv = CFG.levels[level], use = CFG.shelf.things[k].use;
    return !use || (use === 'dark' ? !!(lv.dark || lv.dusk || lv.endless || lv.yard) : use === 'storms' ? !!(lv.storms || lv.endless) : lv[use] !== undefined);
  }
  const heatLen = g => CFG.stove.len + (has(g, 'logs') ? CFG.shelf.things.logs.len : 0) + home(g, 'stove');
  const outside = g => !!CFG.levels[g.level].yard;                        // бой идёт во дворе
  const coldFrom = g => (outside(g) ? (has(g, 'boots') ? CFG.yard.boots : CFG.yard.from) : (has(g, 'boots') || CFG.storm).from);               // с какой клетки метель морозит банки
  const wide = g => (has(g, 'wick') || { wide: CFG.dark.near }).wide;      // на сколько клеток влево и вправо светит фонарь
  const upCost = (g, kind, lv) => Math.round(CFG.jars[kind].up[lv - 1].cost * (has(g, 'press') ? CFG.shelf.things.press.price : 1) * (1 - trick(g, 'hand'))); // закатка с уровня lv на следующий

  const idx = (r, c) => r * SPAN + c - LEFT, rowOf = i => Math.floor(i / SPAN), colOf = i => i % SPAN + LEFT;
  const inside = (r, c) => r >= 0 && r < ROWS && c >= LEFT && c < COLS;
  const zoneOf = c => Math.max(0, Math.floor(c / 3));

  // Кто может нести полено: пеший, не хозяин зимы и не тот, кому оно ни к чему
  const carries = kind => { const f = CFG.foes[kind]; return !!f && !(f.flies || f.boss || f.digs || f.snow || f.slips); };
  // Стая мышей в одном ряду: сначала писк, потом сами мыши
  function pack(g, out, t) {
    const M = CFG.mice, row = Math.floor(rnd(g) * ROWS); out.push({ t, mice: true, row });
    for (let i = 0; i < M.pack; i++) out.push({ t: t + M.warn + i * M.gap, kind: 'mouse', row });
  }

  const picker = (g, mix) => x => {
    const pool = Object.entries(mix).filter(([, m]) => x >= m[1]); let p = rnd(g) * pool.reduce((s, [, m]) => s + m[0], 0);
    for (const [k, m] of pool) { if (p < m[0]) return k; p -= m[0]; }
    return 'spore';
  };

  function schedule(g, lv) {
    const T = lv.time, out = [], big = lv.big.map(x => x * T), pick = picker(g, lv.mix);
    for (let t = 12; t < T; t += 11 - 5 * (t / T)) {
      const x = t / T, n = Math.max(1, Math.round((0.6 + x * 1.6) * lv.pace * (0.75 + rnd(g) * 0.5)));
      for (let i = 0; i < n; i++) out.push({ t: t + rnd(g) * 5, kind: pick(x), row: Math.floor(rnd(g) * ROWS) });
    }
    // Большая волна идёт толпой по одному ряду, и ряд известен заранее: толпу выгодно накрыть рассолом
    for (const x of big) {
      const row = Math.floor(rnd(g) * ROWS), n = Math.round((1.6 + x / T * 2) * lv.pace) + 1; out.push({ t: x, wave: true, row });
      for (let i = 0; i < n; i++) out.push({ t: x + CFG.crowd + i * 0.7, kind: pick(x / T), row });
    }
    for (const t of lv.storms || []) out.push({ t, storm: true });
    for (const t of lv.winds || []) out.push({ t, wind: true });
    for (const t of lv.thief || []) out.push({ t, kind: 'magpie', row: 0 });
    for (const t of lv.mice || []) pack(g, out, t);
    if (lv.boss) out.push({ t: lv.boss * T, kind: lv.foe, row: 2 });
    out.sort((a, b) => a.t - b.t);
    // раз в полминуты кто-то из пеших врагов тащит полено
    if (lv.logs !== undefined) for (let t = 14; t < T; t += CFG.stove.every) { const q = out.find(q => q.t >= t && !q.log && carries(q.kind)); if (q) q.log = true; }
    return out;
  }

  // Одна ночь долгой зимы: каждая третья тёмная, каждая четвёртая с метелью, каждая пятая с хозяином зимы, а врагов всё больше
  function night(g, lv) {
    const n = ++g.night, from = g.t + 4, T = lv.time, pick = picker(g, lv.mix), pace = lv.pace * (0.8 + n * 0.2), out = [];
    for (let t = 0; t < T - 12; t += 6.5) for (let i = Math.max(1, Math.round(pace * (0.75 + rnd(g) * 0.5))); i > 0; i--) out.push({ t: from + t + rnd(g) * 5, kind: pick(n), row: Math.floor(rnd(g) * ROWS) });
    const row = Math.floor(rnd(g) * ROWS); out.push({ t: from + T - 14, wave: true, row });
    for (let i = 0; i < Math.round(pace * 1.6) + 1; i++) out.push({ t: from + T - 14 + CFG.crowd + i * 0.7, kind: pick(n), row });
    if (n % 4 === 0) out.push({ t: from + 12, storm: true });
    if (n >= 3) for (let i = 0; i < Math.min(3, Math.floor(n / 3)); i++) out.push({ t: from + 9 + i * 10, kind: 'magpie', row: 0 });
    if (n % 5 === 0) out.push({ t: from + 6, kind: 'yeti', row: 2 });
    if (n > 3 && n % 2 === 0) pack(g, out, from + 16);
    out.sort((a, b) => a.t - b.t);
    const carrier = out.find(q => carries(q.kind)); if (carrier) carrier.log = true;
    g.queue = out; g.next = 0; g.dawn = g.t; g.lamp = n % 3 === 0 ? g.lamp || lantern() : null; g.dim = !!g.lamp;
    emit(g, 'night', { n, dark: !!g.lamp });
  }
  const lantern = () => { const [r, c] = CFG.dark.home; return { r, c, tr: r, tc: c, out: 0 }; };

  // Какие банки можно взять на сцену: её собственные и открытые новые рецепты, если банки тут уже растут до короны
  const at = id => CFG.levels.findIndex(l => l.id === id), recipes = Object.keys(CFG.jars).filter(k => CFG.jars[k].from).sort((a, b) => at(CFG.jars[a].from) - at(CFG.jars[b].from));
  // Остановки дороги по порядку: { code: '1-6', wing, level } или { code, wing, puzzle }
  const road = CFG.road.flatMap(([, stops], wing) => stops.map((id, i) => ({ code: `${wing + 1}-${i + 1}`, wing, ...(id[0] === '?' ? { puzzle: CFG.puzzles.findIndex(q => q.id === id.slice(1)) } : { level: at(id) }) })));
  const pool = (level, known = []) => [...CFG.levels[level].jars, ...(level >= CFG.deck.from ? recipes.filter(k => known.includes(k)) : [])];

  // Сцена с учётом помехи дня: у вьюжного дня свои метели, у мышиного года свои стаи
  function plan(g) {
    const lv = CFG.levels[g.level], q = g.odds, at = list => list.map(x => Math.round(x * lv.time));
    return { ...lv, pace: lv.pace * (q.pace || 1), ...(q.storms && { storms: at(q.storms) }), ...(q.mice && { mice: at(q.mice) }) };
  }

  // Подходит ли помеха сцене: темнота нужна светлой, а кота нельзя забирать там, где на него всё задание
  const suits = (lv, k) => (k === 'dark' ? !lv.dark && !lv.dusk : k === 'catless' ? lv.cat && lv.task.stat !== 'paw' : true);
  // Вызов дня по дате вида 2026-12-29: одинаковый у всех, кто открыл игру в этот день
  function daily(date) {
    let h = 2166136261; for (const ch of date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const g = { rng: h | 0 }, take = list => list.splice(Math.floor(rnd(g) * list.length), 1)[0]; rnd(g); rnd(g);
    const level = CFG.day.from + Math.floor(rnd(g) * (CFG.levels.findIndex(l => l.endless) - CFG.day.from)), lv = CFG.levels[level], all = Object.keys(CFG.twists).filter(k => suits(lv, k)), one = take(all), bad = [one, take(all.filter(k => CFG.twists[one].not !== k && CFG.twists[k].not !== one))];
    const good = Object.keys(CFG.tricks).filter(k => { const q = CFG.tricks[k]; return !q.now && k !== 'fame' && !(k === 'mint' && (bad.includes('catless') || !lv.cat)) && !(k === 'grater' && !lv.jars.includes('horse')); });
    const guest = take([...recipes]), deck = [...lv.jars.filter(k => lv.jars.length < CFG.deck.slots || k !== (lv.task.stat === 'chain' ? 'honey' : 'adj')), guest]; // в гости приходит один из новых рецептов, даже если он ещё не открыт
    return { seed: Math.floor(rnd(g) * 1e9), level, day: date, deck, twist: bad, tricks: { [take(good)]: 1, [take(good)]: 1 } };
  }

  // Что предложить после ночи: три разные хитрости из тех, что ещё не взяты до предела и сейчас к месту
  function draw(g) {
    const pool = Object.entries(CFG.tricks).filter(([k, q]) => (k === 'keg' ? g.barrel < CFG.barrel : k === 'broom' ? !g.broom : k === 'logs' ? g.logs < 2 : (g.tricks[k] || 0) < q.max))
      .map(([k, q]) => [k, q.rare ? CFG.offer.rare : k === 'keg' && g.barrel <= 2 ? 3 : 1]), out = [];
    while (out.length < CFG.offer.cards && pool.length) {
      let p = rnd(g) * pool.reduce((s, q) => s + q[1], 0), i = 0; while (i < pool.length - 1 && p >= pool[i][1]) p -= pool[i++][1];
      out.push(pool.splice(i, 1)[0][0]);
    }
    return out.length ? out : null;
  }
  // Взять хитрость. Пока выбор не сделан, время стоит
  function take(g, k) {
    if (!g.offer || !g.offer.includes(k)) return 'no'; g.offer = null; g.stats.tricks++;
    if (k === 'keg') { g.kegs[g.kegs.indexOf(false)] = true; g.barrel++; } else if (k === 'broom') g.broom++; else if (k === 'logs') g.logs = CFG.stove.most;
    else {
      const was = thick(g); g.tricks[k] = (g.tricks[k] || 0) + 1;
      if (k === 'glass') for (const j of g.jars) if (j) j.hp *= thick(g) / was;
      if (k === 'mint' && g.cat) g.cat.nap *= 1 - trick(g, 'mint');
    }
    emit(g, 'take', { k }); return '';
  }

  function create({ seed = 1, level = 0, kit = [], day = '', deck = null, twist = [], tricks = {}, home: built = {}, mode = 'norm', loan = '' } = {}) {
    const lv = CFG.levels[level]; if (!CFG.modes[mode] || day || lv.endless) mode = 'norm'; kit = [...new Set(kit)].filter(k => CFG.shelf.things[k] && useful(level, k)).slice(0, CFG.shelf.slots);
    if (!CFG.jars[loan]) loan = ''; if (loan) deck = [...(deck || lv.jars).filter(k => k !== loan), loan]; // банка на пробу: действия с ней не идут в заказы и альбом
    const g = {
      ...(loan && { loan }), v: VERSION, seed, level, mode, beat: {}, made: {}, kit, day, deck: deck ? [...new Set(deck)].filter(k => CFG.jars[k]).slice(0, Math.max(CFG.deck.slots, lv.jars.length)) : [...lv.jars], twist, odds: Object.assign({}, CFG.modes[mode].odds, ...twist.map(k => CFG.twists[k])), tricks: { ...tricks }, home: Object.fromEntries(Object.keys(CFG.home).map(k => [k, Math.min(CFG.home[k].price.length, Math.max(0, built[k] | 0))]).filter(q => q[1])), offer: null, rng: seed | 0, t: 0, status: 'play', salt: lv.salt, barrel: CFG.barrel, kegs: Array(ROWS).fill(true),
      jars: Array(ROWS * SPAN).fill(null), mold: Array(ROWS * SPAN).fill(null), holes: Array(ROWS * SPAN).fill(null), drifts: Array(ROWS * SPAN).fill(null), wind: { warn: 0, t: 0, way: 1 }, dim: !!lv.dark || twist.includes('dark'), lamp: lv.yard || lv.dark || twist.includes('dark') ? lantern() : null, night: 0, dawn: 0,
      foes: [], shots: [], lobs: [], rolls: [], pools: [], queue: [], next: 0, id: 1, storm: 0, warn: 0, logs: lv.logs || 0, heat: 0, events: [],
      score: 0, series: 0, hot: 0,
      cat: lv.cat && !twist.includes('catless') ? { on: false, nap: CFG.cat.first, r: 0, x: 0, met: [], n: 0 } : null, broom: 0,
      stats: { kings: 0, peak: 0, catKills: 0, placed: 0, opened: 0, raised: 0, crowned: 0, burst: 0, eaten: 0, killed: 0, earned: 0, cleaned: 0, salted: 0, pickled: 0, stoked: 0, frozen: 0, stolen: 0, returned: 0, chain: 0, lamplit: 0, blown: 0, plugged: 0, crawled: 0, runs: 0, paw: 0, caught: 0, series: 0, crushed: 0, melted: 0, nicked: 0, tricks: 0, thawed: 0, leapt: 0, bent: 0, spilled: 0 },
    };
    g.salt += home(g, 'salt'); g.hoop = home(g, 'hoop');
    if (has(g, 'sack')) g.salt += CFG.shelf.things.sack.salt;
    if (has(g, 'logs')) g.logs = Math.min(CFG.stove.most, g.logs + CFG.shelf.things.logs.more);
    if (g.cat) g.cat.nap *= (has(g, 'cream') || { nap: 1 }).nap * (1 - trick(g, 'mint') - home(g, 'cat'));
    if (has(g, 'broom')) g.broom = CFG.shelf.things.broom.sweeps;
    if (lv.endless) night(g, lv); else g.queue = schedule(g, plan(g));
    if (lv.drifts) snowfall(g, lv.drifts);
    return g;
  }

  const emit = (g, type, data) => g.events.push({ type, ...data });

  const ripe = jar => jar.age >= CFG.ripen[jar.lv - 1];
  // Для картинки: молодая, зрелая или заражённая плесенью
  const stage = jar => (jar.rot > 0.02 ? 'over' : ripe(jar) ? 'ripe' : 'fresh');

  // Сколько секунд ждать до зрелости
  // Какую долю порчи банка набирает за секунду: только пока на соседней клетке есть плесень
  function spoils(g, r, c) {
    const dirty = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => inside(r + a, c + b) && g.mold[idx(r + a, c + b)]);
    return dirty ? CFG.rot.guard[g.jars[idx(r, c)].lv - 1] / CFG.rot.time / (has(g, 'garlic') || { slow: 1 }).slow : 0;
  }
  // Секунд до взрыва, или Infinity, если банке ничего не грозит
  function fuse(g, r, c) { const n = spoils(g, r, c); return n ? (1 - g.jars[idx(r, c)].rot) / n : Infinity; }
  function wait(g, r, c) { const jar = g.jars[idx(r, c)]; return Math.max(0, CFG.ripen[jar.lv - 1] - jar.age) / pace(g, r, c); }
  // Как быстро банка зреет на этой клетке
  const pace = (g, r, c) => (outside(g) ? CFG.yard : CFG).zones[zoneOf(c)] * (warmed(g, r, c) ? CFG.warm : 1) * (g.heat > 0 ? CFG.stove.ripen : 1) * (1 + trick(g, 'warm') + home(g, 'warm'));
  // Доля пути: до зрелости, до полной цены или до взрыва
  function progress(jar) {
    const s = stage(jar), need = CFG.ripen[jar.lv - 1];
    return s === 'over' ? jar.rot : s === 'fresh' ? jar.age / need : Math.min(1, (jar.age - need) / CFG.refund.time);
  }

  // Сколько соли вложено в банку вместе с закатками
  function spent(g, jar) { let sum = CFG.jars[jar.kind].cost; for (let n = jar.gift ? 2 : 1; n < jar.lv; n++) sum += upCost(g, jar.kind, n); return sum; }
  const comboLeft = g => g.combo ? Math.max(0, 2.5 - (g.t - g.combo.t)) : 0;
  const comboBonus = g => comboLeft(g) > 0 ? Math.min(3, g.combo.n) : 0;
  function refund(g, jar) {
    const f = CFG.refund, n = jar.lv - 1;
    return 5 * comboBonus(g) + Math.round(spent(g, jar) * (ripe(jar) ? f.from[n] + (f.to[n] - f.from[n]) * Math.min(1, (jar.age - CFG.ripen[n]) / f.time) : f.young));
  }

  // Серия засола: чем больше врагов подряд погибло в рассоле, тем дороже следующий
  const times = g => (g.hot > 0 ? Math.min(CFG.points.most, g.series + 1) : 1);
  function streak(g) { g.series = g.hot > 0 ? g.series + 1 : 1; g.hot = CFG.points.gap; g.stats.series = Math.max(g.stats.series, g.series); return times(g); }

  // how: чем бьют. Снегу страшны только рассол и огонь (и метла), от остального снеговик даже не вздрогнет
  function hit(g, foe, damage, how) {
    if (foe.hp <= 0) return true;
    if (CFG.foes[foe.kind].snow && how !== 'broom') { damage *= { brine: CFG.snow.open, fire: CFG.snow.fire }[how] || 0; if (!damage) return false; }
    if (foe.armor > 0) return chip(foe, damage * (how ? CFG.kara.sharp : CFG.kara.dull));
    foe.hp -= damage; foe.flash = 0.12; return true;
  }

  // Ледяной доспех: пока он цел, до самого Карачуна не добраться
  function chip(f, damage) { f.armor = Math.max(0, f.armor - damage); f.flash = 0.12; if (!f.armor) f.broken = true; return true; }

  const covers = (f, r) => (CFG.foes[f.kind].boss ? Math.abs(f.row - r) <= 1 : f.row === r);
  const aloft = f => f.high > 0.15 || !!f.under; // сорока высоко, крот под землёй: не достать ни того, ни другого
  // Мушка и сквозняк летят выше кружочков и хрена. Горящий кружок сквозняка всё-таки берёт: он ледяной. А мыши бегут под кружочками, но не под хреном
  const over = (f, fire, blade) => { const foe = CFG.foes[f.kind]; return foe.slips ? !blade : !!foe.lofty && !(fire && foe.icy); };
  const within = (p, r, x) => Math.abs(r - p.r) <= p.n && Math.abs(x - p.c - 0.5) <= p.n + 0.5;
  const poolsAt = (g, f) => g.pools.filter(p => within(p, CFG.foes[f.kind].boss ? Math.max(f.row - 1, Math.min(f.row + 1, p.r)) : f.row, f.x));

  // ---------- темнота и фонарь
  const under = (g, r, x) => { const L = g.lamp; return !!L && L.out <= 0 && Math.abs(r - L.r) <= CFG.dark.near && Math.abs(x - L.c - 0.5) <= wide(g); };
  // Видно ли, что происходит в этом месте
  function lit(g, r, x) {
    const D = CFG.dark; if (!g.dim || g.heat > 0 || x < D.stove || x >= D.door || under(g, r, x)) return true;
    if (g.pools.some(p => (p.len - p.t < D.flash || CFG.jars[p.kind].pool.glow) && within(p, r, x))) return true;
    return !!warmed(g, r, Math.min(COLS - 1, Math.floor(x))) || g.foes.some(f => CFG.foes[f.kind].shines && !f.under && f.hp > 0 && Math.abs(f.row - r) <= 1 && Math.abs(f.x - x) <= 1.5);
  }
  const seen = (g, f) => f.burn > 0 || f.spot > 0 || (CFG.foes[f.kind].boss ? [-1, 0, 1].some(d => lit(g, f.row + d, f.x)) : lit(g, f.row, f.x));
  // Перевесить фонарь. Задутый при этом загорается снова
  function carry(g, r, c) {
    const L = g.lamp; if (g.status !== 'play' || !L || !inside(r, c)) return 'no';
    L.tr = r; L.tc = c; L.out = Math.min(L.out, CFG.dark.relight); emit(g, 'carry', { r, c }); return '';
  }
  function douse(g) { const L = g.lamp; if (!L || L.out > 0 || g.heat > 0 || outside(g)) return; L.out = CFG.dark.out; g.stats.blown++; emit(g, 'blown', { r: L.r, c: L.c }); }
  function stepLamp(g, dt) {
    const L = g.lamp, a = L.tr - L.r, b = L.tc - L.c, far = Math.hypot(a, b), k = far > 0 ? Math.min(1, CFG.dark.speed * dt / far) : 0; L.r += a * k; L.c += b * k;
    if (L.out > 0) { L.out = g.heat > 0 ? 0 : L.out - dt; if (L.out <= 0) { L.out = 0; emit(g, 'relit', { r: L.r, c: L.c }); } }
  }

  // Отбросить назад. Йети не сдвинуть, а сорока с испугу улетает
  function shove(f, push) {
    const foe = CFG.foes[f.kind];
    if (foe.thief) f.away = true; else if (!foe.boss) { f.x = Math.min(COLS, f.x + push); f.tossed = 0.5; if (f.rush === 1) f.rush = 2; }
  }

  function area(g, r, c, damage, push, reach = 1.5, wet = false) {
    for (const f of g.foes) {
      if (aloft(f) || Math.abs(f.row - r) > Math.floor(reach) + (CFG.foes[f.kind].boss ? 1 : 0) || Math.abs(f.x - c - 0.5) > reach) continue;
      hit(g, f, damage, wet && 'brine'); f.wet = wet || f.wet;
      if (push) shove(f, push);
    }
  }

  // Сбитень греет соседей: их не берёт метель, и зреют они быстрее. Возвращает, во сколько раз они ещё и быстрее бьют
  function warmed(g, r, c) {
    let best = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const j = inside(r + a, c + b) && g.jars[idx(r + a, c + b)];
      if (j && CFG.jars[j.kind].warms) best = Math.max(best, spec(j).haste || 1);
    }
    if (!best && outside(g) && under(g, r, c + 0.5)) best = 1; // жаровня греет, как сбитень
    if (!best && g.pools.some(p => CFG.jars[p.kind].pool.warm && within(p, r, c + 0.5))) best = 1; // лужа сбитня тоже греет
    return best;
  }

  // Соседи делят сторону клетки. Несколько одинаковых соседей не умножают эффект.
  const sides = [[0,1],[0,-1],[1,0],[-1,0]];
  const partners = Object.fromEntries(CFG.pairs.map(([a,b]) => [a,b]));
  function paired(g, r, c) {
    const j = g.jars[idx(r,c)], partner = j && partners[j.kind];
    return !!partner && !j.ice && sides.some(([a,b]) => {
      const other = inside(r+a,c+b) && g.jars[idx(r+a,c+b)];
      return other?.kind === partner && !other.ice;
    });
  }

  // «Последний рассол»: на поле уже стоят зрелые банки, сами они молчат. Две волны надо пережить тремя вскрытиями, не пустив к бочкам никого
  function puzzle(i = 0) {
    const q = CFG.puzzles[i] || CFG.puzzles[0], g = create({ level: CFG.levels.findIndex(l => l.id === 'cab'), seed: 1, deck: [] });
    g.trial = true; g.puzzle = { i: CFG.puzzles.indexOf(q), left: CFG.brines }; g.salt = 0; g.odds = { ...g.odds, speed: 1.6, drip: 0 };
    for (const [kind, r, c, lv] of q.jars) g.jars[idx(r, c)] = { id: g.id++, kind, lv, rot: 0, age: 99, hp: CFG.jars[kind].tiers[lv - 1].hp, cd: 0, hurt: 0, ice: 0 };
    g.queue = q.waves.flatMap(([t, ...list], n) => [{ t, turn: n + 1 }, ...list.map(([kind, row, x]) => ({ t: t + 0.1, kind, row, x }))]);
    g.next = 0; return g;
  }
  // Вскрывать больше нечем, и лужи высохли: дальше гости дойдут до бочек сами, ждать незачем
  const stuck = g => g.puzzle && (g.barrel < CFG.barrel || (!g.pools.length && !g.lobs.length && !g.rolls.length && (g.foes.length || g.next < g.queue.length) && (!g.puzzle.left || !g.jars.some(Boolean))));

  function canPlace(g, kind, r, c) {
    if (g.status !== 'play' || !inside(r, c) || !g.deck.includes(kind)) return 'no';
    if (g.jars[idx(r, c)]) return 'busy';
    if (g.mold[idx(r, c)]) return 'mold';
    if (g.drifts[idx(r, c)]) return 'snow';
    if (g.salt < CFG.jars[kind].cost) return 'salt';
    return '';
  }

  // Новая банка на клетке. С хитростью она сразу второго уровня, но соль за первую закатку не вернётся: её и не тратили
  function fill(g, kind, r, c, lv) { const jar = g.jars[idx(r, c)] = { id: g.id++, kind, lv, age: 0, rot: 0, hp: 0, cd: CFG.jars[kind].salt ? CFG.jars[kind].every : 0.4, hurt: 0, ice: 0, ...(lv > 1 && { gift: true }) }; jar.hp = full(g, jar); }


  function place(g, kind, r, c) {
    const why = canPlace(g, kind, r, c);
    if (why) return why;
    g.salt -= CFG.jars[kind].cost;
    fill(g, kind, r, c, g.tricks.ready && topOf(g) > 1 ? 2 : 1);
    g.stats.placed++;
    if (kind !== g.loan) (g.made ||= {})[kind] = (g.made[kind] || 0) + 1;
    emit(g, 'place', { r, c, kind });
    for (const [a,b] of [[0,0], ...sides]) {
      if (!inside(r+a,c+b) || !paired(g,r+a,c+b)) continue;
      const first = g.jars[idx(r+a,c+b)].kind;
      if ((!a && !b) || partners[first] === kind) emit(g, 'pair', { r:r+a, c:c+b, kind:first });
    }
    if (g.holes[idx(r, c)]) plug(g, r, c, 'jar');
    return '';
  }

  // Нору затыкают банкой или заливают рассолом
  function plug(g, r, c, how) { g.holes[idx(r, c)] = null; g.stats.plugged++; emit(g, 'plug', { r, c, how }); }

  // Закатать: банка поднимается на уровень, снова цела и зреет заново. Возвращает причину отказа
  function canRaise(g, r, c) {
    const jar = inside(r, c) && g.jars[idx(r, c)];
    if (g.status !== 'play' || !jar || g.puzzle) return 'no';
    if (jar.lv >= topOf(g)) return 'top';
    if (jar.ice > 0) return 'ice';
    if (!ripe(jar)) return 'fresh';
    if (g.salt < upCost(g, jar.kind, jar.lv)) return 'salt';
    return '';
  }

  function raise(g, r, c) {
    const why = canRaise(g, r, c);
    if (why) return why;
    const jar = g.jars[idx(r, c)];
    g.salt -= upCost(g, jar.kind, jar.lv);
    jar.lv++; jar.age = 0; jar.rot = 0; jar.hp = full(g, jar); if (!spec(jar).salt) jar.cd = 0.4;
    area(g, r, c, (g.tricks.clap || 0) * CFG.tricks.clap.damage, CFG.clap * (1 + trick(g, 'clap')));
    g.stats.raised++; if (jar.lv === 3) {
      g.stats.crowned++;
      if (jar.kind === 'cuke') g.stats.kings = (g.stats.kings || 0) + 1;
    }
    emit(g, 'raise', { r, c, kind: jar.kind, lv: jar.lv });
    return '';
  }

  // Заражённую банку можно вскрыть и незрелой, чтобы спасти хотя бы часть соли
  function canOpen(g, r, c, free) {
    const jar = inside(r, c) && g.jars[idx(r, c)];
    if (g.status !== 'play' || !jar) return 'no';
    if (g.puzzle && !free && !g.puzzle.left) return 'spent';
    if (jar.ice > 0) return 'ice';
    return ripe(jar) || jar.rot > 0.02 ? '' : 'fresh';
  }

  // free: банку открыла соседняя, на счёт вскрытий это не идёт
  function open(g, r, c, free) {
    const why = canOpen(g, r, c, free);
    if (why) return why;
    if (g.puzzle && !free) g.puzzle.left--;
    // Окно цепочки измеряется игровым временем, поэтому пауза его не тратит.
    const chain = comboLeft(g) > 0 ? g.combo.n + 1 : 1;
    const bonus = comboBonus(g), linked = paired(g,r,c);
    g.stats.volley = Math.max(g.stats.volley || 0, chain);
    g.stats.bonus = (g.stats.bonus || 0) + 10 * bonus;
    const jar = g.jars[idx(r, c)], salt = refund(g, jar), len = CFG.brine.len[jar.lv - 1] * (has(g, 'ladle') || { len: 1 }).len, o = spec(jar).open, k = CFG.open.power[jar.lv - 1] * (1 + 0.15 * bonus) * (1 + trick(g, 'brew') + home(g, 'brine')), reach = CFG.open.reach[jar.lv - 1], n = Math.floor(reach);
    g.combo = { t:g.t, n:chain };
    const before = g.stats.opened;
    g.salt += salt; g.stats.peak = Math.max(g.stats.peak || 0, Math.floor(g.salt)); g.stats.earned += salt; const nth = ++g.stats.opened;
    g.jars[idx(r, c)] = null;
    g.pools.push({ id: g.id++, r, c, n, kind: jar.kind, t: len, len });
    area(g, r, c, o.damage * k, o.push && o.push * (0.7 + jar.lv * 0.3), reach, true);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      if (!inside(r + a, c + b)) continue; const i = idx(r + a, c + b);
      if (g.mold[i]) { g.mold[i] = null; g.stats.cleaned++; } if (g.holes[i]) plug(g, r + a, c + b, 'brine'); if (g.drifts[i]) thaw(g, i);
    }
    if (o.stun) for (const f of g.foes) {
      if (!aloft(f) && !CFG.foes[f.kind].boss && Math.abs(f.row-r) <= n && Math.abs(f.x-c-0.5) <= reach)
        f.dizzy = Math.max(f.dizzy || 0, o.stun);
    }
    if (linked && jar.kind === 'horse') {
      for (const f of g.foes) if (covers(f,r) && !aloft(f)) hit(g,f,52,'fire');
      emit(g,'flare',{r,c});
    }
    if (o.row) for (const f of g.foes) if (covers(f, r) && !aloft(f)) hit(g, f, o.row * (1 + trick(g, 'brew') + home(g, 'brine')), 'fire');
    if (o.gust) for (const f of g.foes) if (CFG.foes[f.kind].flies && !aloft(f) && Math.abs(f.row - r) <= 1) { hit(g, f, o.damage * k); shove(f, o.gust); }
    if (o.roll) for (let a = -1; a <= 1; a++) roll(g, r + a, c + 0.5, o.damage * k);
    if (o.heal) for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const j = inside(r + a, c + b) && g.jars[idx(r + a, c + b)];
      if (j) { j.hp = full(g, j); j.ice = 0; j.rot = 0; }
    }
    emit(g, 'open', { r, c, kind: jar.kind, lv: jar.lv, salt, chain });
    if (linked && jar.kind === 'kvas') for (const [a,b] of sides) {
      const j = inside(r+a,c+b) && g.jars[idx(r+a,c+b)];
      if (j?.kind === 'cuke' && ripe(j)) open(g,r+a,c+b,true);
    }
    if (o.chain) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) open(g, r + a, c + b, true);
    if (o.chain) g.stats.chain = Math.max(g.stats.chain, g.stats.opened - before - 1);
    if (g.tricks.bottom && nth % CFG.tricks.bottom.every === 0) { fill(g, jar.kind, r, c, 1); emit(g, 'refill', { r, c, kind: jar.kind }); }
    return '';
  }

  // Во второй ночи выбираем момент для подсказки. На поле только огурцы и плесневики.
  function opening(g) {
    if (g.day || CFG.levels[g.level].id !== 'open' || g.stats.opened || g.status !== 'play') return null;
    for (const [i,j] of g.jars.entries()) {
      if (!j || j.kind === g.loan || !ripe(j) || canOpen(g,rowOf(i),colOf(i))) continue;
      const reach = CFG.open.reach[j.lv-1], damage = spec(j).open.damage * CFG.open.power[j.lv-1] * (1 + home(g,'brine'));
      const crowd = g.foes.filter(f => f.hp > 0 && Math.abs(f.row-rowOf(i)) <= Math.floor(reach) && Math.abs(f.x-colOf(i)-0.5) <= reach);
      if (crowd.length >= 2 || crowd.some(f => f.hp <= damage)) return { id:j.id, r:rowOf(i), c:colOf(i), lv:j.lv, reach, n:crowd.length };
    }
    return null;
  }

  // Достанет ли вскрытие этой банки хоть одного снеговика
  function melts(g, r, c) {
    if (canOpen(g, r, c)) return false; const reach = CFG.open.reach[g.jars[idx(r, c)].lv - 1];
    return g.foes.some(f => CFG.foes[f.kind].snow && f.hp > 0 && Math.abs(f.row - r) <= Math.floor(reach) && Math.abs(f.x - c - 0.5) <= reach);
  }

  // Полено в печь: лёд тает, метель стихает, банки зреют втрое быстрее, а ледяным врагам плохеет
  const canStoke = g => (g.status !== 'play' || CFG.levels[g.level].logs === undefined ? 'no' : g.heat > 0 ? 'hot' : g.logs < 1 ? 'log' : '');
  function stoke(g) {
    const why = canStoke(g);
    if (why) return why;
    g.logs--; g.heat = heatLen(g); g.storm = g.warn = 0; g.stats.stoked++; if (g.lamp) g.lamp.out = 0;
    const thawed = []; g.jars.forEach((j, i) => { if (j && j.ice > 0) { j.ice = 0; thawed.push(i); } });
    emit(g, 'stoke', { thawed });
    return '';
  }

  // На рассоле плесень не растёт
  const addMold = (g, r, c) => { const i = idx(r, c); if (!g.puzzle && !g.jars[i] && !g.mold[i] && !g.holes[i] && !g.drifts[i] && !g.pools.some(p => within(p, r, c + 0.5))) g.mold[i] = { age: 0 }; };
  // Сугробы: банку на такую клетку не поставить. Тают у жаровни, рядом со сбитнем, от рассола и от жара печи
  function snowfall(g, n) {
    const free = g.jars.map((j, i) => i).filter(i => colOf(i) > 0 && colOf(i) < COLS - 1 && !g.jars[i] && !g.mold[i] && !g.holes[i] && !g.drifts[i] && !warmed(g, rowOf(i), colOf(i)));
    while (n-- > 0 && free.length) heap(g, free.splice(Math.floor(rnd(g) * free.length), 1)[0]);
  }
  function heap(g, i) { g.drifts[i] = { melt: 0 }; emit(g, 'heap', { r: rowOf(i), c: colOf(i) }); }
  function thaw(g, i) { g.drifts[i] = null; g.stats.thawed++; emit(g, 'thaw', { r: rowOf(i), c: colOf(i) }); }
  function stepDrifts(g, dt) {
    g.drifts.forEach((q, i) => { if (!q || !(g.heat > 0 || warmed(g, rowOf(i), colOf(i)))) return; q.melt += dt / CFG.yard.melt; if (q.melt >= 1) thaw(g, i); });
  }
  const blow = (g, warn) => { Object.assign(g.wind, { warn, way: rnd(g) < 0.5 ? -1 : 1 }); emit(g, 'gust', { way: g.wind.way, warn }); };
  const freeze = (g, jar, time) => { if (g.heat > 0) return false; if (jar.ice <= 0) g.stats.frozen++; jar.ice = Math.max(jar.ice, time); return true; };

  function stepJars(g, dt) {
    for (let r = 0; r < ROWS; r++) for (let c = LEFT; c < COLS; c++) {
      const i = idx(r, c), jar = g.jars[i];
      if (!jar) continue;
      if (jar.hp <= 0) {
        g.jars[i] = null; if (jar.flat) { g.stats.crushed++; emit(g, 'crushed', { r, c }); } else { g.stats.eaten++; addMold(g, r, c); emit(g, 'eaten', { r, c }); }
        continue;
      }
      if (g.puzzle) { jar.hurt = Math.max(0, jar.hurt - dt); continue; }
      const rotting = spoils(g, r, c);
      const warm = warmed(g, r, c);
      jar.hurt = Math.max(0, jar.hurt - dt);
      if (g.storm > 0 && c >= coldFrom(g) && !warm) freeze(g, jar, 0.3);
      if (jar.ice > 0) { jar.ice = warm ? 0 : Math.max(0, jar.ice - dt); if (jar.ice > 0) continue; }
      jar.age += dt * pace(g, r, c);
      // сама по себе банка не взрывается: её портит плесень на соседней клетке
      jar.rot = rotting ? jar.rot + dt * rotting : Math.max(0, jar.rot - dt / CFG.rot.heal);
      if (jar.rot >= 1) {
        g.jars[i] = null; g.stats.burst++;
        area(g, r, c, CFG.burst.damage, 0); addMold(g, r, c); emit(g, 'burst', { r, c });
        continue;
      }
      const q = spec(jar);
      const linked = paired(g, r, c);
      if (linked && jar.kind === 'cab') jar.hp = Math.min(full(g,jar), jar.hp + 12 * dt);
      if (q.tears) for (const f of g.foes) {
        if (!aloft(f) && Math.abs(f.row-r) <= Math.floor(q.range) && Math.abs(f.x-c-0.5) <= q.range)
          f.tears = Math.max(f.tears || 0, q.tears);
      }
      if (q.mend && jar.hurt <= 0) jar.hp = Math.min(full(g, jar), jar.hp + q.mend * dt);
      if (q.burn) for (const f of g.foes) if (f.hp > 0 && !aloft(f) && Math.abs(f.row - r) <= (CFG.foes[f.kind].boss ? 2 : 1) && Math.abs(f.x - c - 0.5) <= 1.5) scorch(f, q.burn * dt);
      if (jar.held > 0) { jar.held -= dt; continue; } // на крышке сидит сорока, не до стрельбы
      if (!q.every) continue;
      const speed = linked && q.shots ? 1.25 : linked && q.repel ? 4/3 : 1;
      jar.cd -= dt * (warm || 1) * speed;
      if (jar.cd > 0) continue;
      if (q.salt) { jar.cd = q.every; g.salt += q.salt; g.stats.earned += q.salt; emit(g, 'grow', { r, c, salt: q.salt }); continue; }
      if (q.repel) {
        const targets = g.foes.filter(f => f.hp > 0 && !aloft(f) && !CFG.foes[f.kind].boss && !CFG.foes[f.kind].snow &&
          Math.abs(f.row-r) <= Math.floor(q.range) && Math.abs(f.x-c-0.5) <= q.range);
        if (!targets.length) { jar.cd = 0; continue; }
        for (const f of targets) { hit(g,f,q.damage * keen(g,jar.kind)); shove(f,q.repel); }
        jar.cd = q.every; emit(g,'shoot',{r,c,kind:jar.kind,lv:jar.lv}); continue;
      }
      if (q.lob || q.roll) { if (toss(g, r, c, q, keen(g, jar.kind) * (linked && q.tomato ? 1.3 : 1))) { jar.cd = q.every; emit(g, 'shoot', { r, c, kind: jar.kind, lv: jar.lv }); } else jar.cd = 0; continue; }
      const torch = q.shots && g.jars.some((j, n) => j && j.ice <= 0 && spec(j).torch && rowOf(n) === r && colOf(n) > c);
      const blind = g.dim && q.range > 3, slant = q.shots && g.wind.t > 0 ? g.wind.way : 0; // в темноте издали не прицелиться, а хрен бьёт на ощупь
      const aim = g.foes.filter(f => {
        const d = f.x - c, flies = CFG.foes[f.kind].flies;
        if (f.hp <= 0 || aloft(f) || d > q.range || (blind && d > CFG.dark.touch && !seen(g, f)) || (q.air ? !flies : !q.rows && over(f, torch, !q.shots))) return false;
        if (q.sweep) return d > -1.2 && (covers(f, r) || Math.abs(f.row - r) <= 1);
        return (d > -0.3 || q.rows > 1) && (covers(f, r) || (slant && d > CFG.wind.bend && covers(f, r + slant)) || Math.abs(f.row - r) <= (q.rows || 0));
      }).sort((a, b) => (q.rows ? !!CFG.foes[b.kind].flies - !!CFG.foes[a.kind].flies : 0) || a.x - b.x);
      if (!aim.length) { jar.cd = 0; continue; }
      jar.cd = q.every;
      if (q.shots) for (let n = 0; n < q.shots; n++) g.shots.push({ row: r, x: c + 0.6 - n * 0.34, damage: q.damage * keen(g, jar.kind), pierce: q.pierce || 0 });
      else for (const f of aim.slice(0, q.sweep ? aim.length : q.multi || 1)) if (!hit(g, f, q.damage * keen(g, jar.kind))) emit(g, 'poof', { r: f.row, x: f.x });
      for (const f of aim.slice(0, q.multi || 1)) emit(g, 'shoot', { r, c, kind: jar.kind, lv: jar.lv, x: f.x, tr: f.row });
    }
  }

  // Пробка кваса летит навесом туда, где в ряду гуще всего, а яблоко катится по полу. Возвращает, было ли в кого
  function toss(g, r, c, q, k) {
    const near = q.roll === 3 || q.lob > 1.2 ? 1 : 0;
    const list = g.foes.filter(f => { const d = f.x - c - 0.5; return f.hp > 0 && !aloft(f) && !(q.roll && CFG.foes[f.kind].flies) && d > (q.lob ? 0.8 : -0.2) && d <= q.range && (covers(f, r) || Math.abs(f.row - r) <= near) && !(g.dim && d > CFG.dark.touch && !seen(g, f)); });
    if (!list.length) return false;
    if (q.roll) { for (let a = -near; a <= near; a++) roll(g, r + a, c + 0.7, q.damage * k); return true; }
    const crowd = f => list.filter(o => Math.abs(o.x - f.x) <= q.lob).length, best = list.reduce((a, b) => { const x = crowd(a), y = crowd(b); return y > x || (y === x && b.x < a.x) ? b : a; });
    const len = 0.45 + (best.x - c) / CFG.toss.speed, go = best.eating || best.dizzy > 0 ? 0 : CFG.foes[best.kind].speed * len;
    g.lobs.push({ id: g.id++, r, from: c + 0.5, x: best.x - go, t: 0, len, reach: q.lob, wide: near, damage: q.damage * k, foam: q.foam || 0, tomato: !!q.tomato }); return true;
  }
  function roll(g, row, x, damage) { if (row >= 0 && row < ROWS) g.rolls.push({ id: g.id++, row, x, damage, met: [] }); }

  function stepToss(g, dt) {
    for (const s of g.lobs) {
      s.t += dt; if (s.t < s.len) continue; s.dead = true; let n = 0;
      for (const f of g.foes) {
        if (f.hp <= 0 || aloft(f) || !(covers(f, s.r) || Math.abs(f.row - s.r) <= s.wide) || Math.abs(f.x - s.x) > s.reach) continue;
        if (hit(g, f, s.damage)) n++; else emit(g, 'poof', { r: f.row, x: f.x }); if (s.foam && !CFG.foes[f.kind].boss) f.foam = Math.max(f.foam || 0, s.foam);
      }
      emit(g, 'plop', { tomato: !!s.tomato, r: s.r, x: s.x, reach: s.reach, n });
    }
    // яблоко сбивает каждого по разу. В снеговике и в йети оно застревает, а мышей давит: они бегут по полу
    for (const a of g.rolls) {
      const from = a.x; a.x += CFG.toss.roll * dt;
      for (const f of g.foes) {
        const foe = CFG.foes[f.kind]; if (f.hp <= 0 || aloft(f) || foe.flies || !covers(f, a.row) || f.x < from - 0.5 || f.x > a.x + 0.15 || a.met.includes(f.id)) continue;
        a.met.push(f.id); const ok = hit(g, f, a.damage); if (ok && !foe.boss) shove(f, CFG.toss.bump);
        emit(g, ok ? 'bonk' : 'poof', { r: a.row, x: f.x }); if (foe.boss || foe.snow) { a.dead = true; break; }
      }
    }
    g.lobs = g.lobs.filter(s => !s.dead); g.rolls = g.rolls.filter(a => !a.dead && a.x < COLS + 0.6);
  }

  // Нож точит кружочки, тёрка всё остальное
  const keen = (g, kind) => 1 + home(g, 'edge') + (kind === 'cuke' ? trick(g, 'knife') : trick(g, 'grater'));

  function stepShots(g, dt) {
    for (const s of g.shots) {
      const from = s.x; s.x += 7 * dt;
      // ветер сносит дольку вбок: пролетит bend клеток и окажется в соседнем ряду, а с крайнего улетит за забор
      if (g.wind.t > 0 && !s.bent) { s.slip = (s.slip || 0) + 7 * dt / CFG.wind.bend; s.way = g.wind.way; if (s.slip >= 1) { s.slip = 0; s.bent = true; s.row += s.way; if (s.row < 0 || s.row >= ROWS) { s.dead = true; continue; } } }
      // кружок пролетает над горячим сбитнем третьего уровня и загорается
      if (!s.fire) { const j = inside(s.row, Math.floor(s.x)) && g.jars[idx(s.row, Math.floor(s.x))], hot = j && j.ice <= 0 && spec(j).torch; if (hot) { s.fire = true; s.damage *= hot; } }
      let target = null;
      for (const f of g.foes) {
        if (covers(f, s.row) && f.hp > 0 && !aloft(f) && !over(f, s.fire) && f.id !== s.seen && f.x >= from - 0.7 && f.x <= s.x && (!target || f.x < target.x)) target = f;
      }
      if (target) {
        const hard = CFG.foes[target.kind].hard && g.heat <= 0 && !s.fire; // от льда кружочки отскакивают, пока печь не в жару и сами они не горят
        const soft = !hard && !hit(g, target, s.damage, s.fire && 'fire'); // а в снегу застревают
        if (s.bent) g.stats.bent++;
        s.dead = !s.pierce || hard || soft; s.pierce--; s.seen = target.id; // коронованный огурец пробивает насквозь
        emit(g, hard ? 'clang' : soft ? 'poof' : 'hit', { r: s.row, x: target.x, fire: !!s.fire });
      }
    }
    g.shots = g.shots.filter(s => !s.dead && s.x < COLS + 0.5);
  }

  const spawn = (g, kind, row, x, more) => { const hp = Math.round(CFG.foes[kind].hp * (g.night > CFG.tough.from ? CFG.tough.grow ** (g.night - CFG.tough.from) : 1) * (g.odds.hp || 1)); g.foes.push({ id: g.id++, kind, row, x, hp, max: hp, flash: 0, eating: false, tossed: 0, cd: 6, ...(CFG.foes[kind].armor && { armor: CFG.foes[kind].armor * (g.odds.hp || 1) }), ...(CFG.foes[kind].sleds && { ride: true }), ...(CFG.foes[kind].bombs && { load: true }), ...more }); };

  // Сорока выбирает самую прокачанную банку: ей нужна корона. Без короны сойдёт шарф, без шарфа крышка
  function mark(g, f) {
    let best = -1, top = 0;
    g.jars.forEach((j, i) => { if (!j || g.foes.some(q => q !== f && q.at === i && !q.loot)) return; const v = j.lv * 10 + rnd(g) * 5; if (v > top) { top = v; best = i; } });
    if (best < 0) { f.away = true; return; }
    f.at = best; f.prey = g.jars[best].id; f.row = rowOf(best); f.x = colOf(best) + 0.5; f.peck = 0;
  }

  function stepThief(g, f, dt) {
    const T = CFG.thief;
    if (f.away) {
      f.x += T.flee * dt; f.high = 0;
      if (f.x > COLS + 0.6) { f.hp = 0; f.gone = true; if (f.loot) { g.stats.stolen++; emit(g, 'stolen', { r: f.row, lv: f.loot.lv }); } }
      return;
    }
    let jar = g.jars[f.at];
    if (!jar || jar.id !== f.prey) { mark(g, f); if (f.away) return; f.high = Math.max(f.high, 0.6); jar = g.jars[f.at]; }
    if (f.high > 0) { f.high = Math.max(0, f.high - dt / T.dive); return; }
    f.peck += dt; jar.held = 0.2;
    if (f.peck < T.peck) return;
    f.loot = { i: f.at, id: jar.id, lv: jar.lv, kind: jar.kind }; f.away = true;
    if (jar.lv > 1) { jar.lv--; jar.hp = Math.min(jar.hp, full(g, jar)); jar.age = CFG.ripen[jar.lv - 1]; } else jar.age = 0;
    emit(g, 'theft', { r: f.row, c: colOf(f.at), lv: f.loot.lv, kind: jar.kind });
  }

  // Сбитая сорока роняет добычу: корона возвращается на свою банку, а если банки уже нет, то соль
  function giveBack(g, f) {
    const q = f.loot, j = g.jars[q.i], home = j && j.id === q.id;
    if (q.lv > 1 && home && j.lv === q.lv - 1) { const was = full(g, j); j.lv++; j.hp += full(g, j) - was; } else if (q.lv > 1) g.salt += Math.round(CFG.jars[q.kind].up[q.lv - 2].cost * CFG.refund.up);
    g.stats.returned++;
    emit(g, 'returned', { r: rowOf(q.i), c: colOf(q.i), x: f.x, tr: f.row, lv: q.lv });
  }

  // Метла выметает первого, кто дошёл до бочек, вместе со всем его рядом
  function sweep(g, r) { g.broom--; for (const f of g.foes) if (covers(f, r) && !CFG.foes[f.kind].boss && !f.under) hit(g, f, 9999, 'broom'); emit(g, 'broom', { r }); }

  // ---------- кот
  const canCat = g => (g.status !== 'play' || !g.cat ? 'no' : g.cat.on ? 'busy' : g.cat.nap > 0 ? 'nap' : '');
  function cat(g, r) {
    const why = r >= 0 && r < ROWS ? canCat(g) : 'no'; if (why) return why;
    Object.assign(g.cat, { on: true, r, x: -0.8, met: [], n: 0, kills: 0, nap: CFG.cat.nap * (has(g, 'cream') || { nap: 1 }).nap * (1 - trick(g, 'mint') - home(g, 'cat')) }); g.stats.runs++; emit(g, 'cat', { r }); return '';
  }
  // Кот бежит слева направо и цепляет каждого по разу. Мелочь сбивает, крота и сороку ловит, йети останавливает взглядом, об ежа колется, а сквозняка не замечает
  function stepCat(g, dt) {
    const C = CFG.cat, k = g.cat;
    if (!k.on) { if (k.nap > 0) { k.nap = Math.max(0, k.nap - dt * (g.heat > 0 ? CFG.stove.ripen : 1)); if (k.nap <= 0) emit(g, 'wake', {}); } return; }
    const from = k.x; k.x += C.run * dt;
    for (const f of [...g.foes].sort((a, b) => a.x - b.x)) {
      const foe = CFG.foes[f.kind]; if (f.hp <= 0 || f.high > 0.15 || f.kind === 'ghost' || !covers(f, k.r) || f.x < from - 0.7 || f.x > k.x || k.met.includes(f.id)) continue;
      k.met.push(f.id); const how = foe.hard ? 'ouch' : foe.boss ? 'stare' : foe.digs || foe.thief ? 'catch' : 'swipe'; emit(g, 'paw', { r: f.row, x: f.x, how, kind: f.kind });
      if (how === 'ouch') { k.on = false; break; }
      g.stats.paw = Math.max(g.stats.paw, ++k.n);
      if (how === 'stare') f.dizzy = C.stare; else if (how === 'catch') { f.under = false; f.high = 0; g.stats.caught++; hit(g, f, 9999); } else { hit(g, f, C.hit); shove(f, C.push); f.dizzy = C.dizzy; f.spot = C.spot; }
      if (f.hp <= 0) {
        k.kills = (k.kills || 0) + 1;
        g.stats.catKills = Math.max(g.stats.catKills || 0, k.kills);
      }
    }
    if (k.x > COLS + 0.6) k.on = false;
    if (!k.on) emit(g, 'home', { r: k.r, x: k.x, n: k.n });
  }

  // Враг дошёл до бочек: разбивает целую в своём ряду или ближайшую
  function leak(g, f) {
    if (g.broom > 0 && !CFG.foes[f.kind].boss) return sweep(g, f.row);
    f.hp = 0; f.gone = true;
    let best = -1;
    for (let r = 0; r < ROWS; r++) if (g.kegs[r] && (best < 0 || Math.abs(r - f.row) < Math.abs(best - f.row))) best = r;
    if (!CFG.foes[f.kind].boss && best >= 0 && g.hoop > 0) { g.hoop--; emit(g, 'hoop', { r: best }); return; }
    if (CFG.foes[f.kind].boss) { g.kegs.fill(false); g.barrel = 0; } else if (best >= 0) { g.kegs[best] = false; g.barrel--; }
    g.lastLeak = { kind: f.kind, row: f.row, at: Math.floor(g.t) };
    emit(g, 'leak', { r: best < 0 ? f.row : best });
  }

  // Крот роет под банками. Рассол над ходом выгоняет его наверх оглушённым, иначе он сам вылезает и оставляет нору
  function tunnel(g, f, dt) {
    const D = CFG.dig, c = Math.floor(f.x); f.x -= D.speed * dt;
    if (g.pools.some(p => within(p, f.row, f.x))) { f.under = false; f.dizzy = D.dizzy; f.wet = true; emit(g, 'flood', { r: f.row, x: f.x }); return; }
    let goal = f.exit; while (goal < COLS - 1 && (g.jars[idx(f.row, goal)] || g.holes[idx(f.row, goal)])) goal++; // занято, значит, вылезет правее
    if (f.x > goal + 0.5) return;
    const i = idx(f.row, Math.min(COLS - 1, Math.max(LEFT, c))); f.under = false; f.dizzy = D.climb; f.climb = D.climb;
    if (!g.jars[i] && !g.holes[i]) { g.mold[i] = null; g.holes[i] = { t: D.every, left: D.left }; }
    emit(g, 'dig', { r: f.row, x: f.x, c });
  }
  function stepHoles(g, dt) {
    g.holes.forEach((h, i) => {
      if (!h || (h.t -= dt) > 0) return; const r = rowOf(i), c = colOf(i);
      spawn(g, 'spore', r, c + 0.5, { climb: CFG.dig.climb, dizzy: CFG.dig.climb }); g.stats.crawled++; h.t = CFG.dig.every; emit(g, 'crawl', { r, c });
      if (--h.left <= 0) g.holes[i] = null;
    });
  }

  // Огонь: снеговик от него тает быстрее, чем остальные горят
  function scorch(f, damage) { if (f.armor > 0) { chip(f, damage * CFG.kara.sharp); f.burn = 0.2; return; } f.hp -= damage * (CFG.foes[f.kind].snow ? CFG.snow.fire : 1); f.burn = 0.2; }

  // Мышь у мешка с солью: берёт сколько унесёт и удирает. Убьёшь по дороге, соль вернётся
  function nick(g, f) {
    const salt = Math.min(CFG.mice.steal, Math.floor(g.salt)); g.salt -= salt; g.stats.nicked += salt; f.sack = salt; f.back = true; f.x = CFG.gate; emit(g, 'nicked', { r: f.row, salt });
  }

  // Саночник летит под горку. Банка его останавливает, но ей достаётся; лужа и сугроб опрокидывают
  function slide(g, f, c, jar, wet, dt) {
    const Q = CFG.sled, pile = inside(f.row, c) && g.drifts[idx(f.row, c)], how = pile ? 'snow' : wet ? 'slip' : jar ? (jar.kind === 'cab' ? 'cab' : 'jar') : f.x < Q.stop ? 'stop' : '';
    if (!how) { f.x -= Q.speed * (g.storm > 0 ? CFG.storm.rush : 1) * dt; return; }
    f.ride = false; f.dizzy = how === 'stop' ? 0.6 : Q.dizzy; if (pile) g.drifts[idx(f.row, c)] = null; if (how === 'jar') { jar.hp -= Q.hit; jar.hurt = 0.3; } if (how === 'snow' || how === 'slip') g.stats.spilled++;
    emit(g, 'crash', { r: f.row, x: f.x, c, how });
  }
  // Снегирь несёт снежок: первая банка под ним замерзает, если её никто не греет. Не нашлось банки, вырастет сугроб
  function bomb(g, f, c, jar) {
    if (!jar && f.x > CFG.finch.drop) return; f.load = false; const i = inside(f.row, c) ? idx(f.row, c) : -1;
    const ok = jar ? !warmed(g, f.row, c) && freeze(g, jar, CFG.finch.ice) : i >= 0 && !g.mold[i] && !g.holes[i] && !g.drifts[i] && !warmed(g, f.row, c); if (!jar && ok) heap(g, i);
    emit(g, 'bomb', { r: f.row, x: f.x, ok: !!ok, jar: !!jar });
  }

  function stepFoes(g, dt) {
    for (const f of g.foes) {
      f.flash = Math.max(0, f.flash - dt); f.tossed = Math.max(0, f.tossed - dt); f.burn = Math.max(0, (f.burn || 0) - dt); f.spot = Math.max(0, (f.spot || 0) - dt);
      if (f.hp <= 0) continue;
      const foe = CFG.foes[f.kind], pools = aloft(f) ? [] : poolsAt(g, f); let slow = f.foam > 0 ? CFG.toss.foam : 1; f.foam = Math.max(0, (f.foam || 0) - dt); f.wet = pools.length > 0;
      if (pools.length > 1 && !(f.armor > 0)) f.hp -= 6 * dt;
      if (pools.length && g.tricks.acid && !(f.armor > 0)) f.hp -= trick(g, 'acid') * dt;
      if (f.broken) { f.broken = false; f.dizzy = 3; emit(g, 'shatter', { r: f.row, x: f.x }); }
      for (const p of pools) { const q = CFG.jars[p.kind].pool; if (q.burn) scorch(f, q.burn * dt); if (q.slow && !foe.boss && !q.air === !foe.flies) slow = Math.min(slow, q.slow); }
      f.slow = slow; f.glare = g.dim && !foe.boss && !foe.shines && under(g, f.row, f.x); const pace = foe.speed * slow * (f.glare ? CFG.dark.glare : 1) * (g.odds.speed || 1) * (1 - trick(g, 'sill'));
      if (foe.snow && pools.length) f.hp -= CFG.snow.pool * dt;
      if (g.heat > 0 && foe.icy) scorch(f, CFG.stove.burn * dt);
      if (foe.thief) { stepThief(g, f, dt); continue; }
      if (f.under) { tunnel(g, f, dt); continue; }
      if (foe.chills && g.lamp && under(g, f.row, f.x) && Math.abs(f.row - g.lamp.r) < 0.6 && Math.abs(f.x - g.lamp.c - 0.5) < 0.7) douse(g);
      const c = Math.floor(f.x), rows = foe.boss ? [f.row - 1, f.row, f.row + 1] : [f.row];
      const prey = rows.map(r => inside(r, c) && g.jars[idx(r, c)]).filter(Boolean);
      const wall = prey.some(j => j.ice <= 0 && spec(j).tall); // высокую капусту не перелететь
      if (f.ride) { slide(g, f, c, prey[0], pools.length && slow < 1, dt); continue; }
      if (f.load) bomb(g, f, c, prey[0]);
      if (f.leap > 0) { f.leap = Math.max(0, f.leap - dt); f.x -= CFG.goat.leap / CFG.goat.time * dt; f.eating = false; if (f.x <= CFG.gate) leak(g, f); continue; }
      if (foe.leaps && !f.leapt && prey[0] && prey[0].kind !== 'cab' && !(f.dizzy > 0)) { f.leapt = true; f.leap = CFG.goat.time; g.stats.leapt++; emit(g, 'leap', { r: f.row, x: f.x }); continue; }
      f.eating = prey.length > 0 && !foe.slips && (!foe.flies || wall);
      f.dizzy = Math.max(0, (f.dizzy || 0) - dt); f.climb = Math.max(0, (f.climb || 0) - dt); if (f.dizzy > 0) { f.eating = false; continue; }
      if (foe.charges && !f.rush && f.hp < f.max * CFG.rush.at && !f.eating) { f.rush = 1; emit(g, 'rush', { r: f.row, x: f.x }); }
      if (f.rush === 1 && (prey[0] || pools.length && slow < 1)) { // добежал: капуста держит удар, остальных сносит, а на рассоле он падает сам
        const jar = prey[0], held = jar && jar.kind === 'cab'; f.rush = 2; f.eating = false;
        if (jar) jar.hp = held ? jar.hp - CFG.rush.hit : 0; if (held || !jar) f.dizzy = CFG.rush.dizzy; f.fell = !jar;
        emit(g, 'bump', { r: f.row, x: f.x, c, how: held ? 'cab' : jar ? 'smash' : 'slip' }); continue;
      }
      if (foe.chills && prey[0] && prey[0].ice <= 0 && f.last !== prey[0].id && !warmed(g, f.row, c)) { f.last = prey[0].id; if (freeze(g, prey[0], foe.chills)) emit(g, 'ice', { r: f.row, c }); }
      if (foe.slips && f.back) { f.x += CFG.mice.flee * slow * dt; if (f.x > COLS + 0.6) { f.hp = 0; f.gone = true; } continue; }
      if (f.eating) for (const j of prey) { j.hp -= (foe.snow ? full(g, j) / CFG.snow.crush : (foe.bite || 12) * (1 - (f.tears || 0))) * dt; j.hurt = 0.15; j.flat = !!foe.snow; }
      else if (!f.tossed) f.x -= pace * (f.rush === 1 ? CFG.rush.speed : 1) * (g.storm > 0 ? CFG.storm.rush : 1) * dt;
      if (foe.boss) { // снежок: морозит до трёх банок в случайных местах
        f.cd -= dt;
        if (f.cd <= 0) {
          f.cd = foe.armor ? CFG.kara.every : 9; f.casts = (f.casts || 0) + 1;
          if (foe.armor && f.casts % 2 === 0) { emit(g, 'spell', { r: f.row, x: f.x }); blow(g, 1.5); snowfall(g, 3); continue; } // Карачун стучит посохом: поднимается ветер и наметает сугробы
          const left = g.jars.map((j, i) => (j && j.ice <= 0 ? i : -1)).filter(i => i >= 0);
          for (let n = 0; n < 3 && left.length; n++) {
            const i = left.splice(Math.floor(rnd(g) * left.length), 1)[0], r = rowOf(i), q = colOf(i);
            if (!warmed(g, r, q)) freeze(g, g.jars[i], 6);
            emit(g, 'snowball', { r, c: q, x: f.x, tr: f.row });
          }
        }
      }
      if (f.x <= CFG.gate) foe.slips ? nick(g, f) : leak(g, f);
    }
    for (const f of [...g.foes]) {
      if (f.hp > 0 || f.gone) continue;
      const foe = CFG.foes[f.kind], pts = Math.round(foe.pts * (f.wet ? streak(g) : 1) * (1 + trick(g, 'fame'))); g.stats.killed++; (g.beat ||= {})[f.kind] = (g.beat[f.kind] || 0) + 1; g.score += pts; if (foe.snow) g.stats.melted++;
      const c = Math.floor(f.x); if (f.x >= CFG.dark.stove && g.dim && under(g, f.row, f.x)) g.stats.lamplit++;
      if (!foe.slips && !foe.snow && inside(f.row, c) && rnd(g) < CFG.mold.chance) addMold(g, f.row, c); // от мышей и талого снега плесень не заводится
      emit(g, 'kill', { r: f.row, x: f.x, kind: f.kind, id: f.id });
      if (f.loot) giveBack(g, f); if (f.sack) { g.salt += f.sack; g.stats.nicked -= f.sack; emit(g, 'sack', { r: f.row, x: f.x, salt: f.sack }); }
      if (f.log && g.logs < CFG.stove.most) { g.logs++; emit(g, 'log', { r: f.row, x: f.x }); }
      // засолен: погиб в рассоле и отдал соль
      if (f.wet) { const salt = Math.min(CFG.brine.most, Math.round(CFG.foes[f.kind].hp * CFG.brine.salt)) * (1 + trick(g, 'giving')); g.salt += salt; g.stats.earned += salt; g.stats.salted++; if (foe.boss) g.stats.pickled++; emit(g, 'salted', { r: f.row, x: f.x, salt, pts, times: times(g) }); }
      if (foe.splits && !f.wet) emit(g, 'split', { r: f.row, x: f.x });
      if (foe.splits && !f.wet) for (const d of [-1, 1]) spawn(g, 'spore', Math.max(0, Math.min(ROWS - 1, f.row + d)), Math.min(COLS, f.x + 0.2));
    }
    g.foes = g.foes.filter(f => f.hp > 0);
  }

  function stepMold(g, dt) {
    for (let i = 0; i < g.mold.length; i++) {
      const m = g.mold[i];
      if (!m) continue;
      m.age += dt;
      if (m.age < CFG.mold.spread * (has(g, 'garlic') || { slow: 1 }).slow) continue;
      m.age = 0;
      const [a, b] = [[0, 1], [1, 0], [0, -1], [-1, 0]][Math.floor(rnd(g) * 4)];
      const r = rowOf(i) + a, c = colOf(i) + b;
      if (inside(r, c)) addMold(g, r, c);
    }
  }

  function step(g, dt = STEP) {
    if (g.status !== 'play' || g.offer) return;
    g.t += dt; g.salt += (CFG.drip * (g.odds.drip || 1) + trick(g, 'shaker') + home(g, 'drip')) * dt;
    if (g.warn > 0) { g.warn -= dt; if (g.warn <= 0) { g.warn = 0; g.storm = CFG.storm.len; emit(g, 'storm', {}); if (outside(g)) snowfall(g, CFG.yard.drop); } }
    if (g.storm > 0) { g.storm = Math.max(0, g.storm - dt); if (g.lamp && !outside(g)) { douse(g); g.lamp.out = Math.max(g.lamp.out, 1); } } // метель задувает фонарь
    if (g.wind.warn > 0) { g.wind.warn -= dt; if (g.wind.warn <= 0) { g.wind.warn = 0; g.wind.t = CFG.wind.len; emit(g, 'wind', { way: g.wind.way }); } } else if (g.wind.t > 0) g.wind.t = Math.max(0, g.wind.t - dt);
    if (g.lamp) stepLamp(g, dt);
    if (g.heat > 0) g.heat = Math.max(0, g.heat - dt); if (g.hot > 0) g.hot = Math.max(0, g.hot - dt);
    for (const p of g.pools) p.t -= dt;
    g.pools = g.pools.filter(p => p.t > 0);
    if (g.next >= g.queue.length && CFG.levels[g.level].endless) { night(g, CFG.levels[g.level]); g.offer = draw(g); if (g.offer) return; }
    while (g.next < g.queue.length && g.queue[g.next].t <= g.t) {
      const q = g.queue[g.next++];
      if (q.turn) emit(g, 'turn', { n: q.turn });
      else if (q.wave) emit(g, 'wave', { r: q.row });
      else if (q.mice) emit(g, 'mice', { r: q.row });
      else if (q.wind) blow(g, CFG.wind.warn);
      else if (q.storm) { if (g.heat <= 0) { g.warn = CFG.storm.warn; emit(g, 'warn', {}); } }
      else if (q.kind === 'magpie') { spawn(g, 'magpie', 0, COLS, { high: 1 }); const f = g.foes[g.foes.length - 1]; mark(g, f); if (f.away) g.foes.pop(); else emit(g, 'thief', { r: f.row, c: colOf(f.at) }); }
      else { spawn(g, q.kind, q.row, q.x ?? COLS + (CFG.foes[q.kind].boss ? 1 : 0), q.kind === 'mole' ? { under: true, exit: CFG.dig.from + Math.floor(rnd(g) * (CFG.dig.to - CFG.dig.from + 1)) } : q.log && { log: true }); if (q.kind === 'mole') emit(g, 'mole', { r: q.row }); if (CFG.foes[q.kind].boss) { if (CFG.levels[g.level].dusk) { g.lamp = lantern(); g.dim = true; } emit(g, 'boss', { kind: q.kind }); } if (q.log) emit(g, 'carrier', { r: q.row }); }
    }
    for (const f of g.foes) if (f.tears) f.tears = 0;
    stepJars(g, dt); stepShots(g, dt); stepToss(g, dt); if (g.cat) stepCat(g, dt); stepFoes(g, dt); stepHoles(g, dt); stepMold(g, dt); if (outside(g)) stepDrifts(g, dt);
    g.stats.peak = Math.max(g.stats.peak || 0, Math.floor(g.salt));
    if (g.barrel <= 0 || stuck(g)) { g.barrel = Math.max(0, g.barrel); g.status = 'lost'; emit(g, 'end', {}); }
    else if (g.next >= g.queue.length && !g.foes.length && !g.holes.some(Boolean) && !CFG.levels[g.level].endless) { g.status = 'won'; emit(g, 'end', {}); }
  }

  // Кому из врагов ещё нечем ответить: какая банка нужна и в каком ряду, ближайшие к бочкам первыми
  function needs(g) {
    const have = g.deck, out = [];
    for (const f of [...g.foes].sort((a, b) => a.x - b.x)) {
      const kind = CFG.foes[f.kind].weak; if (!kind || f.hp <= 0 || f.rush === 2 || !have.includes(kind) || out.some(n => n.kind === kind && n.row === f.row)) continue;
      const ok = g.jars.some((j, i) => {
        if (!j || j.kind !== kind) return false; const r = rowOf(i), c = colOf(i), q = spec(j), d = Math.abs(r - f.row);
        return kind === 'dill' ? d <= q.rows : (d === 0 || (q.sweep && d <= 1)) && c <= f.x;
      });
      if (!ok) out.push({ kind, row: f.row, x: f.x });
    }
    return out;
  }

  // Крышки за сцену: снята, все бочки целы, бабушкино задание выполнено
  const doneTask = g => { const q = CFG.levels[g.level].task; if (!q) return false; const v = g.stats[q.stat]; return q.least ? v >= q.least : v <= q.most; };
  const lids = g => (CFG.levels[g.level].endless ? CFG.levels[g.level].goals.map(n => g.night > n) : g.status === 'won' ? [true, g.barrel === CFG.barrel, doneTask(g)] : [false, false, false]);

  // Очки за бой по частям
  function points(g) {
    const P = CFG.points, won = g.status === 'won', q = { foes: g.score, volley: g.stats.bonus || 0, kegs: won ? g.barrel * P.barrel : 0, task: won && doneTask(g) ? P.task : 0, nights: CFG.levels[g.level].endless ? (g.night - 1) * P.night : 0 };
    const all = q.foes + q.volley + q.kegs + q.task + q.nights, k = CFG.modes[g.mode || 'norm'].score;
    return { ...q, k, sum: Math.round(all * k) };
  }

  // Сохранения боя v13 из обеих веток. Не пересоздаём очередь, поле или генератор.
  function restore(g) {
    if (g.day || CFG.levels[g.level].endless || !Object.hasOwn(CFG.modes, g.mode)) g.mode = 'norm';
    g.beat ||= {};
    g.made ||= {};
    if (g.stats.cukes) g.made.cuke = Math.max(g.made.cuke || 0, g.stats.cukes);
    g.stats.peak = Math.max(g.stats.peak || 0, Math.floor(g.salt));
    g.stats.kings ??= 0;
    g.stats.catKills ??= 0;
    return g;
  }

  const api = { opening, road, puzzle, paired, comboLeft, restore, outside, fuse, recipes, pool, daily, draw, take, trick, plan, full, ROWS, LEFT, COLS, STEP, VERSION, CFG, create, step, place, open, raise, stoke, carry, lit, seen, canPlace, canOpen, canRaise, canStoke, cat, canCat, melts, has, useful, heatLen, coldFrom, wide, upCost, needs, doneTask, lids, points, times, poolsAt, warmed, stage, ripe, progress, wait, refund, spent, spec, topOf, spawn, zoneOf, idx, rowOf, colOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rassol = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
