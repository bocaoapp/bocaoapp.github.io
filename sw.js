// Bocao · service worker. Guarda la carcasa de la app (abre sin conexión). Nunca guarda respuestas de la API.
var CACHE = 'bocao-0.19.0';
var CARCASA = ['./', 'index.html', 'tema.css', 'app.css', 'config.js', 'manifest.webmanifest',
  'js/app.js', 'js/api.js', 'js/estado.js', 'js/ui.js', 'js/iconos.js',
  'js/vistas/acceso.js', 'js/vistas/inicio.js', 'js/vistas/recetario.js', 'js/vistas/receta.js', 'js/vistas/compartido.js',
  'js/vistas/perfil.js', 'js/vistas/admin.js', 'js/vistas/anadir.js', 'js/vistas/editor.js', 'js/vistas/guardar.js', 'js/vistas/coleccion.js', 'js/vistas/menu.js', 'js/vistas/semana.js', 'js/clasificacion.js', 'js/importar.js', 'js/receta-json.js', 'js/vistas/importar.js', 'js/vistas/bandeja.js', 'js/fotos.js', 'js/ingredientes.js',
  'js/cronograma.js', 'js/cronograma-sync.js', 'js/vistas/cronograma.js', 'js/receta-texto.js', 'js/archivos.js', 'js/arrastrar.js', 'js/vistas/cocina.js', 'js/vistas/compartir.js', 'js/tarjeta-imagen.js', 'js/vendor/qrcode.js', 'js/vistas/enlace.js', 'js/vistas/al-plan.js', 'js/vistas/compartir-con.js', 'js/vistas/compra.js', 'js/vistas/manual.js', 'js/manual-contenido.js', 'js/vistas/libros.js',
  'iconos/icono-192.png?v=2', 'marca/logo.svg', 'marca/logo-claro.svg', 'marca/logo-blanco.svg', 'marca/logo-tomate.svg', 'marca/isotipo-b.svg',
  'fuentes/instrument-sans-latin-400-normal.woff2', 'fuentes/instrument-sans-latin-500-normal.woff2',
  'fuentes/instrument-sans-latin-600-normal.woff2', 'fuentes/instrument-sans-latin-700-normal.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CARCASA); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // la API va siempre a la red
  // La navegación con parámetros (p. ej., compartir desde Android) se sirve con la carcasa.
  // La página pública de recetas compartidas (r.html) se guarda aparte: no sustituye a la carcasa de la app.
  var peticion = e.request.mode === 'navigate' && !/\/r\.html$/.test(url.pathname) ? new Request('./') : e.request;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (r) {
    if (r.ok) { var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put(peticion, copia); }); }
    return r;
  }).catch(function () { return caches.match(peticion); }));
});
