/**
 * Données de départ : catégories initiales et quelques recettes d'EXEMPLE
 * (fictives, clairement signalées, sans photo). Exécuté une seule fois.
 */
import { db } from "./db.js";
import { getSetting, setSetting, newRecipe } from "./store.js";
import { uid } from "./util.js";

export const DEFAULT_CATEGORIES = [
  { key: "aperitifs", name: "Apéritifs" },
  { key: "entrees", name: "Entrées" },
  { key: "plats", name: "Plats" },
  { key: "desserts", name: "Desserts" },
  { key: "sauces", name: "Sauces" },
];

const items = (arr) => arr.map((text) => ({ id: uid(), text }));

export async function seedIfNeeded() {
  if (await getSetting("seeded", false)) return;
  const now = Date.now();
  const cats = DEFAULT_CATEGORIES.map((c, i) => ({
    id: c.key, name: c.name, order: i, photoId: null, defaultImage: c.key, createdAt: now, updatedAt: now,
  }));
  await db.putMany("categories", cats);

  const examples = [
    newRecipe({
      title: "Tarte aux pommes (exemple)",
      categoryIds: ["desserts"],
      isDraft: false, isExample: true, createdAt: now - 3000, updatedAt: now - 3000,
      ingredients: items([
        "1 pâte brisée", "5 pommes (golden ou reinettes)", "50 g de sucre", "30 g de beurre",
        "1 sachet de sucre vanillé", "1 pincée de cannelle",
      ]),
      steps: items([
        "Préchauffer le four à 200 °C (thermostat 6-7).",
        "Étaler la pâte dans un moule beurré et la piquer avec une fourchette.",
        "Éplucher les pommes, les couper en fines lamelles et les disposer en rosace.",
        "Saupoudrer de sucre, de sucre vanillé et de cannelle, puis parsemer de petits morceaux de beurre.",
        "Enfourner 35 à 40 minutes, jusqu'à ce que les pommes soient bien dorées.",
      ]),
      notes: "Ceci est une recette d'exemple pour découvrir le carnet. Vous pouvez la modifier ou la supprimer.",
    }),
    newRecipe({
      title: "Velouté de courgettes (exemple)",
      categoryIds: ["entrees"],
      isDraft: false, isExample: true, createdAt: now - 2000, updatedAt: now - 2000,
      ingredients: items([
        "3 courgettes", "1 oignon", "2 portions de fromage frais", "75 cl de bouillon de légumes",
        "Sel, poivre", "Un filet d'huile d'olive",
      ]),
      steps: items([
        "Émincer l'oignon et le faire revenir dans l'huile d'olive.",
        "Ajouter les courgettes coupées en rondelles et couvrir de bouillon.",
        "Laisser cuire 20 minutes à feu moyen.",
        "Mixer avec le fromage frais, saler et poivrer.",
      ]),
      notes: "Recette d'exemple.",
    }),
    newRecipe({
      title: "Poulet à la crème et aux champignons (exemple)",
      categoryIds: ["plats", "sauces"],
      isDraft: false, isExample: true, favorite: true, createdAt: now - 1000, updatedAt: now - 1000,
      ingredients: items([
        "4 blancs de poulet", "250 g de champignons de Paris", "20 cl de crème fraîche",
        "1 échalote", "1 noix de beurre", "Sel, poivre",
      ]),
      steps: items([
        "Faire dorer les blancs de poulet dans le beurre, puis les réserver.",
        "Dans la même poêle, faire revenir l'échalote et les champignons émincés.",
        "Ajouter la crème, remettre le poulet et laisser mijoter 15 minutes.",
        "Rectifier l'assaisonnement et servir bien chaud.",
      ]),
      notes: "Recette d'exemple : un exemple qui appartient à deux catégories (Plats et Sauces).",
    }),
  ];
  await db.putMany("recipes", examples);
  await setSetting("seeded", true);
}
