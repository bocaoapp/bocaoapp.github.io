// Inicio: saludo, buscador, tarjeta protagonista, atajos y secciones (favoritas, por probar, últimas, colecciones, familiares, de la familia).
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, tarjetaReceta, vacio, iniciales, claseFoto, minutos } from '../ui.js';
import { abrirAnadir } from './anadir.js';
import { tarjetaColeccion } from './recetario.js';
import { tarjetaMenu } from './menu.js';
import { catalogo } from '../clasificacion.js';

/** Secciones del inicio (cada persona puede ocultarlas en Perfil). */
export const SECCIONES = [['categorias', 'Categorías'], ['menus', 'Próximos menús'], ['favoritas', 'Tus favoritas'], ['pendientes', 'Por probar'], ['ultimas', 'Últimas recetas'], ['colecciones', 'Colecciones'], ['familiares', 'Recetas familiares'], ['familia', 'De la familia']];

const carrusel = (titulo, enlace, lista) => lista.length ? `<h3 class="seccion">${titulo} <a href="${enlace}">Ver todas</a></h3>
  <div class="carrusel">${lista.map((r) => tarjetaReceta(r, 'mini')).join('')}</div>` : '';

function saludo() {
  const h = new Date().getHours();
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
}

export async function pintarInicio($app, params, vigente) {
  const pintar = () => {
    if (!vigente()) return;
    const d = Estado.inicio;
    if (!d) { $app.innerHTML = `<div class="contenido"><div class="esqueleto esqueleto-alto"></div><div class="esqueleto esqueleto-bajo"></div><div class="esqueleto esqueleto-bajo"></div></div>`; return; }
    const u = d.usuario;
    const recetas = d.recetas;
    const ocultas = new Set((u.preferencias && u.preferencias.ocultas) || []);
    const ver = (k) => !ocultas.has(k);
    const ultimas = recetas.slice(0, 8);
    const familiares = recetas.filter((r) => r.es_familiar).slice(0, 4);
    const favoritas = recetas.filter((r) => r.favorita).slice(0, 10);
    const pendientes = recetas.filter((r) => r.estado_personal === 'PENDIENTE').slice(0, 10);
    const deOtros = recetas.filter((r) => r.autor_id !== u.id && !r.es_demo).slice(0, 8);
    const porId = Object.fromEntries(recetas.map((r) => [r.id, r]));
    const colecciones = (d.colecciones || []).slice(0, 6);
    const hoy = new Date().toISOString().slice(0, 10);
    const menus = (d.menus || []).filter((m) => !m.fecha || m.fecha >= hoy).slice(0, 3);
    const cuentaCat = {};
    recetas.forEach((r) => (r.categorias || []).forEach((c) => { cuentaCat[c] = (cuentaCat[c] || 0) + 1; }));
    const categorias = catalogo().categorias.filter(([k]) => cuentaCat[k]);
    const hayDemo = recetas.some((r) => r.es_demo);
    $app.innerHTML = `<div class="contenido">
      <header class="cab-inicio">
        <img class="logo logo-claro-tema" src="marca/logo.svg" alt="${esc(d.app.nombre)}" width="98" height="30">
        <img class="logo logo-oscuro" src="marca/logo-claro.svg" alt="" width="98" height="30">
        <a class="avatar" href="#/perfil" aria-label="Perfil">${esc(iniciales(u.nombre))}</a>
      </header>
      <h1 class="saludo">${saludo()}, ${esc(u.nombre)}</h1>
      <a class="buscador" href="#/recetario/buscar">${icono('buscar')}<span>Plato, ingrediente o persona</span></a>

      <section class="heroe">
        <span class="etiqueta">Tu recetario</span>
        <h2 class="heroe-titulo">${recetas.length ? `${recetas.length} receta${recetas.length === 1 ? '' : 's'} a mano` : 'Empieza tu recetario'}</h2>
        <div class="chips">
          <span class="chip chip-heroe">${icono('editar')}${d.estadisticas.mias} tuyas</span>
          <span class="chip chip-heroe">${icono('corazon')}${d.estadisticas.favoritas || 0} favorita${d.estadisticas.favoritas === 1 ? '' : 's'}</span>
          ${d.estadisticas.pendientes ? `<span class="chip chip-heroe">${icono('reloj')}${d.estadisticas.pendientes} por probar</span>` : ''}
        </div>
        <button class="boton boton-heroe boton-ancho" id="b-anadir">${icono('mas')}Añadir una receta</button>
      </section>

      <div class="atajos">
        <button class="atajo" data-anadir>${icono('enlace')}Enlace</button>
        <button class="atajo" data-anadir>${icono('camara')}Foto</button>
        <button class="atajo" data-anadir>${icono('idea')}Asistente</button>
      </div>

      ${ver('categorias') && categorias.length ? `<h3 class="seccion">Categorías</h3>
        <div class="carrusel carrusel-categorias">${categorias.map(([k, t]) => `<a class="tarjeta-categoria cat-${k}" href="#/recetario/cat/${k}"><b>${t}</b><small>${cuentaCat[k]}</small></a>`).join('')}</div>` : ''}
      ${ver('menus') && menus.length ? `<h3 class="seccion">Próximos menús <a href="#/recetario/menus">Ver todos</a></h3>
        <div class="lista-menus">${menus.map(tarjetaMenu).join('')}</div>` : ''}
      ${ver('favoritas') ? carrusel('Tus favoritas', '#/recetario/favoritas', favoritas) : ''}
      ${ver('pendientes') ? carrusel('Por probar', '#/recetario/PENDIENTE', pendientes) : ''}
      ${!recetas.length ? vacio('libro', 'Aún no hay recetas', 'Cuando añadas o te compartan recetas, aparecerán aquí.') : ver('ultimas') ? carrusel('Últimas recetas', '#/recetario', ultimas) : ''}
      ${ver('colecciones') && colecciones.length ? `<h3 class="seccion">Colecciones <a href="#/recetario/colecciones">Ver todas</a></h3>
        <div class="carrusel carrusel-colecciones">${colecciones.map((c) => tarjetaColeccion(c, porId)).join('')}</div>` : ''}

      ${ver('familiares') && familiares.length ? `<h3 class="seccion">Recetas familiares</h3>
        <div class="lista-familiar">${familiares.map((r) => `<a class="familiar" href="#/receta/${encodeURIComponent(r.id)}">
          <div class="foto ${claseFoto(r.id)}">${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" alt="" loading="lazy">` : ''}</div>
          <div><span class="chip chip-acento">${esc(r.autoria_original || r.autor || 'Familia')}</span><h4>${esc(r.nombre)}</h4>
          <small>${esc(r.subtitulo || minutos(r.t_total_min))}</small></div></a>`).join('')}</div>` : ''}

      ${ver('familia') ? carrusel('De la familia', '#/recetario/otras', deOtros) : ''}

      ${hayDemo ? `<p class="nota">${icono('info')}<span>Las recetas marcadas como «Ejemplo» son de demostración${u.es_propietario ? ': puedes borrarlas desde Perfil → Administración.' : '.'}</span></p>` : ''}
    </div>`;
    document.getElementById('b-anadir').onclick = abrirAnadir;
    $app.querySelectorAll('[data-anadir]').forEach((b) => { b.onclick = abrirAnadir; });
  };
  pintar();
  const quitar = Estado.alCambiar(pintar);
  try { await Estado.refrescar(); } finally { setTimeout(quitar, 0); }
  pintar();
}
