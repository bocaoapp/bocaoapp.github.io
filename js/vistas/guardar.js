// Hoja «Guardar» de una receta: favorita, estado (pendiente/probada/habitual), colecciones y notas privadas.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, aviso, textoError, abrirHoja, cerrarHoja, ocupado } from '../ui.js';
import { editarMenu } from './menu.js';
import { nombreApartado, apartadoDe } from '../clasificacion.js';

export const COLORES = ['verde', 'terracota', 'mostaza', 'salvia', 'ciruela', 'arena'];
const ESTADOS = [['', 'Sin marcar'], ['PENDIENTE', 'Por probar'], ['PROBADA', 'Probada'], ['HABITUAL', 'Habitual']];

/** r: receta completa (de recetas.ver). alCambiar(r) se llama con los datos nuevos. */
export function abrirGuardar(r, alCambiar) {
  let estado = r.estado_personal || '';
  let favorita = !!r.favorita;
  const enColecciones = new Set([...(r.colecciones || []), ...Estado.colecciones.filter((c) => c.recetas.includes(r.id)).map((c) => c.id)]);
  // Tus colecciones y las compartidas contigo con permiso de editar (0.10)
  const mias = () => Estado.colecciones.filter((c) => c.mia || c.permiso === 'EDITAR');

  const marcar = async (cambios) => {
    Object.assign(r, cambios);
    Estado.actualizarResumen(r.id, cambios);
    alCambiar(r);
    try { await Api.llamar('favoritos.marcar', { receta_id: r.id, ...cambios }); } catch (e) { aviso(textoError(e), 'error'); }
  };

  const pintar = () => {
    const panel = abrirHoja(`<h2 class="hoja-titulo">Guardar</h2>
      <button class="boton boton-ancho ${favorita ? '' : 'boton-sec'}" id="g-fav">${icono('corazon')}${favorita ? 'En tus favoritas' : 'Añadir a favoritas'}</button>
      <div><label class="etiqueta-campo">Para ti, esta receta está…</label>
        <div class="segmentado segmentado-4" role="radiogroup">${ESTADOS.map(([k, t]) => `<button role="radio" data-estado="${k}" aria-checked="${estado === k}">${t}</button>`).join('')}</div></div>
      <div><label class="etiqueta-campo">Tus colecciones</label>
        <div class="lista-colecciones">${mias().map((c) => `<label class="casilla"><input type="checkbox" data-col="${esc(c.id)}" ${enColecciones.has(c.id) ? 'checked' : ''}><span class="punto-color color-${esc(c.color)}"></span>${esc(c.nombre)}${c.mia ? '' : ` <small class="suave">· de ${esc(c.propietario)}</small>`}</label>`).join('') || '<p class="suave">Aún no tienes colecciones.</p>'}</div>
        <form class="fila nueva-col" id="g-nueva"><input id="g-nombre" maxlength="60" placeholder="Nueva colección (p. ej. Navidad)"><button class="boton boton-sec boton-peq" id="g-crear">${icono('mas')}Crear</button></form></div>
      <div><label class="etiqueta-campo">Tus menús <small class="suave">(irá a ${esc(nombreApartado(apartadoDe(r)).toLowerCase())})</small></label>
        <div class="lista-colecciones">${Estado.menus.filter((m) => m.mia || m.permiso === 'EDITAR').map((m) => `<label class="casilla"><input type="checkbox" data-menu="${esc(m.id)}" ${m.recetas.includes(r.id) ? 'checked' : ''}>${icono('cocinar')}${esc(m.nombre)}${m.mia ? '' : ` <small class="suave">· de ${esc(m.propietario)}</small>`}</label>`).join('') || '<p class="suave">Aún no tienes menús.</p>'}</div>
        <button class="boton boton-sec boton-peq separado" id="g-nuevo-menu">${icono('mas')}Nuevo menú con esta receta</button></div>
      <div><label class="etiqueta-campo" for="g-notas">Notas privadas (solo las ves tú)</label>
        <textarea id="g-notas" rows="3" maxlength="3000" placeholder="La próxima vez, menos sal…">${esc(r.notas_privadas || '')}</textarea>
        <button class="boton boton-sec boton-peq separado" id="g-guardar-notas">Guardar notas</button></div>
      <button class="boton boton-sec boton-ancho" data-cerrar>Listo</button>`);
    panel.querySelector('#g-fav').onclick = () => { favorita = !favorita; marcar({ favorita }); pintar(); aviso(favorita ? 'Añadida a favoritas' : 'Quitada de favoritas'); };
    panel.querySelectorAll('[data-estado]').forEach((b) => { b.onclick = () => { estado = b.dataset.estado; marcar({ estado_personal: estado }); panel.querySelectorAll('[data-estado]').forEach((x) => x.setAttribute('aria-checked', x === b)); }; });
    panel.querySelectorAll('[data-col]').forEach((c) => {
      c.onchange = async () => {
        const id = c.dataset.col, dentro = c.checked;
        dentro ? enColecciones.add(id) : enColecciones.delete(id);
        r.colecciones = [...enColecciones];
        const col = Estado.colecciones.find((x) => x.id === id);
        if (col) col.recetas = dentro ? [r.id, ...col.recetas.filter((x) => x !== r.id)] : col.recetas.filter((x) => x !== r.id);
        try { await Api.llamar('colecciones.receta', { coleccion_id: id, receta_id: r.id, dentro }); aviso(dentro ? `Guardada en ${col ? col.nombre : 'la colección'}` : 'Quitada de la colección'); Estado.refrescar(true).catch(() => {}); }
        catch (e) { c.checked = !dentro; aviso(textoError(e), 'error'); }
      };
    });
    panel.querySelectorAll('[data-menu]').forEach((c) => {
      c.onchange = async () => {
        const dentro = c.checked;
        try {
          await Api.llamar('menus.plato', { menu_id: c.dataset.menu, receta_id: r.id, quitar: !dentro });
          const m = Estado.menus.find((x) => x.id === c.dataset.menu);
          aviso(dentro ? `Añadida al menú ${m ? m.nombre : ''}` : 'Quitada del menú');
          Estado.refrescar(true).catch(() => {});
        } catch (e) { c.checked = !dentro; aviso(textoError(e), 'error'); }
      };
    });
    panel.querySelector('#g-nuevo-menu').onclick = () => editarMenu(null, () => { aviso('Menú creado con esta receta'); }, r.id);
    panel.querySelector('#g-nueva').onsubmit = (ev) => {
      ev.preventDefault();
      const nombre = panel.querySelector('#g-nombre').value.trim();
      if (!nombre) return;
      ocupado(panel.querySelector('#g-crear'), async () => {
        try {
          const res = await Api.llamar('colecciones.guardar', { nombre, color: COLORES[mias().length % COLORES.length], receta_id: r.id });
          enColecciones.add(res.datos.coleccion.id);
          r.colecciones = [...enColecciones];
          await Estado.refrescar(true);
          aviso(`Colección «${nombre}» creada`);
          pintar();
        } catch (e) { aviso(textoError(e), 'error'); }
      });
    };
    panel.querySelector('#g-guardar-notas').onclick = (ev) => ocupado(ev.currentTarget, async () => {
      const notas = panel.querySelector('#g-notas').value;
      r.notas_privadas = notas;
      try { await Api.llamar('favoritos.marcar', { receta_id: r.id, notas_privadas: notas }); Estado.guardarReceta(r); alCambiar(r); aviso('Notas guardadas'); } catch (e) { aviso(textoError(e), 'error'); }
    });
  };
  pintar();
}

export { cerrarHoja };
