/**
 * Création et modification d'une recette.
 * Enregistrement automatique pendant la saisie (aucun bouton « Enregistrer »).
 * Une nouvelle recette est conservée comme brouillon tant qu'elle n'a pas de nom :
 * si l'application se ferme, elle est proposée à la reprise sur l'accueil.
 */
import {
  getRecipe, newRecipe, saveRecipe, allCategories, createCategory, recipeIsEmpty, deleteForever,
} from "../store.js";
import { savePhotoFromFile, deletePhoto, photoUrl } from "../photos.js";
import { esc, uid, debounce } from "../util.js";
import { icons } from "../ui/icons.js";
import { openPanel, toast, promptText, confirmDanger } from "../ui/dom.js";
import { carnetSheet, hydratePhotos } from "../ui/components.js";
import { makeSortable } from "../ui/sortable.js";
import { navigate, onLeave, replaceHashSilently, goBack } from "../router.js";

export async function renderEditor(id, query = "") {
  const view = document.getElementById("view");
  const isNew = !id;
  let recipe = id ? await getRecipe(id) : null;
  if (id && !recipe) { navigate("#/", { replace: true }); return; }
  if (!recipe) {
    const params = new URLSearchParams(query);
    const cat = params.get("categorie");
    recipe = newRecipe({ categoryIds: cat ? [cat] : [] });
  }
  let persisted = !isNew;
  let cats = await allCategories();
  const creating = recipe.isDraft;

  document.body.classList.add("editing");

  view.innerHTML = `
  <div class="editor">
    <header class="page-head editor-head">
      <button type="button" class="icon-btn" data-back aria-label="Retour">${icons.back}</button>
      <div class="editor-title">
        <h1 class="page-title small">${creating ? "Nouvelle recette" : "Modifier la recette"}</h1>
        <p class="save-status" aria-live="polite">${persisted ? "Enregistré" : ""}</p>
      </div>
      <span class="head-spacer"></span>
    </header>

    <form class="editor-form" autocomplete="off" onsubmit="return false">
      <label class="field">
        <span class="field-label">Nom de la recette</span>
        <input type="text" class="input title-input" name="title" value="${esc(recipe.title)}"
          placeholder="Par exemple : Gratin dauphinois" maxlength="120" enterkeyhint="next">
      </label>

      <div class="field">
        <span class="field-label">Photo du plat terminé <em>(facultative)</em></span>
        <div class="photo-zone"></div>
        <input type="file" accept="image/*" class="photo-input" hidden>
      </div>

      <div class="field">
        <span class="field-label">Catégories</span>
        <div class="chips"></div>
      </div>

      <div class="field">
        <span class="field-label">Ingrédients</span>
        <ul class="edit-list ingredients"></ul>
        <button type="button" class="btn add-row" data-add="ingredient">${icons.plus}<span>Ajouter un ingrédient</span></button>
      </div>

      <div class="field">
        <span class="field-label">Préparation</span>
        <ol class="edit-list steps"></ol>
        <button type="button" class="btn add-row" data-add="step">${icons.plus}<span>Ajouter une étape</span></button>
      </div>

      <label class="field">
        <span class="field-label">Mes notes</span>
        <textarea class="input notes-input" name="notes" rows="4"
          placeholder="Astuces, petits secrets, variantes, conseils…">${esc(recipe.notes)}</textarea>
      </label>
    </form>

    <div class="action-bar editor-bar">
      <button type="button" class="btn ghost" data-preview>${icons.eye}<span>Aperçu</span></button>
      <button type="button" class="btn primary" data-done>${icons.check}<span>${creating ? "Terminer" : "Terminé"}</span></button>
    </div>
  </div>`;

  const root = view.querySelector(".editor"); // les écouteurs sont attachés ici (recréé à chaque affichage)
  const $ = (s) => view.querySelector(s);
  const status = $(".save-status");
  const ingList = $(".ingredients");
  const stepList = $(".steps");

  /* ------------------------------ Lignes ------------------------------ */
  const ingRow = (it) => `<li class="edit-row" data-id="${esc(it.id)}">
      <button type="button" class="grip" aria-label="Déplacer">${icons.grip}</button>
      <input type="text" class="input" value="${esc(it.text)}" placeholder="Ex. : 200 g de farine" enterkeyhint="next">
      <button type="button" class="icon-btn remove" aria-label="Supprimer l'ingrédient">${icons.close}</button>
    </li>`;
  const stepRow = (it) => `<li class="edit-row step" data-id="${esc(it.id)}">
      <button type="button" class="grip" aria-label="Déplacer">${icons.grip}</button>
      <span class="step-num"></span>
      <textarea class="input" rows="2" placeholder="Décrivez cette étape…">${esc(it.text)}</textarea>
      <button type="button" class="icon-btn remove" aria-label="Supprimer l'étape">${icons.close}</button>
    </li>`;

  const renumber = () => [...stepList.querySelectorAll(".edit-row")].forEach((li, i) => { li.querySelector(".step-num").textContent = i + 1; });
  const autoGrow = (ta) => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 2 + "px"; };

  ingList.innerHTML = (recipe.ingredients.length ? recipe.ingredients : [{ id: uid(), text: "" }]).map(ingRow).join("");
  stepList.innerHTML = (recipe.steps.length ? recipe.steps : [{ id: uid(), text: "" }]).map(stepRow).join("");
  renumber();
  requestAnimationFrame(() => view.querySelectorAll("textarea").forEach(autoGrow));

  function addRow(kind, afterEl = null, text = "", focus = true) {
    const list = kind === "step" ? stepList : ingList;
    const tpl = document.createElement("template");
    tpl.innerHTML = (kind === "step" ? stepRow : ingRow)({ id: uid(), text }).trim();
    const li = tpl.content.firstElementChild;
    if (afterEl) afterEl.after(li); else list.appendChild(li);
    if (kind === "step") { renumber(); autoGrow(li.querySelector("textarea")); }
    if (focus) li.querySelector(".input").focus();
    return li;
  }

  makeSortable(ingList, { item: ".edit-row", handle: ".grip", onEnd: () => changed() });
  makeSortable(stepList, { item: ".edit-row", handle: ".grip", onEnd: () => { renumber(); changed(); } });

  /* ------------------------------ Catégories ------------------------------ */
  const drawChips = () => {
    $(".chips").innerHTML = cats.map((c) => `<button type="button" class="chip" data-cat="${esc(c.id)}"
        aria-pressed="${recipe.categoryIds.includes(c.id)}">${recipe.categoryIds.includes(c.id) ? icons.check : ""}${esc(c.name)}</button>`).join("")
      + `<button type="button" class="chip add" data-newcat>${icons.plus}Nouvelle catégorie</button>`;
  };
  drawChips();

  /* -------------------------------- Photo -------------------------------- */
  const drawPhoto = async () => {
    const zone = $(".photo-zone");
    if (recipe.photoId) {
      const url = await photoUrl(recipe.photoId, "full");
      zone.innerHTML = `<figure class="photo-frame editor-photo"><img src="${esc(url || "")}" alt="Photo du plat"></figure>
        <div class="photo-actions">
          <button type="button" class="btn small ghost" data-photo="replace">${icons.camera}<span>Remplacer</span></button>
          <button type="button" class="btn small ghost danger-text" data-photo="remove">${icons.trash}<span>Supprimer</span></button>
        </div>`;
    } else {
      zone.innerHTML = `<button type="button" class="photo-add" data-photo="add">
          ${icons.camera}<span>Ajouter la photo du plat</span><small>Prendre une photo ou choisir dans la galerie</small>
        </button>`;
    }
  };
  drawPhoto();

  /* ------------------------ Enregistrement automatique ------------------------ */
  function readForm() {
    if (!root.isConnected) return; // écran déjà quitté : on garde les dernières valeurs lues
    recipe.title = $(".title-input").value;
    recipe.notes = $(".notes-input").value;
    recipe.ingredients = [...ingList.querySelectorAll(".edit-row")].map((li) => ({ id: li.dataset.id, text: li.querySelector(".input").value }));
    recipe.steps = [...stepList.querySelectorAll(".edit-row")].map((li) => ({ id: li.dataset.id, text: li.querySelector(".input").value }));
  }

  function cleaned() {
    // Les lignes vides ne sont pas conservées dans la recette enregistrée.
    return {
      ...recipe,
      ingredients: recipe.ingredients.filter((i) => i.text.trim()),
      steps: recipe.steps.filter((s) => s.text.trim()),
    };
  }

  let saving = Promise.resolve();
  async function doSave() {
    readForm();
    if (!persisted && recipeIsEmpty(recipe)) return;
    status.textContent = "Enregistrement en cours…";
    status.classList.add("busy");
    saving = saving.then(async () => {
      await saveRecipe(cleaned());
      if (!persisted) { persisted = true; replaceHashSilently(`#/recette/${recipe.id}/modifier`); }
    });
    try {
      await saving;
      setTimeout(() => { status.textContent = "Enregistré"; status.classList.remove("busy"); }, 250);
    } catch (e) {
      console.error(e);
      status.textContent = "Erreur d'enregistrement";
      toast("Impossible d'enregistrer : l'espace de stockage est peut-être plein.");
    }
  }
  const save = debounce(doSave, 500);
  function changed() {
    status.textContent = "Enregistrement en cours…";
    status.classList.add("busy");
    save();
  }

  const flush = async () => { save.flush(); await saving; };
  const onHide = () => { if (document.visibilityState === "hidden") flush(); };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", flush);

  /** À la sortie de l'écran : enregistrer, puis décider du sort du brouillon. */
  onLeave(async () => {
    document.body.classList.remove("editing");
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", flush);
    await flush();
    readForm();
    if (!persisted) return;
    if (recipe.isDraft) {
      if (recipeIsEmpty(recipe)) { await deleteForever(recipe.id); return; }
      // Une recette qui a un nom est considérée comme terminée en quittant l'écran.
      if (recipe.title.trim()) { recipe.isDraft = false; await saveRecipe(cleaned()); }
      else toast("Recette sans nom gardée en brouillon sur l'accueil");
    }
  });

  /* ------------------------------ Événements ------------------------------ */
  root.addEventListener("input", (e) => {
    if (e.target.tagName === "TEXTAREA") autoGrow(e.target);
    changed();
  });

  root.addEventListener("paste", (e) => {
    // Coller une liste de plusieurs lignes crée automatiquement plusieurs ingrédients / étapes.
    const row = e.target.closest(".edit-row");
    if (!row) return;
    const text = (e.clipboardData || window.clipboardData).getData("text");
    const lines = text.split(/\r?\n/).map((l) => l.replace(/^\s*([-•*·]|\d+[.)])\s*/, "").trim()).filter(Boolean);
    if (lines.length < 2) return;
    e.preventDefault();
    const kind = row.classList.contains("step") ? "step" : "ingredient";
    const input = row.querySelector(".input");
    input.value = (input.value ? input.value + " " : "") + lines[0];
    let after = row;
    for (const l of lines.slice(1)) after = addRow(kind, after, l, false);
    if (kind === "step") view.querySelectorAll(".steps textarea").forEach(autoGrow);
    changed();
  });

  root.addEventListener("keydown", (e) => {
    if (e.target.matches(".title-input") && e.key === "Enter") {
      e.preventDefault();
      ingList.querySelector(".input")?.focus();
      return;
    }
    const row = e.target.closest(".ingredients .edit-row");
    if (!row) return;
    if (e.key === "Enter") {
      e.preventDefault();
      addRow("ingredient", row);
      changed();
    } else if (e.key === "Backspace" && !e.target.value && ingList.children.length > 1) {
      e.preventDefault();
      const prev = row.previousElementSibling || row.nextElementSibling;
      row.remove();
      prev?.querySelector(".input").focus();
      changed();
    }
  });

  root.addEventListener("click", async (e) => {
    const t = e.target;
    if (t.closest("[data-back]")) { goBack(persisted ? `#/recette/${recipe.id}` : "#/"); return; }

    const add = t.closest("[data-add]");
    if (add) { addRow(add.dataset.add); changed(); return; }

    const rm = t.closest(".edit-row .remove");
    if (rm) {
      const row = rm.closest(".edit-row");
      const list = row.parentElement;
      const isStep = row.classList.contains("step");
      const text = row.querySelector(".input").value;
      const next = row.nextElementSibling;
      row.remove();
      if (!list.children.length) addRow(isStep ? "step" : "ingredient", null, "", false);
      if (isStep) renumber();
      changed();
      if (text.trim()) {
        toast(isStep ? "Étape supprimée" : "Ingrédient supprimé", {
          action: "Annuler",
          onAction: () => {
            if (next && next.isConnected) next.before(row); else list.appendChild(row);
            // Retire la ligne vide ajoutée automatiquement si besoin.
            [...list.children].forEach((li) => { if (li !== row && !li.querySelector(".input").value && list.children.length > 1) li.remove(); });
            if (isStep) renumber();
            changed();
          },
        });
      }
      return;
    }

    const chip = t.closest("[data-cat]");
    if (chip) {
      const cid = chip.dataset.cat;
      recipe.categoryIds = recipe.categoryIds.includes(cid)
        ? recipe.categoryIds.filter((c) => c !== cid) : [...recipe.categoryIds, cid];
      drawChips();
      changed();
      return;
    }
    if (t.closest("[data-newcat]")) {
      const name = await promptText({ title: "Nouvelle catégorie", label: "Nom de la catégorie", okLabel: "Créer" });
      if (!name) return;
      const c = await createCategory(name);
      cats = await allCategories();
      recipe.categoryIds.push(c.id);
      drawChips();
      changed();
      return;
    }

    const ph = t.closest("[data-photo]");
    if (ph) {
      if (ph.dataset.photo === "remove") {
        const ok = await confirmDanger("Supprimer la photo ?", "La recette sera conservée, seule la photo sera retirée.", "Supprimer la photo");
        if (!ok) return;
        const old = recipe.photoId;
        recipe.photoId = null;
        await doSave();
        await deletePhoto(old);
        drawPhoto();
      } else {
        $(".photo-input").click();
      }
      return;
    }

    if (t.closest("[data-preview]")) { readForm(); showPreview(); return; }
    if (t.closest("[data-done]")) {
      readForm();
      if (!recipe.title.trim()) {
        toast("Donnez d'abord un nom à la recette");
        $(".title-input").focus();
        return;
      }
      recipe.isDraft = false;
      await doSave();
      if (creating) navigate(`#/recette/${recipe.id}`, { replace: true });
      else goBack(`#/recette/${recipe.id}`);
    }
  });

  $(".photo-input").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const zone = $(".photo-zone");
    zone.classList.add("loading");
    status.textContent = "Enregistrement en cours…";
    try {
      const newId = await savePhotoFromFile(file);
      const old = recipe.photoId;
      recipe.photoId = newId;
      await doSave();
      if (old) await deletePhoto(old);
      await drawPhoto();
      toast(old ? "Photo remplacée" : "Photo ajoutée");
    } catch (err) {
      console.error(err);
      toast("Cette image n'a pas pu être utilisée. Essayez une autre photo.");
    } finally {
      zone.classList.remove("loading");
    }
  });

  async function showPreview() {
    const p = openPanel(`
      <div class="preview-head">
        <p class="preview-label">Aperçu de la fiche dans le carnet</p>
        <button type="button" class="icon-btn" data-close aria-label="Fermer l'aperçu">${icons.close}</button>
      </div>
      <div class="preview-body">${carnetSheet(cleaned(), cats)}</div>`, { kind: "fullscreen", label: "Aperçu" });
    hydratePhotos(p.el);
    p.el.querySelector("[data-close]").onclick = () => p.close();
  }

  if (isNew) setTimeout(() => $(".title-input").focus(), 80);
}
