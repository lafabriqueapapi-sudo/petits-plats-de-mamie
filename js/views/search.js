/** Recherche par nom de recette et par ingrédients (plusieurs mots possibles). */
import { activeRecipes, searchRecipes, getSetting, setSetting } from "../store.js";
import { esc, debounce } from "../util.js";
import { icons } from "../ui/icons.js";
import { renderRecipeList } from "./recipe-list.js";

export async function renderSearch() {
  const view = document.getElementById("view");
  const recipes = await activeRecipes();
  const last = await getSetting("lastSearch", "");

  view.innerHTML = `
    <header class="page-head search-head">
      <h1 class="page-title">Recherche</h1>
    </header>
    <div class="search-box">
      ${icons.search}
      <input type="search" class="input search-input" placeholder="Une recette, un ingrédient…"
        value="${esc(last)}" autocomplete="off" enterkeyhint="search" aria-label="Rechercher une recette ou un ingrédient">
      <button type="button" class="icon-btn clear-btn" aria-label="Effacer la recherche" ${last ? "" : "hidden"}>${icons.close}</button>
    </div>
    <p class="search-hint muted">Exemples : « tarte aux pommes », « courgettes », « poulet crème champignons »</p>
    <div class="page-body" id="list-host"></div>`;

  const input = view.querySelector(".search-input");
  const clear = view.querySelector(".clear-btn");
  const host = view.querySelector("#list-host");
  const hint = view.querySelector(".search-hint");
  const list = await renderRecipeList(host, [], { empty: "" });

  const run = () => {
    const q = input.value;
    clear.hidden = !q;
    hint.hidden = !!q.trim();
    setSetting("lastSearch", q);
    if (!q.trim()) { host.innerHTML = ""; list.setRecipes([]); host.innerHTML = ""; return; }
    const found = searchRecipes(recipes, q);
    host.dataset.empty = found.length ? "" : "1";
    list.setRecipes(found);
    if (!found.length) {
      host.innerHTML = `<div class="empty"><p>Aucune recette ne correspond à « ${esc(q.trim())} ».</p>
        <p class="muted">Essayez avec moins de mots ou un autre ingrédient.</p></div>`;
    }
  };
  const runSoon = debounce(run, 120);
  input.addEventListener("input", runSoon);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { runSoon.flush(); input.blur(); } });
  clear.addEventListener("click", () => { input.value = ""; run(); input.focus(); });
  run();
  if (!last) setTimeout(() => input.focus(), 50);
}
