// Almacenamiento propio en IndexedDB.
import { DB, STORES } from './config.js';
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); };
  r.onerror = () => { dbp = null; no(r.error); };
});
const run = async (stores, mode, fn) => { const db = await open(); return new Promise((ok, no) => { const tx = db.transaction(stores, mode); let out; tx.oncomplete = () => ok(out?.result ?? out); tx.onerror = tx.onabort = () => no(tx.error || new Error('IndexedDB')); out = fn(tx); }); };
export const all = s => run([s], 'readonly', x => x.objectStore(s).getAll());
export const keys = s => run([s], 'readonly', x => x.objectStore(s).getAllKeys());
export const get = (s, id) => run([s], 'readonly', x => x.objectStore(s).get(id));
export const put = (s, v) => run([s], 'readwrite', x => { const o = x.objectStore(s); [].concat(v).forEach(i => o.put(i)); });
export const del = (s, id) => run([s], 'readwrite', x => { [].concat(id).forEach(i => x.objectStore(s).delete(i)); });
export const wipe = () => run([...STORES], 'readwrite', x => { STORES.forEach(s => x.objectStore(s).clear()); });
export const persist = () => navigator.storage?.persist?.().catch(() => false);
export const usage = async () => (await navigator.storage?.estimate?.()) || {};
