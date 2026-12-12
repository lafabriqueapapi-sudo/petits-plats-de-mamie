/**
 * Service worker : permet d'ouvrir le carnet sans connexion Internet.
 * À chaque nouvelle version publiée, augmentez VERSION pour mettre à jour le cache.
 * (Les recettes et photos ne sont PAS ici : elles sont dans IndexedDB.)
 */
const VERSION = "v1.2.2";
const CACHE = "petits-plats-" + VERSION;

const FILES = [
  "./", "index.html", "manifest.webmanifest",
  "css/theme.css", "css/app.css", "css/carnet.css",
  "js/app.js", "js/config.js", "js/db.js", "js/photos.js", "js/router.js", "js/seed.js", "js/store.js", "js/util.js",
  "js/ui/components.js", "js/ui/dom.js", "js/ui/icons.js", "js/ui/sortable.js",
  "js/views/categories.js", "js/views/category.js", "js/views/editor.js", "js/views/favorites.js",
  "js/views/home.js", "js/views/recipe-list.js", "js/views/recipe.js", "js/views/search.js", "js/views/trash.js",
  "js/pdf/export.js", "js/pdf/generator.js", "js/pdf/template.js",
  "vendor/jspdf.umd.min.js",
  "assets/logo/logo.svg",
  "assets/icons/icon.svg", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/icon-maskable-512.png",
  "assets/fonts/dancing-script.woff2", "assets/fonts/lora.woff2", "assets/fonts/lora-italic.woff2", "assets/fonts/nunito-sans.woff2",
  "assets/fonts/pdf/DancingScript-700.ttf", "assets/fonts/pdf/Lora-400.ttf", "assets/fonts/pdf/Lora-400i.ttf",
  "assets/fonts/pdf/Lora-600.ttf", "assets/fonts/pdf/Lora-700.ttf",
  "assets/categories/aperitifs.svg", "assets/categories/entrees.svg", "assets/categories/plats.svg",
  "assets/categories/desserts.svg", "assets/categories/sauces.svg", "assets/categories/autre.svg",
  "assets/categories/aperitifs.jpg", "assets/categories/entrees.jpg", "assets/categories/plats.jpg",
  "assets/categories/desserts.jpg", "assets/categories/sauces.jpg",
  "assets/illustrations/appareil-photo.svg", "assets/illustrations/brin-herbe.svg", "assets/illustrations/coin.svg",
  "assets/illustrations/cuillere-bois.svg", "assets/illustrations/fleur.svg", "assets/illustrations/fouet.svg",
  "assets/illustrations/separateur.svg", "assets/illustrations/persil.svg", "assets/illustrations/cocotte.svg",
  "assets/illustrations/toque.svg", "assets/illustrations/coeur-separateur.svg", "assets/illustrations/dentelle.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("petits-plats-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/* Cache d'abord (rapide et hors connexion), puis réseau ; les nouveaux fichiers sont ajoutés au cache. */
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === "basic") {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => (req.mode === "navigate" ? caches.match("index.html") : Response.error()))),
  );
});
