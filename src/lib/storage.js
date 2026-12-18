const DB_NAME = 'audioScript';
const DB_VERSION = 1;
const STORE = 'takes';

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/**
 * Local-first store for audio takes, keyed by lineId.
 * Takes are stored as Blobs in IndexedDB; nothing leaves the browser.
 */
export class TakeStore {
  #dbPromise = null;

  #open() {
    this.#dbPromise ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('lineId', 'lineId', { unique: false });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        this.#dbPromise = null;
        reject(request.error);
      };
    });
    return this.#dbPromise;
  }

  async #begin(mode) {
    const db = await this.#open();
    return db.transaction(STORE, mode);
  }

  /**
   * @param {{ lineId: string, blob: Blob, actorId?: string | null, durationMs?: number | null }} input
   * @returns {Promise<Take>}
   */
  async saveTake({ lineId, blob, actorId = null, durationMs = null }) {
    if (!lineId) throw new TypeError('saveTake requires a lineId');
    if (!(blob instanceof Blob)) throw new TypeError('saveTake requires a Blob');

    const take = {
      id: crypto.randomUUID(),
      lineId,
      actorId,
      blob,
      mimeType: blob.type,
      durationMs,
      createdAt: Date.now(),
      preferred: false,
    };

    const tx = await this.#begin('readwrite');
    tx.objectStore(STORE).add(take);
    await transactionDone(tx);
    return take;
  }

  /** @returns {Promise<Take[]>} all takes, unordered */
  async getAllTakes() {
    const tx = await this.#begin('readonly');
    return promisify(tx.objectStore(STORE).getAll());
  }

  /** @returns {Promise<Take[]>} takes for the line, oldest first */
  async getTakesForLine(lineId) {
    const tx = await this.#begin('readonly');
    const index = tx.objectStore(STORE).index('lineId');
    const takes = await promisify(index.getAll(IDBKeyRange.only(lineId)));
    return takes.sort((a, b) => a.createdAt - b.createdAt);
  }

  async deleteTake(takeId) {
    const tx = await this.#begin('readwrite');
    tx.objectStore(STORE).delete(takeId);
    await transactionDone(tx);
  }

  /** Marks one take as preferred and clears the flag on the other takes for the same line. */
  async markPreferred(takeId) {
    const tx = await this.#begin('readwrite');
    const store = tx.objectStore(STORE);

    const take = await promisify(store.get(takeId));
    if (!take) {
      tx.abort();
      throw new Error(`No take with id ${takeId}`);
    }

    const siblings = await promisify(store.index('lineId').getAll(IDBKeyRange.only(take.lineId)));
    for (const sibling of siblings) {
      const preferred = sibling.id === takeId;
      if (sibling.preferred !== preferred) {
        store.put({ ...sibling, preferred });
      }
    }

    await transactionDone(tx);
  }
}

/**
 * @typedef {Object} Take
 * @property {string} id
 * @property {string} lineId
 * @property {string | null} actorId
 * @property {Blob} blob
 * @property {string} mimeType
 * @property {number | null} durationMs
 * @property {number} createdAt
 * @property {boolean} preferred
 */

export const takeStore = new TakeStore();
