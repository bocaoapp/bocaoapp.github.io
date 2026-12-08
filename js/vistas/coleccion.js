// Una colección: sus recetas (solo las que la persona puede ver), con editar y borrar si es suya.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, tarjetaReceta, vacio, abrirHoja, cerrarHoja, aviso, textoError, ocupado } from '../ui.js';
import { editarColeccion } from './recetario.js';
import { textoCompartido } from './compartir-con.js';

export async function pintarColeccion($app, params, vigente) {
  const id = decodeURIComponent(params[0] || '');
  const pintar = () => {
    if (!vigente()) return;
    const d = Estado.inicio;
    if (!d) { $app.innerHTML = '<div class="contenido"><div class="esqueleto esqueleto-alto"></div></div>'; return; }
    const c = (d.colecciones || []).find((x) => x.id === id);
    if (!c) { $app.innerHTML = `<div class="contenido">${vacio('estrella', 'Colección no encontrada', 'Puede que se haya borrado o que ya no puedas verla.')}<a class="boton boton-sec boton-ancho" href="#/recetario/colecciones">Ver colecciones</a></div>`; return; }
    const porId = Object.fromEntries([...(d.recetas_compartidas || []), ...d.recetas].map((r) => [r.id, r]));
    const recetas = c.recetas.map((rid) => porId[rid]).filter(Boolean);
    $app.innerHTML = `<div class="contenido">
      <div class="barra-superior"><a class="boton-icono" href="#/recetario/colecciones" aria-label="Volver">${icono('atras')}</a>
        ${c.mia ? `<span class="fila"><button class="boton-icono" id="b-editar" aria-label="Editar colección">${icono('editar')}</button><button class="boton-icono" id="b-borrar" aria-label="Borrar colección">${icono('papelera')}</button></span>` : ''}</div>
      <div class="cab-coleccion color-${esc(c.color)}"><span class="punto-color grande color-${esc(c.color)}"></span>
        <div><h1 class="titulo-pagina">${esc(c.nombre)}</h1><p class="suave">${c.descripcion ? esc(c.descripcion) + ' · ' : ''}${recetas.length} receta${recetas.length === 1 ? '' : 's'} · ${esc(textoCompartido(c, true))}</p></div></div>
      ${recetas.length ? `<div class="rejilla">${recetas.map((r) => tarjetaReceta(r)).join('')}</div>`
        : vacio('estrella', 'Colección vacía', c.mia || c.permiso === 'EDITAR' ? 'Abre una receta y pulsa el botón Guardar para añadirla aquí.' : 'No hay recetas que puedas ver en esta colección.')}
    </div>`;
    if (c.mia) {
      document.getElementById('b-editar').onclick = () => editarColeccion(c, pintar);
      document.getElementById('b-borrar').onclick = () => {
        const panel = abrirHoja(`<h2 class="hoja-titulo">¿Borrar «${esc(c.nombre)}»?</h2>
          <p>Se borra la colección, no las recetas: seguirán en el recetario.</p>
          <button class="boton boton-peligro boton-ancho" id="si">${icono('papelera')}Borrar colección</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
        panel.querySelector('#si').onclick = (ev) => ocupado(ev.currentTarget, async () => {
          try { await Api.llamar('colecciones.borrar', { id: c.id }); await Estado.refrescar(true); cerrarHoja(); aviso('Colección borrada'); location.hash = '#/recetario/colecciones'; }
          catch (e) { aviso(textoError(e), 'error'); }
        });
      };
    }
  };
  pintar();
  const quitar = Estado.alCambiar(pintar);
  try { await Estado.refrescar(); } finally { setTimeout(quitar, 0); }
  pintar();
}
