/**
 * Corbeille : les recettes supprimées y restent 30 jours.
 * Rien n'est jamais effacé sans confirmation explicite de l'utilisatrice :
 * passé 30 jours, la recette est signalée et peut être supprimée définitivement.
 */
import { trashedRecipes, restoreFromTrash, deleteForever, daysLeftInTrash, TRASH_DAYS } from "../store.js";
import { esc, plural } from "../util.js";
import { icons } from "../ui/icons.js";
import { confirmDanger, toast } from "../ui/dom.js";
import { noPhoto, hydratePhotos } from "../ui/components.js";

export async function renderTrash() {
  const view = document.getElementById("view");
  const items = await trashedRecipes();
  const expired = items.filter((r) => daysLeftInTrash(r) <= 0);

  view.innerHTML = `
    <header class="page-head"><h1 class="page-title">Corbeille</h1></header>
    <div class="page-body">
      <p class="muted trash-intro">Les recettes supprimées restent ici ${TRASH_DAYS} jours. Vous pouvez les restaurer à tout moment.</p>
      ${expired.length ? `<div class="notice">
        <p>${plural(expired.length, "recette est", "recettes sont")} dans la corbeille depuis plus de ${TRASH_DAYS} jours.</p>
        <div class="notice-actions"><button type="button" class="btn small danger" data-purge>Supprimer définitivement</button></div>
      </div>` : ""}
      ${items.length ? `<ul class="trash-list">${items.map((r) => {
        const left = daysLeftInTrash(r);
        return `<li class="trash-row" data-id="${esc(r.id)}">
          <div class="thumb">${r.photoId ? `<img class="photo" data-photo="${esc(r.photoId)}" alt="">` : noPhoto("small")}</div>
          <div class="trash-info">
            <p class="row-title">${esc(r.title || "Sans titre")}</p>
            <p class="muted small">${left > 0 ? `Encore ${plural(left, "jour", "jours")} dans la corbeille` : "Délai de 30 jours dépassé"}</p>
            <div class="trash-actions">
              <button type="button" class="btn small primary" data-restore="${esc(r.id)}">${icons.restore}<span>Restaurer</span></button>
              <button type="button" class="btn small ghost danger-text" data-forever="${esc(r.id)}">Supprimer définitivement</button>
            </div>
          </div>
        </li>`;
      }).join("")}</ul>` : `<div class="empty">
        <img src="assets/illustrations/cuillere-bois.svg" alt="" aria-hidden="true" class="empty-illu">
        <p>La corbeille est vide.</p></div>`}
    </div>`;
  hydratePhotos(view);

  view.querySelector(".page-body").onclick = async (e) => {
    const restore = e.target.closest("[data-restore]");
    if (restore) {
      await restoreFromTrash(restore.dataset.restore);
      toast("Recette restaurée dans le carnet");
      return renderTrash();
    }
    const forever = e.target.closest("[data-forever]");
    if (forever) {
      const r = items.find((x) => x.id === forever.dataset.forever);
      const ok = await confirmDanger("Supprimer définitivement ?",
        `« ${r.title || "Sans titre"} » sera effacée pour toujours, avec sa photo. Cette action est irréversible.`,
        "Supprimer définitivement");
      if (!ok) return;
      await deleteForever(r.id);
      toast("Recette supprimée définitivement");
      return renderTrash();
    }
    if (e.target.closest("[data-purge]")) {
      const ok = await confirmDanger("Supprimer définitivement ?",
        `${plural(expired.length, "recette", "recettes")} de plus de ${TRASH_DAYS} jours ${expired.length > 1 ? "seront effacées" : "sera effacée"} pour toujours : ${expired.map((r) => "« " + (r.title || "Sans titre") + " »").join(", ")}. Cette action est irréversible.`,
        "Supprimer définitivement");
      if (!ok) return;
      for (const r of expired) await deleteForever(r.id);
      toast("Corbeille nettoyée");
      return renderTrash();
    }
  };
}
