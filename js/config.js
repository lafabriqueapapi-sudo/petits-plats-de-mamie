/**
 * Réglages simples de l'application.
 * Pour changer le logo : remplacez le fichier assets/logo/logo.svg
 * (ou indiquez ici le chemin d'un autre fichier, par exemple "assets/logo/mon-logo.png").
 */
export const APP_NAME = "Les petits plats de Mamie";
export const LOGO_URL = "assets/logo/logo.svg";

/** Message affiché à la place d'une photo manquante (orthographe exacte demandée). */
export const NO_PHOTO_MESSAGE = "Petite Clery, pense à mettre la photo !";

/**
 * Image par défaut d'une catégorie (fichiers remplaçables dans assets/categories/).
 * Les 5 catégories de départ ont une vraie photo (Unsplash, voir README) ;
 * les catégories créées ensuite ont une illustration dessinée.
 * Clery peut toujours choisir sa propre photo depuis « Mes catégories ».
 */
const DEFAULT_PHOTOS = ["aperitifs", "entrees", "plats", "desserts", "sauces"];
export function defaultCategoryImage(key) {
  if (DEFAULT_PHOTOS.includes(key)) return { url: `assets/categories/${key}.jpg`, isPhoto: true };
  return { url: key ? `assets/categories/${key}.svg` : "assets/categories/autre.svg", isPhoto: false };
}
