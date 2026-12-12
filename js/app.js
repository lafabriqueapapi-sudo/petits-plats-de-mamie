/**
 * Démarrage de l'application : stockage, données de départ, navigation,
 * fonctionnement hors connexion.
 */
import { requestPersistence } from "./db.js";
import { seedIfNeeded } from "./seed.js";
import { route, startRouter, replaceHashSilently } from "./router.js";
import { renderHome } from "./views/home.js";
import { renderCategory } from "./views/category.js";
import { renderRecipe } from "./views/recipe.js";
import { renderEditor } from "./views/editor.js";
import { renderSearch } from "./views/search.js";
import { renderFavorites } from "./views/favorites.js";
import { renderTrash } from "./views/trash.js";
import { renderCategories } from "./views/categories.js";
import { toast } from "./ui/dom.js";

route(/^#\/?$/, renderHome);
route(/^#\/categorie\/([^/?]+)$/, renderCategory);
route(/^#\/nouvelle(?:\?(.*))?$/, (q) => renderEditor(null, q || ""));
route(/^#\/recette\/([^/?]+)\/modifier$/, (id) => renderEditor(id));
route(/^#\/recette\/([^/?]+)$/, renderRecipe);
route(/^#\/recherche$/, renderSearch);
route(/^#\/favoris$/, renderFavorites);
route(/^#\/corbeille$/, renderTrash);
route(/^#\/categories$/, renderCategories);

/* Barre de navigation : met en valeur l'onglet actif. */
document.addEventListener("routechange", (e) => {
  const h = e.detail.hash;
  const tab = h.startsWith("#/recherche") ? "recherche" : h.startsWith("#/favoris") ? "favoris"
    : h.startsWith("#/corbeille") ? "corbeille" : "accueil";
  document.querySelectorAll(".bottom-nav a").forEach((a) => {
    const on = a.dataset.tab === tab;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
});

async function start() {
  // L'accueil s'affiche toujours à l'ouverture de l'application.
  if (!sessionStorage.getItem("started")) {
    sessionStorage.setItem("started", "1");
    if (location.hash && location.hash !== "#/") replaceHashSilently("#/");
  }
  try {
    await seedIfNeeded();
  } catch (e) {
    console.error(e);
    document.getElementById("view").innerHTML = `<div class="empty"><p>Le carnet n'a pas pu s'ouvrir : le stockage du navigateur semble indisponible
      (navigation privée ?). Ouvrez l'application normalement dans Chrome.</p></div>`;
    return;
  }
  startRouter();
  requestPersistence();
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    const hadController = !!navigator.serviceWorker.controller; // faux lors de la toute première installation
    navigator.serviceWorker.register("sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w && w.addEventListener("statechange", () => {
          if (w.state === "activated" && hadController) {
            toast("Une nouvelle version du carnet est prête", { action: "Mettre à jour", onAction: () => location.reload() });
          }
        });
      });
    }).catch((e) => console.warn("Service worker non enregistré", e));
  });
}

start();
