// Utilidades de interfaz: escape, avisos, formato de tiempos y cantidades, tarjetas de receta.
import { icono } from './iconos.js';

/** Escapa texto para meterlo en HTML. TODO lo que venga de datos pasa por aquí. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function aviso(texto, tipo = '') {
  const el = document.getElementById('aviso');
  el.textContent = texto;
  el.className = 'aviso ' + tipo;
  el.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => { el.hidden = true; }, 3400);
}

export const textoError = (e) => (e && e.mensaje) || (e && e.message) || 'Algo ha fallado.';

/** Desactiva el botón mientras dura la tarea. */
export async function ocupado(boton, fn) {
  if (!boton || boton.disabled) return;
  const html = boton.innerHTML;
  boton.disabled = true;
  boton.classList.add('cargando');
  try { return await fn(); } finally { boton.disabled = false; boton.classList.remove('cargando'); boton.innerHTML = html; }
}

export function minutos(m) {
  if (!m) return '';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function hace(iso) {
  if (!iso) return '';
  const d = (Date.now() - new Date(iso)) / 1000;
  if (d < 60) return 'ahora';
  if (d < 3600) return `hace ${Math.round(d / 60)} min`;
  if (d < 86400) return `hace ${Math.round(d / 3600)} h`;
  if (d < 86400 * 30) return `hace ${Math.round(d / 86400)} d`;
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

const FRAC = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];
const UNIDADES_FRACCION = ['', 'unidad', 'taza', 'cucharada', 'cucharadita', 'vaso', 'lata', 'sobre', 'diente', 'pizca', 'manojo', 'rama', 'hoja'];
const UNIDADES_DECIMALES = ['kg', 'l']; // 0.15.1: «1,2 kg» y no «1 ¼ kg»

/** Cantidad legible: fracciones para tazas, cucharadas y unidades; redondeo práctico para gramos y mililitros. */
export function cantidad(n, unidad = '') {
  if (n === null || n === undefined || n === '') return '';
  if (UNIDADES_FRACCION.includes(unidad)) {
    const ent = Math.floor(n + 1e-9), dec = n - ent;
    if (dec < 0.06) return String(ent || '');
    if (dec > 0.94) return String(ent + 1);
    const [, s] = FRAC.reduce((m, f) => (Math.abs(f[0] - dec) < Math.abs(m[0] - dec) ? f : m));
    return (ent ? ent + ' ' : '') + s;
  }
  if (UNIDADES_DECIMALES.includes(unidad)) return String(Math.round(n * 100) / 100).replace('.', ',');
  if (n >= 100) return String(Math.round(n / 5) * 5);
  if (n >= 10) return String(Math.round(n));
  return String(Math.round(n * 10) / 10).replace('.', ',');
}

const PLURAL = { taza: 'tazas', cucharada: 'cucharadas', cucharadita: 'cucharaditas', vaso: 'vasos', lata: 'latas', sobre: 'sobres', diente: 'dientes', pizca: 'pizcas', manojo: 'manojos', rama: 'ramas', hoja: 'hojas', loncha: 'lonchas', rebanada: 'rebanadas', puñado: 'puñados', chorro: 'chorros' };
export function unidad(u, n) {
  if (!u || u === 'unidad') return '';
  return n > 1.01 && PLURAL[u] ? PLURAL[u] : u;
}

/** Clase de «foto» provisional estable para cada receta (hasta que tenga foto real, 0.2). */
export function claseFoto(id = '') {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 'f-' + ((h % 5) + 1);
}

const ESTADO_PERSONAL = { PENDIENTE: 'Por probar', PROBADA: 'Probada', HABITUAL: 'Habitual' };

export function tarjetaReceta(r, variante = '') {
  const meta = [r.t_total_min ? icono('reloj') + minutos(r.t_total_min) : '', r.raciones ? icono('raciones') + r.raciones : ''].filter(Boolean).join('<span class="punto">·</span>');
  if (variante === 'lista') {
    return `<a class="fila-receta" href="#/receta/${encodeURIComponent(r.id)}">
      <div class="foto ${claseFoto(r.id)}">${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" alt="" loading="lazy">` : ''}</div>
      <div><h4>${esc(r.nombre)}</h4><small>${meta}${r.autor ? `<span class="punto">·</span>${esc(r.autor)}` : ''}</small>
      <div class="chips">${r.favorita ? `<span class="chip chip-acento">${icono('corazon')}Favorita</span>` : ''}${r.estado_personal ? `<span class="chip">${ESTADO_PERSONAL[r.estado_personal]}</span>` : ''}${r.es_familiar ? '<span class="chip">Familiar</span>' : ''}${r.es_demo ? '<span class="chip chip-demo">Ejemplo</span>' : ''}</div></div></a>`;
  }
  return `<a class="tarjeta-receta ${variante}" href="#/receta/${encodeURIComponent(r.id)}">
    <div class="foto ${claseFoto(r.id)}">${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" alt="" loading="lazy">` : ''}${r.es_familiar ? '<span class="chip chip-sobre-foto">Familiar</span>' : ''}${r.es_demo ? '<span class="chip chip-sobre-foto chip-demo">Ejemplo</span>' : ''}${r.solo_compartida ? '' : `<button type="button" class="corazon-foto${r.favorita ? ' activo' : ''}" data-fav="${esc(r.id)}" aria-pressed="${!!r.favorita}" aria-label="${r.favorita ? 'Quitar de favoritas' : 'Añadir a favoritas'}">${icono('corazon')}</button>`}</div>
    <h4>${esc(r.nombre)}</h4><small>${meta}</small></a>`;
}

/**
 * Corazón de favorita (0.15): un toque la marca o la quita, sin abrir nada. Sirve para la ficha y para las tarjetas.
 * La llamada al servidor la hace quien la usa (app.js), para no mezclar la interfaz con la API aquí.
 */
export function pintarCorazon(b, favorita) {
  b.classList.toggle('activo', favorita);
  b.setAttribute('aria-pressed', favorita);
  b.setAttribute('aria-label', favorita ? 'Quitar de favoritas' : 'Añadir a favoritas');
}

export function vacio(ico, titulo, texto, accion = '') {
  return `<div class="vacio">${icono(ico)}<h3>${esc(titulo)}</h3><p class="suave">${esc(texto)}</p>${accion}</div>`;
}

export const instalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const plataforma = () => (/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Ordenador');

/** Hoja inferior reutilizable. Devuelve el elemento para enlazar eventos. */
let cierreHoja = null; // 0.20: si se abre otra hoja mientras se cierra la anterior, no se borra la nueva
export function abrirHoja(html) {
  const capa = document.getElementById('hoja');
  clearTimeout(cierreHoja);
  capa.innerHTML = `<div class="hoja-fondo" data-cerrar></div><div class="hoja-panel" role="dialog" aria-modal="true"><span class="asa"></span>${html}</div>`;
  capa.hidden = false;
  requestAnimationFrame(() => capa.classList.add('abierta'));
  capa.querySelectorAll('[data-cerrar]').forEach((b) => { b.onclick = cerrarHoja; });
  return capa.querySelector('.hoja-panel');
}
export function cerrarHoja() {
  const capa = document.getElementById('hoja');
  capa.classList.remove('abierta');
  clearTimeout(cierreHoja);
  cierreHoja = setTimeout(() => { capa.hidden = true; capa.innerHTML = ''; }, 200);
}

/**
 * Confirmación con una hoja de Bocao en vez del aviso del navegador (0.15.1). Devuelve una promesa: true si se acepta.
 * confirmar({ titulo, texto, si: 'Borrar', peligro: true })
 */
export function confirmar({ titulo, texto = '', si = 'Aceptar', no = 'Cancelar', peligro = true } = {}) {
  return new Promise((ok) => {
    const panel = abrirHoja(`<h2 class="hoja-titulo">${esc(titulo)}</h2>${texto ? `<p class="suave">${esc(texto)}</p>` : ''}
      <button class="boton boton-ancho${peligro ? ' boton-peligro' : ''}" id="c-si">${esc(si)}</button>
      <button class="boton boton-sec boton-ancho" data-cerrar>${esc(no)}</button>`);
    let hecho = false;
    const fin = (v) => { if (hecho) return; hecho = true; cerrarHoja(); ok(v); };
    panel.querySelector('#c-si').onclick = () => fin(true);
    document.querySelectorAll('#hoja [data-cerrar]').forEach((b) => { b.onclick = () => fin(false); });
  });
}

/** Pedir un texto con una hoja de Bocao (en vez de prompt). Devuelve el texto o null si se cancela. */
export function pedirTexto({ titulo, valor = '', etiqueta = '', si = 'Guardar', max = 80 } = {}) {
  return new Promise((ok) => {
    const panel = abrirHoja(`<h2 class="hoja-titulo">${esc(titulo)}</h2>
      <form id="pt-f" class="formulario">${etiqueta ? `<label class="etiqueta-campo" for="pt-t">${esc(etiqueta)}</label>` : ''}
        <input id="pt-t" maxlength="${max}" autocomplete="off" value="${esc(valor)}">
        <button class="boton boton-ancho" type="submit">${esc(si)}</button>
        <button class="boton boton-sec boton-ancho" type="button" data-cerrar>Cancelar</button></form>`);
    let hecho = false;
    const fin = (v) => { if (hecho) return; hecho = true; cerrarHoja(); ok(v); };
    panel.querySelector('#pt-f').onsubmit = (ev) => { ev.preventDefault(); const t = panel.querySelector('#pt-t').value.trim(); if (t) fin(t); };
    document.querySelectorAll('#hoja [data-cerrar]').forEach((b) => { b.onclick = () => fin(null); });
    setTimeout(() => { const i = panel.querySelector('#pt-t'); i.focus(); i.select(); }, 50);
  });
}

/**
 * Rutas por las que se ha pasado (0.15.2), para que «volver» lleve a donde estabas (un menú, una colección, el plan…)
 * y no siempre al Recetario. Lo rellena el enrutador de app.js.
 */
export const historial = [];
export function anotarRuta(hash) {
  if (historial[historial.length - 1] !== hash) historial.push(hash);
  if (historial.length > 30) historial.shift();
}
/** La última ruta que no sea la pantalla actual ni sus hijas (editar, cocinar, cronograma de esta receta). */
export function rutaVolver(propias, porDefecto) {
  for (let i = historial.length - 1; i >= 0; i--) {
    const h = historial[i];
    if (!propias.some((p) => h === p || h.startsWith(p + '/'))) return h;
  }
  return porDefecto;
}

export function iniciales(nombre = '') {
  return String(nombre).trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase() || '·';
}
