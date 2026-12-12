/** Fiche détaillée d'une recette (ambiance ancien carnet). */
import { getRecipe, allCategories, toggleFavorite, moveToTrash, restoreFromTrash } from "../store.js";
import { esc } from "../util.js";
import { icons, forkIcon } from "../ui/icons.js";
import { carnetSheet, hydratePhotos } from "../ui/components.js";
import { openPanel, confirmDanger, toast } from "../ui/dom.js";
import { navigate, goBack } from "../router.js";
import { exportRecipePdf } from "../pdf/export.js";

export async function renderRecipe(id) {
  const view = document.getElementById("view");
  const r = await getRecipe(id);
  if (!r) {
    view.innerHTML = `<div class="empty"><p>Cette recette est introuvable.</p><a class="btn primary" href="#/">Retour à l'accueil</a></div>`;
    return;
  }
  if (r.isDraft && !r.deletedAt) { navigate(`#/recette/${id}/modifier`, { replace: true }); return; }
  const cats = await allCategories();

  view.innerHTML = `
    <div class="recipe-page">
      <header class="recipe-head">
        <button type="button" class="round-btn" data-back aria-label="Retour">${icons.back}</button>
        <div class="app-label">Les petits plats de Mamie</div>
        ${r.deletedAt ? "" : `<button type="button" class="round-btn light fav-btn" data-fav aria-pressed="${r.favorite}"
          aria-label="${r.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}">${forkIcon(r.favorite)}</button>
        <button type="button" class="icon-btn more-btn" data-more aria-label="Plus d'actions">${icons.more}</button>`}
      </header>
      ${r.deletedAt ? `<div class="notice"><p>Cette recette est dans la corbeille.</p>
        <div class="notice-actions"><button type="button" class="btn small primary" data-restore>Restaurer</button></div></div>` : ""}
      ${carnetSheet(r, cats)}
    </div>
    ${r.deletedAt ? "" : `<div class="action-bar">
      <a class="btn ghost" href="#/recette/${esc(r.id)}/modifier">${icons.edit}<span>Modifier</span></a>
      <button type="button" class="btn primary" data-pdf>${icons.pdf}<span>Exporter en PDF</span></button>
    </div>`}`;
  hydratePhotos(view);

  view.querySelector("[data-back]").onclick = () => goBack("#/");
  view.querySelector("[data-restore]")?.addEventListener("click", async () => {
    await restoreFromTrash(r.id);
    toast("Recette restaurée");
    renderRecipe(r.id);
  });
  const fav = view.querySelector("[data-fav]");
  fav?.addEventListener("click", async () => {
    const on = await toggleFavorite(r.id);
    fav.innerHTML = forkIcon(on);
    fav.setAttribute("aria-pressed", on);
    fav.setAttribute("aria-label", on ? "Retirer des favoris" : "Ajouter aux favoris");
    toast(on ? "Ajoutée aux favoris" : "Retirée des favoris");
  });
  view.querySelector("[data-pdf]")?.addEventListener("click", () => exportRecipePdf(r.id));
  view.querySelector("[data-more]")?.addEventListener("click", () => {
    const p = openPanel(`
      <h2 class="panel-title">${esc(r.title || "Recette")}</h2>
      <div class="sheet-menu">
        <a class="menu-item" href="#/recette/${esc(r.id)}/modifier">${icons.edit}<span>Modifier la recette</span></a>
        <button type="button" class="menu-item" data-a="pdf">${icons.pdf}<span>Exporter en PDF</span></button>
        <button type="button" class="menu-item danger-text" data-a="trash">${icons.trash}<span>Supprimer la recette</span></button>
      </div>`, { label: "Actions" });
    p.el.querySelector('[data-a="pdf"]').onclick = async () => { await p.close(); exportRecipePdf(r.id); };
    p.el.querySelector(".menu-item[href]").onclick = (e) => { e.preventDefault(); navigate(`#/recette/${r.id}/modifier`); };
    p.el.querySelector('[data-a="trash"]').onclick = async () => {
      await p.close();
      const ok = await confirmDanger("Supprimer cette recette ?",
        "Elle sera placée dans la corbeille pendant 30 jours. Vous pourrez la restaurer à tout moment.",
        "Mettre à la corbeille");
      if (!ok) return;
      await moveToTrash(r.id);
      toast("Recette placée dans la corbeille", {
        action: "Annuler", onAction: async () => { await restoreFromTrash(r.id); navigate(`#/recette/${r.id}`); },
      });
      goBack("#/");
    };
  });
}
