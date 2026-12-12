/**
 * Glisser-déposer au doigt (Android) pour réorganiser une liste.
 * On attrape l'élément par sa poignée (⠿) : le défilement de la page n'est
 * pas gêné ailleurs. La page défile toute seule près des bords.
 *
 * makeSortable(liste, { item: ".row", handle: ".grip", onEnd: (ids) => {} })
 * Chaque élément doit porter data-id.
 */
export function makeSortable(container, { item, handle, onEnd }) {
  let drag = null;

  container.addEventListener("pointerdown", (e) => {
    const h = e.target.closest(handle);
    if (!h || !container.contains(h)) return;
    const el = h.closest(item);
    if (!el) return;
    e.preventDefault();
    start(el, e);
  });

  function start(el, e) {
    const rect = el.getBoundingClientRect();
    const ph = document.createElement(el.tagName);
    ph.className = "sort-placeholder";
    ph.style.height = rect.height + "px";
    el.after(ph);
    el.classList.add("is-dragging");
    Object.assign(el.style, {
      position: "fixed", left: rect.left + "px", top: rect.top + "px", width: rect.width + "px",
      zIndex: 1000, pointerEvents: "none",
    });
    drag = { el, ph, offsetY: e.clientY - rect.top, lastY: e.clientY, pointerId: e.pointerId, raf: null };
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (_) { /* ignoré */ }
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    autoScroll();
  }

  function move(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    drag.lastY = e.clientY;
    position();
  }

  function position() {
    const { el, ph } = drag;
    el.style.top = drag.lastY - drag.offsetY + "px";
    const siblings = [...container.querySelectorAll(item)].filter((s) => s !== el);
    const y = drag.lastY;
    let target = null;
    for (const s of siblings) {
      const r = s.getBoundingClientRect();
      if (y < r.top + r.height / 2) { target = s; break; }
    }
    if (target) { if (ph.nextElementSibling !== target) target.before(ph); }
    else {
      const last = siblings[siblings.length - 1];
      if (last && ph.previousElementSibling !== last) last.after(ph);
    }
  }

  function autoScroll() {
    if (!drag) return;
    const edge = 80, h = window.innerHeight;
    let dy = 0;
    if (drag.lastY < edge) dy = -Math.ceil((edge - drag.lastY) / 6);
    else if (drag.lastY > h - edge - 70) dy = Math.ceil((drag.lastY - (h - edge - 70)) / 6);
    if (dy) { window.scrollBy(0, dy); position(); }
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function end() {
    if (!drag) return;
    const { el, ph } = drag;
    cancelAnimationFrame(drag.raf);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    ph.replaceWith(el);
    el.classList.remove("is-dragging");
    el.removeAttribute("style");
    drag = null;
    const ids = [...container.querySelectorAll(item)].map((x) => x.dataset.id);
    onEnd && onEnd(ids);
  }
}
