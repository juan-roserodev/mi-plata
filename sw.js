/* Mi plata — service worker.
   Guarda los archivos de la app para que abra sin internet.
   Estrategia: primero internet (para tener siempre la última versión);
   si la red tarda más de 3 segundos o no hay, usa lo guardado. */
const CACHE = 'mi-plata-v6';
const ARCHIVOS = [
  './',
  './index.html',
  './css/estilos.css',
  './js/app.js',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function desdeRed(req) {
  return fetch(req).then((res) => {
    if (res && res.ok) {
      const copia = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copia));
    }
    return res;
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  const red = desdeRed(req);
  const guardado = caches.match(req, { ignoreSearch: true });
  e.waitUntil(red.catch(() => {}));
  e.respondWith(new Promise((resolve) => {
    let listo = false;
    const responder = (r) => { if (!listo && r) { listo = true; resolve(r); } };
    const espera = setTimeout(() => guardado.then(responder), 3000);
    red.then((res) => { clearTimeout(espera); responder(res); })
      .catch(() => {
        clearTimeout(espera);
        guardado
          .then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : null))
          .then((r) => responder(r || Response.error()));
      });
  }));
});
