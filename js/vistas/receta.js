// Ficha de receta: foto, datos, raciones ajustables, ingredientes y pasos.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, minutos, cantidad, unidad, claseFoto, aviso, abrirHoja, cerrarHoja, ocupado, textoError, rutaVolver, confirmar } from '../ui.js';
import { abrirGuardar } from './guardar.js';

/** ¿Está en alguna colección o menú? (el marcador sale relleno) */
/** «Volver»: a donde estabas antes de abrir esta receta (menú, colección, plan…); si no, al Recetario. */
const volver = () => {
  const id = encodeURIComponent(decodeURIComponent((location.hash.split('/')[2] || '')));
  return rutaVolver(['#/receta/' + id, '#/editar/' + id, '#/cocinar/' + id], '#/recetario');
};

const guardada = (r) => (r.colecciones || []).length > 0 || Estado.colecciones.some((c) => c.recetas.includes(r.id)) || Estado.menus.some((m) => m.recetas.includes(r.id));
import { urlFoto } from '../fotos.js';
import { abrirCompartir } from './compartir.js';
import { abrirAlPlan } from './al-plan.js';
import { cocinaGuardada } from './cocina.js';
import { pintarCronograma } from './cronograma.js';
import { nombreTipo, nombreCategoria } from '../clasificacion.js';
import { lineaIngrediente } from '../receta-texto.js';
import { anadirACompra, avisoEnvio, ingredientesParaCompra, recetasEnLista, quitarDeLista, textoEnvio } from './compra.js';

const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

export async function pintarReceta($app, params, vigente) {
  const id = params[0];
  let r = Estado.receta(id);
  let raciones = Number(params[1]) > 0 && Number(params[1]) <= 200 ? Math.round(Number(params[1])) : null; // 0.18: desde un menú, con las raciones del plato
  const hechos = new Set();
  let pestana = 'ingredientes';

  const pintar = () => {
    if (!vigente()) return;
    if (!r) {
      $app.innerHTML = `<div class="ficha"><div class="ficha-foto foto esqueleto"></div><div class="hoja-ficha"><div class="esqueleto esqueleto-bajo"></div><div class="esqueleto esqueleto-bajo"></div></div></div>`;
      return;
    }
    const base = r.raciones || null;
    raciones = raciones || base;
    const factor = base && raciones ? raciones / base : 1;
    const chips = [
      r.t_total_min ? `<span class="chip">${icono('reloj')}${minutos(r.t_total_min)}</span>` : '',
      r.dificultad ? `<span class="chip">${icono('nivel')}${DIFICULTAD[r.dificultad] || esc(r.dificultad)}</span>` : '',
      r.t_reposo_min ? `<span class="chip">${icono('temporizador')}Reposo ${minutos(r.t_reposo_min)}</span>` : '',
      r.es_familiar ? `<span class="chip chip-acento">${icono('corazon')}Familiar</span>` : '',
      r.es_demo ? '<span class="chip chip-demo">Ejemplo</span>' : ''
    ].join('');
    let grupo = null;
    const ingredientes = r.ingredientes.map((i) => {
      let cab = '';
      if (i.grupo && i.grupo !== grupo) { grupo = i.grupo; cab = `<li class="ing-grupo">${esc(i.grupo)}</li>`; }
      const n = i.cantidad !== null ? i.cantidad * factor : null;
      const cant = n !== null ? `${cantidad(n, i.unidad)} ${unidad(i.unidad, n)}`.trim() : (i.al_gusto ? 'al gusto' : '');
      return `${cab}<li><button class="ing ${hechos.has(i.id) ? 'hecho' : ''}" data-ing="${esc(i.id)}" aria-pressed="${hechos.has(i.id)}">
        <div><b>${esc(i.nombre)}</b><small>${esc([cant, i.nota, i.opcional ? 'opcional' : ''].filter(Boolean).join(' · '))}</small></div>
        <span class="marca">${icono('check')}</span></button></li>`;
    }).join('');
    const pasos = r.pasos.map((p) => `<li class="paso-ficha">
      ${p.seccion ? `<p class="paso-seccion">${esc(p.seccion)}</p>` : ''}
      <span class="numero">${p.orden}</span><div><p>${esc(p.texto)}</p>
      ${p.temporizador_seg || p.temperatura_c ? `<div class="chips">${p.temporizador_seg ? `<span class="chip">${icono('temporizador')}${minutos(Math.round(p.temporizador_seg / 60)) || p.temporizador_seg + ' s'}</span>` : ''}${p.temperatura_c ? `<span class="chip">${p.temperatura_c} °C</span>` : ''}</div>` : ''}
      ${p.consejo ? `<aside class="consejo">${icono('idea')}<div><b>Consejo</b><p>${esc(p.consejo)}</p></div></aside>` : ''}
      ${p.foto_archivo_id ? `<button class="paso-foto" data-visor="${esc(p.foto_archivo_id)}" aria-label="Ver la foto del paso ${p.orden}"><img data-foto="${esc(p.foto_archivo_id)}" data-tam="mini" alt=""></button>` : ''}</div></li>`).join('');
    const galeria = r.galeria || [];
    const acciones = () => {
      const en = cocinaGuardada(r.id);
      const c = r.cocinada || {};
      const cuando = c.ultima ? new Date(c.ultima).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
      return `<div class="acciones-receta">
        <a class="boton" href="#/cocinar/${encodeURIComponent(r.id)}${raciones ? '/' + raciones : ''}">${icono('cocinar')}${en ? `Seguir · ${en.paso === 0 ? 'ingredientes' : en.paso > r.pasos.length ? 'final' : 'paso ' + en.paso}` : 'Cocinar'}</a>
        <button class="boton boton-sec" id="b-a-compra" aria-label="Añadir a la lista de la compra">${icono('carrito')}<span class="texto-boton">Compra</span></button>
        <button class="boton boton-sec" id="b-al-plan" aria-label="Añadir al plan de la semana">${icono('plan')}<span class="texto-boton">Plan</span></button>
        <button class="boton boton-sec" id="b-compartir">${icono('compartir')}<span class="texto-boton">Compartir</span></button>
      </div>
      ${c.veces ? `<p class="cocinada">${icono('check')}La has cocinado ${c.veces === 1 ? '1 vez' : c.veces + ' veces'}${cuando ? ` · la última, el ${cuando}` : ''}${c.valoracion ? ` · ${'★'.repeat(c.valoracion)}` : ''}</p>` : ''}`;
    };
    const portada = r.foto_archivo_id || galeria[0] || ''; // sin portada, la primera de la galería

    $app.innerHTML = `<article class="ficha">
      <div class="ficha-foto foto ${claseFoto(r.id)}">
        ${portada ? `<img data-foto="${esc(portada)}" data-tam="media" alt="" data-visor="${esc(portada)}">` : ''}
        ${galeria.length ? `<button class="chip chip-sobre-foto contador-fotos" data-visor="${esc(portada)}">${icono('camara')}${galeria.length + (r.foto_archivo_id ? 1 : 0)} fotos</button>` : ''}
        <a class="boton-icono flotante izq" href="${esc(volver())}" aria-label="Volver">${icono('atras')}</a>
        <span class="flotante der fila">
          ${r.puede_editar ? `<a class="boton-icono" href="#/editar/${encodeURIComponent(r.id)}" aria-label="Editar">${icono('editar')}</a>` : ''}
          ${r.solo_compartida ? '' : `<button class="boton-icono boton-guardado${guardada(r) ? ' activo' : ''}" id="b-guardar" aria-label="Guardar en colecciones o menús">${icono('guardar')}</button>
          <button class="boton-icono boton-fav${r.favorita ? ' activo' : ''}" data-fav="${esc(r.id)}" aria-pressed="${!!r.favorita}" aria-label="${r.favorita ? 'Quitar de favoritas' : 'Añadir a favoritas'}">${icono('corazon')}</button>`}
        </span>
      </div>
      <div class="hoja-ficha">
        <span class="asa"></span>
        <p class="procedencia">${r.autoria_original ? `Receta de <b>${esc(r.autoria_original)}</b> · ` : ''}añadida por ${esc(r.autor || 'ti')} · ${r.solo_compartida ? 'la ves porque está en un menú o una colección que te han compartido' : { PRIVADA: 'solo tú', PERSONAS: 'compartida con algunas personas', TODOS: 'visible para todos' }[r.visibilidad] || ''}</p>
        <h1 class="titulo-receta">${esc(r.nombre)}</h1>
        ${r.subtitulo ? `<p class="subtitulo-receta-txt">${esc(r.subtitulo)}</p>` : ''}
        <div class="chips">${chips}${r.estado_personal ? `<span class="chip chip-acento">${{ PENDIENTE: 'Por probar', PROBADA: 'Probada', HABITUAL: 'Habitual' }[r.estado_personal]}</span>` : ''}</div>
        ${(r.tipos_plato || []).length || (r.categorias || []).length ? `<div class="chips">${(r.tipos_plato || []).map((k) => `<a class="chip chip-tipo" href="#/recetario/tipo/${k}">${esc(nombreTipo(k))}</a>`).join('')}${(r.categorias || []).map((k) => `<a class="chip chip-categoria" href="#/recetario/cat/${k}">${esc(nombreCategoria(k))}</a>`).join('')}</div>` : ''}
        ${(r.etiquetas || []).length ? `<div class="chips">${r.etiquetas.map((t) => `<a class="chip chip-etiqueta" href="#/recetario/etiqueta/${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>` : ''}
        ${r.notas_privadas ? `<aside class="consejo nota-privada">${icono('candado')}<div><b>Tus notas</b><p class="texto-largo">${esc(r.notas_privadas)}</p></div></aside>` : ''}
        ${r.descripcion ? `<p class="entradilla">${esc(r.descripcion)}</p>` : ''}
        ${galeria.length ? `<div class="galeria-ficha" aria-label="Fotos">${galeria.map((g) => `<button data-visor="${esc(g)}" aria-label="Ver foto"><img data-foto="${esc(g)}" data-tam="mini" alt=""></button>`).join('')}</div>` : ''}
        ${base ? `<div class="raciones"><span>Raciones${raciones !== base ? ` <small>(original: ${base})</small>` : ''}</span>
          <div class="contador"><button id="menos" aria-label="Menos raciones">−</button><b>${raciones}</b><button id="mas" aria-label="Más raciones">+</button></div></div>` : ''}
        ${acciones()}
        <div class="segmentado ficha-pestanas" aria-label="Contenido de la receta">${[['ingredientes','Ingredientes'],['elaboracion','Elaboración'],['cronograma','Cronograma']].map(([k,n])=>`<button data-ficha-tab="${k}" aria-pressed="${pestana===k}">${n}</button>`).join('')}</div>
        ${pestana==='ingredientes' ? `<ul class="ingredientes">${ingredientes || '<li class="suave">Sin ingredientes.</li>'}</ul>` : ''}
        ${pestana==='elaboracion' ? `<ol class="pasos-ficha">${pasos || '<li class="suave">Sin pasos.</li>'}</ol>
        ${r.conservacion ? `<h2 class="subtitulo-receta">Conservación</h2><p>${esc(r.conservacion)}</p>` : ''}
        ${r.consejos ? `<h2 class="subtitulo-receta">Consejos</h2><p class="texto-largo">${esc(r.consejos)}</p>` : ''}` : ''}
        ${pestana==='cronograma' ? '<div id="ficha-cronograma"></div>' : ''}
        ${r.fuente_url ? enlaceOrigen(r.fuente_url) : ''}
        ${r.puede_editar ? `<a class="boton boton-sec boton-ancho" href="#/editar/${encodeURIComponent(r.id)}">${icono('editar')}Editar receta</a>` : ''}
      </div>
    </article>`;
    const $m = document.getElementById('menos'), $p = document.getElementById('mas');
    if ($m) { $m.onclick = () => { if (raciones > 1) { raciones--; pintar(); } }; $p.onclick = () => { if (raciones < 99) { raciones++; pintar(); } }; }
    $app.querySelectorAll('[data-ing]').forEach((b) => { b.onclick = () => { const k = b.dataset.ing; hechos.has(k) ? hechos.delete(k) : hechos.add(k); b.classList.toggle('hecho'); b.setAttribute('aria-pressed', hechos.has(k)); }; });
    const $g = document.getElementById('b-guardar');
    if ($g) $g.onclick = () => abrirGuardar(r, () => pintar());
    $app.querySelectorAll('[data-ficha-tab]').forEach(btn => { btn.onclick = () => { pestana = btn.dataset.fichaTab; pintar(); }; });
    const cr = document.getElementById('ficha-cronograma'); if (cr) pintarCronograma(cr,r);
    document.getElementById('b-compartir').onclick = () => abrirCompartir(r, raciones);
    document.getElementById('b-a-compra').onclick = () => abrirAnadirCompra(r, raciones);
    estadoCompra(r); // 0.19: si ya está en la lista, el botón lo dice y no deja volver a pasarla
    document.getElementById('b-al-plan').onclick = () => abrirAlPlan(r, raciones);
    const todas = [r.foto_archivo_id, ...galeria, ...r.pasos.map((p) => p.foto_archivo_id)].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
    $app.querySelectorAll('[data-visor]').forEach((el) => { el.onclick = () => abrirVisor(todas, Math.max(0, todas.indexOf(el.dataset.visor))); });
  };

  pintar();
  try {
    const res = await Api.llamar('recetas.ver', { id });
    r = res.datos;
    Estado.guardarReceta(r);
    pintar();
  } catch (e) {
    if (e.codigo === 'red' && r) { aviso('Sin conexión: ves la última copia guardada'); return; }
    if (e.codigo === 'no_encontrada') {
      if (vigente()) $app.innerHTML = `<div class="contenido"><div class="tarjeta"><h3>No disponible</h3><p class="suave">${esc(e.mensaje)}</p><a class="boton" href="#/recetario">Volver al recetario</a></div></div>`;
      return;
    }
    throw e;
  }
}

/** Botón al vídeo o a la página original de la receta. */
function enlaceOrigen(url) {
  let host = '';
  try { host = new URL(url).hostname.replace(/^www\.|^m\./, ''); } catch (e) { return ''; }
  const redes = [[/youtube\.com$|youtu\.be$/, 'YouTube'], [/instagram\.com$/, 'Instagram'], [/tiktok\.com$/, 'TikTok'], [/facebook\.com$|fb\.watch$/, 'Facebook'], [/pinterest\./, 'Pinterest'], [/vimeo\.com$/, 'Vimeo']];
  const red = redes.find(([re]) => re.test(host));
  const texto = red ? `Ver en ${red[1]}` : 'Ver la receta original';
  return `<a class="boton boton-sec boton-ancho enlace-origen" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icono('enlace')}${texto}<small>${esc(host)}</small></a>`;
}

/** Visor a pantalla completa: se pasa deslizando; carga la foto grande solo de la que se ve y sus vecinas. */
function abrirVisor(ids, inicio) {
  if (!ids.length) return;
  const v = document.createElement('div');
  v.className = 'visor';
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Fotos de la receta');
  v.innerHTML = `<div class="visor-tira">${ids.map((id) => `<figure><img data-id="${esc(id)}" alt=""></figure>`).join('')}</div>
    <button class="boton-icono visor-cerrar" aria-label="Cerrar">${icono('cerrar')}</button>
    ${ids.length > 1 ? `<button class="boton-icono visor-ant" aria-label="Anterior">${icono('anterior')}</button><button class="boton-icono visor-sig" aria-label="Siguiente">${icono('siguiente')}</button><span class="visor-cuenta"></span>` : ''}`;
  document.body.appendChild(v);
  document.body.classList.add('sin-scroll');
  const tira = v.querySelector('.visor-tira'), imgs = [...v.querySelectorAll('img')], cuenta = v.querySelector('.visor-cuenta');
  imgs.forEach((img) => img.addEventListener('load', () => { img.style.maxWidth = `min(100%, ${img.naturalWidth}px)`; img.style.maxHeight = `min(100%, ${img.naturalHeight}px)`; }));
  const cargar = (i) => {
    const img = imgs[i]; if (!img || img.dataset.grande) return;
    img.dataset.grande = '1';
    urlFoto(img.dataset.id, 'mini').then((u) => { if (!img.dataset.lista) img.src = u; }).catch(() => {});
    urlFoto(img.dataset.id, 'media').then((u) => { img.src = u; img.dataset.lista = '1'; }).catch(() => {});
  };
  const actual = () => Math.round(tira.scrollLeft / Math.max(1, tira.clientWidth));
  const alMover = () => { const i = actual(); [i, i - 1, i + 1].forEach(cargar); if (cuenta) cuenta.textContent = `${i + 1} / ${ids.length}`; };
  const ir = (i) => tira.scrollTo({ left: Math.max(0, Math.min(ids.length - 1, i)) * tira.clientWidth, behavior: 'smooth' });
  tira.addEventListener('scroll', () => { clearTimeout(tira._t); tira._t = setTimeout(alMover, 80); });
  const cerrar = () => { v.remove(); document.body.classList.remove('sin-scroll'); document.removeEventListener('keydown', teclas); window.removeEventListener('hashchange', cerrar); };
  const teclas = (e) => { if (e.key === 'Escape') cerrar(); if (e.key === 'ArrowRight') ir(actual() + 1); if (e.key === 'ArrowLeft') ir(actual() - 1); };
  document.addEventListener('keydown', teclas);
  window.addEventListener('hashchange', cerrar);
  v.querySelector('.visor-cerrar').onclick = cerrar;
  if (ids.length > 1) { v.querySelector('.visor-ant').onclick = () => ir(actual() - 1); v.querySelector('.visor-sig').onclick = () => ir(actual() + 1); }
  requestAnimationFrame(() => { tira.scrollLeft = inicio * tira.clientWidth; alMover(); });
}

/** 0.19: el botón Compra dice si la receta ya está en tu lista; entonces abre su estado en vez de volver a pasarla. */
async function estadoCompra(r) {
  const env = (await recetasEnLista([r.id]))[r.id];
  const $b = document.getElementById('b-a-compra');
  if (!$b || location.hash.indexOf(encodeURIComponent(r.id)) < 0) return;
  if (!env) { $b.classList.remove('en-lista'); $b.innerHTML = `${icono('carrito')}<span class="texto-boton">Compra</span>`; $b.setAttribute('aria-label', 'Añadir a la lista de la compra'); return; }
  $b.classList.add('en-lista');
  $b.innerHTML = `${icono('check')}<span class="texto-boton">En la lista</span>`;
  $b.setAttribute('aria-label', 'Ya está en tu lista de la compra');
  $b.onclick = () => {
    const panel = abrirHoja(`<h2 class="hoja-titulo">Ya está en tu lista</h2>
      <p>${icono('check')} <b>${esc(r.nombre)}</b></p><p class="suave">${esc(textoEnvio(env))}.</p>
      <p class="suave pequeno">Podrás volver a pasarla cuando hayas comprado lo suyo o vacíes la lista.</p>
      <a class="boton boton-ancho" href="#/compra">${icono('carrito')}Ver la lista</a>
      <button class="boton boton-contorno boton-ancho peligro" id="el-quitar">${icono('cerrar')}Quitar de la lista</button>
      <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
    panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
    panel.querySelector('a').onclick = () => cerrarHoja();
    panel.querySelector('#el-quitar').onclick = async () => {
      if (!(await confirmar({ titulo: '¿Quitarla de la lista?', texto: 'Se resta de la lista lo que añadió esta receta y aún no has comprado. Lo de otras recetas se queda.', si: 'Quitar de la lista' }))) return;
      try { const d = await quitarDeLista(env.id); aviso(`Quitada de la lista${d.quitadas ? ` · ${d.quitadas} cosa${d.quitadas === 1 ? '' : 's'}` : ''}`); }
      catch (e) { aviso(textoError(e), 'error'); }
      document.getElementById('b-a-compra').onclick = () => abrirAnadirCompra(r, null);
      estadoCompra(r);
    };
  };
}

/** «Añadir a la compra» desde una receta: eliges raciones y qué ingredientes (0.11). */
function abrirAnadirCompra(r, racionesIniciales) {
  const base = r.raciones || null;
  let rac = racionesIniciales || base || 1;
  const quitar = new Set();
  const panel = abrirHoja('<h2 class="hoja-titulo">Añadir a la compra</h2><div id="ac-cuerpo"></div>');
  const pinta = () => {
    const factor = base ? rac / base : 1;
    const ings = (r.ingredientes || []).filter((i) => i.nombre);
    panel.querySelector('#ac-cuerpo').innerHTML = `${base ? `<div class="raciones"><span>Raciones</span><div class="contador"><button type="button" id="ac-menos" aria-label="Menos raciones">−</button><b>${rac}</b><button type="button" id="ac-mas" aria-label="Más raciones">+</button></div></div>` : ''}
      <p class="suave">Desmarca lo que no necesites. Lo que tengas en la despensa saldrá aparte en la lista.</p>
      <div class="lista-casillas">${ings.map((i, k) => `<label class="casilla"><input type="checkbox" data-k="${k}" ${quitar.has(k) ? '' : 'checked'}><span>${esc(lineaIngrediente(i, factor).texto)}</span></label>`).join('')}</div>
      <button class="boton boton-ancho" id="ac-ok">${icono('carrito')}Añadir ${ings.length - quitar.size} a la lista</button>
      <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`;
    const $m = panel.querySelector('#ac-menos'), $p = panel.querySelector('#ac-mas');
    if ($m) { $m.onclick = () => { rac = Math.max(1, rac - 1); pinta(); }; $p.onclick = () => { rac = Math.min(200, rac + 1); pinta(); }; }
    panel.querySelectorAll('[data-k]').forEach((c) => { c.onchange = () => { c.checked ? quitar.delete(+c.dataset.k) : quitar.add(+c.dataset.k); panel.querySelector('#ac-ok').innerHTML = `${icono('carrito')}Añadir ${ings.length - quitar.size} a la lista`; }; });
    panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
    panel.querySelector('#ac-ok').onclick = (ev) => ocupado(ev.currentTarget, async () => {
      const elegidos = ings.filter((i, k) => !quitar.has(k));
      if (!elegidos.length) { aviso('No has elegido nada', 'error'); return; }
      const items = ingredientesParaCompra([{ receta: { ...r, ingredientes: elegidos }, factor }]);
      try { const d = await anadirACompra(null, [{ receta_id: r.id, raciones: base ? rac : null, items }]); cerrarHoja(); avisoEnvio(d); estadoCompra(r); } catch (e) { aviso(textoError(e), 'error'); }
    });
  };
  pinta();
}
