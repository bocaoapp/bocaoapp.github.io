// Página pública de una receta compartida con enlace (0.16): r.html#t=CÓDIGO. Solo lectura, sin sesión.
// El código va tras «#», así que no llega a los registros de GitHub Pages; se envía solo a la API de Bocao.
import { lineaIngrediente } from './receta-texto.js';
import { minutos } from './ui.js';

const $ = document.getElementById('receta');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
const fecha = (iso) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

function error(titulo, texto) {
  document.title = 'Bocao';
  $.innerHTML = `<div class="pub-error"><div class="pub-marca">B</div><h1>${esc(titulo)}</h1><p>${esc(texto)}</p></div>`;
}

async function cargar() {
  const t = new URLSearchParams(location.hash.slice(1)).get('t') || '';
  if (!t) return error('Falta el enlace', 'Abre el enlace completo que te enviaron.');
  try {
    const r = await fetch(window.BOCAO_API, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ accion: 'publico.receta', datos: { t } }) });
    const res = await r.json();
    if (!res.ok) return error(res.codigo === 'enlace_no_valido' ? 'Este enlace ya no funciona' : 'No se ha podido abrir', res.codigo === 'enlace_no_valido'
      ? 'Ha caducado o se ha anulado. Pide a quien te lo envió un enlace nuevo.' : res.error || 'Inténtalo de nuevo en un rato.');
    pintar(res.datos.receta, res.datos.caduca);
  } catch (e) { error('Sin conexión', 'Comprueba tu conexión a internet y vuelve a abrir el enlace.'); }
}

function pintar(r, caduca) {
  document.title = r.nombre + ' · Bocao';
  let raciones = r.raciones || 0;
  const dibujar = () => {
    const factor = r.raciones && raciones ? raciones / r.raciones : 1;
    let grupo = null;
    const ings = r.ingredientes.map((i) => {
      const l = lineaIngrediente(i, factor);
      const cab = i.grupo && i.grupo !== grupo ? (grupo = i.grupo, `<li class="pub-grupo">${esc(i.grupo)}</li>`) : '';
      return `${cab}<li>${l.cant ? `<b>${esc(l.cant)}</b> ` : ''}${esc(l.nombre)}${l.extra ? ` <span class="pub-suave">(${esc(l.extra)})</span>` : ''}</li>`;
    }).join('');
    let seccion = null, n = 0;
    const pasos = r.pasos.map((p) => {
      const cab = p.seccion && p.seccion !== seccion ? (seccion = p.seccion, `<li class="pub-grupo">${esc(p.seccion)}</li>`) : '';
      n++;
      return `${cab}<li class="pub-paso"><span class="pub-num">${n}</span><div><p>${esc(p.texto)}</p>${p.consejo ? `<p class="pub-consejo">${esc(p.consejo)}</p>` : ''}</div></li>`;
    }).join('');
    const datos = [r.t_total_min ? minutos(r.t_total_min) : '', r.t_reposo_min ? 'Reposo ' + minutos(r.t_reposo_min) : '', DIFICULTAD[r.dificultad] || ''].filter(Boolean);
    $.innerHTML = `${r.foto ? `<div class="pub-foto"><img src="${r.foto}" alt=""></div>` : '<div class="pub-banda"></div>'}
      <article class="pub-ficha">
        ${r.autoria ? `<p class="pub-suave pub-autoria">Receta de <b>${esc(r.autoria)}</b></p>` : ''}
        <h1>${esc(r.nombre)}</h1>
        ${r.subtitulo ? `<p class="pub-subtitulo">${esc(r.subtitulo)}</p>` : ''}
        ${datos.length ? `<div class="pub-datos">${datos.map((d) => `<span>${esc(d)}</span>`).join('')}</div>` : ''}
        ${r.descripcion ? `<p class="pub-descripcion">${esc(r.descripcion)}</p>` : ''}
        <section><div class="pub-cab"><h2>Ingredientes</h2>
          ${r.raciones ? `<div class="pub-raciones" role="group" aria-label="Raciones"><button id="menos" aria-label="Menos raciones">−</button><b>${raciones} ${raciones === 1 ? 'ración' : 'raciones'}</b><button id="mas" aria-label="Más raciones">+</button></div>` : ''}</div>
          <ul class="pub-ings">${ings}</ul></section>
        ${pasos ? `<section><h2>Elaboración</h2><ol class="pub-pasos">${pasos}</ol></section>` : ''}
        ${r.consejos ? `<section><h2>Consejos</h2><p class="pub-texto">${esc(r.consejos)}</p></section>` : ''}
        ${r.conservacion ? `<section><h2>Conservación</h2><p class="pub-texto">${esc(r.conservacion)}</p></section>` : ''}
        <footer class="pub-pie"><span class="pub-marca">B</span><div><b>Compartida con Bocao</b><small>Recetas de la familia · este enlace funciona hasta el ${esc(fecha(caduca))}</small></div></footer>
      </article>`;
    const m = document.getElementById('menos'), p = document.getElementById('mas');
    if (m) m.onclick = () => { raciones = Math.max(1, raciones - 1); dibujar(); };
    if (p) p.onclick = () => { raciones = Math.min(99, raciones + 1); dibujar(); };
  };
  dibujar();
}

window.addEventListener('hashchange', cargar);
cargar();
