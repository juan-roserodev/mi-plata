/* Mi plata — service worker: la app abre al instante y sin internet.
   Al instalarse guarda todos los archivos de su versión juntos, y siempre responde con esos.
   Para publicar una versión nueva hay que subir el número: el navegador la baja en segundo plano y
   la app se actualiza sola. */
const VERSION = 'mi-plata-v19';
const ARCHIVOS = [
  './', './index.html', './css/estilos.css', './css/ondas.svg', './fonts/archivo.woff2', './manifest.webmanifest',
  './js/app.js', './js/avisos.js', './js/billetes.js', './js/categorias.js', './js/config.js', './js/dom.js', './js/ejemplo.js', './js/estado.js', './js/iconos.js',
  './js/instalar.js', './js/modelo.js', './js/movimientos.js', './js/novedades.js', './js/nube.js', './js/respaldo.js', './js/semaforos.js', './js/util.js',
  './js/hojas/anotar.js', './js/hojas/bolsillos.js', './js/hojas/comunes.js', './js/hojas/deudas.js', './js/hojas/entradas.js', './js/hojas/gastos.js', './js/hojas/mes.js', './js/hojas/metas.js', './js/hojas/pagos.js', './js/hojas/topes.js',
  './js/vistas/cuadrar.js', './js/vistas/datos.js', './js/vistas/deudas.js', './js/vistas/entradas.js', './js/vistas/gastos.js', './js/vistas/inicio.js', './js/vistas/mas.js', './js/vistas/metas.js', './js/vistas/pagos.js', './js/vistas/proximo.js',
  './icons/billetera-pestana.svg', './icons/billetera-180.png', './icons/billetera-192.png', './icons/billetera-512.png', './icons/billetera-512-recorte.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' se salta la memoria del navegador, para no mezclar archivos de dos versiones.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const guardado = await caches.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true });
    if (guardado) return guardado;
    // Lo que no está en la lista (la librería de la nube) se guarda la primera vez que se usa.
    const res = await fetch(req);
    if (res.ok) { const c = await caches.open(VERSION); c.put(req, res.clone()); }
    return res;
  })());
});
