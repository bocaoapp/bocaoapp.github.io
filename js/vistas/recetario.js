// Recetario: búsqueda por nombre, ingrediente, etiqueta o persona; filtros combinables; orden; lista o cuadrícula; colecciones.
// Todo se filtra en el móvil (sin llamar al servidor) con la carga inicial.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, tarjetaReceta, vacio, abrirHoja, cerrarHoja, aviso, textoError, ocupado, claseFoto } from '../ui.js';
import { COLORES } from './guardar.js';
import { textoCompartido, montarCompartir } from './compartir-con.js';
import { pintarListaLibros } from './libros.js';
import { abrirAnadir } from './anadir.js';
import { catalogo, nombreTipo, nombreCategoria } from '../clasificacion.js';

const FILTROS = [
  ['favoritas', 'Favoritas', (r) => r.favorita], ['PENDIENTE', 'Por probar', (r) => r.estado_personal === 'PENDIENTE'],
  ['PROBADA', 'Probadas', (r) => r.estado_personal === 'PROBADA'], ['HABITUAL', 'Habituales', (r) => r.estado_personal === 'HABITUAL'],
  ['familiares', 'Familiares', (r) => r.es_familiar], ['mias', 'Mías', (r, yo) => r.autor_id === yo], ['otras', 'De otros', (r, yo) => r.autor_id !== yo],
  ['rapidas', '≤ 30 min', (r) => r.t_total_min && r.t_total_min <= 30], ['facil', 'Fáciles', (r) => r.dificultad === 'facil']
];
const ORDENES = { recientes: 'Más recientes', nombre: 'Nombre (A-Z)', rapidas: 'Más rápidas' };
export const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Busca todas las palabras en nombre, subtítulo, persona, etiquetas e ingredientes (tolera plurales simples). */
export function coincide(r, q) {
  if (!q) return true;
  const texto = normalizar([r.nombre, r.subtitulo, r.autor, r.autoria_original, (r.etiquetas || []).join(' '), r.ingredientes_txt,
    (r.tipos_plato || []).map(nombreTipo).join(' '), (r.categorias || []).map(nombreCategoria).join(' ')].join(' '));
  return normalizar(q).replace(/#/g, '').split(/\s+/).filter(Boolean)
    .every((p) => texto.includes(p) || (p.length > 3 && p.endsWith('s') && texto.includes(p.slice(0, -1))));
}

export async function pintarRecetario($app, params, vigente) {
  if (params[0] === 'menus') { location.replace('#/menus'); return; } // enlaces antiguos
  const seccion = params[0] === 'colecciones' ? 'colecciones' : params[0] === 'libros' ? 'libros' : 'recetas';
  let categoria = params[0] === 'cat' ? decodeURIComponent(params[1] || '') : '';
  let tipo = params[0] === 'tipo' ? decodeURIComponent(params[1] || '') : '';
  const activos = new Set(FILTROS.some((f) => f[0] === params[0]) ? [params[0]] : []);
  let consulta = params[0] === 'etiqueta' ? decodeURIComponent(params[1] || '') : '';
  let orden = 'recientes';
  let vista = (Estado.usuario && Estado.usuario.preferencias && Estado.usuario.preferencias.vista) || 'cuadricula';

  const pintarLista = () => {
    const $l = document.getElementById('lista');
    if (!$l) return;
    const d = Estado.inicio;
    if (!d) { $l.innerHTML = '<div class="esqueleto esqueleto-bajo"></div><div class="esqueleto esqueleto-bajo"></div>'; return; }
    const yo = d.usuario.id;
    let lista = d.recetas.filter((r) => coincide(r, consulta) && [...activos].every((k) => FILTROS.find((f) => f[0] === k)[2](r, yo))
      && (!categoria || (r.categorias || []).includes(categoria)) && (!tipo || (r.tipos_plato || []).includes(tipo)));
    if (orden === 'nombre') lista = [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (orden === 'rapidas') lista = [...lista].sort((a, b) => (a.t_total_min || 9999) - (b.t_total_min || 9999));
    const filtrando = consulta || activos.size || categoria || tipo;
    $l.innerHTML = lista.length
      ? (vista === 'lista' ? `<div class="lista-recetas">${lista.map((r) => tarjetaReceta(r, 'lista')).join('')}</div>` : `<div class="rejilla">${lista.map((r) => tarjetaReceta(r)).join('')}</div>`)
      : vacio('buscar', filtrando ? 'Sin resultados' : 'Nada por aquí', filtrando ? 'Prueba con otra palabra o quita algún filtro.' : 'Todavía no hay recetas.');
    document.getElementById('cuenta').textContent = `${lista.length} de ${d.recetas.length}`;
    pintarActivos(lista.length); // 0.21: móvil
    const cuenta = {};
    d.recetas.forEach((r) => (r.etiquetas || []).forEach((t) => { cuenta[t] = (cuenta[t] || 0) + 1; }));
    const top = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]).slice(0, 12);
    const $e = document.getElementById('etiquetas');
    $e.innerHTML = top.map((t) => `<button class="chip chip-etiqueta" data-etq="${esc(t)}" aria-pressed="${normalizar(consulta) === normalizar(t)}">#${esc(t)}</button>`).join('');
    $e.querySelectorAll('[data-etq]').forEach((b) => {
      b.onclick = () => { consulta = normalizar(consulta) === normalizar(b.dataset.etq) ? '' : b.dataset.etq; document.getElementById('q').value = consulta; pintarLista(); };
    });
  };

  /* 0.21 · En el móvil, los filtros van en una hoja («Filtros») y aquí solo se ven los que están puestos, con su ✕. */
  const etiquetasTop = () => {
    const d = Estado.inicio, cuenta = {};
    if (!d) return [];
    d.recetas.forEach((r) => (r.etiquetas || []).forEach((t) => { cuenta[t] = (cuenta[t] || 0) + 1; }));
    return Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]).slice(0, 12);
  };
  const puestos = () => [
    ...[...activos].map((k) => ['f', k, FILTROS.find((f) => f[0] === k)[1]]),
    ...(tipo ? [['tipo', tipo, nombreTipo(tipo)]] : []),
    ...(categoria ? [['cat', categoria, nombreCategoria(categoria)]] : []),
    ...(consulta && etiquetasTop().some((t) => normalizar(t) === normalizar(consulta)) ? [['etq', consulta, '#' + consulta]] : [])
  ];
  const quitarFiltro = (clase, valor) => {
    if (clase === 'f') activos.delete(valor);
    if (clase === 'tipo') tipo = '';
    if (clase === 'cat') categoria = '';
    if (clase === 'etq') { consulta = ''; const $q = document.getElementById('q'); if ($q) $q.value = ''; }
    sincronizar();
    pintarLista();
  };
  /** Pone los controles del ordenador como el estado (los dos caminos cambian lo mismo). */
  const sincronizar = () => {
    $app.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', activos.has(b.dataset.f)));
    const $t = document.getElementById('s-tipo'), $c = document.getElementById('s-cat'), $o = document.getElementById('orden');
    if ($t) { $t.value = tipo; $t.classList.toggle('activo', !!tipo); }
    if ($c) { $c.value = categoria; $c.classList.toggle('activo', !!categoria); }
    if ($o) $o.value = orden;
  };
  const pintarActivos = (n) => {
    const $a = document.getElementById('activos'), $n = document.getElementById('n-filtros'), $b = document.getElementById('b-filtros');
    if (!$a) return;
    const p = puestos();
    $n.textContent = p.length ? String(p.length) : '';
    $b.classList.toggle('con-filtros', p.length > 0);
    $b.setAttribute('aria-label', p.length ? `Filtros (${p.length} puestos)` : 'Filtros');
    $a.innerHTML = `<div class="chips-activos">${p.map(([c, v, t]) => `<button class="chip-activo" data-quitar="${c}" data-valor="${esc(v)}" aria-label="Quitar ${esc(t)}">${esc(t)}${icono('cerrar')}</button>`).join('')}</div>
      <span class="suave">${n === 1 ? '1 receta' : n + ' recetas'}</span>
      <button class="boton-icono plano" id="b-vista-m" aria-label="Cambiar vista">${icono(vista === 'lista' ? 'cuadricula' : 'texto')}</button>`;
    $a.querySelectorAll('[data-quitar]').forEach((b) => { b.onclick = () => quitarFiltro(b.dataset.quitar, b.dataset.valor); });
    document.getElementById('b-vista-m').onclick = cambiarVista;
  };
  const abrirFiltros = () => {
    const d = Estado.inicio, yo = d ? d.usuario.id : '';
    const etqs = etiquetasTop();
    const pild = (attr, v, t, on) => `<button type="button" class="pildora" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(t)}</button>`;
    const cuantas = () => d ? d.recetas.filter((r) => coincide(r, consulta) && [...activos].every((k) => FILTROS.find((f) => f[0] === k)[2](r, yo))
      && (!categoria || (r.categorias || []).includes(categoria)) && (!tipo || (r.tipos_plato || []).includes(tipo))).length : 0;
    const panel = abrirHoja(`<h2 class="hoja-titulo">Filtros</h2><div id="hf"></div>`);
    const pinta = () => {
      panel.querySelector('#hf').innerHTML = `
        <label class="etiqueta-campo">Mis recetas</label>
        <div class="pildoras pildoras-duracion">${FILTROS.map(([k, t]) => pild('data-hf', k, t, activos.has(k))).join('')}</div>
        <label class="etiqueta-campo">Tipo de plato</label>
        <div class="pildoras pildoras-duracion">${catalogo().tipos_plato.map(([k, t]) => pild('data-ht', k, t, k === tipo)).join('')}</div>
        <label class="etiqueta-campo">Categoría</label>
        <div class="pildoras pildoras-duracion">${catalogo().categorias.map(([k, t]) => pild('data-hc', k, t, k === categoria)).join('')}</div>
        ${etqs.length ? `<label class="etiqueta-campo">Etiquetas</label>
        <div class="pildoras pildoras-duracion">${etqs.map((t) => pild('data-he', t, '#' + t, normalizar(consulta) === normalizar(t))).join('')}</div>` : ''}
        <label class="etiqueta-campo">Ordenar</label>
        <div class="pildoras pildoras-duracion">${Object.entries(ORDENES).map(([k, t]) => pild('data-ho', k, t, k === orden)).join('')}</div>
        <div class="fila-botones hoja-pie-filtros"><button class="boton boton-sec" id="hf-quitar" ${puestos().length ? '' : 'disabled'}>Quitar todos</button>
        <button class="boton" id="hf-ver">Ver ${cuantas() === 1 ? '1 receta' : cuantas() + ' recetas'}</button></div>`;
      const cambio = () => { sincronizar(); pintarLista(); pinta(); };
      panel.querySelectorAll('[data-hf]').forEach((b) => { b.onclick = () => { const k = b.dataset.hf; activos.has(k) ? activos.delete(k) : activos.add(k); cambio(); }; });
      panel.querySelectorAll('[data-ht]').forEach((b) => { b.onclick = () => { tipo = tipo === b.dataset.ht ? '' : b.dataset.ht; cambio(); }; });
      panel.querySelectorAll('[data-hc]').forEach((b) => { b.onclick = () => { categoria = categoria === b.dataset.hc ? '' : b.dataset.hc; cambio(); }; });
      panel.querySelectorAll('[data-he]').forEach((b) => { b.onclick = () => { consulta = normalizar(consulta) === normalizar(b.dataset.he) ? '' : b.dataset.he; document.getElementById('q').value = consulta; cambio(); }; });
      panel.querySelectorAll('[data-ho]').forEach((b) => { b.onclick = () => { orden = b.dataset.ho; cambio(); }; });
      panel.querySelector('#hf-quitar').onclick = () => {
        activos.clear(); tipo = ''; categoria = '';
        if (etqs.some((t) => normalizar(t) === normalizar(consulta))) { consulta = ''; document.getElementById('q').value = ''; }
        cambio();
      };
      panel.querySelector('#hf-ver').onclick = cerrarHoja;
    };
    pinta();
  };
  const cambiarVista = () => {
    vista = vista === 'lista' ? 'cuadricula' : 'lista';
    const $v = document.getElementById('b-vista');
    if ($v) $v.innerHTML = icono(vista === 'lista' ? 'cuadricula' : 'texto');
    pintarLista();
    Estado.actualizarUsuario({ ...Estado.usuario, preferencias: { ...(Estado.usuario.preferencias || {}), vista } });
    Api.llamar('perfil.actualizar', { preferencias: { vista } }).catch(() => {});
  };

  const pintarColecciones = () => {
    const $c = document.getElementById('lista');
    if (!$c) return;
    const d = Estado.inicio;
    if (!d) { $c.innerHTML = '<div class="esqueleto esqueleto-bajo"></div>'; return; }
    const porId = Object.fromEntries(d.recetas.map((r) => [r.id, r]));
    $c.innerHTML = `<div class="rejilla">${(d.colecciones || []).map((c) => tarjetaColeccion(c, porId)).join('')}
      <button class="tarjeta-coleccion nueva" id="b-nueva-col"><span class="mosaico-fotos">${icono('mas')}</span><b>Nueva colección</b><small>Navidad, para el táper…</small></button></div>`;
    document.getElementById('b-nueva-col').onclick = () => editarColeccion(null, () => vigente() && pintarColecciones());
  };

  $app.innerHTML = `<div class="contenido">
    <div class="fila-titulo"><h1 class="titulo-pagina">Recetario</h1><button class="boton boton-peq" id="b-nueva-receta">${icono('mas')}Añadir</button></div>
    <div class="segmentado pestanas-seccion pestanas-3" role="tablist">
      <a role="tab" href="#/recetario" aria-selected="${seccion === 'recetas'}">${icono('libro')}Recetas</a>
      <a role="tab" href="#/recetario/colecciones" aria-selected="${seccion === 'colecciones'}">${icono('estrella')}Colecciones</a>
      <a role="tab" href="#/recetario/libros" aria-selected="${seccion === 'libros'}">${icono('libro')}Libros</a>
    </div>
    ${seccion === 'recetas' ? `
      <div class="fila-buscador"><label class="buscador"><span class="sr">Buscar</span>${icono('buscar')}<input id="q" type="search" placeholder="Plato, ingrediente, etiqueta o persona" autocomplete="off" value="${esc(consulta)}"></label>
        <button class="boton-filtros" id="b-filtros" aria-label="Filtros">${icono('filtros')}<span class="texto-boton">Filtros</span><span class="num" id="n-filtros"></span></button></div>
      <div class="filtros-activos" id="activos"></div>
      <div class="filtros-ancho">
      <div class="filtros" role="group" aria-label="Filtros">${FILTROS.map(([k, t]) => `<button data-f="${k}" aria-pressed="${activos.has(k)}">${t}</button>`).join('')}</div>
      <div class="selectores">
        <label class="sr" for="s-tipo">Tipo de plato</label><select id="s-tipo" class="select-peq ${tipo ? 'activo' : ''}"><option value="">Tipo de plato</option>${catalogo().tipos_plato.map(([k, t]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <label class="sr" for="s-cat">Categoría</label><select id="s-cat" class="select-peq ${categoria ? 'activo' : ''}"><option value="">Categoría</option>${catalogo().categorias.map(([k, t]) => `<option value="${k}" ${k === categoria ? 'selected' : ''}>${t}</option>`).join('')}</select>
      </div>
      <div class="etiquetas-rapidas" id="etiquetas"></div>
      <div class="barra-lista"><span id="cuenta" class="suave"></span>
        <span class="fila"><label class="sr" for="orden">Orden</label><select id="orden" class="select-peq">${Object.entries(ORDENES).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>
        <button class="boton-icono plano" id="b-vista" aria-label="Cambiar vista">${icono(vista === 'lista' ? 'cuadricula' : 'texto')}</button></span></div>
      </div>` : ''}
    <div id="lista"></div>
  </div>`;

  document.getElementById('b-nueva-receta').onclick = abrirAnadir;
  if (seccion === 'colecciones') {
    pintarColecciones();
  } else if (seccion === 'libros') {
    pintarListaLibros(document.getElementById('lista'), vigente);
  } else {
    document.getElementById('s-tipo').onchange = (e) => { tipo = e.target.value; e.target.classList.toggle('activo', !!tipo); pintarLista(); };
    document.getElementById('s-cat').onchange = (e) => { categoria = e.target.value; e.target.classList.toggle('activo', !!categoria); pintarLista(); };
    const $q = document.getElementById('q');
    $q.oninput = () => { consulta = $q.value; pintarLista(); };
    if (params[0] === 'buscar') setTimeout(() => $q.focus(), 50);
    $app.querySelectorAll('[data-f]').forEach((b) => {
      b.onclick = () => { const k = b.dataset.f; activos.has(k) ? activos.delete(k) : activos.add(k); b.setAttribute('aria-pressed', activos.has(k)); pintarLista(); };
    });
    document.getElementById('orden').onchange = (e) => { orden = e.target.value; pintarLista(); };
    document.getElementById('b-vista').onclick = cambiarVista;
    document.getElementById('b-filtros').onclick = abrirFiltros;
    pintarLista();
  }
  const repintar = () => vigente() && seccion !== 'libros' && (seccion === 'colecciones' ? pintarColecciones() : pintarLista());
  const quitar = Estado.alCambiar(repintar);
  try { await Estado.refrescar(); } finally { setTimeout(quitar, 0); }
  repintar();
}

export function tarjetaColeccion(c, porIdBase) {
  // 0.10: también las recetas privadas que solo se ven desde una colección compartida
  const porId = { ...Object.fromEntries(((Estado.inicio && Estado.inicio.recetas_compartidas) || []).map((r) => [r.id, r])), ...porIdBase };
  const fotos = c.recetas.map((id) => porId[id]).filter(Boolean).slice(0, 3);
  const n = c.recetas.filter((id) => porId[id]).length;
  return `<a class="tarjeta-coleccion color-${esc(c.color)}" href="#/coleccion/${encodeURIComponent(c.id)}">
    <span class="mosaico-fotos n-${fotos.length}">${fotos.map((r) => `<span class="foto ${claseFoto(r.id)}">${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" alt="" loading="lazy">` : ''}</span>`).join('') || icono('estrella')}</span>
    <b>${esc(c.nombre)}</b><small>${n} receta${n === 1 ? '' : 's'} · ${esc(textoCompartido(c, true))}</small></a>`;
}

/** Crear o editar una colección (nombre, descripción, color y quién la ve). */
export function editarColeccion(c, alTerminar) {
  let color = (c && c.color) || COLORES[Estado.colecciones.filter((x) => x.mia).length % COLORES.length];
  const panel = abrirHoja(`<h2 class="hoja-titulo">${c ? 'Editar colección' : 'Nueva colección'}</h2>
    <div class="campo"><label for="c-nombre">Nombre</label><input id="c-nombre" maxlength="60" value="${esc(c ? c.nombre : '')}" placeholder="Navidad, para el táper, de la abuela…"></div>
    <div class="campo"><label for="c-desc">Descripción (opcional)</label><input id="c-desc" maxlength="300" value="${esc(c ? c.descripcion || '' : '')}"></div>
    <div><label class="etiqueta-campo">Color</label>
    <div class="colores">${COLORES.map((k) => `<button class="punto-color grande color-${k}" data-color="${k}" aria-pressed="${k === color}" aria-label="${k}"></button>`).join('')}</div></div>
    ${!c || c.mia ? '<div id="c-compartir"></div>' : ''}
    <button class="boton boton-ancho" id="c-guardar">Guardar</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
  const $cc = panel.querySelector('#c-compartir');
  const compartir = $cc ? montarCompartir($cc, 'coleccion', c ? c.id : '') : null;
  panel.querySelectorAll('[data-color]').forEach((b) => { b.onclick = () => { color = b.dataset.color; panel.querySelectorAll('[data-color]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
  panel.querySelector('#c-guardar').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    const nombre = panel.querySelector('#c-nombre').value.trim();
    if (!nombre) { aviso('Ponle un nombre', 'error'); return; }
    try {
      const res = await Api.llamar('colecciones.guardar', { id: c ? c.id : undefined, nombre, descripcion: panel.querySelector('#c-desc').value, color });
      if (compartir) await compartir.guardar(res.datos.coleccion.id);
      await Estado.refrescar(true);
      cerrarHoja();
      aviso(c ? 'Colección guardada' : 'Colección creada');
      if (alTerminar) alTerminar();
    } catch (e) { aviso(textoError(e), 'error'); }
  });
}
