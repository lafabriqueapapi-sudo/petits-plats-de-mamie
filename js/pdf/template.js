/**
 * MODÈLE DE LA FICHE PDF — modifiez ici l'apparence des PDF.
 * Toutes les mesures sont en millimètres (page A4 portrait : 210 × 297 mm),
 * les tailles de texte en points.
 */
export const PDF_TEMPLATE = {
  page: { width: 210, height: 297, margin: 17 },

  colors: {
    paper: [249, 241, 226],     // papier parchemin clair (imprimable)
    tag: [242, 225, 196],       // étiquettes de section et encadré des notes
    lace: [255, 251, 242],      // festons de la bordure dentelle
    frame: [184, 154, 118],     // cadre fin
    title: [90, 58, 36],        // brun chaud (titres, pastilles)
    heading: [138, 106, 79],    // sépia
    text: [62, 44, 32],         // encre
    accent: [194, 115, 79],     // terracotta douce
    rule: [205, 184, 152],      // séparations
  },

  fonts: {
    // Fichiers dans assets/fonts/pdf/
    script: { file: "DancingScript-700.ttf", name: "DancingScript", style: "normal" },
    serif: { file: "Lora-400.ttf", name: "Lora", style: "normal" },
    serifItalic: { file: "Lora-400i.ttf", name: "Lora", style: "italic" },
    serifBold: { file: "Lora-600.ttf", name: "Lora", style: "bold" },
  },

  /** Tailles « confortables » ; réduites automatiquement si la recette est longue. */
  sizes: {
    title: 30, titleMin: 20,
    heading: 11.5,
    body: 11, bodyMin: 8.3,        // jamais en dessous de 8,3 pt : reste lisible
    stepNumber: 15,
    notes: 10.5,
    footer: 11,
  },

  layout: {
    leftColumnRatio: 0.40,       // largeur de la colonne de gauche (photo + ingrédients)
    leftColumnRatioNoPhoto: 0.38,
    gutter: 9,                   // espace entre les colonnes (avec le filet vertical au milieu)
    photoAspect: 4 / 5,          // hauteur / largeur de la photo
    photoMinAspect: 0.56,
    lineHeight: 1.36,
    itemGap: 1.6,                // espace entre deux ingrédients (mm)
    stepGap: 3.0,                // espace entre deux étapes (mm)
  },

  footerText: "Les petits plats de Mamie",
};
