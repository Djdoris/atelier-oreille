/* =========================================================================
   SERVICE WORKER : MODE HORS-LIGNE (APP SHELL, POLICES & ÉCHANTILLONS PIANO)
   ========================================================================= */

const CACHE_NAME = "atelier-oreille-v1";

// Fichiers essentiels de l'application pré-mis en cache à l'installation
const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./favicon.svg",
  "./manifest.json",
  "./js/theory.js",
  "./js/repertoire.js",
  "./js/lyrics.js",
  "./js/audio.js",
  "./js/dsp.js",
  "./js/staff.js",
  "./js/exercises.js",
  "./js/app.js"
];

/**
 * Installation : pré-cache les fichiers de base de l'application sans bloquer
 * si une ressource optionnelle échoue, puis active immédiatement la nouvelle version.
 */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.allSettled(
        APP_SHELL_ASSETS.map(url =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

/**
 * Activation : supprime les anciens caches obsolètes et prend le contrôle
 * des onglets ouverts sans attendre un rechargement manuel.
 */
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/**
 * Détermine si une requête correspond à une ressource immuable (échantillons audio,
 * polices musicales ou CDN statiques) qui doit être servie en priorité depuis le cache.
 */
function isCacheFirstAsset(url) {
  const href = url.href;
  const path = url.pathname;
  return (
    path.includes("/samples/") ||
    path.includes("/fonts/") ||
    href.startsWith("https://tonejs.github.io/audio/salamander/") ||
    href.startsWith("https://cdn.jsdelivr.net/gh/steinbergmedia/bravura") ||
    href.startsWith("https://fonts.googleapis.com/") ||
    href.startsWith("https://fonts.gstatic.com/") ||
    href.startsWith("https://cdn.tailwindcss.com")
  );
}

/**
 * Stratégie Cache-First : renvoie instantanément depuis le cache si disponible,
 * sinon télécharge sur le réseau et stocke la réponse pour les usages hors-ligne futurs.
 */
async function handleCacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const networkResp = await fetch(request);
    if (networkResp && (networkResp.ok || networkResp.type === "opaque")) {
      cache.put(request, networkResp.clone()).catch(() => {});
    }
    return networkResp;
  } catch (err) {
    return new Response("", { status: 503, statusText: "Offline" });
  }
}

/**
 * Stratégie Network-First : récupère toujours la version la plus récente en ligne
 * (pratique lors des mises à jour sur GitHub Pages), et bascule sur le cache en mode avion.
 */
async function handleNetworkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkResp = await fetch(request);
    if (networkResp && networkResp.ok) {
      cache.put(request, networkResp.clone()).catch(() => {});
    }
    return networkResp;
  } catch (_) {
    const cached = await cache.match(request);
    if (cached) return cached;
    // Secours pour les navigations vers la racine
    if (request.mode === "navigate") {
      const indexFallback = await cache.match("./index.html");
      if (indexFallback) return indexFallback;
    }
    return new Response("Application hors-ligne.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Ne jamais intercepter ni mettre en cache les appels API dynamiques (Supabase)
  if (url.hostname.includes("supabase.co") || url.pathname.includes("/rest/v1/")) {
    return;
  }

  if (isCacheFirstAsset(url)) {
    event.respondWith(handleCacheFirst(req));
    return;
  }

  // Fichiers applicatifs du même domaine : Network-First avec secours Cache
  if (url.origin === self.location.origin) {
    event.respondWith(handleNetworkFirst(req));
  }
});