/**
 * Gestion des photographies : réduction de taille, vignettes, URLs d'affichage.
 * Les photos du téléphone (souvent 4 à 12 Mo) sont réduites à 1600 px
 * pour économiser la place, sans perte visible sur un écran ou un PDF A4.
 */
import { db } from "./db.js";
import { uid } from "./util.js";

const MAX_FULL = 1600;
const MAX_THUMB = 480;

async function loadBitmap(blob) {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(blob, { imageOrientation: "from-image" });
    } catch (e) { /* repli ci-dessous */ }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image illisible")); };
    img.src = url;
  });
}

function resizeTo(bitmap, max, quality = 0.86) {
  const w = bitmap.width, h = bitmap.height;
  const scale = Math.min(1, max / Math.max(w, h));
  const cw = Math.round(w * scale), ch = Math.round(h * scale);
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, cw, ch);
  return new Promise((resolve) => canvas.toBlob((b) => resolve({ blob: b, width: cw, height: ch }), "image/jpeg", quality));
}

export async function makeThumb(blob) {
  const bmp = await loadBitmap(blob);
  return (await resizeTo(bmp, MAX_THUMB, 0.82)).blob;
}

/** Enregistre une photo choisie par l'utilisatrice et renvoie son identifiant. */
export async function savePhotoFromFile(file) {
  const bmp = await loadBitmap(file);
  const full = await resizeTo(bmp, MAX_FULL);
  const thumb = await resizeTo(bmp, MAX_THUMB, 0.82);
  if (bmp.close) bmp.close();
  const photo = {
    id: uid(), blob: full.blob, thumb: thumb.blob, width: full.width, height: full.height,
    createdAt: Date.now(),
  };
  await db.put("photos", photo);
  return photo.id;
}

export async function deletePhoto(id) {
  if (!id) return;
  forget(id);
  await db.delete("photos", id);
}

/* Cache des URLs d'affichage pour éviter de recréer les objets à chaque écran */
const urlCache = new Map();

function forget(id) {
  for (const key of [id + ":thumb", id + ":full"]) {
    if (urlCache.has(key)) { URL.revokeObjectURL(urlCache.get(key)); urlCache.delete(key); }
  }
}

export async function photoUrl(id, size = "thumb") {
  if (!id) return null;
  const key = id + ":" + size;
  if (urlCache.has(key)) return urlCache.get(key);
  const p = await db.get("photos", id);
  if (!p) return null;
  const url = URL.createObjectURL(size === "thumb" ? p.thumb || p.blob : p.blob);
  urlCache.set(key, url);
  return url;
}

export async function getPhotoBlob(id) {
  const p = id ? await db.get("photos", id) : null;
  return p ? p.blob : null;
}
