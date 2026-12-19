// Bocao · arranque, navegación y enrutador (#/ruta).
import { Api } from './api.js';
import { Estado, aplicarTema } from './estado.js';
import { icono } from './iconos.js';
import { aviso, textoError, pintarCorazon, anotarRuta, rutaVolver } from './ui.js';
import { pintarAcceso } from './vistas/acceso.js';
import { pintarInicio } from './vistas/inicio.js';
import { pintarRecetario } from './vistas/recetario.js';
import { pintarReceta } from './vistas/receta.js';
import { pintarColeccion } from './vistas/coleccion.js';
import { pintarMenu } from './vistas/menu.js';
import { pintarImportar, pasarEntrada } from './vistas/importar.js';
import { pintarBandeja } from './vistas/bandeja.js';
import { pintarCompartido } from './vistas/compartido.js';
import { pintarPerfil } from './vistas/perfil.js';
import { pintarAdmin } from './vistas/admin.js';
import { abrirAnadir } from './vistas/anadir.js';
import { pintarEditor } from './vistas/editor.js';
import { pintarCocina } from './vistas/cocina.js';
import { pintarLibro } from './vistas/libros.js';
import { pintarCompra } from './vistas/compra.js';
import { pintarManual } from './vistas/manual.js';
import { pintarSemana } from './vistas/semana.js';
import { pintarMenus } from './vistas/menu.js';
import { rellenar } from './fotos.js';

const $app = document.getElementById('app');
const $nav = document.getElementById('pestanas');

const RUTAS = {
  inicio: pintarInicio,
  recetario: pintarRecetario,
  receta: pintarReceta,
  coleccion: pintarColeccion,
  menu: pintarMenu,
  importar: pintarImportar,
  bandeja: pintarBandeja,
  compartido: pintarCompartido,
  perfil: pintarPerfil,
  admin: pintarAdmin,
  nueva: pintarEditor,
  editar: pintarEditor,
  cocinar: pintarCocina,
  libro: pintarLibro,
  compra: pintarCompra,
  manual: pintarManual,
  semana: pintarSemana,
  menus: pintarMenus
};
const PESTANAS = [
  { ruta: 'inicio', icono: 'inicio', texto: 'Inicio' },
  { ruta: 'recetario', icono: 'libro', texto: 'Recetario' },
  { ruta: 'menus', clave: 'menus', icono: 'calendario', texto: 'Menús' },
  { ruta: 'compra', icono: 'carrito', texto: 'Compra' },
  { ruta: 'compartido', icono: 'personas', texto: 'Familia' },
  { ruta: 'perfil', icono: 'perfil', texto: 'Perfil' }
];

function rutaActual() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { nombre: partes[0] || 'inicio', params: partes.slice(1) };
}

function pintarNav(activa) {
  let enMenus = activa === 'menu' || activa === 'semana' || activa === 'menus';
  let deCompra = false;
  if (activa === 'receta' || activa === 'cocinar') { // 0.15.2: la receta se marca en la pestaña desde la que se abrió
    const id = location.hash.split('/')[2] || '';
    const origen = rutaVolver(['#/receta/' + id, '#/editar/' + id, '#/cocinar/' + id], '');
    if (/^#\/(menu|menus|semana)(\/|$)/.test(origen)) enMenus = true;
    if (/^#\/compra(\/|$)/.test(origen)) deCompra = true;
  }
  const marcar = enMenus ? 'menus' : deCompra ? 'compra' : ({ receta: 'recetario', cocinar: 'recetario', coleccion: 'recetario', libro: 'recetario', admin: 'perfil', manual: 'perfil', editar: 'recetario', importar: 'inicio', bandeja: 'inicio' }[activa] || activa);
  $nav.innerHTML = PESTANAS.map((p) => `<a href="#/${p.ruta}" ${(p.clave || p.ruta) === marcar ? 'aria-current="page"' : ''}>${icono(p.icono)}<span>${p.texto}</span></a>`).join('');
  $nav.hidden = false;
}

let generacion = 0;
async function navegar() {
  const { nombre, params } = rutaActual();
  anotarRuta(location.hash || '#/inicio');
  if (!Api.token()) { $nav.hidden = true; document.body.classList.remove('con-sesion'); return pintarAcceso($app, alEntrar); }
  document.body.classList.add('con-sesion');
  const vista = RUTAS[nombre] || pintarInicio;
  pintarNav(nombre);
  const mia = ++generacion;
  window.scrollTo(0, 0);
  document.body.classList.toggle('en-editor', nombre === 'nueva' || nombre === 'editar');
  document.body.classList.toggle('en-cocina', nombre === 'cocinar');
  try {
    // Las fotos de las tarjetas se rellenan solas cada vez que cambia el contenido
    await vista($app, params, () => mia === generacion);
  } catch (e) {
    if (e && e.codigo === 'sin_sesion') return salir('Tu sesión ha caducado. Vuelve a entrar.');
    $app.innerHTML = `<div class="contenido"><div class="tarjeta"><h3>No se ha podido cargar</h3><p class="suave">${textoError(e)}</p><button class="boton" id="reintentar">Reintentar</button></div></div>`;
    document.getElementById('reintentar').onclick = navegar;
  }
}

function alEntrar() {
  location.hash = '#/inicio';
  Estado.refrescar(true).catch(() => {});
  navegar();
}

export function salir(mensaje) {
  Api.olvidar();
  Estado.olvidarTodo();
  if (mensaje) aviso(mensaje);
  location.hash = '#/';
  navegar();
}

window.addEventListener('hashchange', navegar);
new MutationObserver(() => rellenar($app)).observe($app, { childList: true, subtree: true });
window.addEventListener('bocao:salir', (e) => salir(e.detail));
window.addEventListener('online', () => aviso('Vuelves a tener conexión'));
window.addEventListener('offline', () => aviso('Sin conexión: verás lo último guardado'));

if ('serviceWorker' in navigator) {
  // Actualización automática: si se publica una versión nueva, la app se recarga sola (sin cerrarla).
  const habiaVersion = !!navigator.serviceWorker.controller;
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaVersion || recargando) return;
    const editando = /^#\/(editar|nueva|importar|cocinar|libro)/.test(location.hash);
    if (editando) return; // no perder lo que se está escribiendo: se actualizará al volver a abrir
    recargando = true; location.reload();
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
aplicarTema();
// Android: lo que se comparte con Bocao (menú Compartir) llega como ?compartido_url=…&compartido_texto=…
if (/compartido_/.test(location.search)) {
  const q = new URLSearchParams(location.search);
  const texto = [q.get('compartido_titulo'), q.get('compartido_texto'), q.get('compartido_url')].filter(Boolean).join(' ');
  const url = (/https?:\/\/\S+/.exec(texto) || [''])[0];
  history.replaceState(null, '', location.pathname);
  if (url && !/instagram|tiktok|youtu|facebook|fb\.watch|pinterest|pin\.it/i.test(url)) { pasarEntrada({ url, auto: true }); location.hash = '#/importar/enlace'; }
  else if (texto) Api.llamar('bandeja.anadir', { texto, origen: 'android' }).then(() => { aviso('Guardado en tu bandeja'); location.hash = '#/bandeja'; }).catch((e) => aviso(textoError(e), 'error'));
}
navegar();
if (Api.token()) Estado.refrescar(true).catch((e) => { if (e && e.codigo === 'sin_sesion') salir('Tu sesión ha caducado. Vuelve a entrar.'); });

/** Corazón de favorita en tarjetas y ficha (0.15): un toque y listo; deshace si falla. */
export async function alternarFavorita(id, b) {
  const r = (Estado.inicio && Estado.inicio.recetas.find((x) => x.id === id)) || Estado.receta(id) || {};
  const ahora = !r.favorita;
  document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach((x) => pintarCorazon(x, ahora));
  if (b) pintarCorazon(b, ahora);
  Estado.actualizarResumen(id, { favorita: ahora });
  aviso(ahora ? 'Añadida a favoritas' : 'Quitada de favoritas');
  try { await Api.llamar('favoritos.marcar', { receta_id: id, favorita: ahora }); }
  catch (e) {
    Estado.actualizarResumen(id, { favorita: !ahora });
    document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach((x) => pintarCorazon(x, !ahora));
    if (b) pintarCorazon(b, !ahora);
    aviso(textoError(e), 'error');
  }
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-fav]');
  if (!b) return;
  ev.preventDefault(); ev.stopPropagation();
  alternarFavorita(b.dataset.fav, b);
}, true);
