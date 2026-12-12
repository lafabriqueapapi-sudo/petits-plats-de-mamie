/** Recettes d'une catégorie. */
import { getCategory, recipesInCategory } from "../store.js";
import { esc } from "../util.js";
import { icons } from "../ui/icons.js";
import { renderRecipeList } from "./recipe-list.js";

export async function renderCategory(id) {
  const view = document.getElementById("view");
  const cat = id === "sans-categorie" ? { id, name: "Sans catégorie" } : await getCategory(id);
  if (!cat) { location.replace("#/"); return; }
  const recipes = await recipesInCategory(id);

  view.innerHTML = `
    <header class="page-head">
      <a class="icon-btn" href="#/" aria-label="Retour à l'accueil">${icons.back}</a>
      <h1 class="page-title">${esc(cat.name)}</h1>
      <span class="head-spacer"></span>
    </header>
    <div class="page-body" id="list-host"></div>
    <a class="fab" href="#/nouvelle${id !== "sans-categorie" ? "?categorie=" + encodeURIComponent(id) : ""}">${icons.plus}<span>Ajouter une recette</span></a>`;

  await renderRecipeList(view.querySelector("#list-host"), recipes, {
    empty: `<div class="empty">
      <img src="assets/illustrations/fouet.svg" alt="" aria-hidden="true" class="empty-illu">
      <p>Aucune recette dans « ${esc(cat.name)} » pour l'instant.</p>
      <p class="muted">Touchez « Ajouter une recette » pour commencer.</p></div>`,
  });
}
