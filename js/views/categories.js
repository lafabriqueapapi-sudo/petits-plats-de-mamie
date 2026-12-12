/**
 * Gestion des catégories : créer, renommer, changer la photo, supprimer,
 * réorganiser par glisser-déposer (poignée ⠿).
 * La suppression d'une catégorie ne supprime JAMAIS de recette.
 */
import {
  allCategories, createCategory, saveCategory, deleteCategory, reorderCategories, activeRecipes,
} from "../store.js";
import { esc, plural } from "../util.js";
import { icons } from "../ui/icons.js";
import { openPanel, promptText, ask, toast } from "../ui/dom.js";
import { makeSortable } from "../ui/sortable.js";
import { savePhotoFromFile, deletePhoto } from "../photos.js";
import { categoryImage } from "./home.js";
import { goBack } from "../router.js";

export async function renderCategories() {
  const view = document.getElementById("view");
  const [cats, recipes] = await Promise.all([allCategories(), activeRecipes()]);
  const imgs = await Promise.all(cats.map((c) => categoryImage(c, recipes)));
  const count = (c) => recipes.filter((r) => r.categoryIds.includes(c.id)).length;

  view.innerHTML = `
    <header class="page-head">
      <button type="button" class="icon-btn" data-back aria-label="Retour">${icons.back}</button>
      <h1 class="page-title">Mes catégories</h1>
      <span class="head-spacer"></span>
    </header>
    <div class="page-body">
      <p class="muted">Touchez une catégorie pour la renommer, changer sa photo ou la supprimer.
        Pour changer l'ordre, faites glisser la poignée <span class="inline-ico">${icons.grip}</span>.</p>
      <ul class="cat-admin">
        ${cats.map((c, i) => `<li class="cat-row" data-id="${esc(c.id)}">
          <button type="button" class="grip" aria-label="Déplacer ${esc(c.name)}">${icons.grip}</button>
          <button type="button" class="cat-row-main" data-edit="${esc(c.id)}">
            <img src="${esc(imgs[i].url)}" alt="">
            <span><strong>${esc(c.name)}</strong><small>${plural(count(c), "recette", "recettes")}</small></span>
          </button>
        </li>`).join("")}
      </ul>
      <button type="button" class="btn primary wide" data-create>${icons.plus}<span>Créer une catégorie</span></button>
    </div>
    <input type="file" accept="image/*" class="cat-photo-input" hidden>`;

  view.querySelector("[data-back]").onclick = () => goBack("#/");

  makeSortable(view.querySelector(".cat-admin"), {
    item: ".cat-row", handle: ".grip",
    onEnd: async (ids) => { await reorderCategories(ids); toast("Nouvel ordre enregistré"); },
  });

  view.querySelector("[data-create]").onclick = async () => {
    const name = await promptText({ title: "Nouvelle catégorie", label: "Nom de la catégorie", okLabel: "Créer" });
    if (!name) return;
    await createCategory(name);
    toast(`Catégorie « ${name} » créée`);
    renderCategories();
  };

  const photoInput = view.querySelector(".cat-photo-input");
  let photoTarget = null;
  photoInput.onchange = async () => {
    const file = photoInput.files[0];
    photoInput.value = "";
    if (!file || !photoTarget) return;
    const c = photoTarget;
    const old = c.photoId;
    c.photoId = await savePhotoFromFile(file);
    await saveCategory(c);
    if (old) await deletePhoto(old);
    toast("Photo de la catégorie mise à jour");
    renderCategories();
  };

  view.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => {
    const c = cats.find((x) => x.id === b.dataset.edit);
    const n = count(c);
    const p = openPanel(`
      <h2 class="panel-title">${esc(c.name)}</h2>
      <div class="sheet-menu">
        <button type="button" class="menu-item" data-a="rename">${icons.edit}<span>Renommer</span></button>
        <button type="button" class="menu-item" data-a="photo">${icons.camera}<span>Choisir une photo</span></button>
        ${c.photoId ? `<button type="button" class="menu-item" data-a="nophoto">${icons.close}<span>Retirer la photo choisie</span></button>` : ""}
        <button type="button" class="menu-item danger-text" data-a="delete">${icons.trash}<span>Supprimer la catégorie</span></button>
      </div>`, { label: c.name });

    p.el.querySelector('[data-a="rename"]').onclick = async () => {
      await p.close();
      const name = await promptText({ title: "Renommer la catégorie", label: "Nouveau nom", value: c.name, okLabel: "Renommer" });
      if (!name) return;
      c.name = name;
      await saveCategory(c);
      toast("Catégorie renommée");
      renderCategories();
    };
    p.el.querySelector('[data-a="photo"]').onclick = async () => {
      // Le sélecteur de fichier doit s'ouvrir pendant le geste de l'utilisatrice.
      photoTarget = c;
      photoInput.click();
      p.close();
    };
    p.el.querySelector('[data-a="nophoto"]')?.addEventListener("click", async () => {
      await p.close();
      const old = c.photoId;
      c.photoId = null;
      await saveCategory(c);
      await deletePhoto(old);
      renderCategories();
    });
    p.el.querySelector('[data-a="delete"]').onclick = async () => {
      await p.close();
      const choice = await ask({
        title: `Supprimer « ${c.name} » ?`,
        message: n
          ? `${plural(n, "recette est rangée", "recettes sont rangées")} dans cette catégorie. Aucune recette ne sera supprimée. Que faire de ces recettes ?`
          : "Cette catégorie ne contient aucune recette.",
        html: n ? `<div class="radio-group">
            <label class="radio"><input type="radio" name="mode" value="keepOthers" checked>
              <span><strong>Les conserver dans leurs autres catégories</strong>
              <small>Elles disparaissent seulement de « ${esc(c.name)} ». Celles qui n'ont pas d'autre catégorie iront dans « Sans catégorie ».</small></span></label>
            <label class="radio"><input type="radio" name="mode" value="uncategorize">
              <span><strong>Les laisser sans catégorie</strong>
              <small>Elles sont retirées de toutes leurs catégories et rangées dans « Sans catégorie ».</small></span></label>
          </div>` : "",
        choices: [
          { value: null, label: "Annuler", style: "ghost" },
          { value: (el) => (el.querySelector('input[name="mode"]:checked') || {}).value || "keepOthers", label: "Supprimer la catégorie", style: "danger" },
        ],
      });
      if (!choice) return;
      await deleteCategory(c.id, choice);
      toast(`Catégorie « ${c.name} » supprimée. Les recettes sont conservées.`);
      renderCategories();
    };
  }));
}
