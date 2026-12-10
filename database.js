const DB_NAME = "football-manager-ultimate";
const STORE = "careers";
let dbPromise;

function openDatabase() {
  if (!("indexedDB" in window)) return Promise.reject(new Error("IndexedDB unavailable"));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function database() {
  dbPromise ??= openDatabase();
  return dbPromise;
}

function fallbackRead() {
  try {
    return JSON.parse(localStorage.getItem("fmu-careers") || "[]");
  } catch (error) {
    console.error("Could not read local career saves.", error);
    return [];
  }
}

function fallbackWrite(careers) {
  localStorage.setItem("fmu-careers", JSON.stringify(careers));
}

async function request(mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = action(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const CareerDatabase = {
  async list() {
    try {
      return await request("readonly", store => store.getAll());
    } catch (error) {
      console.warn("Using local-storage save fallback.", error);
      return fallbackRead();
    }
  },
  async get(id) {
    try {
      return await request("readonly", store => store.get(id));
    } catch {
      return fallbackRead().find(career => career.id === id) || null;
    }
  },
  async put(career) {
    try {
      await request("readwrite", store => store.put(career));
    } catch (error) {
      console.warn("Saving with local-storage fallback.", error);
      const careers = fallbackRead().filter(item => item.id !== career.id);
      careers.push(career);
      fallbackWrite(careers);
    }
    return career;
  },
  async delete(id) {
    try {
      await request("readwrite", store => store.delete(id));
    } catch (error) {
      console.warn("Deleting fallback save.", error);
      fallbackWrite(fallbackRead().filter(item => item.id !== id));
    }
  }
};
