/**
 * Affichage d'une liste de recettes avec tri et bascule grille/liste.
 * Utilisé par : catégorie, recherche, favoris.
 */
import { getSetting, setSetting, sortRecipes, toggleFavorite } from "../store.js";
import { recipeCards, listToolbar, hydratePhotos } from "../ui/components.js";
import { forkIcon } from "../ui/icons.js";
import { toast } from "../ui/dom.js";
import { navigate } from "../router.js";

export async function listPrefs() {
  return {
    mode: await getSetting("viewMode", "grid"),
    sort: await getSetting("sortKey", "alpha"),
  };
}

/**
 * Affiche les recettes dans `host`. options.onFavChange(recette, actif) permet
 * par exemple à l'écran Favoris de retirer la carte.
 */
export async function renderRecipeList(host, recipes, { empty = "", onFavChange } = {}) {
  const prefs = await listPrefs();

  const draw = () => {
    const sorted = sortRecipes(recipes, prefs.sort);
    host.innerHTML = recipes.length
      ? listToolbar({ count: recipes.length, sort: prefs.sort, mode: prefs.mode }) + recipeCards(sorted, prefs.mode)
      : empty;
    hydratePhotos(host);
  };
  draw();

  host.onchange = async (e) => {
    if (e.target.matches("[data-sort]")) {
      prefs.sort = e.target.value;
      await setSetting("sortKey", prefs.sort);
      draw();
    }
  };
  host.onclick = async (e) => {
    const fav = e.target.closest("[data-fav]");
    if (fav) {
      e.stopPropagation();
      const id = fav.dataset.fav;
      const on = await toggleFavorite(id);
      const r = recipes.find((x) => x.id === id);
      if (r) r.favorite = on;
      fav.innerHTML = forkIcon(on);
      fav.setAttribute("aria-pressed", on);
      fav.setAttribute("aria-label", on ? "Retirer des favoris" : "Ajouter aux favoris");
      toast(on ? "Ajoutée aux favoris" : "Retirée des favoris");
      if (onFavChange) onFavChange(r, on, draw);
      else if (prefs.sort === "favorites") draw();
      return;
    }
    const mode = e.target.closest("[data-mode]");
    if (mode) {
      prefs.mode = mode.dataset.mode;
      await setSetting("viewMode", prefs.mode);
      draw();
      return;
    }
    const open = e.target.closest("[data-open]");
    if (open) navigate(`#/recette/${open.dataset.open}`);
  };
  return { redraw: draw, setRecipes(list) { recipes = list; draw(); } };
}
