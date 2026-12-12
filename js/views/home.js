/** Page d'accueil : logo, grandes vignettes de catégories, bouton d'ajout. */
import { allCategories, activeRecipes, drafts, moveToTrash } from "../store.js";
import { storageEstimate } from "../db.js";
import { esc, plural } from "../util.js";
import { photoUrl } from "../photos.js";
import { icons } from "../ui/icons.js";
import { LOGO_URL, APP_NAME, defaultCategoryImage } from "../config.js";
import { confirmDanger, toast } from "../ui/dom.js";

/** Image d'une vignette : photo choisie > photo de la dernière recette > illustration. */
export async function categoryImage(cat, recipes) {
  if (cat.photoId) {
    const u = await photoUrl(cat.photoId, "full");
    if (u) return { url: u, isPhoto: true };
  }
  const withPhoto = recipes.filter((r) => r.photoId && (cat.id === "sans-categorie"
    ? r.categoryIds.length === 0 : r.categoryIds.includes(cat.id)))
    .sort((a, b) => (b.favorite - a.favorite) || (b.updatedAt - a.updatedAt));
  if (withPhoto.length) {
    const u = await photoUrl(withPhoto[0].photoId, "full");
    if (u) return { url: u, isPhoto: true };
  }
  return { url: defaultCategoryImage(cat.defaultImage), isPhoto: false };
}

export async function renderHome() {
  const view = document.getElementById("view");
  const [cats, recipes, pending] = await Promise.all([allCategories(), activeRecipes(), drafts()]);
  const uncategorized = recipes.filter((r) => r.categoryIds.length === 0);
  const tiles = [...cats];
  if (uncategorized.length) tiles.push({ id: "sans-categorie", name: "Sans catégorie", defaultImage: null });

  const images = await Promise.all(tiles.map((c) => categoryImage(c, recipes)));
  const counts = tiles.map((c) => c.id === "sans-categorie" ? uncategorized.length
    : recipes.filter((r) => r.categoryIds.includes(c.id)).length);
  const noPhoto = recipes.filter((r) => !r.photoId).length;

  view.innerHTML = `
  <div class="home">
    <header class="home-head">
      <img class="logo" src="${esc(LOGO_URL)}" alt="${esc(APP_NAME)}">
      <a class="icon-btn head-action" href="#/categories" aria-label="Gérer mes catégories" title="Gérer mes catégories">${icons.settings}</a>
    </header>

    ${pending.length ? `<div class="notice draft-notice">
      <p>Une recette est en cours d'écriture : <strong>« ${esc(pending[0].title || "Sans titre")} »</strong></p>
      <div class="notice-actions">
        <button type="button" class="btn small ghost" data-abandon="${esc(pending[0].id)}">Abandonner</button>
        <a class="btn small primary" href="#/recette/${esc(pending[0].id)}/modifier">Reprendre</a>
      </div></div>` : ""}

    <ul class="category-tiles">
      ${tiles.map((c, i) => `
        <li>
          <a class="cat-tile ${images[i].isPhoto ? "is-photo" : "is-illustration"}" href="#/categorie/${esc(c.id)}">
            <img src="${esc(images[i].url)}" alt="" loading="${i < 3 ? "eager" : "lazy"}">
            <span class="cat-label"><span class="cat-name">${esc(c.name)}</span>
            <span class="cat-count">${counts[i] ? plural(counts[i], "recette", "recettes") : "Aucune recette"}</span></span>
          </a>
        </li>`).join("")}
    </ul>
    ${tiles.length === 0 ? `<div class="empty"><p>Aucune catégorie pour l'instant.</p><a class="btn primary" href="#/categories">Créer une catégorie</a></div>` : ""}

    <footer class="home-foot">
      <img src="assets/illustrations/separateur.svg" alt="" aria-hidden="true" class="foot-ornament">
      <p>${plural(recipes.length, "recette", "recettes")} dans le carnet${noPhoto ? ` · ${plural(noPhoto, "recette", "recettes")} sans photo` : ""}</p>
      <p class="storage-info" hidden></p>
    </footer>
  </div>
  <a class="fab" href="#/nouvelle">${icons.plus}<span>Ajouter une recette</span></a>`;

  view.querySelector("[data-abandon]")?.addEventListener("click", async (e) => {
    const id = e.currentTarget.dataset.abandon;
    const ok = await confirmDanger("Abandonner cette recette ?",
      "Elle sera placée dans la corbeille pendant 30 jours. Vous pourrez la restaurer.", "Mettre à la corbeille");
    if (!ok) return;
    await moveToTrash(id);
    toast("Recette placée dans la corbeille");
    renderHome();
  });

  // Information discrète si l'espace de stockage devient juste.
  const est = await storageEstimate();
  if (est && est.quota && est.usage / est.quota > 0.85) {
    const el = view.querySelector(".storage-info");
    el.hidden = false;
    el.textContent = "L'espace de stockage du téléphone devient limité. Pensez à libérer un peu de place.";
  }
}

