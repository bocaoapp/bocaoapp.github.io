// Libros de recetas (0.7): eliges recetas, las ordenas, pones portada y dedicatoria, y el servidor crea un PDF A4
// con portada, índice, capítulos por tipo de plato y una receta por página. El libro queda guardado para volver a crearlo.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, vacio, aviso, textoError, abrirHoja, cerrarHoja, ocupado, claseFoto } from '../ui.js';
import { hacerArrastrable } from '../arrastrar.js';
import { rellenar } from '../fotos.js';
import { base64ABlob, ofrecerArchivos } from '../archivos.js';
import { coincide } from './recetario.js';

const MAX = 60;
let cache = null; // lista de libros

async function cargar() {
  const res = await Api.llamar('libros.listar');
  cache = res.datos;
  return cache;
}

function filaLibro(l) {
  return `<a class="fila-menu" href="#/libro/${encodeURIComponent(l.id)}">
    <span class="icono-menu">${icono('libro')}</span>
    <div><b>${esc(l.titulo)}</b><small>${l.recetas.length} receta${l.recetas.length === 1 ? '' : 's'}${l.subtitulo ? ' · ' + esc(l.subtitulo) : ''}</small></div>
    ${icono('siguiente')}</a>`;
}

/** Pestaña «Libros» del Recetario. */
export async function pintarListaLibros($c, vigente) {
  const pinta = (lista) => {
    if (!vigente() || !document.body.contains($c)) return;
    $c.innerHTML = `${lista.length ? `<div class="lista-menus">${lista.map(filaLibro).join('')}</div>`
      : vacio('libro', 'Aún no hay libros', 'Elige tus recetas favoritas y Bocao te prepara un libro en PDF, con portada, índice y una receta por página, para guardarlo, enviarlo o imprimirlo.')}
      <button class="boton boton-ancho separado" id="b-nuevo-libro">${icono('mas')}Crear libro</button>`;
    document.getElementById('b-nuevo-libro').onclick = () => { location.hash = '#/libro/nuevo'; };
  };
  if (cache) pinta(cache); else $c.innerHTML = '<div class="esqueleto esqueleto-bajo"></div>';
  try { pinta(await cargar()); } catch (e) { if (!cache) $c.innerHTML = vacio('libro', 'No se han podido cargar los libros', textoError(e)); }
}

/** Página de un libro: crear o editar, y crear el PDF. Ruta #/libro/<id|nuevo> */
export async function pintarLibro($app, params, vigente) {
  const id = params[0] && params[0] !== 'nuevo' ? params[0] : null;
  $app.innerHTML = '<div class="contenido"><div class="esqueleto"></div></div>';
  if (!Estado.inicio) await Estado.refrescar();
  let libro = null;
  if (id) {
    try { libro = (cache || await cargar()).find((l) => l.id === id); } catch (e) { /* se muestra abajo */ }
    if (!vigente()) return;
    if (!libro) { $app.innerHTML = `<div class="contenido">${vacio('libro', 'Este libro no existe', 'Puede que se haya borrado.', '<a class="boton" href="#/recetario/libros">Ver libros</a>')}</div>`; return; }
  }
  const yo = Estado.usuario || {};
  const f = libro ? { ...libro, recetas: [...libro.recetas] }
    : { titulo: '', subtitulo: '', autor: yo.nombre ? 'Recetas de ' + yo.nombre : '', dedicatoria: '', foto_archivo_id: '', recetas: [], capitulos: true };
  const porId = () => Object.fromEntries(Estado.recetas.map((r) => [r.id, r]));

  const pintar = () => {
    const mapa = porId();
    f.recetas = f.recetas.filter((x) => mapa[x]);
    const fotos = [...new Set(f.recetas.map((x) => mapa[x].foto_archivo_id).filter(Boolean))].slice(0, 24);
    if (f.foto_archivo_id && !fotos.includes(f.foto_archivo_id)) f.foto_archivo_id = '';
    $app.innerHTML = `<div class="contenido libro-editor">
      <div class="barra-superior"><a class="boton-icono" href="#/recetario/libros" aria-label="Volver">${icono('atras')}</a></div>
      <h1 class="titulo-pagina">${libro ? 'Libro de recetas' : 'Nuevo libro'}</h1>
      <div class="campo"><label for="l-titulo">Título</label><input id="l-titulo" maxlength="80" value="${esc(f.titulo)}" placeholder="Las recetas de la familia"></div>
      <div class="campo"><label for="l-sub">Subtítulo (opcional)</label><input id="l-sub" maxlength="120" value="${esc(f.subtitulo)}" placeholder="Navidad 2026"></div>
      <div class="campo"><label for="l-autor">Autoría (opcional)</label><input id="l-autor" maxlength="120" value="${esc(f.autor)}" placeholder="Familia García"></div>
      <div class="campo"><label for="l-ded">Dedicatoria (opcional)</label><textarea id="l-ded" rows="3" maxlength="1500" placeholder="Para quienes cocinan con cariño…">${esc(f.dedicatoria)}</textarea></div>

      <h2 class="subtitulo-receta">Recetas <small class="suave">${f.recetas.length} de ${MAX} como máximo</small></h2>
      ${f.recetas.length ? `<p class="suave">Arrastra desde ${icono('asa')} para cambiar el orden.</p>
      <ul class="libro-recetas" id="l-lista">${f.recetas.map((rid, k) => { const r = mapa[rid]; return `<li>
        <span class="asa-mover" data-asa-libro data-indice="${k}" role="button" tabindex="0" aria-label="Mantén pulsado y arrastra para mover">${icono('asa')}</span>
        <span class="mini ${claseFoto(r.id)}">${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" alt="">` : ''}</span>
        <span class="nombre">${esc(r.nombre)}</span>
        <button type="button" class="boton-icono plano" data-quitar="${k}" aria-label="Quitar ${esc(r.nombre)}">${icono('cerrar')}</button></li>`; }).join('')}</ul>`
      : '<p class="suave">Todavía no has elegido recetas.</p>'}
      <button class="boton boton-sec boton-ancho" id="l-anadir">${icono('mas')}Elegir recetas</button>

      <label class="casilla separado"><input type="checkbox" id="l-cap" ${f.capitulos ? 'checked' : ''}> Separar en capítulos por tipo de plato (entrantes, principales, postres…)</label>

      ${fotos.length ? `<h2 class="subtitulo-receta">Foto de portada</h2>
      <div class="libro-portadas" role="radiogroup">
        <button type="button" role="radio" data-portada="" aria-checked="${!f.foto_archivo_id}" class="sin-foto"><span>Automática</span></button>
        ${fotos.map((x) => `<button type="button" role="radio" data-portada="${esc(x)}" aria-checked="${f.foto_archivo_id === x}"><img data-foto="${esc(x)}" alt=""></button>`).join('')}
      </div>` : ''}

      <div class="acciones-libro">
        <button class="boton boton-ancho" id="l-pdf" ${f.recetas.length ? '' : 'disabled'}>${icono('libro')}Crear PDF</button>
        <button class="boton boton-sec boton-ancho" id="l-guardar">Guardar sin crear el PDF</button>
        ${libro ? `<button class="boton boton-contorno boton-ancho peligro" id="l-borrar">${icono('papelera')}Borrar libro</button>` : ''}
      </div>
      <p class="suave separado">El PDF es A4, listo para imprimir en casa o en una copistería. Con muchas recetas puede tardar un minuto.</p>
    </div>`;

    const leer = () => {
      f.titulo = document.getElementById('l-titulo').value.trim();
      f.subtitulo = document.getElementById('l-sub').value.trim();
      f.autor = document.getElementById('l-autor').value.trim();
      f.dedicatoria = document.getElementById('l-ded').value.trim();
      f.capitulos = document.getElementById('l-cap').checked;
    };
    hacerArrastrable(document.getElementById('l-lista'), '[data-asa-libro]', (orden) => { leer(); f.recetas = orden.map((i) => f.recetas[i]); pintar(); });
    $app.querySelectorAll('[data-asa-libro]').forEach((a) => {
      a.onkeydown = (e) => {
        const k = +a.dataset.indice, d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (!d || k + d < 0 || k + d >= f.recetas.length) return;
        e.preventDefault(); leer();
        [f.recetas[k], f.recetas[k + d]] = [f.recetas[k + d], f.recetas[k]]; pintar();
        const otra = $app.querySelector(`[data-asa-libro][data-indice="${k + d}"]`); if (otra) otra.focus();
      };
    });
    $app.querySelectorAll('[data-quitar]').forEach((b) => { b.onclick = () => { leer(); f.recetas.splice(+b.dataset.quitar, 1); pintar(); }; });
    $app.querySelectorAll('[data-portada]').forEach((b) => { b.onclick = () => { leer(); f.foto_archivo_id = b.dataset.portada; pintar(); }; });
    document.getElementById('l-anadir').onclick = () => { leer(); elegirRecetas(f.recetas, (ids) => { f.recetas = ids; pintar(); }); };

    const guardar = async () => {
      leer();
      if (!f.titulo) { aviso('Ponle un título al libro', 'error'); document.getElementById('l-titulo').focus(); return null; }
      const res = await Api.llamar('libros.guardar', { id: libro ? libro.id : undefined, titulo: f.titulo, subtitulo: f.subtitulo, autor: f.autor,
        dedicatoria: f.dedicatoria, foto_archivo_id: f.foto_archivo_id, recetas: f.recetas, capitulos: f.capitulos });
      libro = res.datos;
      if (cache) cache = [libro, ...cache.filter((x) => x.id !== libro.id)];
      if (!id) history.replaceState(null, '', '#/libro/' + encodeURIComponent(libro.id));
      return libro;
    };
    document.getElementById('l-guardar').onclick = (ev) => ocupado(ev.currentTarget, async () => {
      try { if (await guardar()) { aviso('Libro guardado'); location.hash = '#/recetario/libros'; } } catch (e) { aviso(textoError(e), 'error'); }
    });
    document.getElementById('l-pdf').onclick = (ev) => {
      const b = ev.currentTarget, antes = b.innerHTML;
      ocupado(b, async () => {
        try {
          if (!(await guardar())) return;
          b.innerHTML = `${icono('libro')}Preparando el libro…`;
          const res = await Api.llamar('libros.pdf', { id: libro.id }, { espera: 300000 });
          const d = res.datos;
          ofrecerArchivos('Tu libro está listo', [{ blob: base64ABlob(d.pdf, 'application/pdf'), nombre: d.nombre, titulo: libro.titulo,
            detalle: `${d.recetas} receta${d.recetas === 1 ? '' : 's'} · ${d.bytes >= 1048576 ? (d.bytes / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(d.bytes / 1024)) + ' KB'}` }],
            'Con «Compartir o guardar» puedes enviarlo, guardarlo en Archivos o imprimirlo.' + (d.avisos && d.avisos.length ? ' ' + esc(d.avisos.length === 1 ? d.avisos[0] : d.avisos.length + ' recetas ya no estaban disponibles y no se han incluido.') : ''));
        } catch (e) { aviso(textoError(e), 'error'); } finally { b.innerHTML = antes; }
      });
    };
    const $b = document.getElementById('l-borrar');
    if ($b) $b.onclick = () => {
      const panel = abrirHoja(`<h2>¿Borrar «${esc(libro.titulo)}»?</h2><p class="suave">Solo se borra el libro; las recetas no se tocan.</p>
        <button class="boton boton-ancho peligro" id="l-si">${icono('papelera')}Borrar libro</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
      panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
      panel.querySelector('#l-si').onclick = (ev) => ocupado(ev.currentTarget, async () => {
        try { await Api.llamar('libros.borrar', { id: libro.id }); if (cache) cache = cache.filter((x) => x.id !== libro.id); cerrarHoja(); aviso('Libro borrado'); location.hash = '#/recetario/libros'; }
        catch (e) { aviso(textoError(e), 'error'); }
      });
    };
    rellenar($app);
  };
  pintar();
}

/** Hoja para elegir recetas (las propias y las que la persona puede ver). */
function elegirRecetas(actuales, alAceptar) {
  const elegidas = [...actuales];
  let q = '';
  const panel = abrirHoja(`<h2>Elegir recetas</h2>
    <label class="buscador"><span class="sr">Buscar</span>${icono('buscar')}<input id="e-q" type="search" placeholder="Buscar receta" autocomplete="off"></label>
    <p class="suave" id="e-cuenta"></p>
    <div class="lista-colecciones elegir-recetas" id="e-lista"></div>
    <button class="boton boton-ancho" id="e-ok">Hecho</button>`);
  const pinta = () => {
    const lista = Estado.recetas.filter((r) => coincide(r, q)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    panel.querySelector('#e-lista').innerHTML = lista.map((r) => `<label class="casilla"><input type="checkbox" data-r="${esc(r.id)}" ${elegidas.includes(r.id) ? 'checked' : ''}>
      <span>${esc(r.nombre)}${r.autoria_original ? ` <small class="suave">· ${esc(r.autoria_original)}</small>` : ''}</span></label>`).join('') || '<p class="suave">Ninguna receta coincide.</p>';
    panel.querySelector('#e-cuenta').textContent = `${elegidas.length} elegida${elegidas.length === 1 ? '' : 's'} (máximo ${MAX})`;
    panel.querySelectorAll('[data-r]').forEach((c) => {
      c.onchange = () => {
        const k = elegidas.indexOf(c.dataset.r);
        if (c.checked && k < 0) {
          if (elegidas.length >= MAX) { c.checked = false; aviso(`Un libro puede tener como mucho ${MAX} recetas`, 'error'); return; }
          elegidas.push(c.dataset.r);
        }
        if (!c.checked && k >= 0) elegidas.splice(k, 1);
        panel.querySelector('#e-cuenta').textContent = `${elegidas.length} elegida${elegidas.length === 1 ? '' : 's'} (máximo ${MAX})`;
      };
    });
  };
  panel.querySelector('#e-q').oninput = (e) => { q = e.target.value; pinta(); };
  panel.querySelector('#e-ok').onclick = () => { cerrarHoja(); alAceptar(elegidas); };
  pinta();
}
