/**
 * Écran d'export : génère le PDF puis propose de le partager (menu de partage
 * Android : WhatsApp, e-mail, Drive…) ou de l'enregistrer sur le téléphone.
 * Le vrai fichier PDF est transmis, pas une capture d'écran.
 */
import { getRecipe } from "../store.js";
import { generateRecipePdf, pdfFileName } from "./generator.js";
import { openPanel, ask, toast } from "../ui/dom.js";
import { icons } from "../ui/icons.js";
import { esc } from "../util.js";
import { navigate } from "../router.js";

function canShareFile(file) {
  try {
    return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] }));
  } catch (e) {
    return false;
  }
}

export async function exportRecipePdf(id) {
  const recipe = await getRecipe(id);
  if (!recipe) return;

  const wait = openPanel(`<div class="pdf-wait"><div class="spinner" aria-hidden="true"></div>
    <p>Préparation de la fiche PDF…</p></div>`, { kind: "dialog", label: "Création du PDF" });

  let result;
  try {
    result = await generateRecipePdf(recipe);
  } catch (e) {
    console.error(e);
    await wait.close();
    toast("Le PDF n'a pas pu être créé. Réessayez dans un instant.");
    return;
  }
  await wait.close();

  if (result.tooLong) {
    const choice = await ask({
      title: "Recette trop longue pour une page",
      message: "Même avec un texte un peu plus petit, cette recette dépasse une page A4 lisible. "
        + "Vous pouvez raccourcir les étapes ou les notes, ou créer quand même le PDF : la fin du texte sera alors coupée (…) et les notes ne figureront pas.",
      choices: [
        { value: "edit", label: "Modifier la recette", style: "primary" },
        { value: "force", label: "Créer quand même", style: "ghost" },
        { value: null, label: "Annuler", style: "ghost" },
      ],
    });
    if (choice === "edit") { navigate(`#/recette/${id}/modifier`); return; }
    if (choice !== "force") return;
    result = await generateRecipePdf(recipe, { truncate: true });
  }

  const name = pdfFileName(recipe.title);
  const file = new File([result.blob], name, { type: "application/pdf" });
  const url = URL.createObjectURL(result.blob);
  const shareable = canShareFile(file);

  const p = openPanel(`
    <div class="pdf-ready">
      <img src="assets/illustrations/separateur.svg" alt="" aria-hidden="true" class="pdf-ornament">
      <h2 class="panel-title">Votre fiche est prête</h2>
      <p class="pdf-name">${icons.pdf}<span>${esc(name)}</span></p>
      ${result.notesOmitted ? `<p class="notice small">Faute de place sur la page, les notes personnelles ne figurent pas dans le PDF (elles restent dans le carnet).</p>` : ""}
      ${result.scale < 0.9 && !result.tooLong ? `<p class="muted small">La recette étant longue, le texte a été légèrement réduit pour tenir sur une page.</p>` : ""}
      <div class="pdf-actions">
        ${shareable ? `<button type="button" class="btn primary wide" data-share>${icons.share}<span>Partager (WhatsApp, e-mail…)</span></button>` : ""}
        <a class="btn ${shareable ? "ghost" : "primary"} wide" href="${url}" download="${esc(name)}" data-save>${icons.download}<span>Enregistrer sur le téléphone</span></a>
        <a class="btn ghost wide" href="${url}" target="_blank" rel="noopener" data-view>${icons.eye}<span>Ouvrir le PDF</span></a>
      </div>
      ${shareable ? "" : `<p class="muted small">Le partage direct n'est pas disponible sur ce navigateur : enregistrez le PDF, puis partagez-le depuis l'application Fichiers.</p>`}
    </div>`, { label: "PDF prêt", onClose: () => setTimeout(() => URL.revokeObjectURL(url), 60000) });

  p.el.querySelector("[data-share]")?.addEventListener("click", async () => {
    try {
      await navigator.share({ files: [file], title: recipe.title, text: `${recipe.title} — Les petits plats de Mamie` });
    } catch (e) {
      if (e && e.name === "AbortError") return; // partage annulé par l'utilisatrice
      console.error(e);
      toast("Le partage n'a pas abouti. Vous pouvez enregistrer le PDF à la place.");
    }
  });
  p.el.querySelector("[data-save]").addEventListener("click", () => toast("PDF enregistré dans « Téléchargements »"));
}
