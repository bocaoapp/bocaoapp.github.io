// Ficha de receta: foto, datos, raciones ajustables, ingredientes y pasos.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, minutos, cantidad, unidad, claseFoto, aviso } from '../ui.js';
import { abrirGuardar } from './guardar.js';
import { nombreTipo, nombreCategoria } from '../clasificacion.js';

const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

export async function pintarReceta($app, params, vigente) {
  const id = params[0];
  let r = Estado.receta(id);
  let raciones = null;
  const hechos = new Set();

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
      ${p.consejo ? `<aside class="consejo">${icono('idea')}<div><b>Consejo</b><p>${esc(p.consejo)}</p></div></aside>` : ''}</div></li>`).join('');

    $app.innerHTML = `<article class="ficha">
      <div class="ficha-foto foto ${claseFoto(r.id)}">
        ${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" data-tam="media" alt="">` : ''}
        <a class="boton-icono flotante izq" href="#/recetario" aria-label="Volver">${icono('atras')}</a>
        <span class="flotante der fila">
          ${r.puede_editar ? `<a class="boton-icono" href="#/editar/${encodeURIComponent(r.id)}" aria-label="Editar">${icono('editar')}</a>` : ''}
          <button class="boton-icono ${r.favorita || (r.colecciones || []).length ? 'activo' : ''}" id="b-guardar" aria-label="Guardar">${icono(r.favorita ? 'corazon' : 'guardar')}</button>
        </span>
      </div>
      <div class="hoja-ficha">
        <span class="asa"></span>
        <p class="procedencia">${r.autoria_original ? `Receta de <b>${esc(r.autoria_original)}</b> · ` : ''}añadida por ${esc(r.autor || 'ti')} · ${{ PRIVADA: 'solo tú', PERSONAS: 'compartida con algunas personas', TODOS: 'visible para todos' }[r.visibilidad] || ''}</p>
        <h1 class="titulo-receta">${esc(r.nombre)}</h1>
        ${r.subtitulo ? `<p class="subtitulo-receta-txt">${esc(r.subtitulo)}</p>` : ''}
        <div class="chips">${chips}${r.estado_personal ? `<span class="chip chip-acento">${{ PENDIENTE: 'Por probar', PROBADA: 'Probada', HABITUAL: 'Habitual' }[r.estado_personal]}</span>` : ''}</div>
        ${(r.tipos_plato || []).length || (r.categorias || []).length ? `<div class="chips">${(r.tipos_plato || []).map((k) => `<a class="chip chip-tipo" href="#/recetario/tipo/${k}">${esc(nombreTipo(k))}</a>`).join('')}${(r.categorias || []).map((k) => `<a class="chip chip-categoria" href="#/recetario/cat/${k}">${esc(nombreCategoria(k))}</a>`).join('')}</div>` : ''}
        ${(r.etiquetas || []).length ? `<div class="chips">${r.etiquetas.map((t) => `<a class="chip chip-etiqueta" href="#/recetario/etiqueta/${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>` : ''}
        ${r.notas_privadas ? `<aside class="consejo nota-privada">${icono('candado')}<div><b>Tus notas</b><p class="texto-largo">${esc(r.notas_privadas)}</p></div></aside>` : ''}
        ${r.descripcion ? `<p class="entradilla">${esc(r.descripcion)}</p>` : ''}
        ${base ? `<div class="raciones"><span>Raciones${raciones !== base ? ` <small>(original: ${base})</small>` : ''}</span>
          <div class="contador"><button id="menos" aria-label="Menos raciones">−</button><b>${raciones}</b><button id="mas" aria-label="Más raciones">+</button></div></div>` : ''}
        <h2 class="subtitulo-receta">Ingredientes</h2>
        <ul class="ingredientes">${ingredientes || '<li class="suave">Sin ingredientes.</li>'}</ul>
        <h2 class="subtitulo-receta">Elaboración</h2>
        <ol class="pasos-ficha">${pasos || '<li class="suave">Sin pasos.</li>'}</ol>
        ${r.conservacion ? `<h2 class="subtitulo-receta">Conservación</h2><p>${esc(r.conservacion)}</p>` : ''}
        ${r.consejos ? `<h2 class="subtitulo-receta">Consejos</h2><p class="texto-largo">${esc(r.consejos)}</p>` : ''}
        ${r.fuente_url ? enlaceOrigen(r.fuente_url) : ''}
        ${r.puede_editar ? `<a class="boton boton-sec boton-ancho" href="#/editar/${encodeURIComponent(r.id)}">${icono('editar')}Editar receta</a>` : ''}
        <p class="nota">${icono('info')}<span>El modo cocina paso a paso y compartir por PDF o WhatsApp llegan en la 0.6.</span></p>
      </div>
    </article>`;
    const $m = document.getElementById('menos'), $p = document.getElementById('mas');
    if ($m) { $m.onclick = () => { if (raciones > 1) { raciones--; pintar(); } }; $p.onclick = () => { if (raciones < 99) { raciones++; pintar(); } }; }
    $app.querySelectorAll('[data-ing]').forEach((b) => { b.onclick = () => { const k = b.dataset.ing; hechos.has(k) ? hechos.delete(k) : hechos.add(k); b.classList.toggle('hecho'); b.setAttribute('aria-pressed', hechos.has(k)); }; });
    document.getElementById('b-guardar').onclick = () => abrirGuardar(r, () => pintar());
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
