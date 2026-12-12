/**
 * Générateur de la fiche PDF : A4 portrait, UNE seule page, vrai texte (pas une capture).
 *
 * Principe : on essaie plusieurs mises en page, de la plus confortable à la plus
 * compacte (photo un peu moins haute, puis texte légèrement plus petit, notes
 * déplacées…). La première qui tient sur la page est retenue. Si rien ne tient
 * sans descendre sous une taille lisible, on prévient l'utilisatrice.
 */
import { PDF_TEMPLATE as T } from "./template.js";
import { getPhotoBlob } from "../photos.js";

const PT = 0.3528; // 1 point = 0,3528 mm

/* ---------------------------- Chargements ---------------------------- */
let jsPDFPromise = null;
function loadJsPDF() {
  if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
  if (!jsPDFPromise) {
    jsPDFPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "vendor/jspdf.umd.min.js";
      s.onload = () => resolve(window.jspdf.jsPDF);
      s.onerror = () => { jsPDFPromise = null; reject(new Error("Module PDF introuvable")); };
      document.head.appendChild(s);
    });
  }
  return jsPDFPromise;
}

const fontCache = new Map();
async function fontBase64(file) {
  if (fontCache.has(file)) return fontCache.get(file);
  const buf = await (await fetch(`assets/fonts/pdf/${file}`)).arrayBuffer();
  let bin = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  const b64 = btoa(bin);
  fontCache.set(file, b64);
  return b64;
}

async function registerFonts(doc) {
  for (const f of Object.values(T.fonts)) {
    doc.addFileToVFS(f.file, await fontBase64(f.file));
    doc.addFont(f.file, f.name, f.style);
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Recadre la photo au format voulu (hauteur/largeur) et renvoie un JPEG en data URL. */
async function croppedPhoto(blob, aspect, widthPx = 1100) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const w = widthPx, h = Math.round(widthPx * aspect);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const srcAspect = img.naturalHeight / img.naturalWidth;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcAspect > aspect) { sh = sw * aspect; sy = (img.naturalHeight - sh) / 2; }
    else { sw = sh / aspect; sx = (img.naturalWidth - sw) / 2; }
    const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    return c.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Illustration SVG convertie en image pour le PDF. */
async function svgToPng(src, widthPx, heightPx) {
  const img = await loadImage(src);
  const c = document.createElement("canvas");
  c.width = widthPx; c.height = heightPx;
  c.getContext("2d").drawImage(img, 0, 0, widthPx, heightPx);
  return c.toDataURL("image/png");
}

/** Remplace les caractères absents des polices (émojis, fractions rares…). */
function clean(text) {
  return String(text || "")
    .replace(/[   ]/g, " ")
    .replace(/⅓/g, "1/3").replace(/⅔/g, "2/3").replace(/⅛/g, "1/8")
    .replace(/[‘‛]/g, "'")
    .replace(/\p{Extended_Pictographic}|️/gu, "")
    .replace(/\t/g, " ")
    .trim();
}

/* ------------------------------ Mise en page ------------------------------ */

function setFont(doc, key, size, color) {
  const f = T.fonts[key];
  doc.setFont(f.name, f.style);
  doc.setFontSize(size);
  if (color) doc.setTextColor(...color);
}

/**
 * Calcule (et dessine si draw = true) la page pour un jeu de paramètres.
 * Renvoie { fits, overflow } ; overflow > 0 = millimètres qui dépassent.
 */
function layout(doc, data, opt, draw, assets = {}) {
  const { width: W, height: H, margin: M } = T.page;
  const k = opt.scale;
  const lh = T.layout.lineHeight;
  const body = T.sizes.body * k;
  const lineMm = (size) => size * lh * PT;
  doc.setLineHeightFactor(lh);

  const bottomLimit = H - M - 8; // place pour le pied de page
  let y = M - 1;

  // Titre (manuscrit, centré, sur 2 lignes au besoin)
  const titleSize = Math.max(T.sizes.titleMin, T.sizes.title * (k < 0.9 ? 0.85 + k * 0.15 : Math.min(k, 1.07)));
  setFont(doc, "script", titleSize, T.colors.title);
  const titleLines = doc.splitTextToSize(data.title, W - 2 * M - 10).slice(0, 2);
  const titleLh = titleSize * 1.12 * PT;
  if (draw) {
    doc.setLineHeightFactor(1.12);
    doc.text(titleLines, W / 2, y, { align: "center", baseline: "top" });
    doc.setLineHeightFactor(lh);
  }
  y += titleLines.length * titleLh + 2.5;

  // Séparation décorative sous le titre
  if (draw) drawDivider(doc, W / 2, y + 1.5);
  y += 7 + 2 * k;

  const top = y;
  const contentW = W - 2 * M;
  const ratio = data.hasPhoto ? T.layout.leftColumnRatio : T.layout.leftColumnRatioNoPhoto;
  const leftW = contentW * ratio - T.layout.gutter / 2;
  const leftX = M;
  const rightX = M + leftW + T.layout.gutter;
  const rightW = W - M - rightX;
  const gap = (mm) => mm * (0.65 + 0.35 * k);

  let notesPlacement = opt.notes; // "left" | "right" | "bottom" | "none"
  const hasNotes = data.notes && notesPlacement !== "none";

  /* Colonne de gauche : photo + ingrédients */
  let ly = top;
  if (data.hasPhoto) {
    const ph = leftW * opt.photoAspect;
    if (draw) {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...T.colors.frame);
      doc.setLineWidth(0.25);
      doc.rect(leftX, ly, leftW, ph, "FD");
      doc.addImage(assets.photo, "JPEG", leftX + 1.4, ly + 1.4, leftW - 2.8, ph - 2.8, undefined, "FAST");
    }
    ly += ph + gap(7);
  }
  ly = section(doc, "Ingrédients", leftX, ly, leftW, draw, k);
  setFont(doc, "serif", body, T.colors.text);
  for (const ing of data.ingredients) {
    const lines = doc.splitTextToSize(ing, leftW - 4.5);
    if (draw && ly + lines.length * lineMm(body) <= bottomLimit + 0.5) {
      doc.setFillColor(...T.colors.accent);
      doc.circle(leftX + 1.1, ly + body * PT * 0.52, 0.55 * Math.max(k, 0.85), "F");
      doc.text(lines, leftX + 4.5, ly, { baseline: "top" });
    } else if (draw && opt.truncate && ly < bottomLimit) {
      ly = truncated(doc, lines, leftX + 4.5, ly, bottomLimit, body);
      continue;
    }
    ly += lines.length * lineMm(body) + gap(T.layout.itemGap);
  }

  /* Colonne de droite : étapes numérotées */
  let ry = top;
  ry = section(doc, "Préparation", rightX, ry, rightW, draw, k);
  const numW = 7.5;
  data.steps.forEach((step, i) => {
    setFont(doc, "serif", body, T.colors.text);
    const lines = doc.splitTextToSize(step, rightW - numW);
    const fits = ry + lines.length * lineMm(body) <= bottomLimit + 0.5;
    if (draw && (fits || opt.truncate) && ry < bottomLimit) {
      setFont(doc, "script", T.sizes.stepNumber * Math.max(k, 0.8), T.colors.accent);
      doc.text(String(i + 1), rightX + 1, ry - 1.2 * k, { baseline: "top" });
      setFont(doc, "serif", body, T.colors.text);
      if (fits) doc.text(lines, rightX + numW, ry, { baseline: "top" });
      else { ry = truncated(doc, lines, rightX + numW, ry, bottomLimit, body); return; }
    }
    ry += lines.length * lineMm(body) + gap(T.layout.stepGap);
  });

  /* Mes notes */
  let by = Math.max(ly, ry);
  const notesSize = T.sizes.notes * k;
  const notesBlock = (x, yy, w) => {
    yy = section(doc, "Mes notes", x, yy, w, draw, k);
    setFont(doc, "serifItalic", notesSize, T.colors.text);
    const lines = doc.splitTextToSize(data.notes, w);
    if (draw) {
      if (yy + lines.length * lineMm(notesSize) <= bottomLimit + 0.5) doc.text(lines, x, yy, { baseline: "top" });
      else if (opt.truncate) truncated(doc, lines, x, yy, bottomLimit, notesSize);
    }
    return yy + lines.length * lineMm(notesSize);
  };
  let columnsBottom = Math.max(ly, ry);
  if (hasNotes) {
    if (notesPlacement === "left") ly = notesBlock(leftX, ly + gap(3), leftW);
    else if (notesPlacement === "right") ry = notesBlock(rightX, ry + gap(3), rightW);
    columnsBottom = Math.max(ly, ry);
    if (notesPlacement === "bottom") {
      by = columnsBottom + gap(4);
      if (draw) {
        doc.setDrawColor(...T.colors.rule);
        doc.setLineWidth(0.2);
        doc.line(W / 2 - 30, by, W / 2 + 30, by);
      }
      by = notesBlock(M, by + gap(4), contentW);
    }
  }
  const usedBottom = Math.max(ly, ry, hasNotes && notesPlacement === "bottom" ? by : 0);

  // Filet vertical entre les deux colonnes
  if (draw) {
    doc.setDrawColor(...T.colors.rule);
    doc.setLineWidth(0.2);
    const vx = leftX + leftW + T.layout.gutter / 2;
    const end = Math.min(bottomLimit, notesPlacement === "bottom" && hasNotes ? columnsBottom : Math.max(columnsBottom, top + 60));
    doc.line(vx, top + 1, vx, end);
  }

  // Petite illustration si la colonne de gauche a de la place (recettes sans photo surtout)
  if (draw && assets.sprig && !(hasNotes && notesPlacement === "bottom")) {
    const free = bottomLimit - ly;
    if (free > 38) {
      const h = Math.min(55, free - 8), w = h * 0.6;
      doc.addImage(assets.sprig, "PNG", leftX + leftW / 2 - w / 2, bottomLimit - h - 2, w, h, undefined, "FAST");
    }
  }

  if (draw) drawFrameAndFooter(doc);
  const overflow = usedBottom - bottomLimit;
  return { fits: overflow <= 0, overflow };
}

/** Dessine les lignes qui tiennent et termine par « … ». */
function truncated(doc, lines, x, y, limit, size) {
  const lineMm = size * T.layout.lineHeight * PT;
  const room = Math.max(0, Math.floor((limit - y) / lineMm));
  if (room <= 0) return limit + 1;
  const shown = lines.slice(0, room);
  if (room < lines.length) shown[shown.length - 1] = shown[shown.length - 1].replace(/\s*\S*$/, "") + " …";
  doc.text(shown, x, y, { baseline: "top" });
  return limit + 1;
}

function section(doc, label, x, y, w, draw, k) {
  const size = T.sizes.heading * Math.max(k, 0.85);
  setFont(doc, "serifBold", size, T.colors.heading);
  if (draw) {
    doc.text(label.toUpperCase(), x, y, { baseline: "top", charSpace: 0.7 });
    doc.setDrawColor(...T.colors.accent);
    doc.setLineWidth(0.3);
    const lineY = y + size * PT * 1.25 + 1;
    doc.line(x, lineY, x + 12, lineY);
  }
  return y + size * PT * 1.25 + 1 + 4.2 * Math.max(k, 0.8);
}

function drawDivider(doc, cx, y) {
  doc.setDrawColor(...T.colors.rule);
  doc.setLineWidth(0.3);
  doc.line(cx - 55, y, cx - 7, y);
  doc.line(cx + 7, y, cx + 55, y);
  doc.setFillColor(...T.colors.accent);
  doc.circle(cx, y, 0.9, "F");
  doc.setDrawColor(...T.colors.accent);
  doc.setLineWidth(0.25);
  // deux petites feuilles
  doc.lines([[2.2, -1.6, 4.2, -1.6, 5, 0], [-0.8, 1.6, -2.8, 1.6, -5, 0]], cx - 6.8, y, [1, 1], "S", true);
  doc.lines([[-2.2, -1.6, -4.2, -1.6, -5, 0], [0.8, 1.6, 2.8, 1.6, 5, 0]], cx + 6.8, y, [1, 1], "S", true);
  doc.setFillColor(...T.colors.rule);
  doc.circle(cx - 57, y, 0.5, "F");
  doc.circle(cx + 57, y, 0.5, "F");
}

function drawFrameAndFooter(doc) {
  const { width: W, height: H } = T.page;
  doc.setDrawColor(...T.colors.frame);
  doc.setLineWidth(0.35);
  doc.rect(8, 8, W - 16, H - 16);
  doc.setLineWidth(0.15);
  doc.rect(9.6, 9.6, W - 19.2, H - 19.2);
  doc.setFillColor(...T.colors.accent);
  for (const [x, y] of [[8.8, 8.8], [W - 8.8, 8.8], [8.8, H - 8.8], [W - 8.8, H - 8.8]]) doc.circle(x, y, 0.7, "F");

  setFont(doc, "script", T.sizes.footer, T.colors.heading);
  const fy = H - 15.5;
  doc.text(T.footerText, W / 2, fy, { align: "center", baseline: "middle" });
  const tw = doc.getTextWidth(T.footerText);
  doc.setDrawColor(...T.colors.rule);
  doc.setLineWidth(0.2);
  doc.line(W / 2 - tw / 2 - 18, fy, W / 2 - tw / 2 - 4, fy);
  doc.line(W / 2 + tw / 2 + 4, fy, W / 2 + tw / 2 + 18, fy);
}

/* ---------------------------- Point d'entrée ---------------------------- */

/**
 * Génère le PDF d'une recette.
 * Renvoie { blob, notesOmitted, tooLong, scale } ; si tooLong est vrai et que
 * options.truncate n'est pas demandé, blob est null (la recette ne tient pas lisiblement).
 */
export async function generateRecipePdf(recipe, { truncate = false } = {}) {
  const jsPDF = await loadJsPDF();
  const data = {
    title: clean(recipe.title) || "Recette",
    ingredients: recipe.ingredients.map((i) => clean(i.text)).filter(Boolean),
    steps: recipe.steps.map((s) => clean(s.text)).filter(Boolean),
    notes: clean(recipe.notes),
    hasPhoto: false,
  };
  const photoBlob = recipe.photoId ? await getPhotoBlob(recipe.photoId) : null;
  data.hasPhoto = !!photoBlob;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  await registerFonts(doc);

  // Recherche de la mise en page la plus confortable qui tient sur une page.
  const minScale = T.sizes.bodyMin / T.sizes.body;
  // Recette courte : texte un peu plus grand pour bien remplir la page.
  const scales = [1.14, 1.07];
  for (let s = 1; s >= minScale - 0.001; s -= 0.04) scales.push(+s.toFixed(3));
  if (scales[scales.length - 1] > minScale) scales.push(minScale);
  const aspects = data.hasPhoto
    ? [T.layout.photoAspect, 0.68, T.layout.photoMinAspect]
    : [0];
  const notesOptions = data.notes ? ["left", "right", "bottom"] : ["none"];

  let chosen = null;
  outer:
  for (const scale of scales) {
    for (const photoAspect of aspects) {
      for (const notes of notesOptions) {
        const opt = { scale, photoAspect, notes };
        if (layout(doc, data, opt, false).fits) { chosen = opt; break outer; }
      }
    }
  }
  let notesOmitted = false;
  if (!chosen && data.notes) {
    // En dernier recours, les notes sont retirées du PDF (elles restent dans l'appli).
    for (const scale of scales) {
      const opt = { scale, photoAspect: data.hasPhoto ? T.layout.photoMinAspect : 0, notes: "none" };
      if (layout(doc, data, opt, false).fits) { chosen = opt; notesOmitted = true; break; }
    }
  }
  const tooLong = !chosen;
  if (tooLong && !truncate) return { blob: null, tooLong, notesOmitted: false };
  if (tooLong) {
    chosen = { scale: minScale, photoAspect: data.hasPhoto ? T.layout.photoMinAspect : 0, notes: "none", truncate: true };
    notesOmitted = !!data.notes;
  }

  // Dessin final
  const { width: W, height: H } = T.page;
  doc.setFillColor(...T.colors.paper);
  doc.rect(0, 0, W, H, "F");
  const assets = {};
  if (data.hasPhoto) assets.photo = await croppedPhoto(photoBlob, chosen.photoAspect);
  try { assets.sprig = await svgToPng("assets/illustrations/brin-herbe.svg", 240, 400); } catch (e) { /* facultatif */ }
  layout(doc, data, chosen, true, assets);

  doc.setProperties({
    title: data.title, subject: "Fiche recette", creator: "Les petits plats de Mamie", author: "Les petits plats de Mamie",
  });
  if (doc.getNumberOfPages() !== 1) throw new Error("Le PDF doit tenir sur une seule page");
  return { blob: doc.output("blob"), tooLong, notesOmitted, scale: chosen.scale };
}

export function pdfFileName(title) {
  const base = String(title || "Recette").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return `${base || "Recette"} - Les petits plats de Mamie.pdf`;
}
