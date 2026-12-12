/**
 * Icônes de l'application (traits fins, dessinés à la main en SVG).
 * Pour modifier une icône, remplacez simplement son tracé ici.
 */
const wrap = (body, extra = "") =>
  `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;

export const icons = {
  home: wrap('<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5"/>'),
  search: wrap('<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>'),
  fork: wrap('<path d="M8 3v6.5a2.5 2.5 0 0 0 5 0V3"/><path d="M10.5 3v6"/><path d="M10.5 12v9"/><path d="M16.5 3c-1.7 1-2.5 3.5-2.5 6.5 0 1.6.9 2.5 2.5 2.5V21"/>'),
  trash: wrap('<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>'),
  plus: wrap('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.2"'),
  back: wrap('<path d="M15 5l-7 7 7 7"/>', 'stroke-width="2"'),
  close: wrap('<path d="M6 6l12 12M18 6 6 18"/>', 'stroke-width="2"'),
  grid: wrap('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
  list: wrap('<rect x="3.5" y="5" width="5" height="5" rx="1"/><rect x="3.5" y="14" width="5" height="5" rx="1"/><path d="M11.5 7.5h9M11.5 16.5h9"/>'),
  sort: wrap('<path d="M7 4v16M4 17l3 3 3-3"/><path d="M13 6h7M13 11h5M13 16h3"/>'),
  edit: wrap('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  pdf: wrap('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 16.5h6M9 9.5h2"/>'),
  share: wrap('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/>'),
  download: wrap('<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M5 20h14"/>'),
  eye: wrap('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  camera: wrap('<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  restore: wrap('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>'),
  grip: wrap('<circle cx="9" cy="6" r="1.2" fill="currentColor"/><circle cx="15" cy="6" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="18" r="1.2" fill="currentColor"/><circle cx="15" cy="18" r="1.2" fill="currentColor"/>'),
  more: wrap('<circle cx="12" cy="5.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="18.5" r="1.3" fill="currentColor"/>'),
  settings: wrap('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  check: wrap('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'stroke-width="2.2"'),
  info: wrap('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.7v.1"/>'),
};

/** Fourchette des favoris : marron si inactive, rouge si active. */
export function forkIcon(active) {
  return `<svg class="ico fork ${active ? "is-on" : ""}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 3v6.5a2.5 2.5 0 0 0 5 0V3M10.5 3v6M10.5 12v9M16.5 3c-1.7 1-2.5 3.5-2.5 6.5 0 1.6.9 2.5 2.5 2.5V21"
      fill="none" stroke="currentColor" stroke-width="${active ? 2.3 : 1.7}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
