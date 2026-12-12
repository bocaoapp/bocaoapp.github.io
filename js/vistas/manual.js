// Manual de uso (#/manual o #/manual/<capítulo>). El contenido está en manual-contenido.js.
import { icono } from '../iconos.js';
import { esc } from '../ui.js';
import { VERSION, FECHA, NOVEDADES, CAPITULOS, PREGUNTAS } from '../manual-contenido.js';

/** **Botón** → botón, {icono} → icono, *cursiva* → énfasis. El texto se escapa antes. */
function fmt(t) {
  return esc(t)
    .replace(/\{([a-zA-Z]+)\}/g, (m, n) => `<span class="m-ico">${icono(n)}</span>`)
    .replace(/\*\*(.+?)\*\*/g, '<b class="m-ui">$1</b>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

const sinTildes = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const textoSeccion = (s) => [s.titulo, s.texto, ...(s.pasos || []), ...(s.lista || []), s.consejo].filter(Boolean).join(' ');

function seccion(s) {
  return `<section class="m-seccion">
    <h3>${esc(s.titulo)}</h3>
    ${s.texto ? `<p>${fmt(s.texto)}</p>` : ''}
    ${s.pasos ? `<ol class="m-pasos">${s.pasos.map((p) => `<li>${fmt(p)}</li>`).join('')}</ol>` : ''}
    ${s.lista ? `<ul class="m-lista">${s.lista.map((p) => `<li>${fmt(p)}</li>`).join('')}</ul>` : ''}
    ${s.consejo ? `<aside class="m-consejo">${icono('idea')}<p>${fmt(s.consejo)}</p></aside>` : ''}
  </section>`;
}

function capitulo(c, n) {
  return `<article class="m-capitulo" id="m-${c.id}" data-capitulo="${c.id}">
    <header class="m-cab-cap"><span class="m-ico-cap">${icono(c.icono)}</span>
      <div><span class="m-num">Capítulo ${n}</span><h2>${esc(c.titulo)}${c.nuevo ? ` <span class="chip chip-acento">Nuevo en ${esc(c.nuevo)}</span>` : ''}</h2><p class="suave">${esc(c.resumen)}</p></div></header>
    ${c.secciones.map(seccion).join('')}
  </article>`;
}

export async function pintarManual($app, params, vigente) {
  const ir = params[0] || '';
  $app.innerHTML = `<div class="contenido manual">
    <div class="barra-superior no-imprimir"><a class="boton-icono" href="#/perfil" aria-label="Volver">${icono('atras')}</a>
      <button class="boton boton-sec boton-peq" id="m-imprimir">${icono('texto')}Imprimir o guardar en PDF</button></div>
    <section class="heroe m-heroe">
      <span class="etiqueta">Manual de uso · versión ${esc(VERSION)}</span>
      <h1 class="heroe-titulo">Cómo se usa Bocao</h1>
      <p>Todo lo que puedes hacer, paso a paso. Actualizado el ${esc(FECHA)}.</p>
      <label class="m-buscar no-imprimir"><span class="sr">Buscar en el manual</span>${icono('buscar')}<input id="m-q" type="search" placeholder="Buscar: compra, foto, compartir…" autocomplete="off"></label>
    </section>

    <div id="m-resultados" hidden></div>

    <div id="m-todo">
      <h2 class="m-titulo-bloque">${icono('estrella')}Novedades</h2>
      <div class="m-novedades">${NOVEDADES.map((n) => `<a class="m-novedad" href="#/manual/${n.capitulo}">
        <span class="chip chip-acento">${esc(n.version)}</span><div><b>${esc(n.titulo)}</b><p>${fmt(n.texto)}</p></div>${icono('siguiente')}</a>`).join('')}</div>

      <h2 class="m-titulo-bloque">${icono('libro')}Índice</h2>
      <nav class="m-indice" aria-label="Capítulos">${CAPITULOS.map((c, i) => `<a class="m-tarjeta" href="#/manual/${c.id}">
        <span class="m-ico-cap">${icono(c.icono)}</span><div><span class="m-num">${i + 1}</span><b>${esc(c.titulo)}</b><small>${esc(c.resumen)}</small></div></a>`).join('')}
        <a class="m-tarjeta" href="#/manual/preguntas"><span class="m-ico-cap">${icono('info')}</span><div><span class="m-num">?</span><b>Preguntas frecuentes</b><small>Lo que más se pregunta.</small></div></a></nav>

      ${CAPITULOS.map((c, i) => capitulo(c, i + 1)).join('')}

      <article class="m-capitulo" id="m-preguntas"><header class="m-cab-cap"><span class="m-ico-cap">${icono('info')}</span><div><span class="m-num">Para terminar</span><h2>Preguntas frecuentes</h2></div></header>
        ${PREGUNTAS.map((q) => `<details class="m-pregunta"><summary>${esc(q.p)}</summary><p>${fmt(q.r)}</p></details>`).join('')}
      </article>
      <p class="suave m-pie">Bocao · versión ${esc(VERSION)} · Si algo no funciona como dice este manual, cuéntaselo a quien administra Bocao.</p>
    </div>
    <button class="boton-icono m-arriba no-imprimir" id="m-arriba" aria-label="Volver al índice">${icono('libro')}</button>
  </div>`;

  // Ir al capítulo pedido (los enlaces son rutas #/manual/<id>, no anclas)
  const irA = (id) => {
    const el = id && document.getElementById('m-' + id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); else window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $app.querySelectorAll('a[href^="#/manual/"]').forEach((a) => {
    a.onclick = (e) => { e.preventDefault(); const id = a.getAttribute('href').split('/')[2]; history.replaceState(null, '', a.getAttribute('href')); irA(id); };
  });
  if (ir) setTimeout(() => irA(ir), 50);

  document.getElementById('m-imprimir').onclick = () => {
    document.querySelectorAll('.m-pregunta').forEach((d) => { d.open = true; });
    window.print();
  };
  document.getElementById('m-arriba').onclick = () => { history.replaceState(null, '', '#/manual'); document.querySelector('.m-indice').scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  // Buscador: muestra las secciones que contienen todas las palabras
  const $q = document.getElementById('m-q'), $r = document.getElementById('m-resultados'), $todo = document.getElementById('m-todo');
  $q.oninput = () => {
    const palabras = sinTildes($q.value).split(/\s+/).filter((w) => w.length > 1);
    if (!palabras.length) { $r.hidden = true; $todo.hidden = false; return; }
    const hits = [];
    CAPITULOS.forEach((c) => c.secciones.forEach((s) => { const t = sinTildes(c.titulo + ' ' + textoSeccion(s)); if (palabras.every((w) => t.includes(w))) hits.push({ c, s }); }));
    PREGUNTAS.forEach((q) => { const t = sinTildes(q.p + ' ' + q.r); if (palabras.every((w) => t.includes(w))) hits.push({ c: { titulo: 'Preguntas frecuentes', icono: 'info' }, s: { titulo: q.p, texto: q.r } }); });
    $todo.hidden = true; $r.hidden = false;
    $r.innerHTML = hits.length ? `<p class="suave">${hits.length} resultado${hits.length === 1 ? '' : 's'}</p>` + hits.map(({ c, s }) => `<div class="m-resultado"><span class="m-num">${icono(c.icono)}${esc(c.titulo)}</span>${seccion(s)}</div>`).join('')
      : `<p class="suave">No hay nada con «${esc($q.value)}». Prueba con otra palabra.</p>`;
  };
  void vigente;
}
