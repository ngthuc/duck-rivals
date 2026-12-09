/**
 * IndexedDB tối giản (không phụ thuộc thư viện). Nếu IndexedDB không dùng được
 * (private mode, bị chặn…) thì rơi về bộ nhớ tạm – chấp nhận mất dữ liệu theo thiết kế standalone.
 */
const DB_NAME = 'duck-rivals';
const DB_VERSION = 1;

export interface StoredMatch {
  key: string;            // `${matchId}|${tênChuẩnHoá}`
  matchId: string; mode: 'solo' | 'team'; name: string; rank: number; pts: number; time: number;
  team?: 'A' | 'B'; win: boolean; playedAt: number;
  bot: boolean;
  /** 0 = chưa đồng bộ lên server, 1 = đã đồng bộ (hoặc do server tự ghi, hoặc là bot). Dùng số để index được. */
  synced: 0 | 1;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memKv = new Map<string, unknown>();
const memMatches = new Map<string, StoredMatch>();

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('matches')) {
          const s = db.createObjectStore('matches', { keyPath: 'key' });
          s.createIndex('synced', 'synced');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

function wrap<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
function done(tx: IDBTransaction): Promise<void> {
  return new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
}

export const db = {
  async kvGet<T>(key: string): Promise<T | undefined> {
    const d = await open();
    if (!d) return memKv.get(key) as T | undefined;
    try { return (await wrap(d.transaction('kv').objectStore('kv').get(key))) as T | undefined; } catch { return memKv.get(key) as T | undefined; }
  },
  async kvSet(key: string, value: unknown): Promise<void> {
    memKv.set(key, value);
    const d = await open();
    if (!d) return;
    try { const tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(value, key); await done(tx); } catch { /* bộ nhớ tạm đã giữ */ }
  },
  async putMatches(rows: StoredMatch[]): Promise<void> {
    rows.forEach((r) => { if (!memMatches.has(r.key)) memMatches.set(r.key, r); });
    const d = await open();
    if (!d) return;
    try {
      const tx = d.transaction('matches', 'readwrite'); const st = tx.objectStore('matches');
      for (const r of rows) {
        // add (không ghi đè) → ghi kết quả trùng không làm hỏng cờ synced
        const req = st.add(r); req.onerror = (e) => { e.preventDefault(); e.stopPropagation(); };
      }
      await done(tx);
    } catch { /* bỏ qua */ }
  },
  async allMatches(): Promise<StoredMatch[]> {
    const d = await open();
    if (!d) return [...memMatches.values()];
    try { return (await wrap(d.transaction('matches').objectStore('matches').getAll())) as StoredMatch[]; } catch { return [...memMatches.values()]; }
  },
  async markSynced(keys: string[]): Promise<void> {
    for (const k of keys) { const m = memMatches.get(k); if (m) m.synced = 1; }
    const d = await open();
    if (!d) return;
    try {
      const tx = d.transaction('matches', 'readwrite'); const st = tx.objectStore('matches');
      for (const k of keys) {
        const req = st.get(k);
        req.onsuccess = () => { const v = req.result as StoredMatch | undefined; if (v) { v.synced = 1; st.put(v); } };
      }
      await done(tx);
    } catch { /* bỏ qua */ }
  },
  async clearAll(): Promise<void> {
    memKv.clear(); memMatches.clear();
    const d = await open();
    if (!d) return;
    try { const tx = d.transaction(['kv', 'matches'], 'readwrite'); tx.objectStore('kv').clear(); tx.objectStore('matches').clear(); await done(tx); } catch { /* bỏ qua */ }
  },
};
