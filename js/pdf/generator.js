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
  if (draw) {
    if (assets.heart) doc.addImage(assets.heart, "PNG", W / 2 - 30, y - 1, 60, 10, undefined, "FAST");
    else drawDivider(doc, W / 2, y + 1.5);
  }
  y += 10 + 2 * k;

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
    // Photo façon polaroïd : marge blanche plus large en bas, légère ombre
    const ph = leftW * opt.photoAspect;
    const pad = 2.2, bottomPad = 6;
    if (draw) {
      doc.setFillColor(214, 196, 168);
      doc.rect(leftX + 0.9, ly + 0.9, leftW, ph + bottomPad - pad, "F");
      doc.setFillColor(255, 253, 247);
      doc.setDrawColor(226, 212, 188);
      doc.setLineWidth(0.2);
      doc.rect(leftX, ly, leftW, ph + bottomPad - pad, "FD");
      doc.addImage(assets.photo, "JPEG", leftX + pad, ly + pad, leftW - 2 * pad, ph - 2 * pad, undefined, "FAST");
    }
    ly += ph + bottomPad - pad + gap(6);
  }
  ly = section(doc, "Ingrédients", leftX, ly, leftW, draw, k, assets.persil, "left");
  setFont(doc, "serif", body, T.colors.text);
  for (const ing of data.ingredients) {
    const lines = doc.splitTextToSize(ing, leftW - 4.5);
    if (draw && ly + lines.length * lineMm(body) <= bottomLimit + 0.5) {
      doc.setFillColor(...T.colors.title);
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
  ry = section(doc, "Préparation", rightX, ry, rightW, draw, k, assets.toque, "right");
  const numW = 7.5;
  data.steps.forEach((step, i) => {
    setFont(doc, "serif", body, T.colors.text);
    const lines = doc.splitTextToSize(step, rightW - numW);
    const fits = ry + lines.length * lineMm(body) <= bottomLimit + 0.5;
    if (draw && (fits || opt.truncate) && ry < bottomLimit) {
      // Numéro dans une pastille brune
      const r = 2.3 * Math.max(k, 0.85);
      const cy = ry + body * PT * 0.55;
      doc.setFillColor(...T.colors.title);
      doc.circle(rightX + r, cy, r, "F");
      setFont(doc, "serifBold", 8.2 * Math.max(k, 0.85), [255, 247, 234]);
      doc.text(String(i + 1), rightX + r, cy, { align: "center", baseline: "middle" });
      setFont(doc, "serif", body, T.colors.text);
      if (fits) doc.text(lines, rightX + numW, ry, { baseline: "top" });
      else { ry = truncated(doc, lines, rightX + numW, ry, bottomLimit, body); return; }
    }
    ry += lines.length * lineMm(body) + gap(T.layout.stepGap);
  });

  /* Mes notes */
  let by = Math.max(ly, ry);
  const notesSize = T.sizes.notes * k;
  // Encadré « Mes notes… » façon petit papier, texte manuscrit
  const notesBlock = (x, yy, w) => {
    const padX = 4, padTop = 3, titleH = 8;
    setFont(doc, "script", notesSize * 1.15, T.colors.text);
    const lines = doc.splitTextToSize(data.notes, w - 2 * padX - 6);
    const textH = lines.length * notesSize * 1.15 * 1.2 * PT;
    const boxH = padTop + titleH + textH + 3;
    if (draw && (yy + boxH <= bottomLimit + 0.5 || opt.truncate)) {
      doc.setFillColor(214, 196, 168);
      doc.rect(x + 0.8, yy + 0.8, w, Math.min(boxH, bottomLimit - yy), "F");
      doc.setFillColor(...T.colors.tag);
      doc.setDrawColor(...T.colors.frame);
      doc.setLineWidth(0.2);
      doc.rect(x, yy, w, Math.min(boxH, bottomLimit - yy), "FD");
      setFont(doc, "script", 15 * Math.max(k, 0.85), T.colors.title);
      doc.text("Mes notes…", x + padX, yy + padTop, { baseline: "top" });
      drawHeart(doc, x + w - 7, yy + 3.5, 1);
      setFont(doc, "script", notesSize * 1.15, T.colors.text);
      doc.setLineHeightFactor(1.2);
      if (yy + boxH <= bottomLimit + 0.5) doc.text(lines, x + padX, yy + padTop + titleH, { baseline: "top" });
      else truncated(doc, lines, x + padX, yy + padTop + titleH, bottomLimit - 2, notesSize * 1.15 * 1.2 / T.layout.lineHeight);
      doc.setLineHeightFactor(lh);
    }
    return yy + boxH;
  };
  let columnsBottom = Math.max(ly, ry);
  if (hasNotes) {
    if (notesPlacement === "left") ly = notesBlock(leftX, ly + gap(3), leftW);
    else if (notesPlacement === "right") ry = notesBlock(rightX, ry + gap(3), rightW);
    columnsBottom = Math.max(ly, ry);
    if (notesPlacement === "bottom") {
      by = columnsBottom + gap(4);
      if (draw) {
      }
      by = notesBlock(M, by, contentW);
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
  if (draw && assets.cocotte && !(hasNotes && notesPlacement === "bottom")) {
    const free = bottomLimit - ly;
    if (free > 30) {
      const w = Math.min(leftW * 0.85, (free - 8) / 0.65), h = w * 0.65;
      doc.addImage(assets.cocotte, "PNG", leftX + leftW / 2 - w / 2, bottomLimit - h - 2, w, h, undefined, "FAST");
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

/** Titre de section sur une étiquette aux coins découpés (comme la maquette). */
function section(doc, label, x, y, w, draw, k, deco, decoSide) {
  const h = 10 * Math.max(Math.min(k, 1.05), 0.85);
  if (draw) {
    const c = 2;
    const pts = [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]];
    const poly = (p, style) => doc.lines(p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]), p[0][0], p[0][1], [1, 1], style, true);
    doc.setFillColor(...T.colors.tag);
    doc.setDrawColor(...T.colors.frame);
    doc.setLineWidth(0.2);
    poly(pts, "FD");
    doc.setLineDashPattern([0.8, 0.6], 0);
    const i = 1.1;
    poly([[x + c + i * 0.4, y + i], [x + w - c - i * 0.4, y + i], [x + w - i, y + c + i * 0.4], [x + w - i, y + h - c - i * 0.4],
      [x + w - c - i * 0.4, y + h - i], [x + c + i * 0.4, y + h - i], [x + i, y + h - c - i * 0.4], [x + i, y + c + i * 0.4]], "S");
    doc.setLineDashPattern([], 0);
    setFont(doc, "script", 17 * Math.max(Math.min(k, 1.05), 0.85), T.colors.title);
    doc.text(label, x + w / 2 + (decoSide === "left" ? 3 : decoSide === "right" ? -3 : 0), y + h / 2 + 0.3, { align: "center", baseline: "middle" });
    if (deco) {
      const dh = h * 0.8, dw = dh * 1.05;
      const dx = decoSide === "left" ? x + 1.5 : x + w - dw - 1.5;
      doc.addImage(deco, "PNG", dx, y + (h - dh) / 2, dw, dh, undefined, "FAST");
    }
  }
  return y + h + 4 * Math.max(k, 0.8);
}

function drawHeart(doc, cx, cy, s) {
  doc.setDrawColor(...T.colors.title);
  doc.setLineWidth(0.35);
  doc.lines([[-1.2 * s, -1.6 * s, -3.4 * s, -1.4 * s, -3.4 * s, 0.6 * s], [0, 1.8 * s, 2.2 * s, 3 * s, 3.4 * s, 4 * s],
    [1.2 * s, -1 * s, 3.4 * s, -2.2 * s, 3.4 * s, -4 * s], [0, -2 * s, -2.2 * s, -2.2 * s, -3.4 * s, -0.6 * s]], cx, cy, [1, 1], "S", true);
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
  // Bordure de dentelle : petits festons tout autour de la page
  const inset = 7, step = 3.3, r = 1.45;
  const lace = (x, y) => {
    doc.setFillColor(...T.colors.lace);
    doc.setDrawColor(...T.colors.frame);
    doc.setLineWidth(0.18);
    doc.circle(x, y, r, "FD");
    doc.setFillColor(...T.colors.frame);
    doc.circle(x, y, 0.35, "F");
  };
  const nx = Math.round((W - 2 * inset) / step), ny = Math.round((H - 2 * inset) / step);
  const sx = (W - 2 * inset) / nx, sy = (H - 2 * inset) / ny;
  for (let i = 0; i <= nx; i++) { lace(inset + i * sx, inset); lace(inset + i * sx, H - inset); }
  for (let j = 1; j < ny; j++) { lace(inset, inset + j * sy); lace(W - inset, inset + j * sy); }
  doc.setDrawColor(...T.colors.frame);
  doc.setLineWidth(0.25);
  doc.rect(inset + 2.6, inset + 2.6, W - 2 * inset - 5.2, H - 2 * inset - 5.2);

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
  const illu = async (key, file, w, h) => { try { assets[key] = await svgToPng(`assets/illustrations/${file}`, w, h); } catch (e) { /* facultatif */ } };
  await illu("cocotte", "cocotte.svg", 600, 390);
  await illu("persil", "persil.svg", 240, 240);
  await illu("toque", "toque.svg", 240, 216);
  await illu("heart", "coeur-separateur.svg", 600, 100);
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
