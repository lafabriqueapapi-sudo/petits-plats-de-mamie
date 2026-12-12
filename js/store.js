/**
 * Règles métier : recettes, catégories, favoris, corbeille, réglages.
 * Les écrans passent toujours par ce module, jamais directement par db.js.
 *
 * Modèle d'une recette :
 * {
 *   id, title,
 *   ingredients: [{ id, text }],     // ordre = ordre d'affichage
 *   steps:       [{ id, text }],     // numérotées automatiquement à l'affichage
 *   notes,                           // « Mes notes »
 *   categoryIds: [id, ...],          // une recette peut avoir plusieurs catégories
 *   photoId: id | null,              // une seule photo : le plat terminé
 *   favorite: bool,
 *   isDraft: bool,                   // création en cours (pas encore « Terminer »)
 *   isExample: bool,                 // recette de démonstration
 *   createdAt, updatedAt, deletedAt  // deletedAt ≠ null => dans la corbeille
 * }
 */
import { db } from "./db.js";
import { uid, DAY, compareFr, normalize } from "./util.js";
import { deletePhoto } from "./photos.js";

export const TRASH_DAYS = 30;

/* ------------------------------- Recettes -------------------------------- */

export function newRecipe(partial = {}) {
  const now = Date.now();
  return {
    id: uid(), title: "", ingredients: [], steps: [], notes: "", categoryIds: [], photoId: null,
    favorite: false, isDraft: true, isExample: false, createdAt: now, updatedAt: now, deletedAt: null,
    ...partial,
  };
}

export async function allRecipes() {
  return db.getAll("recipes");
}

/** Recettes visibles (ni brouillon, ni corbeille). */
export async function activeRecipes() {
  return (await allRecipes()).filter((r) => !r.deletedAt && !r.isDraft);
}

export async function getRecipe(id) {
  return db.get("recipes", id);
}

export async function saveRecipe(recipe, { touch = true } = {}) {
  if (touch) recipe.updatedAt = Date.now();
  await db.put("recipes", recipe);
  return recipe;
}

export async function toggleFavorite(id) {
  const r = await getRecipe(id);
  if (!r) return null;
  r.favorite = !r.favorite;
  await saveRecipe(r, { touch: false });
  return r.favorite;
}

export async function moveToTrash(id) {
  const r = await getRecipe(id);
  if (!r) return;
  r.deletedAt = Date.now();
  await saveRecipe(r, { touch: false });
}

export async function restoreFromTrash(id) {
  const r = await getRecipe(id);
  if (!r) return;
  r.deletedAt = null;
  r.isDraft = false;
  // Catégories supprimées entre-temps : on les retire proprement.
  const cats = new Set((await allCategories()).map((c) => c.id));
  r.categoryIds = r.categoryIds.filter((c) => cats.has(c));
  await saveRecipe(r, { touch: false });
}

/** Suppression définitive (appelée uniquement après confirmation explicite). */
export async function deleteForever(id) {
  const r = await getRecipe(id);
  if (!r) return;
  if (r.photoId) await deletePhoto(r.photoId);
  await db.delete("recipes", id);
}

export async function trashedRecipes() {
  return (await allRecipes()).filter((r) => r.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt);
}

export function daysLeftInTrash(r) {
  return Math.ceil((r.deletedAt + TRASH_DAYS * DAY - Date.now()) / DAY);
}

export async function drafts() {
  return (await allRecipes()).filter((r) => r.isDraft && !r.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function recipeIsEmpty(r) {
  return !r.title.trim() && !r.notes.trim() && !r.photoId &&
    !r.ingredients.some((i) => i.text.trim()) && !r.steps.some((s) => s.text.trim());
}

/* ------------------------------ Catégories ------------------------------- */

export async function allCategories() {
  return (await db.getAll("categories")).sort((a, b) => a.order - b.order);
}

export async function getCategory(id) {
  return db.get("categories", id);
}

export async function createCategory(name) {
  const cats = await allCategories();
  const cat = {
    id: uid(), name: name.trim(), order: cats.length ? cats[cats.length - 1].order + 1 : 0,
    photoId: null, defaultImage: null, createdAt: Date.now(), updatedAt: Date.now(),
  };
  await db.put("categories", cat);
  return cat;
}

export async function saveCategory(cat) {
  cat.updatedAt = Date.now();
  await db.put("categories", cat);
}

export async function reorderCategories(ids) {
  const cats = await allCategories();
  const byId = new Map(cats.map((c) => [c.id, c]));
  const updated = ids.map((id, i) => ({ ...byId.get(id), order: i })).filter((c) => c.id);
  await db.putMany("categories", updated);
}

/**
 * Supprime une catégorie. Les recettes ne sont JAMAIS supprimées.
 * mode = "keepOthers" : les recettes gardent leurs autres catégories ;
 * mode = "uncategorize" : les recettes concernées deviennent sans catégorie.
 */
export async function deleteCategory(id, mode = "keepOthers") {
  const cat = await getCategory(id);
  const recipes = (await allRecipes()).filter((r) => r.categoryIds.includes(id));
  await db.transaction(["recipes", "categories"], "readwrite", (t) => {
    for (const r of recipes) {
      r.categoryIds = mode === "uncategorize" ? [] : r.categoryIds.filter((c) => c !== id);
      t.objectStore("recipes").put(r);
    }
    t.objectStore("categories").delete(id);
  });
  if (cat && cat.photoId) await deletePhoto(cat.photoId);
}

export async function recipesInCategory(catId) {
  const all = await activeRecipes();
  if (catId === "sans-categorie") return all.filter((r) => r.categoryIds.length === 0);
  return all.filter((r) => r.categoryIds.includes(catId));
}

/* ------------------------------- Réglages -------------------------------- */

export async function getSetting(key, fallback) {
  const s = await db.get("settings", key);
  return s ? s.value : fallback;
}
export async function setSetting(key, value) {
  await db.put("settings", { key, value });
}

/* --------------------------------- Tri ----------------------------------- */

export const SORTS = {
  alpha: { label: "Alphabétique A à Z", fn: (a, b) => compareFr(a.title, b.title) },
  recent: { label: "Du plus récent au plus ancien", fn: (a, b) => b.createdAt - a.createdAt },
  oldest: { label: "Du plus ancien au plus récent", fn: (a, b) => a.createdAt - b.createdAt },
  favorites: {
    label: "Favoris en premier",
    fn: (a, b) => (b.favorite - a.favorite) || compareFr(a.title, b.title),
  },
};

export function sortRecipes(list, sortKey) {
  const s = SORTS[sortKey] || SORTS.alpha;
  return [...list].sort(s.fn);
}

/* ------------------------------- Recherche ------------------------------- */

function stem(word) {
  // Singularise simplement : « courgettes » → « courgette », « poireaux » → « poireau »
  if (word.length > 3 && (word.endsWith("s") || word.endsWith("x"))) return word.slice(0, -1);
  return word;
}
const STOP = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "a", "au", "aux", "et", "en", "un", "une", "avec", "sans", "pour"]);

export function searchTerms(query) {
  return normalize(query).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map(stem);
}

/**
 * Chaque mot recherché doit apparaître dans le titre ou dans les ingrédients.
 * Renvoie les recettes trouvées (le tri est appliqué ensuite).
 */
export function searchRecipes(recipes, query) {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  return recipes.filter((r) => {
    const hay = normalize(r.title + " \n " + r.ingredients.map((i) => i.text).join(" \n "));
    return terms.every((t) => hay.includes(t));
  });
}
