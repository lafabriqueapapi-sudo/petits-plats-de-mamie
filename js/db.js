/**
 * Couche de stockage local (IndexedDB).
 *
 * Magasins :
 *  - recipes    : les recettes (texte uniquement, la photo est référencée par photoId)
 *  - photos     : les photographies (Blob plein format + vignette), séparées des recettes
 *  - categories : les catégories (nom, ordre, photo personnalisée éventuelle)
 *  - settings   : réglages (mode d'affichage, tri, etc.)
 *
 * Cette séparation permet d'ajouter plus tard une sauvegarde/restauration
 * (Google Drive ou fichier) sans toucher au reste de l'application :
 * voir exportAll() / importAll() en bas de fichier.
 */

const DB_NAME = "petits-plats-de-mamie";
const DB_VERSION = 1;
export const SCHEMA_VERSION = 1;

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("recipes")) {
        const s = db.createObjectStore("recipes", { keyPath: "id" });
        s.createIndex("updatedAt", "updatedAt");
      }
      if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos", { keyPath: "id" });
      if (!db.objectStoreNames.contains("categories")) db.createObjectStore("categories", { keyPath: "id" });
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(storeNames, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(storeNames, mode);
    let result;
    Promise.resolve(fn(t)).then((r) => (result = r), reject);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error("Transaction annulée"));
  });
}

export const db = {
  get(store, key) {
    return tx([store], "readonly", (t) => promisify(t.objectStore(store).get(key)));
  },
  getAll(store) {
    return tx([store], "readonly", (t) => promisify(t.objectStore(store).getAll()));
  },
  put(store, value) {
    return tx([store], "readwrite", (t) => promisify(t.objectStore(store).put(value)));
  },
  putMany(store, values) {
    return tx([store], "readwrite", (t) => {
      const s = t.objectStore(store);
      values.forEach((v) => s.put(v));
    });
  },
  delete(store, key) {
    return tx([store], "readwrite", (t) => promisify(t.objectStore(store).delete(key)));
  },
  /** Exécute plusieurs opérations dans une seule transaction (tout ou rien). */
  transaction: tx,
};

/** Demande au navigateur de ne pas effacer les données en cas de manque de place. */
export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) { /* sans importance */ }
  return false;
}

export async function storageEstimate() {
  try {
    if (navigator.storage && navigator.storage.estimate) return await navigator.storage.estimate();
  } catch (e) { /* ignoré */ }
  return null;
}

/* --------------------------------------------------------------------------
   Préparation de la future sauvegarde (phase 2, non branchée sur l'interface).
   exportAll() produit un objet JSON complet (photos en base64) ;
   importAll() le restaure. Aucune donnée ne quitte le téléphone ici.
   -------------------------------------------------------------------------- */

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
function base64ToBlob(b64, type) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export async function exportAll() {
  const [recipes, categories, settings, photos] = await Promise.all([
    db.getAll("recipes"), db.getAll("categories"), db.getAll("settings"), db.getAll("photos"),
  ]);
  const photosOut = [];
  for (const p of photos) {
    photosOut.push({
      id: p.id, width: p.width, height: p.height, createdAt: p.createdAt, type: p.blob.type,
      data: await blobToBase64(p.blob),
    });
  }
  return {
    app: "les-petits-plats-de-mamie", schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(),
    recipes, categories, settings, photos: photosOut,
  };
}

export async function importAll(data, { makeThumb } = {}) {
  if (!data || data.app !== "les-petits-plats-de-mamie") throw new Error("Fichier de sauvegarde non reconnu");
  const photos = [];
  for (const p of data.photos || []) {
    const blob = base64ToBlob(p.data, p.type || "image/jpeg");
    const thumb = makeThumb ? await makeThumb(blob) : blob;
    photos.push({ id: p.id, blob, thumb, width: p.width, height: p.height, createdAt: p.createdAt });
  }
  await tx(["recipes", "categories", "settings", "photos"], "readwrite", (t) => {
    (data.recipes || []).forEach((r) => t.objectStore("recipes").put(r));
    (data.categories || []).forEach((c) => t.objectStore("categories").put(c));
    (data.settings || []).forEach((s) => t.objectStore("settings").put(s));
    photos.forEach((p) => t.objectStore("photos").put(p));
  });
}
