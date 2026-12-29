// Где профиль лежит кроме самого браузера: в аккаунте Claude, если игра открыта там, или в файле на диске у игрока.
// Очистка данных браузера стирает localStorage, а эти две копии нет.
const FILE = 'rassol-profile.txt', KEY = 'file';

// Ссылка на выбранный файл живёт в IndexedDB: в localStorage её не положить
const shelf = (mode, act) => new Promise((ok, no) => {
  const open = indexedDB.open('rassol', 1); open.onupgradeneeded = () => open.result.createObjectStore('keep'); open.onerror = () => no(open.error);
  open.onsuccess = () => { const db = open.result, t = db.transaction('keep', mode), q = act(t.objectStore('keep')); t.oncomplete = () => { db.close(); ok(q.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; };
});

// read: отдаёт текущий профиль; take: принимает найденную копию (hand: игрок выбрал её сам); merge: сливает две; pack и unpack: код профиля; changed: место хранения сменилось
export function createSave({ read, take, merge, pack, unpack, clean, changed }) {
  let doc = null, file = null, where = window.claude?.use ? 'wait' : 'browser', timer = 0, busy = false, again = false, when = 0;
  const set = v => { if (v !== where) { where = v; changed(); } };

  // Перед записью копия перечитывается и сливается: с другого устройства могли набрать больше
  const both = old => { const now = read(); if (old?.era > now.era) return old; return old ? { ...merge(old, now), face: now.face, stamp: now.stamp, kit: now.kit, deck: now.deck } : now; };
  async function write() {
    if (busy) { again = true; return; } busy = true; again = false;
    try {
      if (doc) { const snap = await doc.get(); await doc.set(structuredClone(both(snap.exists ? clean(snap.data()) : null))); when = Date.now(); set('cloud'); }
      else if (file) { const old = unpack(await (await file.getFile()).text()), out = await file.createWritable(); await out.write(pack(both(old))); await out.close(); when = Date.now(); set('file'); }
    } catch (e) { console.warn('Профиль не записался', e); set(doc ? 'cloud-off' : 'file-off'); }
    busy = false; if (again) write();
  }
  const touch = () => { if (doc || file) { clearTimeout(timer); timer = setTimeout(write, 1200); } };
  const flush = () => { if (timer) { clearTimeout(timer); timer = 0; if (doc || file) write(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  async function cloud() {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return set('browser');
    const id = await user.id(); if (!id) return set('browser');
    const at = db.doc(`data/users/${id}/profile`), snap = await at.get(); // личная ветка: её не видит даже владелец страницы
    if (snap.exists) take(clean(snap.data())); else if (snap.metadata?.fromCache) return set('cloud-off'); // нет связи, это не значит, что копии нет
    doc = at; set('cloud'); touch();
  }
  // Браузер мог забыть разрешение на файл, тогда спросить снова можно только по нажатию
  async function recall() {
    const h = await shelf('readonly', s => s.get(KEY)); if (!h) return;
    if (await h.queryPermission({ mode: 'readwrite' }) === 'granted') return adopt(h); set('file-ask'); file = null; asked = h;
  }
  let asked = null;
  async function adopt(h, hand) { const old = unpack(await (await h.getFile()).text()); if (old) take(old, hand); file = h; asked = null; await shelf('readwrite', s => s.put(h, KEY)).catch(() => {}); set('file'); await write(); }
  const quiet = e => { if (e?.name !== 'AbortError') throw e; return false; };

  return {
    get where() { return where; }, get when() { return when; }, canPick: !!window.showSaveFilePicker && !window.claude, touch, flush,
    init() { if (window.claude?.use) cloud().catch(e => { console.warn(e); set('cloud-off'); }); else if (window.showSaveFilePicker) recall().catch(() => {}); },
    // новый файл: дальше профиль пишется в него сам
    async create() { try { const h = await window.showSaveFilePicker({ suggestedName: FILE, types: [{ description: 'Профиль «Рассола»', accept: { 'text/plain': ['.txt'] } }] }); await adopt(h, true); return true; } catch (e) { return quiet(e); } },
    // прежний файл: профиль из него сливается с нынешним, и запись продолжается туда же
    async open() {
      try { const [h] = await window.showOpenFilePicker({ types: [{ description: 'Профиль «Рассола»', accept: { 'text/plain': ['.txt'] } }] }); if (!unpack(await (await h.getFile()).text())) return null; if (await h.requestPermission({ mode: 'readwrite' }) !== 'granted') return false; await adopt(h, true); return true; } catch (e) { return quiet(e); }
    },
    async allow() { if (!asked) return false; if (await asked.requestPermission({ mode: 'readwrite' }) !== 'granted') return false; await adopt(asked); return true; },
    // где браузер не умеет писать в файл сам, его можно хотя бы скачать
    download() { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([pack(read())], { type: 'text/plain' })); a.href = url; a.download = FILE; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); },
    async upload(blob) { const old = blob.size < 40000 ? unpack(await blob.text()) : null; if (old) { take(old, true); touch(); } return !!old; },
  };
}
