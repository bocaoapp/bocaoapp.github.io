// Inicio: saludo, buscador, tarjeta protagonista, atajos y secciones (favoritas, por probar, últimas, colecciones, familiares, de la familia).
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, tarjetaReceta, vacio, iniciales, claseFoto, minutos } from '../ui.js';
import { abrirAnadir } from './anadir.js';
import { tarjetaColeccion } from './recetario.js';
import { fechaBonita } from './menu.js';
import { tarjetaHoy } from './semana.js';
import { textoCantidad } from './compra.js';
import { catalogo, nombreCorto } from '../clasificacion.js';

/** Secciones del inicio (cada persona puede ocultarlas en Perfil). */
export const SECCIONES = [['hoy', 'Hoy en el plan de la semana'], ['compra', 'Lo que falta de la compra'], ['categorias', 'Categorías'], ['menus', 'Próximos menús'], ['favoritas', 'Tus favoritas'], ['pendientes', 'Por probar'], ['ultimas', 'Últimas recetas'], ['colecciones', 'Colecciones'], ['familiares', 'Recetas familiares'], ['familia', 'De la familia']];

const carrusel = (titulo, enlace, lista) => lista.length ? `<h3 class="seccion">${titulo} <a href="${enlace}">Ver todas</a></h3>
  <div class="carrusel">${lista.map((r) => tarjetaReceta(r, 'mini')).join('')}</div>` : '';

/** Tarjeta de la compra (0.17): cuánto falta y lo primero de la lista. Solo si queda algo. */
function tarjetaCompra(c) {
  if (!c || !c.pendientes) return '';
  const hecho = c.total ? Math.round(100 * (c.total - c.pendientes) / c.total) : 0;
  const linea = (i) => (i.cantidad ? textoCantidad(i.cantidad, i.unidad) : '');
  return `<a class="tarjeta compra-inicio" href="#/compra">
    <div class="compra-inicio-cab">${icono('carrito')}<b>Lista de la compra</b><span>Faltan ${c.pendientes}${c.total > c.pendientes ? ' de ' + c.total : ''}</span></div>
    ${c.total > c.pendientes ? `<div class="barra-progreso" role="progressbar" aria-valuenow="${hecho}" aria-valuemin="0" aria-valuemax="100"><span class="p${Math.round(hecho / 5) * 5}"></span></div>` : ''}
    <ul>${c.primeros.map((i) => `<li><span class="casilla"></span>${esc(i.nombre)}${linea(i) ? ` <small>· ${esc(linea(i))}</small>` : ''}</li>`).join('')}</ul>
    ${c.pendientes > c.primeros.length ? `<small class="suave">y ${c.pendientes - c.primeros.length} más</small>` : ''}
  </a>`;
}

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
      <section class="portada-inicio">
        <div class="portada-arriba"><span>${saludo()}, ${esc(u.nombre)}</span><a class="avatar avatar-portada" href="#/perfil" aria-label="Perfil">${esc(iniciales(u.nombre))}</a></div>
        <h1 class="portada-logo"><img src="marca/logo-blanco.svg" alt="${esc(d.app.nombre)}" width="196" height="60"></h1>
        <p class="portada-resumen">${[`${recetas.length} receta${recetas.length === 1 ? '' : 's'}`, (d.menus || []).length ? `${d.menus.length} menú${d.menus.length === 1 ? '' : 's'}` : '', d.estadisticas.favoritas ? `${d.estadisticas.favoritas} favorita${d.estadisticas.favoritas === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}</p>
        <button class="boton boton-heroe" id="b-anadir">${icono('mas')}Añadir receta</button>
      </section>
      <a class="buscador buscador-campo" href="#/recetario/buscar">${icono('buscar')}<span>Plato, ingrediente o persona</span></a>

      ${ver('hoy') ? tarjetaHoy(d.plan_hoy) : ''}
      ${ver('compra') ? tarjetaCompra(d.compra) : ''}
      ${ver('categorias') && categorias.length ? `<h3 class="seccion">Categorías</h3>
        <div class="pildoras">${categorias.map(([k]) => `<a class="pildora" href="#/recetario/cat/${k}">${esc(nombreCorto(k))} <span>${cuentaCat[k]}</span></a>`).join('')}</div>` : ''}
      ${d.estadisticas.bandeja ? `<a class="proximo-menu" href="#/bandeja"><span class="icono-menu">${icono('bandeja')}</span>
          <span><small>Bandeja de entrada</small><b>${d.estadisticas.bandeja} receta${d.estadisticas.bandeja === 1 ? '' : 's'} por importar</b></span><span class="enlace-accion">Ver</span></a>` : ''}
      ${ver('menus') && menus.length ? `<a class="proximo-menu" href="#/menu/${encodeURIComponent(menus[0].id)}">
          <span class="icono-menu">${icono('calendario')}</span>
          <span><small>Próximo menú${menus[0].fecha ? ' · ' + esc(fechaBonita(menus[0].fecha)) : ''}</small><b>${esc(menus[0].nombre)}${menus[0].comensales ? ' · ' + menus[0].comensales : ''}</b></span>
          <span class="enlace-accion">Compra</span></a>` : ''}
      ${ver('favoritas') && favoritas.length ? `<h3 class="seccion">Tus favoritas <a href="#/recetario/favoritas">Ver todas</a></h3>
        <div class="lista-recetas lista-agrupada">${favoritas.slice(0, 5).map((r) => tarjetaReceta(r, 'lista')).join('')}</div>` : ''}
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
