// Tiny IndexedDB key/value store. Every failure is silent: the cache is only ever an optimisation.
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('gatherer', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
export async function cacheGet(key) {
  try {
    const db = await open();
    return await new Promise((ok) => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); });
  } catch { return null; }
}
/** Stores one world and drops older versions. */
export async function cachePut(key, value) {
  try { const db = await open(), s = db.transaction('kv', 'readwrite').objectStore('kv'); s.clear(); s.put(value, key); } catch { /* private mode or quota */ }
}
