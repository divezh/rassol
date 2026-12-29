// Картинка боя: куклы на съёмочной декорации. Правила живут в sim.js.
// Декорация собрана в Blender и хранится ровно освещённой (set.webp), а свет печи, луны и свечей лежит отдельной картой (light.webp).
// Поэтому каждый огонь живёт сам по себе: печь мерцает, луна прячется за тучу, фонарь ходит по погребу и отбрасывает тени.
const S = window.Rassol, { ROWS, LEFT, COLS, CFG, rowOf, colOf } = S;

// ---------- пол ----------
// Та же проекция, по которой построена декорация: сцена 1280×1024 и по 360 точек запаса слева и справа для широких экранов.
const SET_W = 1280, SET_H = 1024, WING = 360, FAR = 0.84, TOP = 420, BOTTOM = 900, MID = 640, CELL = 105, SKIRT = 404, CUT = 1018; // ниже CUT картинка отражается и уходит в темноту
const A = 1 / FAR, B = (A - 1) / ROWS, HORIZON = (TOP - BOTTOM * FAR) / (1 - FAR);
const near = d => 1 / (A - B * d);          // масштаб на глубине d: 0 у стены, 5 у края
const FEET = 0.8;                           // где внутри своего ряда стоит кукла
const KEG = LEFT - 0.42;                    // бочки стоят в ряд сразу за первым столбцом

// Рост кукол на переднем плане, в точках декорации
const TALL = {
  cuke: 122, cab: 126, horse: 152, dill: 150, honey: 134, adj: 132, mush: 104, apple: 124, kvas: 144, tomato: 124, clove: 128, onion: 126,
  spore: 108, frost: 146, spiky: 106, bee: 88, puff: 122, ghost: 128, yeti: 330, magpie: 118,
  barrel: 108, ice: 138, mole: 132, cat: 122, snowman: 172, mouse: 70,
  goat: 142, sled: 128, finch: 92, kara: 385, brazier: 74, drift: 62,
};
const EYES = { spore: [1, 0.93, 0.5], puff: [1, 0.8, 0.6], frost: [0.6, 0.9, 1], spiky: [0.6, 0.9, 1], ghost: [0.6, 0.95, 1], yeti: [1, 0.42, 0.3], bee: [1.5, 0.7, 0.6], snowman: [1, 0.55, 0.22], mouse: [1, 0.34, 0.26], goat: [1, 0.85, 0.25], sled: [0.7, 1, 1], finch: [1, 0.8, 0.5], kara: [0.6, 0.92, 1] }; // чем светятся глаза в темноте
const LIFT = { bee: 0.42, ghost: 0.16, finch: 1.05 };    // высота полёта, в клетках
const LAST = { yeti: 1.2, snowman: 1.1, kara: 1.5 };   // сколько секунд враг падает, остальные полсекунды
const GLINT = { goat: [-0.3, 0.83], sled: [-0.12, 0.66], finch: [-0.3, 0.62], kara: [-0.2, 0.8] }; // где у куклы глаза, в долях роста: для тех, у кого нет отдельного кадра
const STRIDE = { finch: 9 };                 // у кого свой темп смены кадров
const HEARTH = [0, -1.44, 1];               // устье печи: глубина, клетка, высота
const PILE = [[0.3, KEG - 0.88, 0], [0.42, KEG - 0.6, 0], [0.34, KEG - 0.74, 0.2]]; // где лежат поленья: за бочками, рядом с поленницей
const PEAK = { stove: 9, moon: 4.5, candle: 3 }; // во сколько раз свет в самых ярких местах карты сильнее ровного
const RINGS = { fresh: [0.42, 0.68, 1], ripe: [1, 0.76, 0.2], over: [1, 0.3, 0.1] };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = k => 1 - (1 - k) ** 3, rand = (a, b) => a + Math.random() * (b - a);
const noise = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

const VERT = `#version 300 es
in vec2 pos; in vec2 uv; in vec4 color; in vec3 fx; in vec2 rim; in float turn;
out vec2 vUv; out vec4 vColor; out vec3 vFx; out vec2 vRim; out float vTurn;
void main(){ vTurn=turn; vUv=uv; vColor=color; vFx=fx; vRim=rim; gl_Position=vec4(pos,0.,1.); }`;
// fx: x — страница атласа, y — размытие, z — вспышка; rim: контровой свет печки и луны по краю куклы
// turn: поворот корпуса от -1 до 1, а число больше 8 значит плоский кадр. Выпуклое сдвигается сильнее края, и кукла поворачивается, как настоящая
const FRAG = `#version 300 es
precision mediump float;
in highp vec2 vUv; in vec4 vColor; in vec3 vFx; in vec2 vRim; in float vTurn; out vec4 o;
uniform sampler2D puppets, props, shapes, set, relief; uniform highp vec4 texel;
float tall(highp vec2 p){ return texture(relief, p).r; }
float edge(vec2 shift){ return 1. - (vFx.x < .5 ? textureLod(puppets, vUv + shift * texel.xy, 2.2).a : textureLod(props, vUv + shift * texel.zw, 2.2).a); }
void main(){
  highp vec2 at = vUv; bool round = vTurn < 8.; vec3 lit = vec3(1.);
  if (round) {
    highp float twist = vTurn * 24. * texel.x; for (int i = 0; i < 2; i++) at.x = vUv.x + (tall(at) - .45) * twist;
    highp vec2 e = texel.xy * 7.; vec3 n = normalize(vec3(tall(at - vec2(e.x, 0.)) - tall(at + vec2(e.x, 0.)), tall(at - vec2(0., e.y)) - tall(at + vec2(0., e.y)), .3));
    lit = vec3(.6 + .52 * max(0., dot(n, vec3(-.27, -.62, .74)))) + max(0., dot(n, vec3(-.8, -.3, .52))) * vRim.x * vec3(.5, .3, .13) + max(0., dot(n, vec3(.8, -.35, .48))) * vRim.y * vec3(.14, .25, .4);
  }
  vec4 t = vFx.x < .5 ? texture(puppets, at, vFx.y) : vFx.x < 1.5 ? texture(props, vUv, vFx.y) : vFx.x < 2.5 ? texture(shapes, vUv, vFx.y) : texture(set, vUv, vFx.y);
  o = vec4(mix(t.rgb, vec3(t.a), vFx.z), t.a) * vColor; o.rgb *= lit;
  if (vRim.x + vRim.y > .004) o.rgb += o.a * (.34 + dot(t.rgb, vec3(.2))) * (edge(vec2(-13., -7.)) * vRim.x * vec3(1., .5, .16) + edge(vec2(13., -9.)) * vRim.y * vec3(.4, .67, 1.));
}`;
// Свет на декорации. Карта говорит, сколько света печи (r), луны (g) и свечей (b) приходит в каждую точку, маска говорит, что его загородило:
// печку (r), луну (g), фонарь (a) и что стоит прямо тут (b). Свет складывается в линейных числах, как в жизни
const LAMPS = 8;
const FLOOR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D base, mask, glow; uniform vec4 size, cam, stand, mood; uniform vec4 lampAt[${LAMPS}]; uniform vec3 lampCol[${LAMPS}];
void main(){
  vec2 p = (vec2(uv.x, 1. - uv.y) * size.xy - size.zw - cam.xy) / cam.z + cam.xy; p = (p - stand.xy) / stand.z;
  float y = p.y < ${SKIRT}. ? p.y : ${SKIRT}. + (p.y - ${SKIRT}.) / stand.w, up = max(0., (${TOP}. - y) / ${CELL}.);
  float k = max(${FAR}, (y - ${HORIZON.toFixed(3)}) / ${(BOTTOM - HORIZON).toFixed(3)}), d = (${A.toFixed(5)} - 1. / k) / ${B.toFixed(5)}, c = (p.x - ${MID}.) / (${CELL}. * k) + ${COLS / 2};
  vec4 m = texture(mask, uv) * step(up, .01); vec3 e = texture(glow, vec2((p.x + ${WING}.) / ${SET_W + WING * 2}., (y > ${CUT}. ? ${CUT * 2}. - y : y) / ${SET_H}.)).rgb; e *= e;
  float night = mood.x * (1. - mood.y), near1 = mix(1., .5 * exp(-max(0., c - .9) * .9), night), door = mix(1., .12 + .88 * smoothstep(7.1, 8.2, c), night);
  vec3 l = vec3(.135, .13, .165) * mix(1., .26, night);
  l += e.r * ${(PEAK.stove * 1.2).toFixed(1)} * cam.w * near1 * (1. - m.r) * vec3(1., .42, .12) + e.g * ${PEAK.moon.toFixed(1)} * mood.z * door * (1. - m.g) * vec3(.42, .6, 1.) + e.b * ${(PEAK.candle * 1.7).toFixed(1)} * mood.w * vec3(1., .58, .22);
  l *= 1. - m.b * .84;
  for (int i = 0; i < ${LAMPS}; i++) { vec3 q = vec3(d - lampAt[i].x, c - lampAt[i].y, up * .8); l += lampCol[i] * exp(-dot(q, q) / (lampAt[i].z * lampAt[i].z)) * lampAt[i].w * (1. - m.b * .6) * (i == 0 ? 1. - m.a : 1.); }
  vec3 v = pow(pow(texture(base, uv).rgb, vec3(2.2)) * l, vec3(.4545));
  o = vec4(mix(v, .72 + .28 * (1. - exp((.72 - v) / .28)), step(.72, v)), 1.);
}`;
// Кинообработка: свечение, контраст, холодные тени и тёплый свет, виньетка, зерно
const FULL = `#version 300 es
out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0.,1.); }`;
const GLOW = `#version 300 es
precision mediump float; in highp vec2 uv; out vec4 o; uniform sampler2D src; uniform highp vec2 step1; uniform float cut;
void main(){ vec4 c = vec4(0.); float w[5] = float[5](.227, .1946, .1216, .054, .0162);
  for (int i = -4; i <= 4; i++) { vec4 q = texture(src, uv + step1 * float(i) * 1.5); c += max(q - cut, 0.) * w[abs(i)]; }
  o = c * (1. + cut * 1.1); }`;
const GRADE = `#version 300 es
precision highp float; precision highp int; in vec2 uv; out vec4 o; uniform sampler2D scene, near1, far1; uniform vec4 mood;
void main(){
  vec3 c = texture(scene, uv).rgb;
  c += (texture(near1, uv).rgb * .42 + texture(far1, uv).rgb * vec3(.95, .66, .46)) * (1. - c * .55);
  c = mix(c, c * c * (3. - 2. * c), .42);
  float l = dot(c, vec3(.3, .59, .11));
  c = mix(c, c * vec3(.8, .97, 1.22), (1. - smoothstep(0., .42, l)) * .8);
  c = mix(c, c * vec3(1.1, 1.01, .86), smoothstep(.3, .9, l) * .7);
  c = mix(vec3(l), c, 1.1 - mood.y * .22);
  c = mix(c, c * vec3(1.16, 1.02, .8), mood.z * .5);
  c = c * .975 + vec3(.010, .013, .024);
  vec2 q = (uv - .5) * vec2(1.02, .96); c *= mix(.4, 1., smoothstep(.84, .28, length(q)));
  c = pow(max(c, 0.), vec3(exp2(-mood.w)));
  // зерно считаем в целых числах: синус от больших чисел видеокарты округляют, и шум складывается в диагональные полосы
  uvec2 g = uvec2(gl_FragCoord.xy); uint h = g.x * 1597334677u ^ g.y * 3812015801u ^ uint(mood.x) * 2654435769u;
  h = (h ^ (h >> 16)) * 2246822519u; h = (h ^ (h >> 13)) * 3266489917u; h ^= h >> 16; float n = float(h >> 8) / 16777215. - .5;
  o = vec4(c + n * .036 * (1. - l * .7), 1.);
}`;

// Сайт дописывает к адресу скрипта номер сборки. Картинки берутся с ним же, чтобы после обновления браузер не смешал старые с новыми
const build = new URL(import.meta.url).searchParams.get('v'), asset = name => `assets/${name}${build ? '?v=' + build : ''}`;
// Рельеф врагов: силуэт надут, как шарик. Чем дальше точка от края, тем она ближе к зрителю
function relief({ atlas, puppets }) {
  const Q = 4, w = Math.ceil(puppets.width / Q), h = Math.ceil(puppets.height / Q), c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(w * h);
  c.width = w; c.height = h; q.drawImage(puppets, 0, 0, w, h); const src = q.getImageData(0, 0, w, h).data;
  for (const [name, [page, X, Y, FW, FH]] of Object.entries(atlas.frames)) {
    if (page || name.includes('.face') || !CFG.foes[name.split('.')[0]]) continue;
    const x0 = Math.floor(X / Q), y0 = Math.floor(Y / Q), n = Math.ceil(FW / Q), m = Math.ceil(FH / Q), W = n + 2, far = new Float32Array(W * (m + 2)), R = Math.min(n, m) * 0.3;
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) far[(y + 1) * W + x + 1] = src[((y0 + y) * w + x0 + x) * 4 + 3] > 120 ? 1e6 : 0;
    for (let i = W + 1; i < W * (m + 1); i++) if (far[i]) far[i] = Math.min(far[i], far[i - 1] + 1, far[i - W] + 1, far[i - W - 1] + 1.41, far[i - W + 1] + 1.41);
    for (let i = W * (m + 1) - 2; i > W; i--) if (far[i]) far[i] = Math.min(far[i], far[i + 1] + 1, far[i + W] + 1, far[i + W + 1] + 1.41, far[i + W - 1] + 1.41);
    let now = far.map(v => { const k = 1 - Math.min(1, v / R); return Math.sqrt(1 - k * k); });
    for (let pass = 0; pass < 3; pass++) { const next = new Float32Array(now.length); for (let i = W + 1; i < now.length - W - 1; i++) next[i] = (now[i] * 2 + now[i - 1] + now[i + 1] + now[i - W] + now[i + W]) / 6; now = next; }
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) data[(y0 + y) * w + x0 + x] = now[(y + 1) * W + x + 1] * 255;
  }
  return { w, h, data };
}
async function load(onProgress) {
  const get = async (url, as) => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r[as](); };
  let done = 0; const tick = v => { onProgress(++done / 6 * 0.9); return v; };
  const picture = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.src = url; });
  const [atlas, puppets, base, set, glow, harvest] = await Promise.all([
    get(asset('atlas.json'), 'json').then(tick), ...['puppets.webp', 'props.webp', 'set.webp', 'light.webp', 'harvest.webp'].map(name => picture(asset(name)).then(tick))]);
  // Рендер из Blender добавляем на второй лист, без нового слота текстуры WebGL.
  const props = document.createElement('canvas'), ctx = props.getContext('2d');
  props.width = base.width; props.height = base.height + harvest.height / 2 + 16;
  ctx.drawImage(base,0,0);
  const top = base.height + 8;
  ctx.drawImage(harvest,0,top,harvest.width/2,harvest.height/2);
  ['tomato','clove','onion'].forEach((kind,row) => {
    [36,24,5].forEach((y,i) => {
      atlas.frames[kind + (i ? i+1 : '') + '.idle'] = [1, 20 + i*160, top + row*210 + y, 120, 203-y, 60, 197-y, 200-y];
    });
  });
  atlas.frames.cherry = [1,45,top+650,70,63,35,32,63];
  return { atlas, puppets, props, set, glow, more: name => Promise.all([picture(asset(name + '.webp')), picture(asset(name + '-light.webp'))]) };
}

// Простые формы: мягкое пятно, полоса, плитка, круг, осколок
function shapesTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d');
  const soft = q.createRadialGradient(64, 64, 0, 64, 64, 62); soft.addColorStop(0, '#fff'); soft.addColorStop(0.45, 'rgba(255,255,255,.52)'); soft.addColorStop(1, 'rgba(255,255,255,0)');
  q.fillStyle = soft; q.fillRect(0, 0, 128, 128);
  const band = q.createLinearGradient(0, 128, 0, 192); band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.3, '#fff'); band.addColorStop(0.7, '#fff'); band.addColorStop(1, 'rgba(255,255,255,0)');
  q.fillStyle = band; q.fillRect(0, 128, 128, 64);
  q.filter = 'blur(3px)'; q.fillStyle = '#fff'; q.beginPath(); q.roundRect(142, 14, 100, 100, 20); q.fill(); q.filter = 'none';
  q.beginPath(); q.arc(320, 64, 56, 0, 7); q.fill();
  q.beginPath(); q.moveTo(400, 118); q.lineTo(436, 8); q.lineTo(496, 96); q.fill();
  q.beginPath(); q.roundRect(8, 208, 240, 48, 24); q.fill();
  // луч: мягкий по краям и гаснет книзу
  for (let i = 0; i < 120; i++) { const a = Math.exp(-(((i - 60) / 25) ** 2)), v = q.createLinearGradient(0, 268, 0, 508); v.addColorStop(0, `rgba(255,255,255,${a})`); v.addColorStop(0.55, `rgba(255,255,255,${a * 0.55})`); v.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = v; q.fillRect(140 + i, 268, 1, 240); }
  // латунный жетон «можно закатать»
  const gold = q.createRadialGradient(50, 306, 4, 68, 328, 60); gold.addColorStop(0, '#fff0b4'); gold.addColorStop(0.5, '#f0b33a'); gold.addColorStop(1, '#8f4d12');
  q.fillStyle = gold; q.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.2832, r = 53 + Math.cos(a * 14) * 3.4; q.lineTo(68 + Math.cos(a) * r, 328 + Math.sin(a) * r); } q.fill();
  q.strokeStyle = 'rgba(90,40,8,.55)'; q.lineWidth = 3; q.beginPath(); q.arc(68, 328, 42, 0, 7); q.stroke();
  q.strokeStyle = '#4a2206'; q.lineWidth = 13; q.lineCap = q.lineJoin = 'round'; q.beginPath(); q.moveTo(46, 326); q.lineTo(68, 304); q.lineTo(90, 326); q.moveTo(68, 308); q.lineTo(68, 354); q.stroke();
  // цифры для таймера и полосок, сердечко и череп. Тёмный контур запечён, цвет задаётся при рисовании
  q.font = '900 50px "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.strokeStyle = '#120a0c'; q.fillStyle = '#fff'; const digits = {};
  for (let i = 0; i < 10; i++) { const x = 270 + i % 5 * 48, y = 268 + (i > 4 ? 64 : 0); q.lineWidth = 11; q.strokeText(i, x + 24, y + 34); q.fillText(i, x + 24, y + 34); digits['n' + i] = [x, y, 48, 64]; }
  const heart = new Path2D('M302 456C262 428 272 402 288 402C296 402 301 408 302 413C303 408 308 402 316 402C332 402 342 428 302 456Z'); q.lineWidth = 9; q.stroke(heart); q.fill(heart);
  return { canvas: c, map: { ...digits, heart: [266, 396, 72, 66], soft: [0, 0, 128, 128], band: [8, 128, 112, 64], tile: [132, 4, 120, 120], disc: [260, 4, 120, 120], shard: [392, 4, 112, 120], pill: [4, 204, 248, 56], solid: [310, 50, 20, 20], ray: [140, 268, 120, 240], badge: [8, 268, 120, 120] } };
}

export async function createView(canvas, onProgress, calm = matchMedia('(prefers-reduced-motion: reduce)')) {
  const art = await load(onProgress), shapes = shapesTexture();
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 недоступен');

  const bumps = relief(art);

  // ---------- видеокарта ----------
  const LIMIT = 4000, SIZE = 14, data = new Float32Array(LIMIT * 4 * SIZE); let quads = 0, prog, film = null; const canvases = [];
  function setup() {
    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const program = (vs, fs, names = []) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
    prog = program(VERT, FRAG, ['pos', 'uv', 'color', 'fx', 'rim', 'turn']); gl.useProgram(prog);
    gl.uniform4f(gl.getUniformLocation(prog, 'texel'), 1 / art.puppets.width, 1 / art.puppets.height, 1 / art.props.width, 1 / art.props.height);
    const mesh = gl.createVertexArray(); gl.bindVertexArray(mesh); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    let at = 0; [2, 2, 4, 3, 2, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, SIZE * 4, at * 4); at += n; });
    const index = new Uint16Array(LIMIT * 6); for (let i = 0; i < LIMIT; i++) index.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    canvases.length = 0; [['puppets', art.puppets], ['props', art.props], ['shapes', shapes.canvas], ['set', art.set]].forEach(([name, img], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, canvases[i] = gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      const wrap = name === 'set' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(gl.getUniformLocation(prog, name), i);
    });
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, canvases[7] = gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.glow);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, bumps.w, bumps.h, 0, gl.RED, gl.UNSIGNED_BYTE, bumps.data); gl.uniform1i(gl.getUniformLocation(prog, 'relief'), 8);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    film = { mesh, blank: gl.createVertexArray(), glow: program(FULL, GLOW), grade: program(FULL, GRADE), floor: program(FULL, FLOOR), at: {} };
    for (const [p, names] of [[film.glow, ['src', 'step1', 'cut']], [film.grade, ['scene', 'near1', 'far1', 'mood']], [film.floor, ['base', 'mask', 'glow', 'size', 'cam', 'stand', 'mood', 'lampAt', 'lampCol']]]) for (const n of names) film.at[(p === film.floor ? 'f_' : '') + n] = gl.getUniformLocation(p, n);
    targets();
  }
  // Кадр сначала рисуется в свою текстуру, а на экран попадает уже обработанным
  function target(w, h) {
    const tex = gl.createTexture(), box = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, box); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { tex, box, w, h };
  }
  function targets() {
    for (const q of film.all || []) { gl.deleteTexture(q.tex); gl.deleteFramebuffer(q.box); }
    const w = Math.max(16, canvas.width), h = Math.max(16, canvas.height), part = n => [Math.max(4, Math.round(w / n)), Math.max(4, Math.round(h / n))];
    film.scene = target(w, h); film.base = target(w, h); film.a = target(...part(4)); film.b = target(...part(4)); film.c = target(...part(16)); film.d = target(...part(16)); film.mask = target(...part(2)); film.soft = target(...part(2)); film.all = [film.scene, film.base, film.a, film.b, film.c, film.d, film.mask, film.soft];
  }
  function pass(src, dst, dx, dy, cut) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.box); gl.viewport(0, 0, dst.w, dst.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(film.at.step1, dx / dst.w, dy / dst.h); gl.uniform1f(film.at.cut, cut); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Тени копятся в маске: силуэты кладутся в неё без сложения, потом маска размывается и гасит свет на полу
  const lampAt = new Float32Array(LAMPS * 4), lampCol = new Float32Array(LAMPS * 3);
  function shadows(draw) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, film.mask.box); gl.viewport(0, 0, film.mask.w, film.mask.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendEquation(gl.MAX);
    draw(); flush(); gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND); gl.bindVertexArray(film.blank); gl.useProgram(film.glow); gl.activeTexture(gl.TEXTURE4); gl.uniform1i(film.at.src, 4);
    pass(film.mask, film.soft, 1, 0, 0); pass(film.soft, film.mask, 0, 1, 0);
    gl.enable(gl.BLEND); gl.bindVertexArray(film.mesh); gl.useProgram(prog);
  }
  const onto = q => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.box); gl.viewport(0, 0, q.w, q.h); gl.clear(gl.COLOR_BUFFER_BIT); };
  // Декорация с лужами и плесенью уже лежит в base ровно освещённой: здесь на неё ложится свет
  function lit() {
    flush(); gl.disable(gl.BLEND); onto(film.scene); gl.bindVertexArray(film.blank); gl.useProgram(film.floor); [film.base, film.mask].forEach((q, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, q.tex); });
    const at = film.at; gl.uniform1i(at.f_base, 4); gl.uniform1i(at.f_mask, 5); gl.uniform1i(at.f_glow, 7);
    gl.uniform4f(at.f_size, W, H, jolt[0], jolt[1]); gl.uniform4f(at.f_cam, lens.x, lens.y, lens.z, flare); gl.uniform4f(at.f_stand, ox, oy, K, tall); gl.uniform4f(at.f_mood, night, heat, moon, candle);
    // нулевая лампа всегда фонарь: только от неё в маске есть тени
    lampAt.fill(0); lampCol.fill(0); const first = lamps.find(q => q.main), list = [first, ...lamps.filter(q => q !== first).sort((a, b) => b.p * b.r - a.p * a.r).slice(0, LAMPS - 1)];
    for (let i = 0; i < LAMPS; i++) { const q = list[i]; if (q) { lampAt.set([q.d, q.c, q.r * 1.25, (q.p * 1.5) ** 2.2], i * 4); lampCol.set(q.col, i * 3); } else lampAt[i * 4 + 2] = 1; }
    gl.uniform4fv(at.f_lampAt, lampAt); gl.uniform3fv(at.f_lampCol, lampCol); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.bindVertexArray(film.mesh); gl.useProgram(prog);
  }
  function develop() {
    gl.disable(gl.BLEND); gl.bindVertexArray(film.blank); gl.useProgram(film.glow); gl.activeTexture(gl.TEXTURE4); gl.uniform1i(film.at.src, 4);
    pass(film.scene, film.a, 1, 0, 0.6); pass(film.a, film.b, 0, 1, 0); pass(film.b, film.c, 1, 0, 0); pass(film.c, film.d, 0, 1, 0); pass(film.d, film.c, 1.6, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(film.grade);
    [film.scene, film.b, film.c].forEach((q, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, q.tex); }); gl.uniform1i(film.at.scene, 4); gl.uniform1i(film.at.near1, 5); gl.uniform1i(film.at.far1, 6);
    gl.uniform4f(film.at.mood, calm.matches ? 0 : beat % 97, gust, heat, bright); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.bindVertexArray(film.mesh); gl.useProgram(prog);
  }
  // Две локации: погреб загружен сразу, двор подъезжает следом. Меняются только картина и карта света, проекция у них общая
  const scenes = { cellar: [art.set, art.glow] }; let yard = false;
  function bring(name) { scenes[name] = []; art.more(name).then(q => { scenes[name] = q; if (yard === (name === 'yard')) stage(name); }, () => { delete scenes[name]; }); }
  function stage(name) {
    if (!scenes[name]) return bring(name);
    const [set, glow] = scenes[name]; if (!set || art.set === set) return; art.set = set; art.glow = glow; dots = grid(); if (!film) return;
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, canvases[3]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, set); gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, canvases[7]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glow);
  }
  canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { film = null; setup(); });
  function flush() {
    if (!quads) return;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, quads * 4 * SIZE)); gl.drawElements(gl.TRIANGLES, quads * 6, gl.UNSIGNED_SHORT, 0); quads = 0;
  }
  // Четыре угла на экране: левый верх, правый верх, левый низ, правый низ
  const WHITE = [1, 1, 1], NONE = [0, 0, 0], DARK = [0, 0], fall = [1, 1]; // fall: яркость верхнего и нижнего края
  // blur и alpha можно задать парой: у верхнего и у нижнего края
  function quad(p, uv, left, right, alpha, page, blur = 0, flash = 0, add = 0, rim = DARK, turn = 9) {
    if (quads >= LIMIT) flush();
    let i = quads++ * 4 * SIZE;
    for (let k = 0; k < 4; k++) {
      const c = k % 2 ? right : left, low = k >> 1, a = alpha.length ? alpha[low] : alpha, v = fall[low] * a;
      data[i++] = ((p[k * 2] - lens.x) * lens.z + lens.x + jolt[0]) / W * 2 - 1; data[i++] = 1 - ((p[k * 2 + 1] - lens.y) * lens.z + lens.y + jolt[1]) / H * 2;
      data[i++] = uv[k % 2 ? 2 : 0]; data[i++] = uv[low ? 3 : 1];
      data[i++] = c[0] * v; data[i++] = c[1] * v; data[i++] = c[2] * v; data[i++] = add ? 0 : a;
      data[i++] = page; data[i++] = blur.length ? blur[low] : blur; data[i++] = flash;
      data[i++] = rim[0]; data[i++] = rim[1]; data[i++] = turn;
    }
  }

  // ---------- кадры ----------
  const sizes = [[art.puppets.width, art.puppets.height], [art.props.width, art.props.height], [512, 512]], frames = {};
  for (const [name, [page, x, y, w, h, ax, ay, body]] of Object.entries(art.atlas.frames)) frames[name] = { page, x, y, w, h, ax, ay, body, uv: [x / sizes[page][0], y / sizes[page][1], (x + w) / sizes[page][0], (y + h) / sizes[page][1]] };
  for (const [name, [x, y, w, h]] of Object.entries(shapes.map)) frames['#' + name] = { page: 2, x, y, w, h, ax: w / 2, ay: h / 2, uv: [x / 512, y / 512, (x + w) / 512, (y + h) / 512] };
  // бочка разлетается на клёпки: это вертикальные полосы её же кадра
  const keg = frames.barrel; for (let i = 0; i < 5; i++) { const w = keg.w * 0.8 / 5, x = keg.x + keg.w * 0.1 + i * w; frames['stave.' + i] = { ...keg, x, w, uv: [x / sizes[1][0], keg.uv[1], (x + w) / sizes[1][0], keg.uv[3]] }; }
  const KINDS = { glass: 4, shards: 4, stave: 5 };        // сколько разных кусочков у каждого вида
  const pose = (kind, mood) => frames[kind + '.' + mood] || frames[kind + '.idle'] || frames[kind];
  const unit = kind => TALL[kind] / pose(kind, 'idle').body;  // точек декорации на точку атласа

  // ---------- камера ----------
  let W = 1, H = 1, K = 1, ox = 0, oy = 0, tall = 1, big = 1, sharp = 2, lag = 0, quality = 'auto', bright = 0, bars = 'all', t = 0, beat = 0, shake = 0, gust = 0, flare = 1, heat = 0, night = 0, moon = 1, candle = 1, inset = [0, 0, 0]; const jolt = [0, 0], lens = { x: 0, y: 0, z: 1 };
  const sy = y => (y < SKIRT ? y : SKIRT + (y - SKIRT) * tall) * K + oy;
  // Точка пола: глубина d в рядах, c в клетках, z высота в клетках
  function spot(d, c, z = 0) { const k = near(d); return [(MID + (c - COLS / 2) * CELL * k) * K + ox, sy(HORIZON + (BOTTOM - HORIZON) * k) - z * CELL * k * K * big, k * K]; }
  // Поверх картинки лежат панели: под ними поля быть не должно. Погреб виден целиком, вместе с дверью и луной,
  // и только на совсем низких экранах верх обрезается, чтобы куклы не стали мелкими
  function resize(bottom = 0, top = 0, side = 0) {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const own = devicePixelRatio || 1, dpr = quality === 'low' ? Math.min(own, 1) * 0.75 : quality === 'high' ? Math.min(2, Math.max(own, 1.5)) : Math.min(own, sharp); W = w; H = h; inset = [bottom, top, side]; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); targets();
    const left = -26, right = 1236, low = 912, free = h - bottom - top, fit = (w - side) / (right - left), high = clamp(low - free / Math.min(fit, 0.6), 0, 340);
    K = Math.min(fit, free / (low - high));
    tall = clamp((free / K - (SKIRT - high)) / (low - SKIRT), 1, 1.9); big = 1 + (tall - 1) * 0.32;
    ox = side + (w - side) / 2 - (left + right) / 2 * K; oy = 0; oy = h - bottom - sy(low) - Math.max(0, free - (sy(low) - sy(high))) * 0.22;
  }
  // Свет сцены: слева печка, справа луна, плюс вспышки и огоньки. Левый край куклы ловит печку, правый луну
  const STOVE = [0.1, -1.7], lamps = [];                 // lamps: { d, c, r, p, col } на один кадр
  const lamp = [[1, 1, 1], [1, 1, 1]], rim = [0, 0];
  const posts = [];                                      // кто стоит на полу и может загородить огонь
  function shade(d, c) {
    const sd = d - STOVE[0], sc = c - STOVE[1], far = Math.hypot(sd, sc) || 1; let s = 1;
    for (const q of posts) {
      const qd = q.d - STOVE[0], qc = q.c - STOVE[1], a = (qd * sd + qc * sc) / far; if (a < 0.2 || a > far - 0.4) continue;
      s *= 1 - 0.55 * clamp(1.25 - Math.abs(qd * sc - qc * sd) / far / 0.4, 0, 1) * clamp(1 - (far - a) / 3.6, 0, 1);
    }
    return Math.max(0.35, s);
  }
  // Сколько света печи, луны и свечей приходит на точку пола: та же карта, что в шейдере, только мелкая
  const WIDE = 100, HIGH = 51, grid = () => { const c = document.createElement('canvas'); c.width = WIDE; c.height = HIGH; const q = c.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(art.glow, 0, 0, WIDE, HIGH); return q.getImageData(0, 0, WIDE, HIGH).data; }, sun = [0, 0, 0]; let dots = grid();
  function shine(d, c) {
    const k = near(clamp(d, 0, ROWS + 0.4)), u = clamp((MID + (c - COLS / 2) * CELL * k + WING) / (SET_W + WING * 2) * WIDE - 0.5, 0, WIDE - 1.01), v = clamp((HORIZON + (BOTTOM - HORIZON) * k) / SET_H * HIGH - 0.5, 0, HIGH - 1.01), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = (j * WIDE + i) * 4;
    for (let n = 0; n < 3; n++) { const q = mix(mix(dots[o + n], dots[o + 4 + n], a), mix(dots[o + WIDE * 4 + n], dots[o + WIDE * 4 + 4 + n], a), b) / 255; sun[n] = q * q; }
    return sun;
  }
  // own: насколько видно того, кого ничто не освещает. В темноте свои банки угадываются, а враги пропадают
  function light(d, c, cover = 1, own = 0.36) {
    const e = shine(d, c), dark = night * (1 - heat), warm = Math.min(1.15, (e[0] * PEAK.stove) ** 0.45 * 0.8) * flare * cover * mix(1, 0.75 * Math.exp(-Math.max(0, c - 1.2) * 0.9), dark), cold = Math.min(1, (e[1] * PEAK.moon) ** 0.5 * 0.8) * moon * mix(1, clamp((c - 7) / 0.9, 0.04, 1), dark) * (1 - heat * 0.3), dim = 1 - gust * 0.2, amb = mix(0.56, own, dark);
    for (let i = 0; i < 2; i++) { const a = i ? 0.34 : 1, b = i ? 1 : 0.45, l = lamp[i];
      l[0] = (amb + warm * a * 0.82 - cold * b * 0.05) * dim; l[1] = (amb * 0.98 + warm * a * 0.42 + cold * b * 0.16) * dim; l[2] = (amb * 1.1 - warm * a * 0.06 + cold * b * 0.5) * (1 - gust * 0.05); }
    rim[0] = warm * 1.1; rim[1] = mix(0.16, 0.03, dark) + cold * 0.75 + gust * 0.25;
    for (const q of lamps) { const k = q.p * Math.exp(-((q.c - c) ** 2 + (q.d - d) ** 2) / (q.r * q.r)); if (k > 0.01) { for (let i = 0; i < 2; i++) for (let n = 0; n < 3; n++) lamp[i][n] += q.col[n] * k * (i === (q.c > c ? 1 : 0) ? 0.8 : 0.45); rim[q.c > c ? 1 : 0] += k * 0.7; } }
    return lamp;
  }

  // Кадр на экране: опорная точка внизу, w и h в точках экрана на точку атласа
  function put(f, x, y, kx, ky, o = {}) {
    const l = -f.ax * kx, r = (f.w - f.ax) * kx, u = -f.ay * ky, b = (f.h - f.ay) * ky, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0), sk = o.skew || 0, p = [];
    for (const [a, v] of [[l, u], [r, u], [l, b], [r, b]]) { const m = a - v * sk; p.push(x + m * cs - v * sn, y + m * sn + v * cs); }
    quad(p, f.uv, o.left || WHITE, o.right || o.left || WHITE, o.alpha ?? 1, f.page, o.blur || 0, o.flash || 0, o.add || 0, o.rim, f.page ? 9 : o.turn);
  }
  const shape = (name, x, y, w, h, col, alpha, o = {}) => { const f = frames['#' + name]; put(f, x, y, w / f.w, h / f.h, { left: col, alpha, ...o }); };

  // Тень на полу: силуэт куклы ложится прочь от огня, к дальнему концу бледнеет и расплывается
  const FIRE = [1, 0, 0], MOON = [0, 1, 0], UNDER = [0, 0, 1], LANTERN = [0, 0, 0], GAP = [-4.5, 12];
  function cast(f, d, c, half, from, len, alpha, mark) {
    const sd = d - from[0], sc = c - from[1], far = Math.hypot(sd, sc) || 1, ud = sd / far, uc = sc / far, wide = half * (1 + len * 0.16);
    const at = (l, w) => spot(d + ud * l + uc * w, c + uc * l - ud * w), a = at(len, -wide), b = at(len, wide), e = at(-0.08, -half), g = at(-0.08, half);
    quad([a[0], a[1], b[0], b[1], e[0], e[1], g[0], g[1]], f.uv, mark, mark, [alpha * 0.3, alpha], f.page, [2.2, 0.8], 1, mark === LANTERN ? 0 : 1);
  }
  function shadow(f, d, c, scale, power = 1, lift = 0) {
    const [x, y, k] = spot(d, c), half = f.w * scale / CELL / 2 * 0.86, w = f.w * scale * k * big, s = 1 - Math.min(0.55, lift), tall1 = f.body * scale / CELL, soft = 1 - Math.min(0.6, lift * 0.8);
    const fire = [STOVE[0] + (noise(beat * 1.3) - 0.5) * 0.22 * flare, STOVE[1] + (noise(beat * 2.1) - 0.5) * 0.16], far = Math.hypot(d - fire[0], c - fire[1]) || 1, up = lift / far;
    cast(f, d + (d - fire[0]) * up, c + (c - fire[1]) * up, half, fire, clamp(tall1 * (0.9 + far * 0.24), 0.9, 4.2), power * soft, FIRE);
    cast(f, d + 0.4 * lift, c - 0.9 * lift, half, GAP, tall1 * 1.15, 0.9 * power * soft, MOON);
    const q = lamps.find(l => l.main), off = q && Math.hypot(d - q.d, c - q.c);
    if (q && off > 0.25 && off < 3.2) cast(f, d, c, half, [q.d, q.c], clamp(off * tall1 / Math.max(0.5, 2.3 - tall1), 0.2, 2.6), 0.85 * soft * power * clamp((3.2 - off) / 1.4, 0, 1), LANTERN);
    shape('soft', x, y - 2 * k, w * 1.16 * s, w * 0.42 * s, UNDER, 0.95 * power * s, { flash: 1, add: 1 });
  }

  // ---------- эффекты ----------
  const bits = [], acts = [];
  // Летящий кусочек: d, c, z в клетках
  function spray(name, d, c, z, n, o = {}) {
    for (let i = 0; i < n && bits.length < 500; i++) {
      const a = Math.random() * 6.283, v = (o.v ?? 2) * rand(0.35, 1);
      bits.push({ name: KINDS[name] ? name + '.' + (i + Math.floor(Math.random() * 4)) % KINDS[name] : name, d, c, z, vd: Math.sin(a) * v * 0.6, vc: Math.cos(a) * v + (o.wind || 0), vz: (o.up ?? 3) * rand(0.4, 1), g: o.g ?? 9, s: rand(o.s0 ?? 0.05, o.s1 ?? 0.12), grow: o.grow || 0, rot: Math.random() * 6, vr: rand(-9, 9), life: (o.life ?? 0.8) * rand(0.7, 1.2), t: 0, col: o.cols ? o.cols[Math.floor(Math.random() * o.cols.length)] : WHITE, alpha: o.alpha ?? 1, add: o.add });
    }
  }
  const act = (len, draw, d = 9, wait = 0) => acts.push({ t: -wait, len, draw, d });
  // Всплеск рассола: брызги летят в камеру, а на полу остаётся лужа
  function splash(kind, d, c, size, stay) {
    const f = frames['splash.' + (SPLASH[kind] || kind)] || frames['splash.cuke'], mid = { ...f, ax: f.w / 2, ay: f.h / 2 }, tilt = rand(-3, 3), cs = Math.cos(tilt), sn = Math.sin(tilt);
    act(0.5, k => { const [x, y, q] = spot(d, c, 0.5), s = size * CELL * q * big / f.w * (0.3 + 0.8 * ease(Math.min(1, k * 3))), [l, r] = light(d, c); put(mid, x, y, s, s, { rot: tilt, alpha: clamp((1 - k) / 0.4, 0, 1), left: l, right: r }); }, d + 0.4);
    act(0.35, k => { const [x, y, q] = spot(d, c, 0.4); shape('soft', x, y, size * CELL * 2 * q, size * CELL * 1.5 * q, kind === 'adj' ? [1, 0.45, 0.12] : [1, 0.9, 0.62], (1 - k) * 0.55, { add: 1 }); }, d + 0.5);
    if (stay) act(5, k => { const n = size * 0.36 * (0.5 + 0.5 * ease(Math.min(1, k * 16))), [l, r] = light(d, c), p = []; for (const [a, b] of [[-n, -n], [n, -n], [-n, n], [n, n]]) p.push(...spot(d + a * sn + b * cs, c + a * cs - b * sn).slice(0, 2)); quad(p, f.uv, l, r, clamp((1 - k) * 2.2, 0, 1) * 0.85, f.page); }, -1, 0.06);
  }
  // Лужи: от каждой вскрытой банки своя. Держатся, пока действуют, и к концу подсыхают
  const POOL = { tomato: [1,0.18,0.07], clove: [0.8,1,0.76], onion: [0.85,0.37,0.9], cuke: [0.6, 1, 0.45], cab: [1, 0.9, 0.55], horse: [1, 1, 0.9], dill: [0.5, 1, 0.6], honey: [1, 0.7, 0.2], adj: [1, 0.35, 0.1], mush: [0.95, 0.9, 0.75], apple: [1, 0.8, 0.3], kvas: [1, 0.72, 0.35] };
  function drawPool(p) {
    const f = frames['pool.' + (SPLASH[p.kind] || p.kind)], age = p.len - p.t, on = ease(clamp(age * 5, 0, 1)) * clamp(p.t / 1.4, 0, 1), d = p.r + 0.5, c = p.c + 0.5, hot = CFG.jars[p.kind].pool.burn;
    for (let r = Math.max(0, p.r - p.n); r <= Math.min(ROWS - 1, p.r + p.n); r++) for (let q = Math.max(LEFT, p.c - p.n); q <= Math.min(COLS - 1, p.c + p.n); q++) tile(r, q, POOL[p.kind], (hot ? 0.13 : 0.085) * on, 1);
    const own = noise(p.id) * 6.28, cs = Math.cos(own), sn = Math.sin(own), n = (p.n + 0.5) * (0.55 + 0.45 * ease(clamp(age * 4, 0, 1))) * (1 + Math.sin(t * 1.7 + p.id) * 0.008), q = [];
    for (let i = 0; i < 5; i++) { // капли вокруг лужи
      const a = own + i * 1.257 + noise(p.id + i * 7) * 0.8, b = n * (0.98 + noise(p.id + i * 3) * 0.16), [x, y, k] = spot(d + Math.sin(a) * b, c + Math.cos(a) * b), w = (13 + noise(p.id + i * 5) * 17) * k * big, v = POOL[p.kind];
      shape('disc', x, y, w, w * 0.72, v.map(n => n * 0.6), on * 0.72); shape('disc', x - w * 0.16, y - w * 0.14, w * 0.26, w * 0.16, [1, 1, 1], on * 0.5);
    }
    for (const [a, b] of [[-n, -n], [n, -n], [-n, n], [n, n]]) q.push(...spot(d + (a * sn + b * cs) * 0.94, c + a * cs - b * sn).slice(0, 2)); quad(q, f.uv, WHITE, WHITE, on, f.page);
    if (night > 0.02 && !hot && p.kind !== 'honey') lamps.push({ d, c, r: 0.9 + p.n * 0.5, p: 0.5 * night * clamp((CFG.dark.flash - age) / 0.5, 0, 1), col: POOL[p.kind] }); // в темноте свежий рассол светится
    if (hot) {
      const a = p.r + rand(-p.n, p.n + 1), b = p.c + rand(-p.n, p.n + 1);
      if (p.kind === 'adj') { lamps.push({ d, c, r: 1.3 + p.n * 0.6, p: 0.42 * on * flare, col: [1, 0.38, 0.1] }); if (Math.random() < 0.8 * on) flame(a, b, 0.05, 1 + p.n); }
      else if (Math.random() < 0.25 * on) spray('smoke', a, b, 0.05, 1, { v: 0.2, up: 0.8, g: -0.4, s0: 0.1, s1: 0.2, grow: 1.4, life: 0.8, alpha: 0.35, cols: [[1, 1, 0.92]] });
    }
    if (p.kind === 'honey') lamps.push({ d, c, r: 1.2 + p.n * 0.5, p: 0.16 * on * flare, col: [1, 0.6, 0.2] });
  }
  function wave(d, c, size, col) { act(0.45, k => band(d, c, size * ease(k), 1, col, (1 - k) * 0.8, 0.14, 1), -1); }
  // Дуга на полу вокруг точки: доля круга, цвет, толщина в клетках
  function band(d, c, radius, part, col, alpha, thick = 0.075, add = 0) {
    const n = Math.max(2, Math.ceil(30 * part)), uv = frames['#band'].uv, at = a => { const co = Math.sin(a), si = -Math.cos(a), i = radius - thick / 2, e = radius + thick / 2; return [...spot(d + si * i * 0.62, c + co * i), ...spot(d + si * e * 0.62, c + co * e)]; };
    let a = at(0); for (let i = 1; i <= n; i++) { const b = at(i / n * part * 6.2832); quad([a[3], a[4], b[3], b[4], a[0], a[1], b[0], b[1]], uv, col, col, alpha, 2, 0, 0, add); a = b; }
  }

  // ---------- клетки ----------
  function tile(r, c, col, alpha, add) {
    const f = frames['#tile'], a = spot(r + 0.04, c + 0.03), b = spot(r + 0.04, c + 0.97), e = spot(r + 0.96, c + 0.03), g = spot(r + 0.96, c + 0.97);
    quad([a[0], a[1], b[0], b[1], e[0], e[1], g[0], g[1]], f.uv, col, col, alpha, 2, 0, 0, add);
  }
  // Что банка достаёт, пока стоит, и что накроет вскрытие
  function reach(kind, r, c, lv = 1) {
    const out = [], n = ['open','clove','onion'].includes(kind) && lv === 3 ? 2 : 1, long = c + (lv > 1 ? 2 : 1);
    for (let a = 0; a < ROWS; a++) for (let b = LEFT; b < COLS; b++) {
      const close = Math.abs(a - r) <= n && Math.abs(b - c) <= n;
      if (kind === 'cuke' ? a === r && b >= c : kind === 'horse' ? (lv === 3 ? Math.abs(a - r) <= 1 && b >= c - 1 : a === r && b >= c) && b <= long : kind === 'dill' ? lv === 3 || (Math.abs(a - r) <= 1 && b >= c) : kind === 'cab' || kind === 'mush' ? a === r && b === c : kind === 'apple' || kind === 'kvas' || kind === 'tomato' ? Math.abs(a - r) <= (lv === 3 ? 1 : 0) && b >= c + (kind !== 'apple') : close) out.push([a, b]);
    }
    return out;
  }
  // Клетки, которые накроет фонарь
  function halo(g, r, c) { const out = [], n = Math.floor(S.wide(g)); for (let a = Math.max(0, r - 1); a <= Math.min(ROWS - 1, r + 1); a++) for (let b = Math.max(LEFT, c - n); b <= Math.min(COLS - 1, c + n); b++) out.push([a, b]); return out; }
  const hint = { t: 0, cells: [] };
  function zones(g, hover, pick, chosen) {
    let cells = null, col = [1, 0.78, 0.3];
    const spot0 = chosen || hover, j = spot0 && g.jars[S.idx(spot0.r, spot0.c)];
    if (pick === 'lamp' && !chosen) { if (hover) { cells = halo(g, hover.r, hover.c); col = [1, 0.7, 0.3]; } }
    else if (pick === 'cat' && !chosen) { if (hover) { cells = Array.from({ length: COLS - LEFT }, (_, c) => [hover.r, c + LEFT]); col = [1, 0.6, 0.18]; } }
    else if (j) { const look = g.puzzle ? 'open' : chosen?.look; cells = look === 'open' ? reach('open', spot0.r, spot0.c, j.lv) : reach(j.kind, spot0.r, spot0.c, Math.min(3, j.lv + (look === 'raise' ? 1 : 0))); if (look === 'open') col = [1, 0.42, 0.16]; if (!chosen && !g.puzzle) col = S.stage(j) === 'fresh' || j.ice > 0 ? [0.4, 0.66, 1] : col; }
    else if (hover && !chosen && pick) { const bad = S.canPlace(g, pick, hover.r, hover.c); cells = bad ? [[hover.r, hover.c]] : reach(pick, hover.r, hover.c); if (bad) col = [1, 0.2, 0.12]; }
    else if (hint.t > 0) { cells = hint.cells; if (opening && g.t < opening.until) col = [1, 0.42, 0.16]; }
    if (cells) for (const [r, c] of cells) tile(r, c, col, 0.26 + Math.sin(t * 5) * 0.05, 1);
  }

  // ---------- куклы ----------
  const born = new Map(), shot = new Map(), risen = new Map(), walkers = new Map(), dying = [];
  const TICK = 12;                                       // куклы двигаются рывками, 12 кадров в секунду
  const GROW = [1, 1, 1.07, 1.14];                       // прокачанная банка чуть крупнее
  const jitter = (id, n) => (noise(id * 3.7 + n * 1.3 + Math.floor(beat / 2) * 0.77) - 0.5) * 2;

  // Кукла: низ темнее, края ловят свет печки и луны
  function puppet(f, x, y, kx, ky, o = {}) { fall[0] = 1.05; fall[1] = 0.76; put(f, x, y, kx, ky, { ...o, rim }); fall[0] = fall[1] = 1; }

  // Шаг: низ кадра разрезан между ног, и ноги сгибаются по очереди. Верх ноги стоит на месте, поэтому шва не видно
  const LEGS = { goat: 0.24, spore: 0.2, frost: 0.34, spiky: 0.3, yeti: 0.36, mole: 0.2 }, halves = new Map();
  function split(name, f, part) {
    if (halves.has(name)) return halves.get(name);
    const h = f.ay - f.body * part, mid = f.ax, W1 = f.w, [u0, v0, u1, v1] = f.uv, u = u0 + (u1 - u0) * mid / W1, v = v0 + (v1 - v0) * h / f.h;
    const out = [{ ...f, h, uv: [u0, v0, u1, v] }, { ...f, w: mid, h: f.h - h, ay: f.ay - h, uv: [u0, v, u, v1] }, { ...f, w: W1 - mid, h: f.h - h, ax: 0, ay: f.ay - h, uv: [u, v, u1, v1] }]; halves.set(name, out); return out;
  }
  function walk(name, f, part, x, y, kx, ky, step, o) {
    if (!part || !step) return puppet(f, x, y, kx, ky, o);
    const [body, left, right] = split(name, f, part), up = Math.abs(step) * f.body * ky * 0.06, seam = mix(1.05, 0.76, body.h / f.h);
    const leg = (half, lift) => put(half, x + lift * (o.skew || 0), y - lift, kx, ky * (1 - lift / (half.ay * ky)), { ...o, rim });
    fall[0] = seam; fall[1] = 0.76; leg(left, step > 0 ? up : 0); leg(right, step < 0 ? up : 0);
    fall[0] = 1.05; fall[1] = seam; put(body, x, y, kx, ky, { ...o, rim }); fall[0] = fall[1] = 1;
  }

  let opening = null;
  function drawJar(g, j, i) {
    const r = rowOf(i), c = colOf(i), d = r + FEET, st = S.stage(j), q = S.progress(j), tb = beat / TICK, age = t - (born.get(j.id) ?? -9), fired = t - (shot.get(j.id) ?? -9), up = t - (risen.get(j.id) ?? -9);
    const wild = st === 'over', hurt = j.hurt > 0, ice = j.ice > 0;
    let mood = 'idle', sx = 1, sk = 1, lean = 0, dx = 0, z = 0;
    if (ice || hurt || (wild && q > 0.35)) mood = 'scared'; else if (fired < 0.24) mood = 'shout'; else if ((beat + j.id * 17) % 46 < 2) mood = 'sleep';
    if (!ice) {
      const breath = Math.sin(tb * 3.4 + j.id); sk = 1 + breath * 0.022; sx = 1 - breath * 0.016; lean = jitter(j.id, 1) * 0.012;
      if (fired < 0.3) { const k = fired / 0.3; lean += (k < 0.35 ? -0.16 * k / 0.35 : 0.2 * (1 - k)); sx *= 1 + 0.07 * (1 - k); }
      if (wild) { const p = 0.02 + q * 0.12; sx *= 1 + p + Math.sin(tb * 20) * 0.025 * q; sk *= 1 + p * 0.5; lean += jitter(j.id, 2) * 0.07 * q; }
      if (hurt) { dx = jitter(j.id, 3) * 4; lean += jitter(j.id, 4) * 0.06; }
    }
    if (age < 0.36) { const k = age / 0.36; z = k < 0.55 ? (1 - (k / 0.55) ** 2) * 0.9 : 0; if (k >= 0.55) { const b = Math.sin((k - 0.55) / 0.45 * 3.14); sx *= 1 + b * 0.16; sk *= 1 - b * 0.18; } }
    // закатали: банка подпрыгивает, крутится вокруг себя и приземляется уже другой
    let lv = j.lv; if (up < 0.6) { const k = up / 0.6; z = Math.sin(k * 3.14) * 0.62; sx *= Math.max(0.12, Math.abs(Math.cos(k * 3.14 * 2))); if (k < 0.5) lv--; }
    const f = frames[j.kind + lv + '.idle'] || pose(j.kind, 'idle'), face = mood !== 'idle' && (frames[j.kind + '.face.' + mood] || (mood === 'scared' && frames[j.kind + '.face.shout'])), u = unit(j.kind) * GROW[lv], [x, y, k] = spot(d, c + 0.5), s = u * k * big, col = RINGS[st];
    later(d - 50, () => {
      // кольцо на полу: сколько до зрелости, а рядом с плесенью сколько до взрыва
      const pulse = wild ? 0.7 + Math.sin(t * 14) * 0.3 : 1;
      band(d - 0.03, c + 0.5, 0.42, 1, [0.03, 0.02, 0.03], 0.5, 0.1);
      if (!ice) { if (wild) band(d - 0.03, c + 0.5, 0.42, q, col, pulse, 0.12); else band(d - 0.03, c + 0.5, 0.42, st === 'fresh' ? q : 1, col, 0.92); if (st !== 'fresh') band(d - 0.03, c + 0.5, 0.42, 1, col, 0.2 * pulse, 0.3, 1); }
      if (S.paired(g,r,c)) band(d-0.03,c+0.5,0.49,1,[0.38,1,0.78],0.86,0.042,0.22,1);
      if (S.melts(g, r, c) || (opening?.id === j.id && g.t < opening.until && !S.canOpen(g,r,c))) band(d - 0.03, c + 0.5, 0.54 + Math.sin(t * 9) * 0.03, 1, [1, 0.4, 0.12], 0.75 + Math.sin(t * 9) * 0.25, 0.11, 1); // вскрой, и снеговик растает
    });
    shades.push(() => shadow(f, d, c + 0.5, u, 1, z));
    later(d, () => {
      const [l, e] = light(d, c + 0.5, shade(d, c + 0.5)), tint = wild ? [1 + q * 0.3, 1 - q * 0.2, 1 - q * 0.36] : ice ? [0.72, 0.92, 1.18] : WHITE, o = { skew: lean, left: l.map((v, n) => v * tint[n]), right: e.map((v, n) => v * tint[n]), flash: age < 0.12 ? 0.2 : up < 0.6 ? Math.sin(up / 0.6 * 3.14) * 0.35 : 0 };
      const px = x + dx * k, py = y - z * CELL * k * big;
      puppet(f, px, py, s * sx, s * sk, o); if (face) puppet(face, px, py, s * sx, s * sk, o);
      if (ice) { const h = frames.ice, m = TALL.ice / h.body * k * big * (j.kind === 'horse' || j.kind === 'dill' ? 1.12 : 1) * GROW[lv]; puppet(h, x, y + 7 * k, m, m, { alpha: 0.56, left: l, right: e }); }
      meter('j' + j.id, x, y - 9 * k * big, 74 * k * big, j.hp, S.full(g, j), 0);
      if (!S.canRaise(g, r, c)) { const [bx, by] = spot(r + 0.93, c + 0.88), m = 25 * k * Math.max(1, big * 0.9) * (1 + Math.sin(t * 4 + c) * 0.08); shape('soft', bx, by, m * 2.4, m * 2.4, [1, 0.72, 0.2], 0.55, { add: 1 }); shape('badge', bx, by, m, m, WHITE, 1); }
    });
    if (wild) over(() => fuse(x + 34 * k * big, y - Math.min(f.body * s, 96 * k * big) * 0.9, 21 * k * big, 1 - q, S.fuse(g, r, c), ice));
    if (wild && Math.random() < 0.09) spray('smoke', d, c + 0.5, 0.95, 1, { v: 0.2, up: 0.9, g: -0.5, s0: 0.12, s1: 0.2, grow: 1.6, life: 0.9, alpha: 0.6 });
    if (j.kind === 'honey' && !ice) { if (Math.random() < 0.05) spray('smoke', d - 0.05, c + 0.5, 0.9, 1, { v: 0.1, up: 0.7, g: -0.3, s0: 0.1, s1: 0.18, grow: 1.8, life: 1.6, alpha: 0.32 }); lamps.push({ d, c: c + 0.5, r: 1.1 + j.lv * 0.22, p: (0.06 + j.lv * 0.08) * flare, col: [1, 0.55, 0.18] }); if (j.lv === 3 && Math.random() < 0.5) flame(d, c + 0.5, 1.05, 1); }
    if (j.kind === 'onion' && !ice && Math.random() < 0.07)
      spray('#soft',d,c+0.5,0.35,1,{v:1.3,up:0.9,g:0.2,s0:0.07,s1:0.15,grow:1.3,life:1.1,alpha:0.4,cols:DROPS.onion});
    if (j.kind === 'adj' && !ice && j.lv > 1) { lamps.push({ d, c: c + 0.5, r: 1.5, p: 0.2 * flare, col: [1, 0.34, 0.1] }); if (Math.random() < 0.4) flame(d + rand(-0.4, 0.2), c + 0.5 + rand(-0.9, 0.9), 0.05, 1); }
  }
  const chill = l => [l[0] * 0.86, l[1] * 1.02, l[2] * 1.14];  // ледяной доспех подсинивает
  const flame = (d, c, z, n) => spray('#soft', d, c, z, n, { v: 0.25, up: 1.5, g: -1, s0: 0.16, s1: 0.34, grow: -0.6, life: 0.45, add: 1, alpha: 0.75, cols: [[1, 0.5, 0.12], [1, 0.72, 0.24], [1, 0.32, 0.08]] });
  // Здоровье: у банок зелёное, потом жёлтое и красное, у врагов красное. Снятая часть секунду белеет, а потом догоняет
  const worn = new Map(), LIFE = [[0.42, 0.95, 0.32], [1, 0.76, 0.16], [1, 0.26, 0.16]], HARM = [1, 0.3, 0.2], PLATE = [0.45, 0.82, 1], INK = [0.05, 0.03, 0.05];
  function meter(id, x, y, w, hp, full, foe) {
    const part = clamp(hp / full, 0, 1), was = worn.get(id) || { v: part, t: 0 }; was.v = was.v > part ? Math.max(part, was.v - (t - was.t) * 0.55) : part; was.t = t; worn.set(id, was);
    if (calmly || (bars === 'hurt' && part > 0.98)) return;
    over(() => {
      const m = Math.min(w / 66, 1.5), h = 17 * m, low = !foe && part < 0.3, col = foe ? (foe > 1 ? PLATE : HARM) : LIFE[part > 0.6 ? 0 : part > 0.3 ? 1 : 2], beatUp = low ? 1 + Math.sin(t * 9) * 0.12 : 1, x0 = x - w / 2, fill = (v, c, a = 1) => { if (v > 0) shape('solid', x0 + v * w / 2, y, v * w, h * 0.62, c, a); };
      shape('solid', x, y, w + 5 * m, h + 1.5 * m, INK, 0.92); fill(1, [0.26, 0.17, 0.17]); fill(was.v, [1, 0.94, 0.8]); fill(part, col.map(v => v * (low ? 0.85 + Math.sin(t * 9) * 0.25 : 1)));
      if (part > 0) shape('solid', x0 + part * w / 2, y - h * 0.18, part * w, h * 0.16, [1, 1, 1], 0.38);
      const n = bars === 'nums' ? 0 : clamp(Math.round(full / 50), 2, foe && w > 150 ? 10 : 5); for (let i = 1; i < n; i++) shape('solid', x0 + w * i / n, y, 1.4 * m, h * 0.62, INK, 0.75);
      if (!foe) shape('heart', x0 - 3 * m, y - m, 26 * m * beatUp, 24 * m * beatUp, col, 1);
      if (bars === 'nums') number(Math.ceil(hp), x + (foe ? 0 : 4 * m), y, h * 1.3, WHITE);
    });
  }
  function number(n, x, y, h, col) { const s = String(n), step = h * 0.46; [...s].forEach((c, i) => shape('n' + c, x + (i - (s.length - 1) / 2) * step, y, h * 0.75, h, col, 1)); }
  // Таймер взрыва над банкой: круг убывает, в середине секунды. Под конец он растёт и мигает
  function fuse(x, y, r, left, sec, ice) {
    const safe = sec === Infinity, soon = !safe && sec < 6, beatUp = soon ? 1.18 + Math.sin(t * 13) * 0.1 : 1, col = safe ? LIFE[0] : ice ? [0.55, 0.82, 1] : sec < 10 ? [1, 0.6, 0.4] : LIFE[1]; r *= beatUp;
    if (!safe) shape('soft', x, y, r * 4.4, r * 4.4, col, soon ? 0.55 + Math.sin(t * 13) * 0.25 : 0.25, { add: 1 });
    shape('disc', x, y, r * 2.4, r * 2.4, INK, 0.94); if (!safe && sec < 10 && !ice) shape('disc', x, y, r * 2.2, r * 2.2, soon ? [0.85 + Math.sin(t * 13) * 0.15, 0.12, 0.08] : [0.5, 0.08, 0.06], 1);
    const uv = frames['#solid'].uv, a = r * 0.8, b = r * 1.04, n = Math.max(1, Math.ceil(28 * left)), at = i => { const q = -i / n * left * 6.2832, co = Math.sin(q), si = -Math.cos(q); return [x + co * a, y + si * a, x + co * b, y + si * b]; };
    for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); quad([p[2], p[3], q[2], q[3], p[0], p[1], q[0], q[1]], uv, col, col, 1, 2); }
    if (safe) shape('heart', x, y, r * 1.1, r, col, 1); else number(Math.ceil(sec), x, y, r * 1.45, WHITE);
  }

  // Сугроб: вырастает из снегопада, а у тепла оседает и течёт
  const piled = new Map();
  function drawDrift(g, q, i) {
    const r = rowOf(i), c = colOf(i) + 0.5, d = r + 0.86, f = frames['drift.' + i % 2] || frames.drift, on = ease(clamp((t - (piled.get(i) ?? -9)) * 2, 0, 1)), m = q.melt, [x, y, k] = spot(d, c), u = CELL * 1.08 / f.w * (1 - m * 0.3), s = u * k * big;
    shades.push(() => shadow(f, d, c, u, 0.8));
    later(d - 0.3, () => {
      const [l, e] = light(d, c, 1, 0.42);
      if (m > 0.02) { const w = (86 + 30 * m) * k * big; shape('disc', x, y, w, w * 0.34 * tall, [0.45, 0.58, 0.74], 0.4 * Math.min(1, m * 4)); }
      puppet(f, x, y + 3 * k, s * (i % 3 ? 1 : -1), s * on * (1 - m * 0.55), { left: l.map(v => v * 1.12), right: e.map(v => v * 1.12), alpha: Math.min(1, (1 - m) * 4) });
    });
    if (m > 0.02 && Math.random() < 0.12) spray('smoke', d, c + rand(-0.3, 0.3), 0.3, 1, { v: 0.2, up: 0.9, g: -0.4, s0: 0.12, s1: 0.24, grow: 1.4, life: 0.8, alpha: 0.35 });
  }
  const dugAt = new Map();                               // когда появилась нора в этой клетке
  const soil = (d, c, n, up) => spray('#disc', d, c, 0.15, n, { v: 1.5, up, s0: 0.05, s1: 0.13, life: 0.75, cols: [[0.30, 0.20, 0.14], [0.20, 0.13, 0.09], [0.42, 0.33, 0.26]] });
  // Кадр, который ещё не весь вылез из земли: видна только верхняя доля
  const rise = (f, part) => ({ ...f, h: f.ay * part, ay: f.ay * part, uv: [f.uv[0], f.uv[1], f.uv[2], f.uv[1] + (f.uv[3] - f.uv[1]) * f.ay * part / f.h] });
  // Крот под землёй: по ряду ползёт бугор, земля летит в стороны, а за ним остаётся взрытый след
  const clay = c => [c[0] * 2.3, c[1] * 1.8, c[2] * 1.4]; // свежая земля светлее утоптанной, иначе бугор не заметить
  function drawMound(f) {
    const w = walkers.get(f.id), d = f.row + 0.62, h = frames.heap, q = 0.55 + 0.07 * Math.sin(t * 13), [x, y, k] = spot(d, w.x), u = CELL * 1.02 / h.w * k * big, [l, e] = light(d, w.x, 1, 0.3).map(clay);
    shades.push(() => shape('soft', x, y, 120 * k, 40 * k, UNDER, 0.8, { flash: 1, add: 1 }));
    if (t - (w.dug || 0) > 0.16) { w.dug = t; const c = w.x + 0.2, m = rand(0.3, 0.42), a = rand(-0.08, 0.08); act(3.2, n => { const [sx, sy, sk] = spot(d + a, c), v = CELL * m / h.w * sk * big, [p, r] = light(d, c, 1, 0.3).map(clay); put({ ...h, ay: h.h * 0.7 }, sx, sy, v, v * 0.42 * (1 - n * 0.5), { alpha: clamp((1 - n) * 2, 0, 1), left: p, right: r }); }, -1); }
    later(d, () => { put({ ...h, ay: h.h * 0.82 }, x + jitter(f.id, 2) * 2, y, u, u * q * 1.35, { rot: Math.sin(t * 9) * 0.05, left: l, right: e }); });
    if (Math.random() < 0.5) soil(d, w.x + rand(-0.2, 0.3), 1, 2.4);
  }

  function drawFoe(g, f) {
    if (CFG.foes[f.kind].thief) return drawThief(g, f);
    if (f.under) return drawMound(f); if (CFG.foes[f.kind].slips) return drawMouse(g, f);
    const w = walkers.get(f.id), boss = !!CFG.foes[f.kind].boss, jump = f.leap > 0 ? Math.sin((1 - f.leap / CFG.goat.time) * Math.PI) * 1.15 : 0, plated = f.armor > 0, d = f.row + FEET + (boss ? 0.35 : 0), lift = LIFT[f.kind] || 0, tb = beat / TICK + f.id * 0.37, hop = w.toss > 0 ? Math.sin(w.toss / 0.45 * Math.PI) * 0.7 : jump;
    const roar = w.roar && t > w.roar[0] && t < w.roar[1], chew = f.eating && Math.floor(tb * 5) % 2, up = f.climb > 0 ? ease(1 - f.climb / CFG.dig.climb) : 1, snow = !!CFG.foes[f.kind].snow, wilt = snow ? 1 - f.hp / f.max : 0, melt = snow && (f.wet || f.burn > 0), paced = !!frames[f.kind + '.step'], stride = paced && !f.eating && !(f.dizzy > 0) && !(w.eye > 0.3) && Math.floor(tb * (STRIDE[f.kind] || (snow ? 1.1 : lift ? 0.9 : 3.4))) % 2, whole = (jump && frames[f.kind + '.leap']) || (f.ride && frames[f.kind + '.ride']) || (roar && boss && frames[f.kind + '.bite']) || (melt && frames[f.kind + '.melt']) || (chew && (frames[f.kind + '.bite'] || (paced && frames[f.kind + '.step']))) || (stride && frames[f.kind + '.step']) || pose(f.kind, 'idle'), cur = up < 1 ? rise(whole, Math.max(0.05, up)) : whole, face = up >= 1 && (roar || chew) && frames[f.kind + '.face.bite'], u = unit(f.kind), [x, y, k] = spot(d, w.x), s = u * k * big;
    const run = f.rush === 1, dizzy = f.dizzy > 0, gait = Math.sin(tb * (boss ? 5 : snow ? 3.46 : run ? 25 : 10.7) * (f.slow || 1) * (f.glare ? 0.7 : 1)), sway = f.eating || dizzy || f.ride || hop > 0 ? 0 : gait, bob = lift ? lift + Math.sin(tb * 4) * 0.07 : snow ? Math.abs(sway) * 0.05 : 0, lean = w.toss > 0 ? 0 : (lift ? gait * 0.045 : sway * (boss ? 0.028 : 0.06)) + jitter(f.id, 1) * 0.01 + (run ? -0.24 : f.ride ? -0.06 + jitter(f.id, 5) * 0.03 : dizzy && !f.fell && up >= 1 ? Math.sin(t * 7) * 0.13 : 0);
    const lie = dizzy && f.fell ? ease(clamp(Math.min((CFG.rush.dizzy - f.dizzy) / 0.22, f.dizzy / 0.4), 0, 1)) : 0; // поскользнулся и лежит
    const lunge = f.eating ? Math.max(0, Math.sin(tb * 15.7)) * 9 : 0, hit = f.flash > 0, dark = night > 0.02 && !S.seen(g, f); w.eye = (w.eye || 0) + ((dark ? 1 : 0) - (w.eye || 0)) * 0.14;
    if (f.kind === 'mole') lamps.push({ d, c: w.x - 0.75, r: 1.15, p: 0.5, col: [1, 0.92, 0.7] });
    shades.push(() => shadow(cur, d, w.x, u, 1, lift + hop));
    if (opening && g.t < opening.until && !lift && Math.abs(f.row - opening.r) <= Math.floor(opening.reach) && Math.abs(f.x - opening.c - 0.5) <= opening.reach) band(d - 0.03, w.x, 0.5 + Math.sin(t * 9) * 0.03, 1, [1, 0.4, 0.12], 0.8, 0.09, 1); // кого сейчас достанет рассол
    later(d + 0.02, () => {
      const [l, e] = light(d, w.x, shade(d, w.x), mix(0.3, 0.05, w.eye)); if (w.eye > 0.5) rim[0] *= 0.4;
      const px = x - lunge * k + (hit ? 3 * k : 0), py = y - (bob + hop) * CELL * k * big + lie * 12 * k, kx = s * (hit ? 0.97 : 1) * (1 + wilt * 0.08), ky = s * (chew ? 0.96 : roar ? 1.03 : 1) * (1 - wilt * 0.3), o = { skew: lean + (roar ? jitter(beat, 1) * 0.02 : 0), rot: w.toss > 0 ? w.toss * 1.3 : lie * 1.35, left: f.burn > 0 ? [l[0] * 1.3, l[1] * 0.9, l[2] * 0.7] : plated ? chill(l) : l, right: plated ? chill(e) : e, flash: hit ? (boss ? 0.14 : 0.42) : 0, turn: face || jump ? 0 : (Math.sin(tb * (boss ? 2.5 : 3.1) + 0.6) * 0.75 + sway * 0.25) * (1 - w.eye) };
      if (f.log) { const h = frames.log, m = 84 / h.w * k * big, bx = px + 30 * k * big, by = py - cur.body * ky * 0.8; shape('soft', bx, by, 190 * k * big, 170 * k * big, [1, 0.62, 0.2], 0.5 + Math.sin(t * 5) * 0.16, { add: 1 }); put({ ...h, ax: h.w / 2, ay: h.h / 2 }, bx, by, m, m, { rot: lean * 2 - 0.25, left: l.map(v => v * 1.35), right: e.map(v => v * 1.35) }); }
      walk(f.kind, cur, LEGS[f.kind], px, py, kx, ky, sway, o); if (face) puppet(face, px, py, kx, ky, o);
      if (f.load) { const h = frames.snowball, m = 40 / h.w * k * big; put({ ...h, ax: h.w / 2, ay: h.h / 2 }, px + 4 * k * big, py + 10 * k * big, m, m, { rot: Math.sin(t * 3 + f.id) * 0.2, left: l, right: e }); }
      if (w.eye > 0.02 && frames[f.kind + '.face.eyes'] && (beat + f.id * 13) % 41 > 1) { // в темноте видно только глаза, и они моргают
        const v = EYES[f.kind], a = w.eye * night, m = frames[f.kind + '.face.eyes']; put(m, px, py, kx, ky, { ...o, left: v, right: v, alpha: a, flash: 0 });
        shape('soft', px - (m.ax - m.w / 2) * kx, py - (m.ay - m.h / 2) * ky, m.w * kx * 2.2, m.h * ky * 2.6, v, a * 0.3, { add: 1 });
      }
      if (w.eye > 0.02 && GLINT[f.kind] && (beat + f.id * 13) % 41 > 1) { // в темноте видно два огонька
        const v = EYES[f.kind], [gx, gy] = GLINT[f.kind], a = w.eye * night, ex = px + gx * cur.body * kx, ey = py - gy * cur.body * ky, m = (boss ? 17 : 9) * k * big; for (const n of [-1, 1]) shape('disc', ex + n * m * 0.75, ey, m, m, v, a);
        shape('soft', ex, ey, m * 7, m * 5, v, a * 0.35, { add: 1 });
      }
      if (plated && Math.random() < 0.2) spray('#shard', d, w.x + rand(-0.7, 0.7), rand(0.4, 2.4), 1, { v: 0.1, up: 0.2, g: 0.4, s0: 0.05, s1: 0.1, life: 0.5, add: 1, cols: [[0.7, 0.9, 1]] });
      if (f.kind === 'mole' && up >= 1) { const hx = px - cur.body * 0.13 * kx, hy = py - cur.body * 0.93 * ky; shape('soft', hx, hy, 90 * k * big, 90 * k * big, [1, 0.9, 0.62], 0.75, { add: 1 }); }
      if (dizzy && up >= 1) for (let i = 0; i < 4; i++) { // звёздочки над головой
        const a = t * 5 + i * 1.571, sx = px + (lie * cur.body * 0.86 * kx) + Math.cos(a) * 32 * k * big, sy = py - mix(cur.body * ky + 6 * k, 62 * k * big, lie) + Math.sin(a) * 9 * k * big, m = (Math.sin(a) > 0 ? 21 : 15) * k * big;
        shape('soft', sx, sy, m * 1.7, m * 1.7, [1, 0.72, 0.2], 0.4, { add: 1 }); shape('shard', sx, sy, m, m, [1, 0.9, 0.5], 1, { rot: a * 2 });
      }
      if (w.eye < 0.5 && up >= 1) meter('f' + f.id, x, y - (cur.body * s + (bob + hop) * CELL * k * big) - 11 * k * big, (boss ? 220 : 66) * k * big, f.hp, f.max || CFG.foes[f.kind].hp, 1);
      if (plated && up >= 1) meter('a' + f.id, x, y - (cur.body * s + (bob + hop) * CELL * k * big) - 33 * k * big, 220 * k * big, f.armor, CFG.foes[f.kind].armor, 2);
    });
    if (snow && wilt > 0) { // с него течёт, и под ним собирается лужа талой воды
      later(d - 50, () => { const m = (70 + 90 * wilt) * k * big; shape('disc', x, y, m, m * 0.34 * tall, [0.5, 0.62, 0.76], 0.5 * Math.min(1, wilt * 3)); shape('soft', x - m * 0.12, y - m * 0.04, m * 0.6, m * 0.13, [0.9, 0.96, 1], 0.4 * Math.min(1, wilt * 3), { add: 1 }); });
      if (Math.random() < (melt ? 0.5 : 0.06)) spray('#disc', d + 0.04, w.x + rand(-0.32, 0.32), rand(0.3, 0.9), 1, { v: 0.3, up: 0.3, s0: 0.04, s1: 0.09, life: 0.6, cols: [[0.8, 0.92, 1], [1, 1, 1]] });
      if (melt && Math.random() < 0.16) spray('smoke', d, w.x + rand(-0.3, 0.3), 0.7, 1, { v: 0.2, up: 1, g: -0.5, s0: 0.14, s1: 0.28, grow: 1.4, life: 0.8, alpha: 0.4 });
    }
    if (f.ride && Math.random() < 0.9) spray('smoke', d + rand(-0.1, 0.1), w.x + 0.3, 0.04, 1, { v: 0.4, wind: 1.2, up: 1, g: 1, s0: 0.14, s1: 0.3, grow: 1.6, life: 0.5, alpha: 0.6, cols: [[0.92, 0.96, 1]] });
    if (run && Math.random() < 0.75) spray('smoke', d + 0.05, w.x + 0.35, 0.06, 1, { v: 0.4, wind: 0.8, up: 0.7, g: 0, s0: 0.16, s1: 0.32, grow: 1.6, life: 0.55, alpha: 0.6, cols: [[0.86, 0.93, 1]] });
    if (f.log) lamps.push({ d, c: w.x + 0.3, r: 0.9, p: 0.3, col: [1, 0.6, 0.2] });
    if (g.heat > 0 && CFG.foes[f.kind].icy) { if (Math.random() < 0.3) spray('smoke', d, w.x + rand(-0.3, 0.3), boss ? 1.6 : 0.6, 1, { v: 0.2, up: 1.2, g: -0.5, s0: 0.16, s1: 0.3, grow: 1.4, life: 0.8, alpha: 0.5 }); if (Math.random() < 0.3) spray('#disc', d, w.x + rand(-0.3, 0.3), 0.6, 1, { v: 0.3, up: 0.3, s0: 0.04, s1: 0.07, life: 0.6, cols: [[0.6, 0.85, 1]] }); }
    else if (f.burn > 0 && !snow && Math.random() < 0.35) flame(d, w.x + rand(-0.3, 0.3), 0.3, 1);
    if (f.wet && !lift && Math.random() < 0.08) spray('#disc', d, w.x, 0.08, 2, { v: 0.9, up: 1.5, s0: 0.03, s1: 0.06, life: 0.4, cols: [[0.8, 0.95, 0.6]] });
  }

  // Мышь: два кадра галопа, а с мешком соли удирает вприпрыжку на задних лапах, лицом к пролому. Стая бежит вразнобой, поэтому каждая чуть ближе или чуть дальше
  function drawMouse(g, f) {
    const w = walkers.get(f.id), q = t * (f.back ? 3.1 : 5.4) * (f.slow || 1) + f.id * 0.37, dizzy = f.dizzy > 0, dark = night > 0.02 && !S.seen(g, f), far = !dizzy && !f.back && !(w.eye > 0.3) && Math.floor(q * 2) % 2, hop = w.toss > 0 ? Math.sin(w.toss / 0.45 * Math.PI) * 0.7 : dizzy ? 0 : f.back ? Math.abs(Math.sin(q * Math.PI)) * 0.2 : 0.03 + Math.abs(Math.sin(q * Math.PI)) * 0.09;
    const cur = frames[f.back ? 'mouse.loot' : far ? 'mouse.step' : 'mouse.idle'], way = f.back ? -1 : 1, d = f.row + FEET - 0.06 + (noise(f.id * 7.7) - 0.5) * 0.36, u = unit('mouse'), [x, y, k] = spot(d, w.x, hop), s = u * k * big, hit = f.flash > 0; w.eye = (w.eye || 0) + ((dark ? 1 : 0) - (w.eye || 0)) * 0.14;
    shades.push(() => shadow(cur, d, w.x, u, 1, hop));
    later(d + 0.02, () => {
      const [l, e] = light(d, w.x, shade(d, w.x), mix(0.34, 0.05, w.eye)), o = { left: way > 0 ? l : e, right: way > 0 ? e : l, rot: w.toss > 0 ? w.toss * 1.5 : far ? 0.07 : -0.03, skew: f.back ? Math.sin(q * 3.14) * 0.05 : 0, flash: hit ? 0.42 : 0, turn: Math.sin(q * 3.14) * 0.6 * (1 - w.eye) }; if (w.eye > 0.5) rim[0] *= 0.4;
      puppet(cur, x, y, s * way, s, o);
      if (w.eye > 0.02 && !f.back) { const v = EYES.mouse, m = frames['mouse.face.eyes'], a = w.eye * night; put(m, x, y, s, s, { ...o, left: v, right: v, alpha: a, flash: 0 }); shape('soft', x - (m.ax - m.w / 2) * s, y - (m.ay - m.h / 2) * s, m.w * s * 4, m.h * s * 4, v, a * 0.4, { add: 1 }); }
    });
    if (Math.random() < 0.08) spray('smoke', d + 0.02, w.x + 0.2 * way, 0.03, 1, { v: 0.3, wind: 0.5 * way, up: 0.3, g: 0, s0: 0.07, s1: 0.13, grow: 1.4, life: 0.4, alpha: 0.35, cols: [[0.62, 0.5, 0.4]] });
  }

  // Взмах: крыло это верхняя правая часть кадра, оно складывается вокруг плеча, а отрицательный взмах опускает его под брюхо
  const FLAP = [1, 0.55, -0.35, -0.7, -0.3, 0.5], wings = {};
  function bird(f, x, y, kx, ky, up, o) {
    const cx = f.w * 0.5, cy = f.h * 0.51, [u0, v0, u1, v1] = f.uv, u = (u0 + u1) / 2, v = v0 + (v1 - v0) * 0.51, ay = f.h * 0.6;
    wings.body ||= { ...f, w: cx, uv: [u0, v0, u, v1], ay }; wings.tail ||= { ...f, w: f.w - cx, h: f.h - cy, ax: f.ax - cx, ay: ay - cy, uv: [u, v, u1, v1] };
    const wing = { ...f, w: f.w - cx, h: cy, ax: f.ax - cx, ay: cy - (cy - ay) / up, uv: [u, v0, u1, v] }, draw = q => put(q, x, y, kx, q === wing ? ky * up : ky, { ...o, rim });
    if (up > 0) draw(wing); draw(wings.tail); draw(wings.body); if (up < 0) draw(wing);
  }
  // Сорока: пикирует на банку, долбит крышку и улетает с добычей
  const LOOT = [null, 'lid', 'scarf', 'crown'];
  function drawThief(g, f) {
    const w = walkers.get(f.id), high = f.away ? 0 : f.high || 0, d = f.row + FEET, jar = g.jars[f.at], top = jar && !f.away ? pose(jar.kind, 'idle').body * unit(jar.kind) * GROW[jar.lv] / CELL * 0.93 : w.z || 1, sit = !f.away && !high;
    if (f.away) w.z = Math.min(2.1, (w.z || 1) + 0.016); else w.z = top;
    const c = f.x + high * 6.5 + (sit ? 0.12 : 0), z = w.z + high * 3.6 + (sit ? 0 : Math.sin(t * 7) * 0.05), flap = FLAP[Math.floor(t * 15 + f.id) % 6], cur = sit ? frames['magpie.peck'] : frames['magpie.idle'], u = unit('magpie'), [x, y, k] = spot(d + 0.03, c, z), s = u * k * big, hit = f.flash > 0, peck = sit ? Math.max(0, Math.sin(t * 17)) : 0;
    shades.push(() => shadow(cur, d, f.x + high * 2.4, u, 1 - high * 0.75, z));
    if (!f.away) later(d - 50, () => { const a = 0.5 + Math.sin(t * 12) * 0.3; band(d - 0.03, f.x, 0.56 + high * 0.9, 1, [1, 0.24, 0.14], a, 0.09, 1); });
    later(high > 0.3 ? 8 : d + 0.06, () => {
      const [l, e] = light(d, c), way = f.away ? -1 : 1, o = { left: way > 0 ? l : e, right: way > 0 ? e : l, rot: sit ? -0.05 - peck * 0.2 : (f.away ? -0.12 : -0.35 * high) + Math.sin(t * 6) * 0.03, flash: hit ? 0.42 : 0, turn: Math.sin(t * 3) * 0.6 };
      if (f.loot) { const h = frames[LOOT[f.loot.lv]], m = (f.loot.lv === 1 ? 44 : 62) / h.w * k * big; if (f.loot.lv > 1) shape('soft', x + 46 * k, y + 2 * k, 110 * k, 90 * k, [1, 0.75, 0.25], 0.5, { add: 1 }); put({ ...h, ax: h.w / 2, ay: h.h / 2 }, x + 46 * k * big, y + 4 * k, m, m, { rot: 0.3 + Math.sin(t * 9) * 0.12, left: l, right: e }); }
      if (sit) puppet(cur, x, y, s, s, o); else bird(cur, x, y, s * way, s, flap, o);
      meter('f' + f.id, x, y - (sit ? cur.body : cur.h / 2) * s - 11 * k * big, 66 * k * big, f.hp, f.max || CFG.foes.magpie.hp, 1);
    });
    if (sit && Math.random() < 0.12) spray('#shard', d + 0.1, f.x, w.z, 2, { v: 1.2, up: 1.6, s0: 0.03, s1: 0.06, life: 0.4, add: 1, cols: [[1, 0.85, 0.4]] });
  }

  function follow(g, dt) {
    const live = new Set();
    for (const f of g.foes) {
      live.add(f.id); let w = walkers.get(f.id); if (!w) walkers.set(f.id, w = { x: f.x, toss: 0, kind: f.kind });
      if (f.kind === 'magpie') { w.x = f.x; w.row = f.row; continue; }
      if (f.x - w.x > 0.4) w.toss = 0.45;
      w.x += (f.x - w.x) * Math.min(1, dt * (w.toss > 0 ? 9 : 20)); w.toss = Math.max(0, w.toss - dt); w.row = f.row;
    }
    for (const [id, w] of walkers) if (!live.has(id)) { walkers.delete(id); if (w.dead) dying.push({ ...w, t: 0 }); }
    for (let i = dying.length - 1; i >= 0; i--) if ((dying[i].t += dt) > (LAST[dying[i].kind] || 0.5)) dying.splice(i, 1);
  }
  function drawDying(w) {
    const len = LAST[w.kind] || 0.5, k = w.t / len, d = w.row + FEET, f = frames[w.kind + '.melt'] || pose(w.kind, 'bite'), [x, y, q] = spot(d, w.x), s = unit(w.kind) * q * big, [l, e] = light(d, w.x);
    puppet(f, x + k * 14 * q, y, s * (1 + k * 0.35), s * Math.max(0.12, 1 - ease(k) * 0.9), { alpha: clamp((1 - k) * 2.2, 0, 1), left: l, right: e, flash: 0.35 * (1 - k) });
  }

  // ---------- фонарь ----------
  const hang = { d: 2.5, c: 5.5, on: 1, sway: 0, v: 0 };   // где висит фонарь на картинке, насколько разгорелся и как качается
  function drawLantern(g, dt) {
    const L = g.lamp; night += ((g.dim ? 1 : 0) - night) * Math.min(1, dt * (g.dim ? 2.2 : 1.6)); if (night < 0.004) night = 0; if (yard) return L && drawBrazier(g, L); if (!L && night < 0.5) return;
    const to = L ? [L.r + 0.5, L.c + 0.5] : [hang.d, hang.c], pull = (to[1] - hang.c) * 7 - gust * 0.5 + Math.sin(t * 1.1) * 0.05; hang.v += (pull * 1.6 - hang.sway * 22 - hang.v * 2.6) * dt; hang.sway = clamp(hang.sway + hang.v * dt, -0.6, 0.6); hang.d = to[0]; hang.c = to[1];
    const lit1 = L && L.out <= 0; hang.on += ((lit1 ? 1 : 0) - hang.on) * Math.min(1, dt * 9); const on = hang.on, wick = calm.matches ? 1 : 0.94 + Math.sin(t * 7.3) * 0.03 + (noise(Math.floor(t * 9)) - 0.5) * 0.07, c = hang.c - hang.sway * 0.7;
    const span = S.wide(g) - CFG.dark.near; lamps.push({ d: hang.d, c, r: 1.36, p: 1.22 * on * wick * night, col: [1, 0.66, 0.3], main: true });
    if (span) for (const n of [-1, 1]) lamps.push({ d: hang.d, c: c + n * span * 1.2, r: 1.3, p: 0.8 * on * wick * night, col: [1, 0.62, 0.27] });
    if (on > 0.05) for (const [r, q] of halo(g, Math.round(hang.d - 0.5), Math.round(hang.c - 0.5))) glowing.push([r, q, 0.05 * on * night]);
    later(7, () => {
      const f = frames.lantern, [x, y, k] = spot(hang.d, hang.c, 1.62), s = 58 / f.w * k * big, top = y - f.h * s, px = x - (top + 40 * K) * hang.sway * 0.35, len = Math.max(20, top + 60 * K), a = night;
      const rx = px + hang.sway * f.h * s * 0.5; quad([rx + len * hang.sway * 0.35 - 1.2 * K, -60 * K, rx + len * hang.sway * 0.35 + 1.2 * K, -60 * K, rx - 1.2 * K, top + 6 * k, rx + 1.2 * K, top + 6 * k], frames['#solid'].uv, [0.16, 0.12, 0.09], [0.10, 0.10, 0.13], 0.9 * a, 2);
      const v = mix(0.32, 1.12, on), h = { ...f, ax: f.w / 2 }; put(h, px, y, s, s, { rot: hang.sway * 0.5, left: [v, v * 0.94, v * 0.86], right: [v * 0.9, v * 0.9, v], alpha: a });
      const gx = px + Math.sin(hang.sway * 0.5) * 150 * s, gy = y - 165 * s; shape('soft', gx, gy, 330 * k * big, 330 * k * big, [1, 0.6, 0.22], 0.5 * on * wick * a, { add: 1 }); shape('soft', gx, gy, 90 * k * big, 90 * k * big, [1, 0.86, 0.5], 0.8 * on * wick * a, { add: 1 });
    });
  }
  // Жаровня: стоит в углу клетки, чтобы не загораживать банку, и греет всё вокруг
  const NOOK = [0.96, 0.17], coalpit = () => spot(hang.d - 0.5 + NOOK[0], hang.c - 0.5 + NOOK[1]);
  function drawBrazier(g, L) {
    const go = Math.hypot(L.tr - L.r, L.tc - L.c), z = Math.min(0.5, go), wick = calm.matches ? 1 : 0.93 + Math.sin(t * 6.1) * 0.05 + (noise(Math.floor(t * 9)) - 0.5) * 0.1, f = frames.brazier, d = L.r + NOOK[0], c = L.c + NOOK[1], u = unit('brazier'); hang.d = L.r + 0.5; hang.c = L.c + 0.5;
    lamps.push({ d: d - 0.1, c: c + 0.1, r: 1.45, p: mix(0.62, 1.2, night) * wick, col: [1, 0.5, 0.18], main: true });
    for (const [r, q] of halo(g, Math.round(L.r), Math.round(L.c))) glowing.push([r, q, mix(0.045, 0.05, night)]);
    shades.push(() => shadow(f, d, c, u, 0.8, z));
    later(d + 0.02, () => {
      const [x, y, k] = spot(d, c, z), s = u * k * big, top = y - f.body * s * 0.86; put(f, x, y, s, s, { left: [1.15, 0.95, 0.82], right: [0.95, 0.85, 0.85], rot: go ? Math.sin(t * 14) * 0.07 : 0 });
      shape('soft', x, top, 150 * k * big, 120 * k * big, [1, 0.46, 0.12], 0.5 * wick, { add: 1 }); shape('soft', x, top, 58 * k * big, 34 * k * big, [1, 0.8, 0.4], 0.6 * wick, { add: 1 });
    });
    if (Math.random() < 0.34) flame(d + rand(-0.05, 0.05), c + rand(-0.12, 0.12), z + 0.5, 1);
    if (Math.random() < 0.07) spray('#disc', d, c, z + 0.6, 1, { v: 0.5, up: 1.7, g: -0.3, s0: 0.015, s1: 0.035, life: 1.4, add: 1, cols: [[1, 0.6, 0.2]] });
  }
  const glowing = [];                                    // клетки под фонарём: границы света видно точно

  // ---------- кот ----------
  // Спит на лежанке печи, выспится и сидит, ждёт. Спустили: прыжок на пол, галоп по ряду, в дверь, и через секунду он снова на печи
  const SLAB = [150, 170], HOP = 0.3, LONG = 1.25, puss = { t: 9, home: 9, cuff: 9, row: 0, x: 0, hurt: false };
  const slab = () => [SLAB[0] * K + ox, sy(SLAB[1]), 0.86 * K];
  function leapt(k, d, c, way) { // прыжок между печью (k = 0) и полом (k = 1)
    const [ax, ay, am] = slab(), [bx, by, bm] = spot(d, c), f = frames['cat.run'], s = unit('cat') * mix(am, bm * big * LONG, k);
    later(8, () => { const [l, e] = light(d, Math.max(0, c), 1, 0.5); puppet(f, mix(ax, bx, k), mix(ay, by, k) - Math.sin(k * 3.14) * 70 * K, s * way, s, { left: way > 0 ? l : e, right: way > 0 ? e : l, rot: (k - 0.5) * 0.9 * way }); });
  }
  function gallop(d, c, way) {
    const far = Math.floor(t * 9) % 2, f = frames[puss.cuff < 0.13 && way > 0 ? 'cat.pounce' : far ? 'cat.run' : 'cat.tuck'], z = far ? 0.04 : 0.17, u = unit('cat') * LONG, [x, y, k] = spot(d, c, z), s = u * k * big;
    shades.push(() => shadow(f, d, c, u, 1, z));
    if (night > 0.02) lamps.push({ d, c: c + way * 0.4, r: 1, p: 0.5 * night, col: [0.9, 1, 0.55] });
    later(d + 0.04, () => { const [l, e] = light(d, c, shade(d, c), 0.55); puppet(f, x, y, s * way, s, { left: way > 0 ? l : e, right: way > 0 ? e : l, skew: -0.05 * way }); });
    if (Math.random() < 0.8) spray('smoke', d + 0.03, c - way * 0.6, 0.04, 1, { v: 0.5, wind: -way, up: 0.6, g: 0, s0: 0.14, s1: 0.28, grow: 1.6, life: 0.5, alpha: 0.4, cols: [[0.7, 0.55, 0.42]] });
  }
  function drawCat(g, dt, pick) {
    const q = g.cat; if (!q) return; puss.t += dt; puss.home += dt; puss.cuff += dt; const back = puss.hurt ? 1.35 : 0.95, d = puss.row + FEET;
    if (q.on) { puss.x += (q.x - puss.x) * Math.min(1, dt * 24); return puss.t < HOP ? leapt(puss.t / HOP, d, puss.x, 1) : gallop(d, puss.x, 1); }
    if (puss.home < back) {
      if (puss.home > back - HOP) return leapt((back - puss.home) / HOP, 1.2, -0.6, -1); if (!puss.hurt) return;
      if (puss.home > 0.45) return gallop(d, mix(puss.x, -1, (puss.home - 0.45) / (back - HOP - 0.45)), -1);
      const f = frames['cat.ouch'], z = Math.sin(puss.home / 0.45 * 3.14) * 0.7, u = unit('cat') * LONG, [x, y, k] = spot(d, puss.x - puss.home, z), s = u * k * big; shades.push(() => shadow(f, d, puss.x, u, 1, z));
      return later(d + 0.04, () => { const [l, e] = light(d, puss.x, 1, 0.55); puppet(f, x, y, s, s, { left: l, right: e }); });
    }
    const awake = q.nap <= 0, f = frames[awake ? 'cat.idle' : 'cat.sleep'], [x, y, k] = slab(), s = unit('cat') * k, v = mix(1, 0.7, night * (1 - heat)) * (0.9 + 0.1 * flare), hold = pick === 'cat';
    later(-40, () => {
      shape('soft', x, y - 20 * k, 420 * k, 210 * k, [1, 0.42, 0.14], 0.13 * flare, { add: 1 }); shape('soft', x + 4 * k, y, 150 * k, 30 * k, [0.02, 0.01, 0.01], 0.85); // тепло от трубы и тень под котом
      if (awake) shape('soft', x, y - 50 * k, 250 * k, 230 * k, [1, 0.62, 0.2], (hold ? 0.5 : 0.24) + Math.sin(t * 3.4) * 0.08, { add: 1 });
      rim[0] = 0.55 * flare; rim[1] = 0.16; puppet(f, x, y, s, s * (1 + Math.sin(t * (awake ? 2.6 : 1.5)) * (awake ? 0.012 : 0.03)), { left: [v * 1.05, v * 0.9, v * 0.74], right: [v * 0.74, v * 0.7, v * 0.72], skew: awake ? Math.sin(t * 1.3) * 0.03 : 0, flash: hold ? 0.1 : 0 });
    });
  }
  // Метла ждёт у нижней бочки
  function drawBroom() { later(ROWS + 0.02, () => { const f = frames.broom, [x, y, k] = spot(4.96, KEG + 0.1), s = 150 / f.h * k * big, [l, e] = light(4.9, KEG); put(f, x, y, s, s, { rot: 0.16, left: l, right: e }); }); }

  // ---------- снег и искры ----------
  const flakes = Array.from({ length: 330 }, (_, i) => ({ x: noise(i) * 1.5 - 0.1, y: noise(i + 400), z: noise(i + 800), p: noise(i + 1200) * 6.28 }));
  const embers = Array.from({ length: 14 }, (_, i) => ({ p: noise(i + 50), v: 0.25 + noise(i + 90) * 0.3, x: noise(i + 130) }));
  // Снег заносит через дверь: хлопья влетают маленькими у луны, а к камере подлетают крупными. В метель их несёт через весь погреб
  // Во дворе снег идёт всюду: дальний мелкий и медленный, ближний крупный. Ветер несёт его поперёк грядок, метель сбоку
  function snowfall(dt, blowing) {
    for (const f of flakes) {
      const near1 = f.z * f.z, slide = gust * (0.25 + near1 * 0.55); f.y += dt * ((0.045 + near1 * 0.17) * (1 + gust * 1.3) + blowing * (0.12 + near1 * 0.35)); f.x -= dt * (0.012 + slide);
      if (f.y > 1.04 || f.y < -0.06) { f.y = f.y > 1 ? -0.04 : 1.02; f.p = Math.random() * 6.28; } if (f.x < -0.05) f.x += 1.1; else if (f.x > 1.05) f.x -= 1.1;
      const x = (f.x + Math.sin(t * 0.7 + f.p) * 0.012) * W, y = f.y * H, r = (3.2 + near1 * 13) * Math.max(0.62, K), a = near1 > 0.75 ? 0.4 : 0.4 + f.z * 0.4, long = 1 + slide * 3.5 + Math.abs(blowing) * 1.2;
      shape('soft', x, y, r * long, r, [0.88, 0.94, 1], a * (1 - heat * 0.35), { rot: Math.abs(blowing) > 0.3 ? 1.35 * Math.sign(blowing) : -0.25 * gust });
    }
    smoulder();
  }
  // Ветер идёт поперёк рядов: по земле бегут белые полосы, а перед порывом мигают стрелки
  let blowing = 0;
  function breeze(g, dt) {
    const w = g.wind, want = w.t > 0 ? w.way : 0; blowing += (want - blowing) * Math.min(1, dt * 2.5); if (Math.abs(blowing) < 0.01) blowing = 0; const way = blowing ? Math.sign(blowing) : w.way, on = Math.abs(blowing), uv = frames['#soft'].uv;
    if (on > 0.03) for (let i = 0; i < 26; i++) {
      const v = 0.55 + noise(i + 7) * 0.5, p = (t * v + noise(i)) % 1, d = way > 0 ? p * 6.4 - 0.7 : 5.7 - p * 6.4, c = -0.6 + noise(i * 3 + Math.floor(t * v + noise(i)) * 1.7) * 10, h = 0.7 + noise(i + 30) * 0.8, n = 0.05 + noise(i + 60) * 0.09, q = [...spot(d, c - n, 0.15), ...spot(d, c + n, 0.15), ...spot(d + h, c - n, 0.15), ...spot(d + h, c + n, 0.15)];
      quad([q[0], q[1], q[3], q[4], q[6], q[7], q[9], q[10]], uv, [0.8, 0.9, 1], [0.8, 0.9, 1], 0.42 * on * Math.sin(p * 3.14), 2, 0, 0, 1);
    }
    const sign = w.warn > 0 ? 0.55 + Math.sin(t * 11) * 0.45 : on * 0.4; if (sign < 0.03) return;
    for (let c = 0; c < COLS; c += 2) for (let j = 0; j < 3; j++) { // стрелки показывают, куда понесёт дольки
      const p = ((j + t * 0.9) / 3) % 1, d = way > 0 ? 0.3 + p * 4.4 : 4.7 - p * 4.4, a = 1.1 * sign * Math.min(1, Math.sin(p * 3.14) * 2), bar = frames['#band'].uv, tip = [spot(d + 0.16 * way, c + 0.5), spot(d + 0.3 * way, c + 0.5)];
      for (const m of [-1, 1]) { const b = [spot(d - 0.14 * way, c + 0.5 + m * 0.26), spot(d, c + 0.5 + m * 0.26)]; quad([tip[0][0], tip[0][1], b[0][0], b[0][1], tip[1][0], tip[1][1], b[1][0], b[1][1]], bar, [0.6, 0.86, 1], [0.6, 0.86, 1], a, 2, 0, 0, 1); }
    }
  }
  function smoulder() {
    for (const e of embers) {
      const k = (t * e.v + e.p) % 1, x = (62 + e.x * 74 + Math.sin(t * 2 + e.p * 9) * 9) * K + ox, y = sy(384 - k * 190);
      shape('soft', x, y, 9 * K, 9 * K, [1, 0.56, 0.16], Math.sin(k * 3.14) * 0.9, { add: 1 });
    }
  }
  function weather(dt, storm) {
    gust += ((storm ? 1 : 0) - gust) * Math.min(1, dt * 1.6);
    if (yard) return snowfall(dt, blowing);
    for (const f of flakes) {
      f.y += dt * (0.05 + f.z * 0.07) * (1 + gust * 2.4); if (f.y > 1) { f.y -= 1; f.p = Math.random() * 6.28; f.x = Math.random(); }
      const k = f.y, far = f.z * (200 + gust * 1900), drift = Math.sin(t * 0.9 + f.p * 3) * 14 * k, x = (1096 + f.x * 180 - far * k ** 0.8 + (1 - gust) * (f.x - 0.35) * 300 * k + drift) * K + ox, y = sy(64 + k ** (1.35 - gust * 0.45) * (430 + f.z * 420));
      const r = (0.9 + k * (1.4 + f.z * f.z * 5.5)) * K * (1 + gust * 0.2), close = f.z > 0.9 && k > 0.5, a = Math.min(1, k * 9) * clamp((1 - k) * 3, 0, 1) * (0.35 + f.z * 0.55) * (1 - heat * 0.5);
      const q = close ? 4 : 3.4; shape('soft', x, y, r * q * (1 + gust * (close ? 1.8 : 4) * k), r * q, [0.86, 0.93, 1], close ? a * 0.55 : Math.min(1, a * 1.4), { rot: gust * -0.2 });
    }
    smoulder();
  }

  // ---------- воздух ----------
  const dust = Array.from({ length: 34 }, (_, i) => ({ x: noise(i + 300), y: noise(i + 330), z: noise(i + 360), p: noise(i + 390) * 6.28 }));
  // Лунные лучи из пролома: часть за куклами, часть перед ними
  function rays(front) {
    const calmed = 1 - gust * 0.75;
    for (let i = front; i < 6; i += 2) {
      const a = 0.115 * calmed * (0.62 + 0.38 * Math.sin(t * 0.23 + i * 1.9)), x0 = 1108 + i * 24, x1 = 640 + i * 66, w0 = 22 + i * 2, w1 = 120 + i * 12;
      quad([x0 * K + ox, sy(96), (x0 + w0) * K + ox, sy(96), x1 * K + ox, sy(860), (x1 + w1) * K + ox, sy(860)], frames['#ray'].uv, [0.46, 0.66, 1], [0.46, 0.66, 1], a, 2, 0, 0, 1);
    }
  }
  function air() {
    if (!yard) rays(1);
    // позёмка стелется от пролома к банкам
    for (let i = 0; i < 7; i++) { const k = (t * (0.028 + (i % 3) * 0.011) * (1 + gust * 3) + i / 7) % 1, d = 0.5 + (i * 1.73) % 4.6, [x, y, m] = spot(d, 10 - k * 4.6, 0.12), f = frames.smoke, z = CELL * 3.3 / f.w * m; put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, z, z * 0.42, { left: [0.36, 0.5, 0.78], alpha: Math.sin(k * 3.14) * (0.17 + gust * 0.12), blur: 3, add: 1 }); }
    // пылинки в свете печки
    for (const e of dust) { const x = (40 + (e.x + Math.sin(t * 0.11 + e.p) * 0.06) * 640) * K + ox, y = sy(250 + ((e.y - t * 0.008 * (0.5 + e.z)) % 1 + 1) % 1 * 620), a = (0.5 + 0.5 * Math.sin(t * 0.9 + e.p)) * 0.5 * (1 - e.x * 0.8), r = (2 + e.z * 4) * K; shape('soft', x, y, r * 2, r * 2, [1, 0.68, 0.34], a, { add: 1 }); }
  }

  // ---------- декорация ----------
  const EDGES = [-1400, -WING, -40, SET_W + 40, SET_W + WING, SET_W + 1400], BANDS = [-1300, -110, 0, SKIRT, CUT, CUT + 460];
  let lastDt = 0;
  function drawSet(g) {
    onto(film.base); const m = 1, x0 = (lens.x * (1 - 1 / lens.z) - ox) / K - 20, x1 = (lens.x + (W - lens.x) / lens.z - ox) / K + 20;
    // за краями снимка он отражается и уходит в темноту
    const side = x => { const v = clamp(1 - Math.max(-40 - x, x - SET_W - 40, 0) / 420, 0.06, 1); return [m * 0.97 * v, m * v, v]; }, dusk = y => clamp(1 - Math.max(-y / 110, (y - CUT) / 460, 0), 0.04, 1), v = y => (y > CUT ? 2 * CUT - y : y) / SET_H;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const a = EDGES[i], b = EDGES[i + 1], y0 = BANDS[j], y1 = BANDS[j + 1]; if (b < x0 || a > x1) continue;
      const u = x => (x + WING) / (SET_W + WING * 2); fall[0] = dusk(y0); fall[1] = dusk(y1);
      quad([a * K + ox, sy(y0), b * K + ox, sy(y0), a * K + ox, sy(y1), b * K + ox, sy(y1)], [u(a), v(y0), u(b), v(y1)], side(a), side(b), 1, 3);
    }
    fall[0] = fall[1] = 1;
    // клетки еле заметны, а на перекрёстках меловые метки, как на съёмочной площадке
    for (let r = 0; r < ROWS; r++) for (let c = LEFT; c < COLS; c++) if ((r + c) % 2) tile(r, c, [0, 0, 0.02], 0.09); else tile(r, c, [1, 0.86, 0.66], 0.012, 1);
    for (let r = 0; r <= ROWS; r++) for (let c = LEFT; c <= COLS; c++) {
      const [x, y, k] = spot(r, c), l = [0.9, 0.86, 0.8], a = 0.3 + noise(r * 11 + c) * 0.16; shape('band', x, y, 17 * k, 5 * k, l, a); shape('band', x, y, 11 * k * mix(1, tall, 0.5), 5 * k, l, a, { rot: 1.48 + (c - 4.5) * 0.02 });
    }
    g.mold.forEach((m, i) => {
      if (!m) return; const r = rowOf(i), c = colOf(i), f = frames['mold.' + i % 3], [x, y, k] = spot(r + 0.55, c + 0.5), s = CELL * 1.06 / f.w * k * Math.min(1.08, 0.66 + m.age / CFG.mold.spread * 0.42) * (1 + Math.sin(t * 2 + i) * 0.015);
      shape('soft', x, y + 3 * k, 136 * k, 88 * k * tall, [0.03, 0.01, 0.04], 0.6); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, s, s * 0.7 * mix(1, tall, 0.8));
    });
    g.holes.forEach((h, i) => { // нора: дуга по краю показывает, скоро ли полезет следующий
      if (!h) return; const r = rowOf(i), c = colOf(i), f = frames.hole, [x, y, k] = spot(r + 0.55, c + 0.5), q = CELL * 1.04 / f.w * k * big, on = ease(clamp((t - (dugAt.get(i) ?? -9)) * 3, 0.1, 1));
      shape('soft', x, y + 4 * k, 150 * k, 84 * k * tall, [0.03, 0.02, 0.02], 0.7); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, q * on, q * 0.74 * mix(1, tall, 0.7) * on, {});
    });
    for (const p of g.pools) drawPool(p);
    for (const [r, c, a] of glowing) tile(r, c, [1, 0.8, 0.5], a, 1);
    lit();
    g.holes.forEach((h, i) => { if (h) band(rowOf(i) + 0.55, colOf(i) + 0.5, 0.5, clamp(1 - h.t / CFG.dig.every, 0, 1), [1, 0.34, 0.16], 0.75 + Math.sin(t * 6) * 0.15, 0.1); });
    // пламя: четыре кадра сменяют друг друга и дышат по высоте
    const low = night * (1 - heat), size = mix(1, 0.55, low) * (1 + heat * 0.35);
    for (let i = 0; i < 3; i++) {
      const n = Math.floor(t * (7 + i * 1.7) + i * 5), f = frames['flame.' + (n * 7 + i) % 4], x = (114 + (i - 1) * 25 + Math.sin(t * 3 + i * 2) * 3) * K + ox, y = sy(386 - (i === 1 ? 0 : 3)), h = (i === 1 ? 104 : 74) * size * (0.9 + noise(n + i * 9) * 0.22) * K / f.h;
      put({ ...f, ax: f.w / 2, ay: f.h }, x, y, h * (noise(n * 3.3) > 0.5 ? 0.86 : -0.86), h, { left: [1, 0.86, 0.7], alpha: 0.8 * Math.min(1.1, flare), add: 1, skew: Math.sin(t * 2.3 + i) * 0.08 - gust * 0.2 });
    }
    // отсвет печки в самой печке и на земле
    const fx = 114 * K + ox, fy = sy(352); shape('soft', fx, fy, (300 + heat * 260) * K * size, (300 + heat * 200) * K * size, [1, 0.42, 0.1], 0.30 * flare, { add: 1 });
    if (heat > 0.15 && Math.random() < heat) spray('#soft', HEARTH[0] + 0.05, HEARTH[1] + rand(-0.2, 0.2), HEARTH[2] + rand(-0.3, 0.1), 2, { v: 0.5, wind: 0.9, up: 2.2, g: -0.6, s0: 0.2, s1: 0.5, grow: -0.5, life: 0.7, add: 1, alpha: 0.8, cols: [[1, 0.5, 0.12], [1, 0.72, 0.24], [1, 0.32, 0.08]] });
    for (let i = 0; i < g.logs; i++) { const f = frames.log, [x, y, k] = spot(...PILE[i]), q = 58 / f.w * k * big, [l, e] = light(0.5, KEG); shape('soft', x, y, 74 * k, 22 * k, [0.02, 0.01, 0.02], 0.6); put(f, x, y, q, q, { left: l, right: e, rot: (i - 1) * 0.1 }); }
    const [mx, my] = spot(2.2, 9.4); shape('soft', mx, my, 620 * K, 760 * K * tall, [0.32, 0.5, 1], (0.05 + gust * 0.08) * moon * mix(1, 0.4, night), { add: 1 });
    if (!yard) rays(0);
    if (yard) breeze(g, lastDt);
  }

  // ---------- кадр ----------
  const draws = [], shades = [], later = (d, fn) => draws.push([d, fn]);
  let calmly = false; // живая заставка в меню: без полосок
  const tops = [], over = fn => tops.push(fn); // таймеры и полоски: поверх всех кукол
  const flashes = [];                                    // короткие вспышки: взрыв, вскрытие, закатка
  const flash = (d, c, r, p, col, len = 0.4) => flashes.push({ d, c, r, p, col, len, t: 0 });
  // Киносъёмка: камера смотрит на точку экрана и возвращается к общему плану
  const take = { t: 9, len: 1, x: 0, y: 0, zoom: 1, open: false };
  function cutTo(x, y, zoom, len, open = false) { if (!calm.matches) Object.assign(take, { t: 0, len, x, y, zoom, open }); }
  function camera(dt) {
    const q = take, soft = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }; q.t += dt; const k = q.t / q.len, e = k >= 1 ? 0 : q.open ? 1 - soft((k - 0.16) / 0.84) : soft(k / 0.28) * soft((1 - k) / 0.28);
    if (e < 0.001) { lens.z = 1; return; }
    lens.z = 1 + (q.zoom - 1) * e; const shift = lens.z / (q.zoom - 1); lens.x = W / 2 + (q.x - W / 2) * shift; lens.y = H / 2 + (q.y - H / 2) * shift;
  }
  function frame(g, dt, hover, pick, chosen) {
    if (yard !== S.outside(g)) { yard = !yard; stage(yard ? 'yard' : 'cellar'); }
    t += dt; beat = Math.floor(t * TICK); lag += (dt - lag) * 0.02; if (quality === 'auto' && lag > 0.034 && sharp > 1 && t > 4) { sharp = 1; resize(...inset); }
    heat += ((g.heat > 0 ? 1 : 0) - heat) * Math.min(1, dt * (g.heat > 0 ? 5 : 1.4)); if (heat < 0.004) heat = 0;
    flare = calm.matches ? 1 : 0.92 + Math.sin(t * 9.1) * 0.05 + Math.sin(t * 23.7) * 0.03 + (noise(Math.floor(t * 11)) - 0.5) * 0.1; flare *= 1 + heat * 0.7;
    if (shake > 0.2 && !calm.matches) { jolt[0] = rand(-shake, shake); jolt[1] = rand(-shake, shake); shake *= Math.exp(-dt * 9); } else shake = jolt[0] = jolt[1] = 0;
    lastDt = dt; calmly = !!g.tableau; hint.t = Math.max(0, hint.t - dt); follow(g, dt); camera(dt); lamps.length = 0;
    for (let i = flashes.length - 1; i >= 0; i--) { const q = flashes[i]; if ((q.t += dt) >= q.len) flashes.splice(i, 1); else lamps.push({ ...q, p: q.p * (1 - q.t / q.len) }); }
    for (const q of g.shots) if (q.fire) lamps.push({ d: q.row + FEET, c: q.x, r: 0.9, p: 0.5, col: [1, 0.5, 0.14] });
    moon = (calm.matches ? 1 : 0.86 + 0.14 * Math.sin(t * 0.21) * Math.sin(t * 0.083 + 1)) * (1 - gust * 0.45); candle = calm.matches ? 1 : 0.9 + Math.sin(t * 5.7) * 0.05 + (noise(Math.floor(t * 8)) - 0.5) * 0.12;
    draws.length = tops.length = shades.length = posts.length = glowing.length = 0; drawLantern(g, dt);
    g.kegs.forEach((ok, r) => { if (ok) posts.push({ d: r + FEET, c: KEG }); }); g.jars.forEach((j, i) => { if (j) posts.push({ d: rowOf(i) + FEET, c: colOf(i) + 0.5 }); });
    g.kegs.forEach((ok, r) => {
      if (!ok) return; const f = frames.barrel, d = r + FEET, u = TALL.barrel / f.body, scare = g.foes.some(q => q.row === r && q.x < 0.8) ? jitter(r + 1, 5) * 0.05 : 0;
      shades.push(() => shadow(f, d, KEG, u));
      later(d, () => { const [x, y, k] = spot(d, KEG), s = u * k * big, [l, e] = light(d, KEG, shade(d, KEG)); puppet(f, x, y, s, s, { left: l, right: e, skew: scare }); });
    });
    g.jars.forEach((j, i) => { if (j) { if (!born.has(j.id)) born.set(j.id, j.age < 0.5 ? t : -9); drawJar(g, j, i); } });
    g.drifts.forEach((q, i) => { if (q) drawDrift(g, q, i); });
    for (const f of g.foes) drawFoe(g, f);
    drawCat(g, dt, pick); if (g.broom > 0) drawBroom();
    for (const w of dying) later(w.row + FEET + 0.01, () => drawDying(w));
    for (const s of g.shots) later(s.row + FEET + 0.03, () => { const f = frames.slice, d = s.row + FEET + (s.slip ? ease(s.slip) * s.way : 0), [x, y, k] = spot(d, s.x, 0.42), z = 30 / f.h * k * big, [l, e] = light(d, s.x), [bx, by] = spot(d, s.x); shape('soft', bx, by, 30 * k, 11 * k, [0.04, 0.02, 0.05], 0.4); if (s.fire) { shape('soft', x - 22 * k, y, 120 * k, 54 * k, [1, 0.42, 0.08], 0.85, { add: 1 }); if (Math.random() < 0.5) flame(d, s.x - 0.2, 0.42, 1); } else shape('soft', x - 18 * k, y, 58 * k, 16 * k, [0.75, 1, 0.45], 0.16, { add: 1 }); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, z, z, { rot: s.x * 5, left: s.fire ? [1.5, 0.95, 0.5] : l, right: s.fire ? [1.4, 0.7, 0.3] : e }); });
    // пробка летит по дуге, яблоко катится и крутится
    for (const q of g.lobs) { const p = Math.min(1, q.t / q.len), c = mix(q.from, q.x, p), d = q.r + FEET; later(d + 0.04, () => { const f = q.tomato ? frames.cherry : frames.cork, z = 0.9 * (1 - p) + 0.1 + Math.sin(p * 3.14) * 1.5, [x, y, k] = spot(d, c, z), [bx, by] = spot(d, c), s = 34 / f.w * k * big, [l, e] = light(d, c); shape('soft', bx, by, 40 * k, 14 * k, [0.04, 0.02, 0.05], 0.45); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, s, s, { rot: p * 11, left: l, right: e }); }); if (Math.random() < 0.6) spray('#soft', d, c - 0.1, 0.9 * (1 - p) + 0.1 + Math.sin(p * 3.14) * 1.5, 1, { v: 0.2, up: 0.1, g: 2, s0: 0.08, s1: 0.16, life: 0.4, alpha: 0.6, cols: [[1, 0.94, 0.8]] }); }
    for (const q of g.rolls) { const d = q.row + FEET; later(d + 0.02, () => { const f = frames.fruit, [x, y, k] = spot(d, q.x, 0.22), [bx, by] = spot(d, q.x), s = 52 / f.h * k * big, [l, e] = light(d, q.x); shape('soft', bx, by, 58 * k, 18 * k, [0.04, 0.02, 0.05], 0.55); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y - Math.abs(Math.sin(q.x * 3)) * 5 * k, s, s, { rot: q.x * 4.2, left: l, right: e }); }); if (Math.random() < 0.3) spray('smoke', d, q.x - 0.25, 0.05, 1, { v: 0.2, up: 0.4, g: 0, s0: 0.07, s1: 0.14, grow: 1, life: 0.5, alpha: 0.35 }); }
    for (let i = acts.length - 1; i >= 0; i--) { const a = acts[i]; a.t += dt; if (a.t >= a.len) { acts.splice(i, 1); a.done?.(); } else if (a.t >= 0) later(a.d < 0 ? -60 : a.d, () => a.draw(a.t / a.len)); }
    if (hover && pick === 'lamp' && !chosen && yard) later(8, () => { const [x, y, k] = spot(hover.r + NOOK[0], hover.c + NOOK[1]), q = unit('brazier') * k * big; put(frames.brazier, x, y - 3 + Math.sin(t * 4) * 2, q, q, { alpha: 0.6 }); });
    else if (hover && pick === 'lamp' && !chosen) later(8, () => { const f = frames.lantern, [x, y, k] = spot(hover.r + 0.5, hover.c + 0.5, 1.62), q = 58 / f.w * k * big; put({ ...f, ax: f.w / 2 }, x, y + Math.sin(t * 4) * 2, q, q, { alpha: 0.5 }); });
    else if (hover && pick === 'cat') { if (!chosen) later(hover.r + FEET + 0.05, () => { const [x, y, k] = spot(hover.r + FEET, 0.6), s = unit('cat') * LONG * k * big; put(frames['cat.run'], x, y + Math.sin(t * 4) * 2, s, s, { alpha: 0.5 }); }); }
    else if (hover && pick && !chosen && !g.jars[S.idx(hover.r, hover.c)] && !g.mold[S.idx(hover.r, hover.c)]) later(hover.r + FEET + 0.05, () => { const f = pose(pick, 'idle'), [x, y, k] = spot(hover.r + FEET, hover.c + 0.5), s = unit(pick) * k * big; put(f, x, y - 3 + Math.sin(t * 4) * 2, s, s, { alpha: S.canPlace(g, pick, hover.r, hover.c) ? 0.3 : 0.62 }); });
    shadows(() => shades.forEach(fn => fn()));
    drawSet(g); zones(g, hover, pick, chosen);
    draws.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn()); for (const fn of tops) fn();
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; }
      b.vz -= b.g * dt; b.z += b.vz * dt; b.d += b.vd * dt; b.c += b.vc * dt; b.rot += b.vr * dt; if (b.z < 0) { b.z = 0; b.vz *= -0.35; b.vc *= 0.6; b.vd *= 0.6; b.vr *= 0.5; }
      const f = frames[b.name], [x, y, k] = spot(b.d, b.c, b.z), e = b.t / b.life, s = b.s * (1 + b.grow * e) * CELL * k * big / Math.max(f.w, f.h), [l, q] = light(b.d, b.c), m = b.add ? WHITE : l;
      put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, s, s, { rot: b.rot, alpha: b.alpha * Math.min(1, (1 - e) * 2.5), left: b.col.map((v, n) => v * m[n]), right: b.col.map((v, n) => v * (b.add ? 1 : q[n])), add: b.add });
    }
    if (gust > 0.02) quad([0, 0, W, 0, 0, H, W, H], frames['#solid'].uv, [0.1, 0.17, 0.32], [0.3, 0.42, 0.62], gust * 0.26, 2);
    air(); weather(dt, g.storm > 0 || (g.warn > 0 && g.warn < 1)); flush(); develop();
  }

  // ---------- события боя ----------
  const GORE = { mole: [[0.16, 0.15, 0.17], [0.95, 0.78, 0.2], [0.9, 0.55, 0.55]], magpie: [[0.12, 0.13, 0.2], [0.95, 0.95, 1], [0.2, 0.4, 0.8]], spore: [[0.42, 0.62, 0.2], [0.3, 0.46, 0.14]], frost: [[0.7, 0.86, 1], [0.45, 0.7, 0.95]], spiky: [[0.6, 0.8, 1], [0.36, 0.52, 0.85]], bee: [[0.7, 0.12, 0.1], [0.2, 0.16, 0.18]], puff: [[0.55, 0.36, 0.72], [0.9, 0.86, 0.95]], ghost: [[0.92, 0.96, 1]], snowman: [[1, 1, 1], [0.82, 0.92, 1]], mouse: [[0.46, 0.46, 0.5], [0.95, 0.62, 0.62]], yeti: [[1, 1, 1], [0.8, 0.88, 1]] };
  Object.assign(GORE, { goat: [[0.95, 0.9, 0.8], [0.5, 0.36, 0.26]], sled: [[0.25, 0.65, 0.72], [0.5, 0.5, 0.54]], finch: [[0.86, 0.16, 0.12], [0.16, 0.16, 0.2]], kara: [[0.7, 0.88, 1], [0.2, 0.3, 0.55], [1, 1, 1]] });
  const DROPS = { tomato: [[1,0.11,0.04],[1,0.45,0.12]], clove: [[0.72,1,0.69],[1,0.97,0.85]], onion: [[0.84,0.42,0.98],[1,0.76,0.91]], cuke: [[0.5, 0.72, 0.2], [0.72, 0.85, 0.36]], cab: [[0.95, 0.9, 0.7], [1, 0.55, 0.2]], horse: [[1, 0.97, 0.88], [0.5, 0.75, 0.3]], dill: [[0.4, 0.66, 0.24], [0.62, 0.82, 0.4]], honey: [[1, 0.66, 0.12], [0.85, 0.45, 0.06]], adj: [[0.9, 0.14, 0.06], [1, 0.5, 0.1]], mush: [[0.95, 0.88, 0.72], [0.7, 0.55, 0.38]], apple: [[0.9, 0.25, 0.12], [0.98, 0.82, 0.3]], kvas: [[0.96, 0.88, 0.68], [0.6, 0.32, 0.1]] };
  const SPLASH = { tomato: 'adj', clove: 'cab', onion: 'dill', mush: 'cab', apple: 'honey', kvas: 'honey' }; // у новых банок лужа от похожего рассола
  // Вещь перелетает по дуге из одной точки сцены в другую
  function toss(name, size, from, to, len, done) {
    const f = frames[name]; act(len, k => { const [ax, ay] = spot(...from), [bx, by, m] = spot(...to), s = size / f.w * m * big, [l, r] = light(from[0], mix(from[1], to[1], k)); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, mix(ax, bx, k), mix(ay, by, k) - Math.sin(k * 3.14) * 130 * m, s, s, { rot: k * 7, left: l, right: r }); }, 8);
    acts[acts.length - 1].done = done;
  }
  const spark = (d, c, z, n) => spray('#disc', d, c, z, n, { v: 2.2, up: 3.4, s0: 0.03, s1: 0.07, life: 0.8, cols: [[1, 0.82, 0.36], [1, 0.94, 0.7]], add: 1 });
  function react(e, g) {
    if (e.type === 'opening') { opening = { ...e, until: g.t + 4.2 }; hint.t = 5; hint.cells = reach('open', e.r, e.c, e.lv); return; }
    if (e.type === 'stoke') {
      shake = Math.max(shake, 5); flash(0.4, -0.8, 4.5, 1.3, [1, 0.52, 0.16], 1.1); spray('#soft', ...HEARTH, 26, { v: 2.2, wind: 2.6, up: 3, g: 1, s0: 0.2, s1: 0.6, grow: -0.6, life: 0.9, add: 1, alpha: 0.85, cols: [[1, 0.5, 0.12], [1, 0.72, 0.24], [1, 0.32, 0.08]] }); spark(...HEARTH, 24);
      act(1.5, k => { for (const d of [1, 3.8]) lamps.push({ d, c: -1 + k * 11.5, r: 1.9, p: 1.15 * (1 - k * k), col: [1, 0.56, 0.18] }); }, 0); // волна тепла катится от печки к пролому
      for (const i of e.thawed) { const d = rowOf(i) + FEET, c = colOf(i) + 0.5; act(0.01, () => { spray('shards', d, c, 0.6, 5, { v: 2.2, up: 2.6, s0: 0.16, s1: 0.28 }); spray('smoke', d, c, 0.6, 6, { v: 0.6, up: 1.4, g: -0.4, s0: 0.2, s1: 0.36, grow: 1.4, life: 1, alpha: 0.5 }); }, 0, c * 0.11); }
      return;
    }
    if (e.type === 'heap') { const d = e.r + 0.8, c = e.c + 0.5; piled.set(S.idx(e.r, e.c), t); spray('#soft', d, c, 0.9, 9, { v: 0.6, up: 0.2, g: 5, s0: 0.1, s1: 0.22, life: 0.6, alpha: 0.8, cols: [[1, 1, 1], [0.86, 0.94, 1]] }); return; }
    if (e.type === 'thaw') { const d = e.r + 0.8, c = e.c + 0.5; spray('#disc', d, c, 0.15, 14, { v: 1.5, up: 2.2, s0: 0.03, s1: 0.08, life: 0.6, cols: [[0.8, 0.92, 1], [1, 1, 1]] }); spray('smoke', d, c, 0.2, 4, { v: 0.4, up: 1.2, g: -0.4, s0: 0.18, s1: 0.3, grow: 1.4, life: 0.9, alpha: 0.45 }); return; }
    if (e.type === 'gust' || e.type === 'wind') return;
    if (e.type === 'leap') { spray('smoke', e.r + FEET, e.x, 0.05, 6, { v: 1.2, wind: 1, up: 0.8, g: 0, s0: 0.14, s1: 0.28, grow: 1.4, life: 0.5, alpha: 0.5, cols: [[0.9, 0.95, 1]] }); return; }
    if (e.type === 'crash') {
      const a = e.r + FEET, soft1 = e.how === 'snow', wet = e.how === 'slip'; shake = Math.max(shake, e.how === 'jar' ? 8 : 4);
      const f = frames.sledge; if (f) act(1.1, k => { const c = e.x + 0.2 + k * 1.5, z = Math.sin(Math.min(1, k * 1.5) * 3.14) * 1.1, [x, y, m] = spot(a + 0.1, c, z), s = 92 / f.w * m * big, [l, r] = light(a, c); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y - 14 * m, s, s, { rot: k * 7, left: l, right: r, alpha: Math.min(1, (1 - k) * 4) }); }, a + 0.05);
      spray(soft1 || wet ? '#disc' : 'smoke', a, e.x, 0.3, soft1 ? 26 : 14, { v: 2.6, up: 3.6, s0: 0.05, s1: soft1 ? 0.14 : 0.1, life: 0.8, cols: wet ? DROPS.cuke : [[1, 1, 1], [0.84, 0.92, 1]] }); if (!wet) wave(a, e.x - 0.2, 1, [0.8, 0.92, 1]); if (e.how === 'jar') spray('glass', a, e.x - 0.4, 0.5, 4, { v: 2, up: 2.6, s0: 0.1, s1: 0.18, life: 0.7 }); return;
    }
    if (e.type === 'bomb') { const a = e.r + FEET; act(0.32, k => { const f = frames.snowball, [x, y, m] = spot(a, e.x, 1.1 * (1 - k * k) + 0.3), s = 44 / f.w * m * big, [l, r] = light(a, e.x); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, s, s, { rot: k * 3, left: l, right: r }); }, 8); acts[acts.length - 1].done = () => spray(e.jar && e.ok ? 'shards' : 'smoke', a, e.x, 0.5, 7, { v: 1.6, up: 1.8, g: 4, s0: 0.14, s1: 0.28, life: 0.6 }); return; }
    if (e.type === 'spell') { const b = g.foes.find(f => f.kind === 'kara'), w = b && walkers.get(b.id); if (w) w.roar = [t, t + 1.1]; const a = e.r + FEET + 0.35; shake = Math.max(shake, 9); flash(a, e.x - 0.6, 3.2, 1, [0.45, 0.75, 1], 0.8); wave(a, e.x - 0.5, 3, [0.6, 0.88, 1]); spray('#shard', a, e.x - 0.6, 2.6, 24, { v: 2.6, up: 2.4, g: 3, s0: 0.06, s1: 0.14, life: 1, add: 1, cols: [[0.7, 0.9, 1], [1, 1, 1]] }); return; }
    if (e.type === 'shatter') { const a = e.r + FEET + 0.3; shake = 16; flash(a, e.x, 3.4, 1.4, [0.6, 0.86, 1], 0.7); wave(a, e.x, 2.8, [0.75, 0.94, 1]); spray('shards', a, e.x, 1.6, 26, { v: 4.6, up: 5, s0: 0.2, s1: 0.44, life: 1.2 }); spray('smoke', a, e.x, 1, 14, { v: 2.4, up: 1.4, g: 0, s0: 0.3, s1: 0.6, grow: 1.2, life: 0.9, alpha: 0.6, cols: [[0.86, 0.95, 1]] }); return; }
    if (e.type === 'carry') { hint.t = 1; hint.cells = halo(g, e.r, e.c); return; }
    if (e.type === 'blown') { spray('smoke', hang.d, hang.c, 1.8, 9, { v: 0.7, wind: -1.6, up: 0.8, g: -0.3, s0: 0.14, s1: 0.3, grow: 1.8, life: 1.2, alpha: 0.5 }); return; }
    if (e.type === 'relit') { flash(hang.d, hang.c, 1.8, 0.6, [1, 0.7, 0.3], 0.5); spark(hang.d, hang.c, 1.9, 8); return; }
    if (e.type === 'cat') { Object.assign(puss, { t: 0, row: e.r, x: -0.8 }); return; }
    if (e.type === 'home') { Object.assign(puss, { home: 0, row: e.r, x: e.x, hurt: e.x < COLS }); return; }
    if (e.type === 'paw') {
      const a = e.r + FEET; puss.cuff = 0; shake = Math.max(shake, e.how === 'swipe' ? 2.5 : 4); if (e.how === 'ouch') { spray('shards', a, e.x - 0.3, 0.5, 5, { v: 2, up: 2.6, s0: 0.12, s1: 0.2 }); return; }
      wave(a, e.x, 0.95, [1, 0.72, 0.3]); spark(a, e.x, 0.6, 7); spray('smoke', a, e.x, 0.2, 4, { v: 1.4, up: 1, g: 0, s0: 0.18, s1: 0.34, grow: 1.3, life: 0.5, alpha: 0.45, cols: [[0.85, 0.7, 0.55]] }); return;
    }
    if (e.type === 'broom') { // метла проходит весь ряд и гонит перед собой пыль
      const a = e.r + FEET, f = frames.broom; shake = Math.max(shake, 8);
      act(1, k => { const c = mix(LEFT - 0.6, COLS + 0.8, k), [x, y, m] = spot(a, c, 0.04 + Math.abs(Math.sin(k * 20)) * 0.14), s = 210 / f.h * m * big, [l, r] = light(a, c, 1, 0.6); put(f, x, y, s, s, { rot: 0.25 + Math.sin(k * 40) * 0.3, left: l, right: r, alpha: Math.min(1, (1 - k) * 8) }); spray('smoke', a, c + 0.4, 0.1, 2, { v: 1.2, wind: 3, up: 1.6, g: 0, s0: 0.24, s1: 0.5, grow: 1.4, life: 0.8, alpha: 0.5, cols: [[0.72, 0.58, 0.45]] }); }, a + 0.06); return;
    }
    if (e.type === 'dig' || e.type === 'crawl') { const c = e.c + 0.5, d = e.r + 0.6; if (e.type === 'dig') dugAt.set(S.idx(e.r, e.c), t); soil(d, c, e.type === 'dig' ? 30 : 12, e.type === 'dig' ? 5 : 3.4); spray('smoke', d, c, 0.05, 6, { v: 1.4, up: 0.8, g: 0, s0: 0.2, s1: 0.4, grow: 1.3, life: 0.7, alpha: 0.45, cols: [[0.62, 0.48, 0.38]] }); shake = Math.max(shake, e.type === 'dig' ? 6 : 1.5); return; }
    if (e.type === 'plug') { const c = e.c + 0.5, d = e.r + 0.6; if (e.how === 'jar') act(0.01, () => { soil(d, c, 12, 2.6); wave(d, c, 0.9, [1, 0.8, 0.5]); }, 0, 0.18); else { spray('#disc', d, c, 0.1, 16, { v: 1.2, up: 3.4, s0: 0.04, s1: 0.09, life: 0.7, cols: DROPS.cuke }); wave(d, c, 0.9, [0.7, 1, 0.5]); } return; }
    if (e.type === 'flood') { const d = e.r + 0.6; soil(d, e.x, 22, 4.6); spray('#disc', d, e.x, 0.1, 22, { v: 1.8, up: 5, s0: 0.04, s1: 0.1, life: 0.8, cols: DROPS.cuke }); shake = Math.max(shake, 5); return; }
    if (e.type === 'log') { toss('log', 66, [e.r + FEET, e.x, 0.5], [0.4, KEG - 0.7, 0.3], 0.75, () => spray('smoke', 0.5, KEG - 0.7, 0.05, 5, { v: 0.9, up: 0.5, g: 0, s0: 0.12, s1: 0.2, grow: 1.2, life: 0.5, alpha: 0.4 })); spark(e.r + FEET, e.x, 0.5, 8); return; }
    if (e.type === 'salted') { spray('#shard', e.r + FEET, e.x, 0.3, 9, { v: 1.8, up: 3.2, s0: 0.05, s1: 0.1, life: 0.8, add: 1, cols: [[1, 1, 1], [0.8, 0.92, 1]] }); return; }
    if (e.type === 'rush') { const a = e.r + FEET; flash(a, e.x, 1.4, 0.7, [0.6, 0.85, 1], 0.35); spray('smoke', a, e.x + 0.3, 0.05, 9, { v: 1.5, wind: 1, up: 0.8, g: 0, s0: 0.2, s1: 0.4, grow: 1.5, life: 0.7, alpha: 0.6, cols: [[0.86, 0.93, 1]] }); return; }
    if (e.type === 'bump') {
      const a = e.r + FEET; shake = Math.max(shake, e.how === 'slip' ? 2 : 7);
      if (e.how === 'slip') spray('#disc', a, e.x, 0.1, 16, { v: 2.4, up: 3, s0: 0.04, s1: 0.09, life: 0.7, cols: [[0.8, 0.95, 0.6], [0.95, 1, 0.85]] });
      else { wave(a, e.x - 0.3, 1.1, [0.8, 0.92, 1]); spray('shards', a, e.x - 0.3, 0.5, 6, { v: 2.6, up: 3, s0: 0.12, s1: 0.22, life: 0.8 }); spark(a, e.x - 0.3, 0.7, 10); }
      return;
    }
    if (e.type === 'split') { spray('smoke', e.r + FEET, e.x, 0.4, 7, { v: 1.8, up: 1.4, g: 0, s0: 0.24, s1: 0.42, grow: 1.6, life: 0.7, alpha: 0.6, cols: [[0.72, 0.6, 0.95]] }); return; }
    if (e.type === 'theft') { shake = Math.max(shake, 4); spark(e.r + FEET, e.c + 0.5, 1.1, 12); return; }
    if (e.type === 'returned') { const to = [e.r + FEET, e.c + 0.5, 1.1]; toss(LOOT[e.lv], e.lv === 1 ? 44 : 62, [e.tr + FEET, e.x, 1.4], to, 0.6, () => { spark(...to, 16); wave(to[0], to[1], 1, [1, 0.8, 0.36]); }); return; }
    if (e.type === 'wave' || e.type === 'mice') { // виден ряд, по которому пойдёт толпа или мыши
      const mice = e.type === 'mice', col = mice ? [1, 0.7, 0.36] : [0.55, 0.8, 1];
      act(mice ? CFG.mice.warn + 1.6 : CFG.crowd + 0.6, k => {
        const a = Math.min(1, k * 8) * Math.min(1, (1 - k) * 6), uv = frames['#band'].uv, h = 0.09;
        for (let i = 0; i < 6; i++) {
          const c = 9.4 - (i + t * 1.1 % 1) * 1.25, on = 1.3 * a * clamp((c - 2) / 3.5, 0, 1) * clamp((9.2 - c) / 0.8, 0, 1) * (0.75 + 0.25 * Math.sin(t * 8 - i)), tip = [spot(e.r + 0.55, c - h), spot(e.r + 0.55, c + h)];
          for (const y of [0.2, 0.9]) { const b = [spot(e.r + y, c + 0.36 - h), spot(e.r + y, c + 0.36 + h)]; quad([tip[0][0], tip[0][1], b[0][0], b[0][1], tip[1][0], tip[1][1], b[1][0], b[1][1]], uv, col, col, on, 2, 0, 0, 1); }
        }
        lamps.push({ d: e.r + FEET, c: 9.2, r: 1.7, p: 0.8 * a * (0.8 + Math.sin(t * 9) * 0.2), col: [0.4, 0.66, 1] }); if (!mice && Math.random() < 0.3 * a) spray('smoke', e.r + FEET + rand(-0.3, 0.1), 9, 0.1, 1, { v: 0.2, wind: -3.4, up: 0.4, g: 0, s0: 0.2, s1: 0.4, grow: 1.4, life: 0.9, alpha: 0.3 });
      }, -1);
      return;
    }
    if (e.type === 'hit' && e.fire) { flash(e.r + FEET, e.x, 0.9, 0.7, [1, 0.5, 0.14], 0.2); flame(e.r + FEET, e.x - 0.15, 0.4, 3); }
    const d = (e.r ?? 0) + FEET, c = e.c !== undefined ? e.c + 0.5 : e.x ?? 0;
    if (e.type === 'raise') { const j = g.jars[S.idx(e.r, e.c)]; if (j) risen.set(j.id, t); hint.t = 1.3; hint.cells = reach(e.kind, e.r, e.c, e.lv); flash(d, c, 2, 0.9, [1, 0.72, 0.28], 0.7); act(0.01, () => { spray('#disc', d, c, 0.5, 26, { v: 2.6, up: 4.6, s0: 0.03, s1: 0.08, life: 0.9, cols: [[1, 0.82, 0.36], [1, 0.94, 0.7]], add: 1 }); wave(d, c, 1.6, [1, 0.8, 0.36]); spray('smoke', d, c, 0.02, 6, { v: 1.4, up: 0.4, g: 0, s0: 0.12, s1: 0.24, grow: 1.3, life: 0.5, alpha: 0.4, cols: [[0.95, 0.82, 0.6]] }); }, 0, 0.5); }
    if (e.type === 'place') { hint.t = 1.3; hint.cells = reach(e.kind, e.r, e.c); act(0.01, () => spray('smoke', d, c, 0.02, 7, { v: 1.6, up: 0.4, g: 0, s0: 0.12, s1: 0.24, grow: 1.3, life: 0.5, alpha: 0.45, cols: [[0.62, 0.5, 0.4]] }), 0, 0.18); }
    if (e.type === 'plop' && e.tomato) {
      spray('#disc', d,c,0.24,20,{ v:2.3,up:3.2,g:6,s0:0.05,s1:0.15,life:0.52,cols:DROPS.tomato });
      wave(d,c,e.reach,[1,0.22,0.08]); return;
    }
    if (e.type === 'pair') wave(d,c,0.85,[0.55,1,0.66]);
    if (e.type === 'flare') for (let i=LEFT;i<COLS;i++) flame(d,i+0.5,0.4,5);
    if (e.type === 'plop') { spray('#soft', d, c, 0.25, 16, { v: 1.9 * e.reach, up: 2.2, g: 5, s0: 0.12, s1: 0.3, life: 0.6, alpha: 0.85, cols: [[1, 0.95, 0.82], [0.96, 0.86, 0.62]] }); wave(d, c, e.reach, [1, 0.9, 0.66]); if (e.reach > 1.2) for (const a of [-1, 1]) spray('#soft', d + a, c, 0.2, 8, { v: 1.8, up: 1.8, g: 5, s0: 0.12, s1: 0.26, life: 0.55, alpha: 0.8, cols: [[1, 0.95, 0.82]] }); return; }
    if (e.type === 'bonk') { spray('#disc', d, c - 0.1, 0.35, 8, { v: 2.4, up: 2.6, s0: 0.04, s1: 0.1, life: 0.6, cols: DROPS.apple }); shake = Math.max(shake, 2); return; }
    if (e.type === 'grow') { act(1, k => { const f = frames.fungus, [x, y, m] = spot(d, c, 1 + ease(k) * 0.7), s = 40 / f.h * m * big; put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, s, s, { alpha: Math.min(1, (1 - k) * 3), rot: Math.sin(k * 6) * 0.2, left: [1.2, 1.1, 0.9], right: [1.1, 1, 0.9] }); }, 8); spark(d, c, 0.9, 5); return; }
    if (e.type === 'shoot') {
      const j = g.jars[S.idx(e.r, e.c)]; if (j) shot.set(j.id, t);
      if (e.kind === 'clove') {
        wave(d,c,e.lv === 3 ? 2.5 : 1.5,POOL.clove);
        spray('#soft',d,c,0.6,12,{v:2.3,up:1.4,g:1,s0:0.09,s1:0.22,grow:1.6,life:0.7,alpha:0.65,cols:DROPS.clove});
      }
      if (e.kind === 'horse') act(0.24, k => { const f = frames.root, q = Math.sin(Math.min(1, k * 1.15) * Math.PI), [x, y, m] = spot(d, c + 0.15 + q * 0.95, 0.42), s = 118 / f.w * m * big, [l, r] = light(d, c + 0.8); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, x, y, s, s, { left: l, right: r, alpha: Math.min(1, q * 3) }); }, d + 0.05);
      if (e.kind === 'dill') { const to = e.tr + FEET; act(0.2, k => { const f = frames.sprig, [ax, ay] = spot(d, c + 0.2, 0.75), [bx, by, m] = spot(to, e.x, 0.75), s = 74 / f.w * m * big; put({ ...f, ax: f.w / 2, ay: f.h / 2 }, mix(ax, bx, k), mix(ay, by, k), s, s, { rot: Math.atan2(by - ay, bx - ax) }); }, 8); }
    }
    if (e.type === 'hit') spray('#disc', d, c - 0.15, 0.45, 3, { v: 1.4, up: 1.6, s0: 0.03, s1: 0.06, life: 0.5, cols: DROPS.cuke });
    if (e.type === 'clang') { if (Math.random() < 0.6) spray('slice', d, c - 0.35, 0.5, 1, { v: 0.5, wind: -1.8, up: 4.4, g: 10, s0: 0.2, s1: 0.24, life: 0.75 }); spray('#shard', d, c - 0.3, 0.45, 5, { v: 2.2, up: 2, s0: 0.05, s1: 0.09, life: 0.5, cols: [[0.75, 0.9, 1]] }); spray('#soft', d, c - 0.3, 0.45, 2, { v: 0.4, up: 0.4, g: 0, s0: 0.2, s1: 0.3, life: 0.2, add: 1, cols: [[0.7, 0.85, 1]] }); }
    if (e.type === 'open') {
      const m = 1 + (e.lv - 1) * 0.22; splash(e.kind, d, c, (e.kind === 'adj' ? 3.1 : e.kind === 'horse' ? 2.7 : 2.3) * m); wave(d, c, e.lv === 3 ? 2.6 : 1.55, e.kind === 'adj' ? [1, 0.4, 0.1] : [1, 0.86, 0.5]);
      flash(d, c, 1.6 * m, e.kind === 'adj' ? 1.5 : 0.75, e.kind === 'adj' ? [1, 0.36, 0.1] : [1, 0.86, 0.58], e.kind === 'adj' ? 0.6 : 0.4);
      // аджика третьего уровня выжигает весь ряд
      if (e.kind === 'adj' && e.lv === 3) for (let b = LEFT; b < COLS; b++) act(0.6, () => { if (Math.random() < 0.8) flame(d + rand(-0.3, 0.2), b + rand(0, 1), 0.1, 2); lamps.push({ d, c: b + 0.5, r: 1, p: 0.5, col: [1, 0.4, 0.1] }); }, 8, Math.abs(b + 0.5 - c) * 0.05);
      spray('#disc', d, c, 0.5, 22, { v: 3.4, up: 5, s0: 0.04, s1: 0.11, cols: DROPS[e.kind] }); spray('glass', d, c, 0.5, 5, { v: 2.8, up: 3.6, s0: 0.14, s1: 0.24, life: 0.9 });
      if (e.kind === 'cab') wave(d, c, 2.4, [1, 1, 0.9]); if (e.kind === 'dill') for (let a = -1; a <= 1; a++) spray('sprig', d + a, c, 0.6, 4, { v: 0.4, wind: 7, up: 1, g: 1, s0: 0.3, s1: 0.45, life: 0.8 });
      shake = Math.max(shake, e.kind === 'adj' ? 9 : 3);
    }
    if (e.type === 'burst') { flash(d, c, 2.4, 1.3, [1, 0.5, 0.16], 0.5); splash('adj', d, c, 2.6, true); wave(d, c, 1.7, [1, 0.5, 0.15]); spray('#disc', d, c, 0.4, 26, { v: 4.4, up: 5.6, s0: 0.05, s1: 0.13, cols: [[0.7, 0.42, 0.14], [0.95, 0.7, 0.3]] }); spray('glass', d, c, 0.4, 11, { v: 3.8, up: 4.4, s0: 0.16, s1: 0.3, life: 1 }); spray('smoke', d, c, 0.5, 9, { v: 1.6, up: 1.4, g: 0, s0: 0.4, s1: 0.7, grow: 0.9, life: 0.9, alpha: 0.7 }); shake = 11; }
    if (e.type === 'poof') spray('#disc', d, c - 0.32, 0.55, 3, { v: 1.1, up: 1.5, s0: 0.04, s1: 0.1, life: 0.5, cols: GORE.snowman });
    if (e.type === 'crushed') { spray('glass', d, c, 0.2, 11, { v: 3.2, up: 2.4, s0: 0.16, s1: 0.28, life: 0.9 }); spray('#disc', d, c, 0.25, 12, { v: 2.6, up: 1.8, cols: DROPS.cuke }); spray('smoke', d, c, 0.2, 7, { v: 2, up: 0.8, g: 0, s0: 0.25, s1: 0.45, grow: 1.2, life: 0.6, alpha: 0.7, cols: [[0.92, 0.96, 1]] }); wave(d, c, 1.2, [0.8, 0.92, 1]); shake = Math.max(shake, 7); }
    if (e.type === 'nicked') spray('#shard', d, CFG.gate + 0.1, 0.35, 4, { v: 1.2, up: 1.8, s0: 0.04, s1: 0.08, life: 0.6, add: 1 });
    if (e.type === 'sack') spray('#shard', d, c, 0.3, 9, { v: 1.8, up: 3.2, s0: 0.05, s1: 0.1, life: 0.8, add: 1, cols: [[1, 1, 1], [0.8, 0.92, 1]] });
    if (e.type === 'kill' && e.kind === 'snowman') { // от снеговика остаются ведро, морковка и лужа
      const own = { v: 0.9, up: 4.4, g: 9, life: 2.6 }; spray('bucket', d, c, 1, 1, { ...own, s0: 0.56, s1: 0.56 }); spray('carrot', d, c, 0.8, 1, { ...own, v: 1.6, s0: 0.36, s1: 0.36 });
      act(3.4, k => { const [x, y, q] = spot(d, c), m = 170 * q * big * (0.6 + 0.4 * ease(Math.min(1, k * 6))), a = Math.min(1, (1 - k) * 2); shape('disc', x, y, m, m * 0.34 * tall, [0.5, 0.62, 0.76], 0.5 * a); shape('soft', x - m * 0.12, y - m * 0.04, m * 0.6, m * 0.13, [0.9, 0.96, 1], 0.4 * a, { add: 1 }); }, -1);
    }
    if (e.type === 'eaten') { spray('glass', d, c, 0.35, 9, { v: 2.6, up: 3.2, s0: 0.16, s1: 0.28, life: 0.9 }); spray('#disc', d, c, 0.3, 12, { v: 2, up: 2.4, cols: DROPS.cuke }); shake = Math.max(shake, 4); }
    if (e.type === 'kill') { const w = walkers.get(e.id); if (w) w.dead = e.kind !== 'magpie'; if (e.kind === 'magpie') spray('#shard', d, c, w?.z || 1, 16, { v: 2.2, up: 2, g: 2.4, s0: 0.1, s1: 0.2, life: 1.3, cols: GORE.magpie }); const boss = !!CFG.foes[e.kind].boss; spray('#disc', d, c, 0.45, boss ? 46 : 10, { v: boss ? 5 : 2.4, up: boss ? 6 : 3.4, s0: 0.05, s1: 0.13, cols: GORE[e.kind] }); spray('smoke', d, c, 0.4, boss ? 22 : 5, { v: boss ? 3 : 1.1, up: 1, g: 0, s0: 0.25, s1: 0.5, grow: 1, life: 0.7, alpha: 0.65 }); if (e.kind === 'frost' || e.kind === 'spiky' || e.kind === 'kara') spray('shards', d, c, 0.5, 4, { v: 2.4, up: 3, s0: 0.2, s1: 0.34 }); if (boss) shake = 18; }
    if (e.type === 'hoop') { spray('#shard', d, KEG, 0.5, 18, { v: 3, up: 4, s0: 0.06, s1: 0.14, life: 0.9, cols: [[1, 0.8, 0.35], [0.8, 0.5, 0.2]] }); wave(d, KEG, 1.3, [1, 0.75, 0.3]); shake = Math.max(shake, 7); return; }
    if (e.type === 'leak') { spray('stave', d, KEG, 0.5, 9, { v: 3, up: 4.6, s0: 0.7, s1: 0.95, life: 1.2 }); splash('cuke', d, KEG, 2.4, true); shake = 14; }
    if (e.type === 'ice') { spray('shards', d, c, 0.6, 4, { v: 1.8, up: 2.2, s0: 0.16, s1: 0.26 }); wave(d, c, 0.8, [0.6, 0.85, 1]); }
    if (e.type === 'snowball') {
      const b = g.foes.find(f => CFG.foes[f.kind].boss), w = b && walkers.get(b.id); if (w) w.roar = [t, t + 0.7];
      const from = e.tr + FEET; act(0.55, k => { const f = frames.snowball, [ax, ay] = spot(from, e.x - 0.8, 2.2), [bx, by, m] = spot(d, c, 0.4), s = 52 / f.w * m * big, [l, r] = light(d, c); put({ ...f, ax: f.w / 2, ay: f.h / 2 }, mix(ax, bx, k), mix(ay, by, k) - Math.sin(k * 3.14) * 120 * m, s, s, { rot: -k * 7, left: l, right: r }); }, 8);
      acts[acts.length - 1].done = () => spray('smoke', d, c, 0.5, 8, { v: 1.6, up: 1.6, g: 3, s0: 0.16, s1: 0.32, grow: 0.8, life: 0.6 });
    }
    if (e.type === 'boss') {
      const b = g.foes.find(f => CFG.foes[f.kind].boss); shake = 12; if (!b) return;
      walkers.set(b.id, { x: b.x, toss: 0, kind: b.kind, row: b.row, roar: [t + 0.75, t + 2.1] }); const [x, y] = spot(b.row + FEET, 7.6, 1.3); cutTo(x, y, 1.45, 2.6);
      // рёв: камера дрожит, из пасти валит морозный пар
      act(1.3, k => { shake = Math.max(shake, 6 * (1 - k)); if (Math.random() < 0.75) spray('smoke', b.row + FEET + 0.5, b.x - 0.75, 2.15, 1, { v: 0.9, wind: -4.6, up: 0.5, g: 0.6, s0: 0.2, s1: 0.42, grow: 1.7, life: 0.75, alpha: 0.42 }); }, 8, 0.75);
    }
  }

  // ---------- для игры ----------
  // Куклы высокие, поэтому целимся чуть ниже пальца. У банки в дальнем ряду голова уже на фоне стены и печи: jar говорит, стоит ли в клетке банка
  function cell(px, py, jar) {
    px = (px - lens.x) / lens.z + lens.x; py = (py - lens.y) / lens.z + lens.y;
    const y0 = (py - oy) / K + CELL * 0.24 * big, y = y0 < SKIRT ? y0 : SKIRT + (y0 - SKIRT) / tall, k = (y - HORIZON) / (BOTTOM - HORIZON), r = Math.floor((A - 1 / k) / B), c = Math.floor(((px - ox) / K - MID) / (CELL * k) + COLS / 2);
    if (jar && y < TOP) { const q = Math.floor(((px - ox) / K - MID) / (CELL * near(FEET)) + COLS / 2); return jar(0, q) && py > spot(FEET, q, 1.25)[1] ? { r: 0, c: q } : null; }
    return r >= 0 && r < ROWS && c >= LEFT && c < COLS ? { r, c } : null;
  }
  // Попал ли палец в печку или в дрова рядом с ней
  function stove(px, py) { px = (px - lens.x) / lens.z + lens.x; py = (py - lens.y) / lens.z + lens.y; const x = (px - ox) / K; return x > -10 && x < 215 && py > sy(200) && py < sy(500); }
  // Попал ли палец в висящий фонарь
  function lantern(px, py) { px = (px - lens.x) / lens.z + lens.x; py = (py - lens.y) / lens.z + lens.y; if (yard) { const [x, y, k] = coalpit(), m = 40 * k * big; return Math.abs(px - x) < Math.max(22, m) && py < y + 8 && py > y - Math.max(40, m * 2); } const [x, y, k] = spot(hang.d, hang.c, 1.62), h = 112 * k * big; return night > 0.5 && Math.abs(px - x) < Math.max(26, 36 * k * big) && py < y + 8 && py > y - h; }
  // Попал ли палец в кота на печи
  function cat(px, py) { px = (px - lens.x) / lens.z + lens.x; py = (py - lens.y) / lens.z + lens.y; const [x, y, k] = slab(); return Math.abs(px - x) < Math.max(26, 66 * k) && py < y + 6 && py > y - Math.max(48, 128 * k); }
  const project = (r, x, z = 0.9) => spot(r + FEET, x, z).slice(0, 2);
  // Портрет для карточек вырезается из того же атласа
  function portrait(kind, px, mood = 'idle', lv = 1) {
    const c = document.createElement('canvas'); c.width = c.height = px; const q = c.getContext('2d'), f = (lv > 1 && frames[kind + lv + '.idle']) || pose(kind, mood), s = Math.min(px * 0.94 / f.w, px * 0.94 / f.h), img = f.page ? art.props : art.puppets, draw = (h, k, a = 1) => { q.globalAlpha = a; q.drawImage(h.page ? art.props : art.puppets, h.x, h.y, h.w, h.h, (px - h.w * k) / 2, px * 0.97 - h.h * k, h.w * k, h.h * k); q.globalAlpha = 1; };
    q.imageSmoothingQuality = 'high'; if (mood === 'ice') { draw(pose(kind, 'scared'), s * 0.84); draw(frames.ice, px * 0.96 / frames.ice.h, 0.56); } else draw(f, s); void img;
    return c.toDataURL();
  }
  function reset() { opening = null; worn.clear(); piled.clear(); blowing = 0; dugAt.clear(); night = 0; hang.on = 1; hang.sway = hang.v = 0; born.clear(); shot.clear(); risen.clear(); walkers.clear(); dying.length = acts.length = bits.length = flashes.length = 0; hint.t = 0; gust = heat = 0; take.t = puss.t = puss.home = puss.cuff = 9; }
  const preload = () => { if (!scenes.yard) bring('yard'); };   // двор скачивается заранее, пока игрок в меню
  const intro = () => cutTo(1165 * K + ox, sy(255), 1.9, 3, true); // начало сцены: зимняя ночь за дверью, потом весь погреб
  const skip = () => { take.t = take.len; };
  // Настройки игрока: яркость от -1 до 1 и чёткость: auto, high или low
  function tune(o) { bright = o.bright * (o.bright > 0 ? 0.9 : 0.6); bars = o.bars; if (o.quality !== quality) { quality = o.quality; sharp = 2; lag = 0; resize(...inset); } }
  const info = () => ({ quads: LIMIT, bars, quality, bright, dots: canvas.width, sharp, W, H, K, tall, big, bits: bits.length, walkers: walkers.size });
  setup(); resize(); onProgress(1);
  return { preload, frame, react, cell, stove, lantern, cat, project, portrait, resize, reset, intro, skip, tune, info };
}
