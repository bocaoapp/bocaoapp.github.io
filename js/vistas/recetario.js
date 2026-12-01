// Recetario: todas las recetas visibles, con búsqueda y filtros rápidos (en el móvil, sin servidor).
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { tarjetaReceta, vacio } from '../ui.js';

const FILTROS = [
  ['todas', 'Todas'], ['mias', 'Mías'], ['familiares', 'Familiares'], ['otras', 'De otros']
];
const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export async function pintarRecetario($app, params, vigente) {
  let filtro = 'todas';
  let consulta = '';
  const pintarLista = () => {
    const d = Estado.inicio;
    const yo = d && d.usuario.id;
    const q = normalizar(consulta);
    const lista = (d ? d.recetas : []).filter((r) => {
      if (filtro === 'mias' && r.autor_id !== yo) return false;
      if (filtro === 'familiares' && !r.es_familiar) return false;
      if (filtro === 'otras' && r.autor_id === yo) return false;
      return !q || normalizar([r.nombre, r.subtitulo, r.autor, r.autoria_original].join(' ')).includes(q);
    });
    const $l = document.getElementById('lista');
    if (!$l) return;
    if (!d) { $l.innerHTML = '<div class="esqueleto esqueleto-bajo"></div><div class="esqueleto esqueleto-bajo"></div>'; return; }
    $l.innerHTML = lista.length ? `<div class="rejilla">${lista.map((r) => tarjetaReceta(r)).join('')}</div>`
      : vacio('buscar', q ? 'Sin resultados' : 'Nada por aquí', q ? 'Prueba con otra palabra. La búsqueda por ingrediente llega en la 0.3.' : 'Todavía no hay recetas en este apartado.');
    document.getElementById('cuenta').textContent = d ? `${lista.length} de ${d.recetas.length}` : '';
  };
  $app.innerHTML = `<div class="contenido">
    <h1 class="titulo-pagina">Recetario</h1>
    <label class="buscador"><span class="sr">Buscar</span>${icono('buscar')}<input id="q" type="search" placeholder="Buscar por nombre o persona" autocomplete="off"></label>
    <div class="filtros" role="tablist">${FILTROS.map(([k, t]) => `<button role="tab" data-f="${k}" aria-selected="${k === filtro}">${t}</button>`).join('')}</div>
    <p class="seccion"><span>Recetas</span><span id="cuenta"></span></p>
    <div id="lista"></div>
    <p class="nota">${icono('info')}<span>Colecciones, favoritas y pendientes de probar llegan en la versión 0.3.</span></p>
  </div>`;
  const $q = document.getElementById('q');
  $q.oninput = () => { consulta = $q.value; pintarLista(); };
  if (params[0] === 'buscar') setTimeout(() => $q.focus(), 50);
  $app.querySelectorAll('[data-f]').forEach((b) => {
    b.onclick = () => { filtro = b.dataset.f; $app.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-selected', x === b)); pintarLista(); };
  });
  pintarLista();
  const quitar = Estado.alCambiar(() => vigente() && pintarLista());
  try { await Estado.refrescar(); } finally { setTimeout(quitar, 0); }
  if (vigente()) pintarLista();
}

