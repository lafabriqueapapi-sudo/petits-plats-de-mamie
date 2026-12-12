/**
 * Éléments d'interface partagés : messages discrets (toast), fenêtres de
 * confirmation, panneaux qui montent du bas de l'écran.
 * Le bouton « retour » d'Android ferme le panneau ouvert au lieu de quitter l'écran.
 */
import { esc } from "../util.js";
import { icons } from "./icons.js";

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* --------------------------------- Toast --------------------------------- */
let toastTimer = null;
export function toast(message, { action, onAction, duration = 3200 } = {}) {
  let el = $("#toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button">${esc(action)}</button>` : ""}`;
  if (action) el.querySelector("button").onclick = () => { el.classList.remove("show"); onAction && onAction(); };
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), action ? duration + 2500 : duration);
}

/* ------------------------- Panneaux et dialogues ------------------------- */
const stack = [];
let ignorePops = 0;
let popWaiters = [];

window.addEventListener("popstate", () => {
  if (ignorePops > 0) {
    ignorePops--;
    if (ignorePops === 0) { popWaiters.forEach((f) => f()); popWaiters = []; }
    return;
  }
  if (stack.length) stack[stack.length - 1].close(true);
});

export function panelsOpen() { return stack.length > 0; }

/**
 * Ouvre un panneau. kind = "sheet" (monte du bas) ou "dialog" (centré).
 * Renvoie { el, close }. onClose(result) est appelé à la fermeture.
 */
export function openPanel(html, { kind = "sheet", onClose, label = "" } = {}) {
  const backdrop = document.createElement("div");
  backdrop.className = `backdrop ${kind}`;
  backdrop.innerHTML = `<div class="panel ${kind}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</div>`;
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add("open"));
  const panel = backdrop.firstElementChild;
  let closed = false;
  let result;
  const entry = {
    close(fromPop = false) {
      if (closed) return Promise.resolve();
      closed = true;
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      let done = Promise.resolve();
      if (!fromPop) {
        done = new Promise((res) => popWaiters.push(res));
        ignorePops++;
        history.back();
      }
      backdrop.classList.remove("open");
      setTimeout(() => backdrop.remove(), 220);
      // Le résultat n'est transmis qu'une fois l'historique à jour, pour pouvoir
      // ouvrir sans risque un autre panneau juste après.
      done.then(() => onClose && onClose(result));
      return done;
    },
    setResult(r) { result = r; },
  };
  stack.push(entry);
  history.pushState({ panel: true }, "");
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) entry.close(); });
  return { el: panel, close: (r) => { if (r !== undefined) result = r; return entry.close(); } };
}

/** Ferme tous les panneaux ; la promesse se résout quand l'historique est à jour. */
export function closeAllPanels() {
  if (!stack.length) return Promise.resolve();
  return new Promise((resolve) => {
    popWaiters.push(resolve);
    const n = stack.length;
    while (stack.length) stack[stack.length - 1].close(true);
    ignorePops++;
    history.go(-n);
  });
}

/**
 * Confirmation. choices : [{ value, label, style: "primary"|"danger"|"ghost" }]
 * Renvoie une promesse résolue avec la valeur choisie (ou null si annulé).
 */
export function ask({ title, message = "", html = "", choices }) {
  return new Promise((resolve) => {
    const btns = choices.map((c, i) =>
      `<button type="button" class="btn ${c.style || "ghost"}" data-i="${i}">${esc(c.label)}</button>`).join("");
    const p = openPanel(
      `<h2 class="panel-title">${esc(title)}</h2>
       ${message ? `<p class="panel-text">${esc(message)}</p>` : ""}${html}
       <div class="panel-actions">${btns}</div>`,
      { kind: "dialog", label: title, onClose: (r) => resolve(r ?? null) },
    );
    p.el.querySelectorAll("[data-i]").forEach((b) =>
      b.addEventListener("click", () => {
        const c = choices[+b.dataset.i];
        p.close(c.value === undefined ? null : typeof c.value === "function" ? c.value(p.el) : c.value);
      }));
  });
}

export function confirmDanger(title, message, okLabel) {
  return ask({
    title, message,
    choices: [
      { value: false, label: "Annuler", style: "ghost" },
      { value: true, label: okLabel, style: "danger" },
    ],
  }).then((v) => v === true);
}

/** Demande un texte (création / renommage). */
export function promptText({ title, label, value = "", okLabel = "Valider" }) {
  return new Promise((resolve) => {
    const p = openPanel(
      `<h2 class="panel-title">${esc(title)}</h2>
       <label class="field"><span class="field-label">${esc(label)}</span>
       <input type="text" class="input" maxlength="60" value="${esc(value)}" enterkeyhint="done"></label>
       <div class="panel-actions">
         <button type="button" class="btn ghost" data-a="cancel">Annuler</button>
         <button type="button" class="btn primary" data-a="ok">${esc(okLabel)}</button>
       </div>`,
      { kind: "dialog", label: title, onClose: (r) => resolve(r ?? null) },
    );
    const input = p.el.querySelector("input");
    setTimeout(() => { input.focus(); input.select(); }, 250);
    const ok = () => { const v = input.value.trim(); if (v) p.close(v); else input.focus(); };
    p.el.querySelector('[data-a="ok"]').onclick = ok;
    p.el.querySelector('[data-a="cancel"]').onclick = () => p.close(null);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
  });
}

export function iconButton(icon, label, attrs = "") {
  return `<button type="button" class="icon-btn" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icons[icon] || icon}</button>`;
}
