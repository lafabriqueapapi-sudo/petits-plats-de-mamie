/**
 * Composants d'affichage réutilisés par plusieurs écrans :
 * cartes de recettes (grille / liste), fiche « carnet », emplacement sans photo.
 */
import { esc } from "../util.js";
import { forkIcon, icons } from "./icons.js";
import { NO_PHOTO_MESSAGE } from "../config.js";
import { photoUrl } from "../photos.js";
import { SORTS } from "../store.js";

export function noPhoto(size = "") {
  return `<div class="no-photo ${size}"><img src="assets/illustrations/appareil-photo.svg" alt="" aria-hidden="true">
    <span>${esc(NO_PHOTO_MESSAGE)}</span></div>`;
}

/** Charge les photos après l'affichage (sans bloquer l'écran). */
export async function hydratePhotos(root) {
  const imgs = [...root.querySelectorAll("img[data-photo]")];
  await Promise.all(imgs.map(async (img) => {
    const url = await photoUrl(img.dataset.photo, img.dataset.size || "thumb");
    if (url) img.src = url;
  }));
}

function photoSlot(r, size) {
  return r.photoId
    ? `<img class="photo" data-photo="${esc(r.photoId)}" alt="" loading="lazy">`
    : noPhoto(size);
}

export function recipeCards(recipes, mode) {
  if (mode === "list") {
    return `<ul class="recipe-list">${recipes.map((r) => `
      <li class="recipe-row" data-open="${esc(r.id)}">
        <div class="thumb">${photoSlot(r, "small")}</div>
        <div class="row-title">${esc(r.title || "Sans titre")}${r.isExample ? ' <span class="badge">Exemple</span>' : ""}</div>
        <button type="button" class="fav-btn" data-fav="${esc(r.id)}" aria-label="${r.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}" aria-pressed="${r.favorite}">${forkIcon(r.favorite)}</button>
      </li>`).join("")}</ul>`;
  }
  return `<ul class="recipe-grid">${recipes.map((r) => `
    <li class="recipe-card" data-open="${esc(r.id)}">
      <div class="card-photo">${photoSlot(r, "")}
        <button type="button" class="fav-btn on-photo" data-fav="${esc(r.id)}" aria-label="${r.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}" aria-pressed="${r.favorite}">${forkIcon(r.favorite)}</button>
      </div>
      <div class="card-title">${esc(r.title || "Sans titre")}${r.isExample ? ' <span class="badge">Exemple</span>' : ""}</div>
    </li>`).join("")}</ul>`;
}

/** Barre d'outils : tri + bascule grille/liste. */
export function listToolbar({ count, sort, mode }) {
  return `<div class="toolbar">
    <span class="count">${count} recette${count > 1 ? "s" : ""}</span>
    <label class="sort-select">${icons.sort}<span class="visually-hidden">Trier</span>
      <select data-sort aria-label="Trier les recettes">
        ${Object.entries(SORTS).map(([k, s]) => `<option value="${k}" ${k === sort ? "selected" : ""}>${esc(s.label)}</option>`).join("")}
      </select>
    </label>
    <button type="button" class="icon-btn mode-btn" data-mode="${mode === "grid" ? "list" : "grid"}"
      aria-label="${mode === "grid" ? "Afficher en liste" : "Afficher en grille"}">${mode === "grid" ? icons.list : icons.grid}</button>
  </div>`;
}

/**
 * La fiche recette façon ancien carnet de famille (consultation et aperçu).
 * Mise en page inspirée de la maquette : titre manuscrit + photo « polaroïd »,
 * étiquettes de section, étapes en pastilles, encadré des notes.
 */
export function carnetSheet(r, categories = []) {
  const catNames = categories.filter((c) => r.categoryIds.includes(c.id)).map((c) => c.name);
  const ingredients = r.ingredients.filter((i) => i.text.trim());
  const steps = r.steps.filter((s) => s.text.trim());
  return `<div class="carnet-lace"><article class="carnet">
    <div class="carnet-top">
      <header class="carnet-head">
        ${catNames.length ? `<p class="carnet-cats">${catNames.map(esc).join(" · ")}</p>` : ""}
        <h1 class="carnet-title">${esc(r.title || "Recette sans titre")}</h1>
        ${r.isExample ? '<p class="carnet-example">Recette d\'exemple</p>' : ""}
        <img class="ornament" src="assets/illustrations/coeur-separateur.svg" alt="" aria-hidden="true">
      </header>
      <figure class="polaroid ${r.photoId ? "" : "is-empty"}">${r.photoId
        ? `<img data-photo="${esc(r.photoId)}" data-size="full" alt="Photo du plat : ${esc(r.title)}">`
        : noPhoto("framed")}</figure>
    </div>

    <div class="carnet-cols">
      <section class="carnet-section col-ingredients">
        <h2 class="carnet-tag"><img src="assets/illustrations/persil.svg" alt="" aria-hidden="true" class="tag-deco left"><span>Ingrédients</span></h2>
        ${ingredients.length
          ? `<ul class="carnet-ingredients">${ingredients.map((i) => `<li>${esc(i.text)}</li>`).join("")}</ul>`
          : '<p class="carnet-empty">Aucun ingrédient pour l\'instant.</p>'}
        <img class="col-illu" src="assets/illustrations/cocotte.svg" alt="" aria-hidden="true">
      </section>
      <section class="carnet-section col-steps">
        <h2 class="carnet-tag"><span>Préparation</span><img src="assets/illustrations/toque.svg" alt="" aria-hidden="true" class="tag-deco right"></h2>
        ${steps.length
          ? `<ol class="carnet-steps">${steps.map((s, n) => `<li><span class="step-num">${n + 1}</span><p>${esc(s.text)}</p></li>`).join("")}</ol>`
          : '<p class="carnet-empty">Aucune étape pour l\'instant.</p>'}
      </section>
    </div>

    ${r.notes.trim() ? `<section class="carnet-notes">
      <h2>Mes notes…</h2>
      <p>${esc(r.notes)}</p>
      <svg class="notes-heart" viewBox="0 0 40 36" aria-hidden="true"><path d="M20 33 C8 25 3 19 3 12 C3 6 8 3 12 3 C16 3 19 6 20 9 C21 6 24 3 28 3 C32 3 37 6 37 12 C37 19 32 25 20 33Z" fill="none" stroke="#6B4A33" stroke-width="2.2"/></svg>
    </section>` : ""}
  </article></div>`;
}
