/**
 * Réglages simples de l'application.
 * Pour changer le logo : remplacez le fichier assets/logo/logo.svg
 * (ou indiquez ici le chemin d'un autre fichier, par exemple "assets/logo/mon-logo.png").
 */
export const APP_NAME = "Les petits plats de Mamie";
export const LOGO_URL = "assets/logo/logo.svg";

/** Message affiché à la place d'une photo manquante (orthographe exacte demandée). */
export const NO_PHOTO_MESSAGE = "Petite Clery, pense à mettre la photo !";

/** Image par défaut d'une catégorie (illustrations remplaçables dans assets/categories/). */
export function defaultCategoryImage(key) {
  return key ? `assets/categories/${key}.svg` : "assets/categories/autre.svg";
}
