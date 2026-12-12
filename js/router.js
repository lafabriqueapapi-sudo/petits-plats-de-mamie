/**
 * Navigation par adresse (#/...). Le bouton retour d'Android fonctionne
 * naturellement grâce à l'historique du navigateur.
 */
import { closeAllPanels, panelsOpen } from "./ui/dom.js";

const routes = [];
const scrollMemory = new Map();
let current = null;
let leaveGuard = null;
let replacing = false;
let cameBack = false;
window.addEventListener("popstate", () => { cameBack = true; });

export function route(pattern, handler) {
  routes.push({ pattern, handler });
}

/** Un écran peut demander à être prévenu avant d'être quitté (ex. enregistrer). */
export function onLeave(fn) { leaveGuard = fn; }

export async function navigate(hash, { replace = false } = {}) {
  if (panelsOpen()) await closeAllPanels();
  if (replace) { replacing = true; location.replace(hash); }
  else location.hash = hash;
}

async function resolve() {
  const hash = location.hash || "#/";
  if (current) scrollMemory.set(current, window.scrollY);
  if (leaveGuard) { const g = leaveGuard; leaveGuard = null; try { await g(); } catch (e) { console.error(e); } }
  for (const r of routes) {
    const m = hash.match(r.pattern);
    if (m) {
      current = hash;
      const view = document.getElementById("view");
      view.classList.remove("enter");
      try {
        await r.handler(...m.slice(1).map(decodeURIComponent));
      } catch (e) {
        console.error(e);
        view.innerHTML = `<div class="empty"><p>Oups, un souci est survenu sur cet écran.</p><a class="btn primary" href="#/">Retour à l'accueil</a></div>`;
      }
      void view.offsetWidth;
      view.classList.add("enter");
      window.scrollTo(0, cameBack ? scrollMemory.get(hash) || 0 : 0);
      cameBack = false;
      document.dispatchEvent(new CustomEvent("routechange", { detail: { hash } }));
      return;
    }
  }
  navigate("#/", { replace: true });
}

export function startRouter() {
  window.addEventListener("hashchange", resolve);
  resolve();
}

export function refresh() { resolve(); }

/** Retour à l'écran précédent de l'appli, ou à `fallback` si on vient d'ouvrir l'appli. */
const trail = [location.hash || "#/"];
window.addEventListener("hashchange", () => {
  const h = location.hash || "#/";
  if (replacing) { replacing = false; trail[trail.length - 1] = h; return; }
  if (trail.length > 1 && trail[trail.length - 2] === h) trail.pop();
  else trail.push(h);
});
export function goBack(fallback = "#/") {
  if (trail.length > 1) history.back();
  else navigate(fallback, { replace: true });
}

/** Change l'adresse affichée sans recharger l'écran (ex. brouillon tout juste créé). */
export function replaceHashSilently(h) {
  history.replaceState(history.state, "", h);
  trail[trail.length - 1] = h;
}
