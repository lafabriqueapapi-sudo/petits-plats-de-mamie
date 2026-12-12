/** Recettes favorites (fourchette rouge). */
import { activeRecipes } from "../store.js";
import { forkIcon } from "../ui/icons.js";
import { renderRecipeList } from "./recipe-list.js";

const EMPTY = `<div class="empty">
  <div class="empty-fork">${forkIcon(false)}</div>
  <p>Aucune recette favorite pour l'instant.</p>
  <p class="muted">Touchez la petite fourchette d'une recette : elle devient rouge et la recette apparaît ici.</p></div>`;

export async function renderFavorites() {
  const view = document.getElementById("view");
  let favs = (await activeRecipes()).filter((r) => r.favorite);
  view.innerHTML = `
    <header class="page-head"><h1 class="page-title">Mes favoris</h1></header>
    <div class="page-body" id="list-host"></div>`;
  const list = await renderRecipeList(view.querySelector("#list-host"), favs, {
    empty: EMPTY,
    onFavChange(r, on) {
      if (!on) {
        // Laisse le temps de voir la fourchette changer, puis retire la recette.
        setTimeout(() => { favs = favs.filter((x) => x.id !== r.id); list.setRecipes(favs); }, 350);
      }
    },
  });
}
