export interface QueuedPosBill {
  idempotencyKey: string;
  queuedAt: string;
  grandTotal: number;
  customerLabel: string;
  payload: Record<string, any>;
}

const DB_NAME = 'drvenky_pos_offline';
const STORE_NAME = 'pending_bills';
const LS_FALLBACK_KEY = 'drvenky_pos_offline_queue_v1';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'idempotencyKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalFallback(): QueuedPosBill[] {
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(items: QueuedPosBill[]) {
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(items));
  } catch {}
}

export async function listQueuedBills(): Promise<QueuedPosBill[]> {
  const db = await openDb();
  if (!db) return readLocalFallback();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as QueuedPosBill[]) || []);
      req.onerror = () => resolve(readLocalFallback());
    } catch {
      resolve(readLocalFallback());
    }
  });
}

export async function enqueueOfflineBill(bill: QueuedPosBill): Promise<void> {
  const db = await openDb();
  if (!db) {
    const list = readLocalFallback().filter((b) => b.idempotencyKey !== bill.idempotencyKey);
    list.push(bill);
    writeLocalFallback(list);
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(bill);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function removeQueuedBill(idempotencyKey: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    writeLocalFallback(readLocalFallback().filter((b) => b.idempotencyKey !== idempotencyKey));
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(idempotencyKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
