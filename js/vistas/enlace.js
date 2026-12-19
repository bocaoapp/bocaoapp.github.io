// Enlace para compartir una receta con quien no usa Bocao (0.16): crear, ver con su QR, cambiar la duración y anular.
// Solo quien creó la receta (lo comprueba también el servidor). Uno activo por receta; 30 días por defecto.
import { Api } from '../api.js';
import { icono } from '../iconos.js';
import { esc, abrirHoja, cerrarHoja, aviso, textoError, ocupado, confirmar } from '../ui.js';
import qrcode from '../vendor/qrcode.js';

export const DURACIONES = [[1, '1 día'], [7, '7 días'], [30, '30 días'], [90, '3 meses'], [365, '1 año']];
const fecha = (iso) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const diasHasta = (iso) => Math.max(0, Math.round((new Date(iso) - Date.now()) / 86400000));

export function svgQR(texto) {
  const c = qrcode(0, 'M');
  c.addData(texto);
  c.make();
  return c.createSvgTag({ scalable: true, margin: 2 });
}

/** Hoja del enlace de una receta. */
export async function abrirEnlace(r) {
  let enlace = null, dias = 30;
  const panel = abrirHoja(`<h2 class="hoja-titulo">Enlace para compartir</h2><div id="e-cuerpo"><div class="esqueleto esqueleto-bajo"></div></div>`);
  const pintar = () => {
    const $c = panel.querySelector('#e-cuerpo');
    if (!enlace) {
      $c.innerHTML = `<p class="suave">Quien tenga el enlace verá esta receta completa (foto, ingredientes y pasos) sin necesitar Bocao. No verá nada más tuyo. Podrás anularlo cuando quieras.</p>
        <label class="etiqueta-campo">¿Cuánto tiempo funciona?</label>
        <div class="pildoras pildoras-duracion">${DURACIONES.map(([d, t]) => `<button type="button" class="pildora" data-dias="${d}" aria-pressed="${d === dias}">${t}</button>`).join('')}</div>
        <button class="boton boton-ancho" id="e-crear">${icono('compartir')}Crear enlace</button>
        <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`;
      $c.querySelectorAll('[data-dias]').forEach((b) => { b.onclick = () => { dias = Number(b.dataset.dias); pintar(); }; });
      $c.querySelector('#e-crear').onclick = (ev) => ocupado(ev.currentTarget, async () => {
        try { enlace = (await Api.llamar('enlaces.crear', { receta_id: r.id, dias })).datos.enlace; aviso('Enlace creado'); pintar(); }
        catch (e) { aviso(textoError(e), 'error'); }
      });
    } else {
      const quedan = diasHasta(enlace.caduca);
      $c.innerHTML = `<div class="qr-enlace" role="img" aria-label="Código QR del enlace">${svgQR(enlace.url)}</div>
        <div class="enlace-url"><span>${esc(enlace.url)}</span></div>
        <div class="fila-botones">
          <button class="boton" id="e-copiar">${icono('texto')}Copiar enlace</button>
          ${navigator.share ? `<button class="boton boton-sec" id="e-compartir">${icono('compartir')}Compartir</button>` : ''}
        </div>
        <p class="suave pequeno">Funciona hasta el <b>${esc(fecha(enlace.caduca))}</b> (${quedan === 0 ? 'hoy' : quedan === 1 ? 'mañana' : 'quedan ' + quedan + ' días'}) · ${enlace.visitas === 1 ? '1 visita' : enlace.visitas + ' visitas'}.</p>
        <label class="etiqueta-campo">Cambiar duración (desde hoy)</label>
        <div class="pildoras pildoras-duracion">${DURACIONES.map(([d, t]) => `<button type="button" class="pildora" data-dias="${d}">${t}</button>`).join('')}</div>
        <button class="boton boton-contorno boton-ancho peligro" id="e-anular">${icono('cerrar')}Anular enlace</button>
        <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`;
      $c.querySelector('#e-copiar').onclick = async () => {
        try { await navigator.clipboard.writeText(enlace.url); aviso('Enlace copiado'); } catch (e) { aviso('No se ha podido copiar', 'error'); }
      };
      const $s = $c.querySelector('#e-compartir');
      if ($s) $s.onclick = () => navigator.share({ title: r.nombre, text: `${r.nombre} · receta compartida con Bocao`, url: enlace.url }).catch(() => {});
      $c.querySelectorAll('[data-dias]').forEach((b) => {
        b.onclick = () => ocupado(b, async () => {
          try { enlace = (await Api.llamar('enlaces.cambiar', { id: enlace.id, dias: Number(b.dataset.dias) })).datos.enlace; aviso('Duración cambiada'); pintar(); }
          catch (e) { aviso(textoError(e), 'error'); }
        });
      });
      $c.querySelector('#e-anular').onclick = async () => {
        const id = enlace.id;
        if (!(await confirmar({ titulo: '¿Anular el enlace?', texto: 'Dejará de funcionar ahora mismo para todos los que lo tengan. Podrás crear otro nuevo.', si: 'Anular enlace' }))) { abrirEnlace(r); return; }
        try { await Api.llamar('enlaces.cambiar', { id, anular: true }); aviso('Enlace anulado'); }
        catch (e) { aviso(textoError(e), 'error'); }
      };
    }
    panel.querySelectorAll('[data-cerrar]').forEach((b) => { b.onclick = cerrarHoja; });
  };
  try { enlace = (await Api.llamar('enlaces.ver', { receta_id: r.id })).datos.enlace; }
  catch (e) { aviso(textoError(e), 'error'); }
  pintar();
}

/** Lista de tus enlaces activos (Perfil). */
export async function pintarMisEnlaces($c) {
  $c.innerHTML = '<div class="esqueleto esqueleto-bajo"></div>';
  try {
    const lista = (await Api.llamar('enlaces.lista', {})).datos.enlaces;
    if (!lista.length) { $c.innerHTML = '<p class="suave">No tienes enlaces activos. Se crean desde una receta tuya: <b>Compartir → Enlace para compartir</b>.</p>'; return; }
    $c.innerHTML = `<ul class="lista-enlaces">${lista.map((e) => `<li><a href="#/receta/${encodeURIComponent(e.receta_id)}"><b>${esc(e.receta)}</b>
      <small>Hasta el ${esc(fecha(e.caduca))} · ${e.visitas === 1 ? '1 visita' : e.visitas + ' visitas'}</small></a>
      <button class="boton boton-contorno boton-peq peligro" data-anular="${esc(e.id)}" data-nombre="${esc(e.receta)}">Anular</button></li>`).join('')}</ul>`;
    $c.querySelectorAll('[data-anular]').forEach((b) => {
      b.onclick = async () => {
        if (!(await confirmar({ titulo: `¿Anular el enlace de «${b.dataset.nombre}»?`, texto: 'Dejará de funcionar ahora mismo.', si: 'Anular enlace' }))) return;
        try { await Api.llamar('enlaces.cambiar', { id: b.dataset.anular, anular: true }); aviso('Enlace anulado'); pintarMisEnlaces($c); }
        catch (e) { aviso(textoError(e), 'error'); }
      };
    });
  } catch (e) { $c.innerHTML = `<p class="suave">${esc(textoError(e))}</p>`; }
}
