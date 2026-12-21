// Almacenamiento local de MAX WORKTIME (IndexedDB). Ningún dato sale del navegador.
const DB = 'max-worktime', VERSION = 1, APP = 'max-worktime';
const DATA = ['profile', 'schedules', 'entries', 'adjustments', 'payrolls', 'settings', 'reports'], STORES = [...DATA, 'backups'];

/* ---------- Envoltorio mínimo de IndexedDB ---------- */
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  if (!globalThis.indexedDB) return no(new Error('IndexedDB'));
  const r = indexedDB.open(DB, VERSION);
  r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); };
  r.onerror = () => { dbp = null; no(r.error); };
});
const run = async (stores, mode, fn) => { const db = await open(); return new Promise((ok, no) => { const tx = db.transaction(stores, mode); let out; tx.oncomplete = () => ok(out?.result ?? out); tx.onerror = tx.onabort = () => no(tx.error); out = fn(tx); }); };
export const all = s => run([s], 'readonly', x => x.objectStore(s).getAll());
export const get = (s, id) => run([s], 'readonly', x => x.objectStore(s).get(id));
export const put = (s, v) => run([s], 'readwrite', x => { const o = x.objectStore(s); (Array.isArray(v) ? v : [v]).forEach(i => o.put(i)); });
export const del = (s, id) => run([s], 'readwrite', x => { (Array.isArray(id) ? id : [id]).forEach(i => x.objectStore(s).delete(i)); });
export const clear = s => run([s], 'readwrite', x => { x.objectStore(s).clear(); });

/* ---------- Copias: exportar, importar y copia automática diaria (se guardan las 5 últimas) ---------- */
export async function exportAll() { const data = {}; for (const s of DATA) data[s] = await all(s); return { app: APP, version: VERSION, exportedAt: new Date().toISOString(), data }; }
export function checkBackup(o) {
  if (!o || o.app !== APP || typeof o.data !== 'object' || !o.data) throw new Error('format');
  for (const s in o.data) if (!DATA.includes(s) || !Array.isArray(o.data[s]) || o.data[s].some(r => !r || typeof r !== 'object' || typeof r.id !== 'string')) throw new Error('format');
  return o;
}
export async function importAll(o) {
  checkBackup(o); await snapshot(true);
  // Una sola transacción: si algo falla no se pierde nada de lo anterior.
  await run(DATA, 'readwrite', x => { for (const s of DATA) { const st = x.objectStore(s); st.clear(); (o.data[s] || []).forEach(r => st.put(r)); } });
}
export async function snapshot(force) {
  const list = (await all('backups')).sort((a, b) => a.id < b.id ? 1 : -1), day = new Date().toISOString().slice(0, 10);
  if (!force && list[0]?.id.startsWith(day)) return;
  const copy = await exportAll(); if (!DATA.some(s => copy.data[s].length)) return;
  await put('backups', { id: new Date().toISOString(), copy });
  if (list.length >= 5) await del('backups', list.slice(4).map(b => b.id));
}
export async function wipe() { await run([...STORES], 'readwrite', x => { for (const s of STORES) x.objectStore(s).clear(); }); }
