// «Al plan» desde una receta (0.17): elegir día, comida o cena y raciones sin pasar por la Semana.
// Va al plan que tengas abierto en la Semana (el tuyo si no has cambiado).
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, abrirHoja, cerrarHoja, aviso, textoError, ocupado } from '../ui.js';

const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } };
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Los próximos 7 días: [fecha, etiqueta]. */
export function diasPlan(hoy = new Date()) {
  return Array.from({ length: 7 }, (_, k) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + k, 12);
    const t = k === 0 ? 'Hoy' : k === 1 ? 'Mañana' : d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }).replace('.', '').replace(/^\w/, (c) => c.toUpperCase());
    return [isoLocal(d), t];
  });
}

export function abrirAlPlan(r, racionesActuales) {
  const dias = diasPlan();
  let fecha = dias[0][0], comida = new Date().getHours() >= 16 ? 'CENA' : 'COMIDA', n = racionesActuales || r.raciones || 2;
  const planId = leer('bocao_plan_id', '') || '';
  const panel = abrirHoja(`<h2 class="hoja-titulo">Añadir al plan</h2>
    <p class="suave">${esc(r.nombre)}</p>
    <label class="etiqueta-campo">Día</label>
    <div class="pildoras pildoras-duracion" id="ap-dias">${dias.map(([f, t]) => `<button type="button" class="pildora" data-f="${f}">${esc(t)}</button>`).join('')}</div>
    <label class="etiqueta-campo">Comida o cena</label>
    <div class="segmentado" role="radiogroup">${[['COMIDA', 'Comida', 'sol'], ['CENA', 'Cena', 'luna']].map(([k, t, ic]) => `<button type="button" role="radio" data-c="${k}">${icono(ic)}${t}</button>`).join('')}</div>
    <div class="raciones separado"><span>Raciones</span><div class="contador"><button type="button" id="ap-menos" aria-label="Menos">−</button><b id="ap-n">${n}</b><button type="button" id="ap-mas" aria-label="Más">+</button></div></div>
    <button class="boton boton-ancho" id="ap-ok">${icono('plan')}Añadir al plan</button>
    <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
  const pinta = () => {
    panel.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === fecha));
    panel.querySelectorAll('[data-c]').forEach((b) => b.setAttribute('aria-checked', b.dataset.c === comida));
    panel.querySelector('#ap-n').textContent = n;
  };
  panel.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { fecha = b.dataset.f; pinta(); }; });
  panel.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { comida = b.dataset.c; pinta(); }; });
  panel.querySelector('#ap-menos').onclick = () => { n = Math.max(1, n - 1); pinta(); };
  panel.querySelector('#ap-mas').onclick = () => { n = Math.min(50, n + 1); pinta(); };
  panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
  panel.querySelector('#ap-ok').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    try {
      await Api.llamar('plan.poner', { plan_id: planId, fecha, comida, receta_id: r.id, raciones: n });
      Estado.actualizadoEn = 0; // el inicio vuelve a pedir «Hoy en el plan»
      cerrarHoja();
      const d = dias.find((x) => x[0] === fecha)[1];
      aviso(`Añadida al plan · ${d.toLowerCase() === 'hoy' || d === 'Mañana' ? d.toLowerCase() : d} · ${comida === 'CENA' ? 'cena' : 'comida'}`);
    } catch (e) {
      if ((e.codigo === 'no_encontrado' || e.codigo === 'sin_permiso') && planId) { try { localStorage.setItem('bocao_plan_id', '""'); } catch (x) { /* nada */ } }
      aviso(textoError(e), 'error');
    }
  });
  pinta();
}
