// Importar: desde un enlace (sin IA), con tu asistente (ChatGPT, Claude o Gemini, sin API) o desde un archivo JSON.
// En todos los casos la receta se abre en el editor para revisarla antes de guardar.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, aviso, textoError, ocupado } from '../ui.js';
import { PROMPT_EXTERNO, extraerJson, validarReceta } from '../receta-json.js';
import { aFormulario, aGuardar, prepararParaEditor, separarPasos } from '../importar.js';

const ENTRADA = 'bocao_importar_entrada'; // lo que llega desde la bandeja (enlace o texto) y su id
const leerEntrada = () => { try { const v = JSON.parse(sessionStorage.getItem(ENTRADA) || 'null'); sessionStorage.removeItem(ENTRADA); return v; } catch (e) { return null; } };
export const pasarEntrada = (v) => { try { sessionStorage.setItem(ENTRADA, JSON.stringify(v)); } catch (e) { /* nada */ } };

const cabecera = (titulo, sub) => `<div class="barra-superior"><a class="boton-icono" href="#/inicio" aria-label="Volver">${icono('atras')}</a></div>
  <h1 class="titulo-pagina">${titulo}</h1><p class="suave intro">${sub}</p>`;

/** Abre el editor con una receta v1 ya validada. */
function abrirEnEditor(receta, origen, extra = {}) {
  const { receta: r, movidos } = separarPasos(receta);
  prepararParaEditor(aFormulario(r, origen), { ...extra, movidos });
  location.hash = '#/nueva';
}

export async function pintarImportar($app, params, vigente) {
  const modo = params[0] || 'enlace';
  const entrada = leerEntrada() || {};
  if (modo === 'asistente') return pintarAsistente($app, entrada);
  if (modo === 'archivo') return pintarArchivo($app);
  return pintarEnlace($app, entrada, vigente);
}

/* ---------- Desde un enlace ---------- */

function pintarEnlace($app, entrada, vigente) {
  $app.innerHTML = `<div class="contenido">
    ${cabecera('Desde un enlace', 'Pega la dirección de una receta de un blog o una web de cocina. Bocao lee los datos que publica la propia web, sin IA.')}
    <form class="tarjeta formulario" id="f-enlace">
      <div class="campo"><label for="url">Enlace de la receta</label><input id="url" type="url" inputmode="url" autocomplete="off" placeholder="https://…" value="${esc(entrada.url || '')}"></div>
      <button class="boton boton-ancho" id="b-leer">${icono('enlace')}Leer la receta</button>
      <button type="button" class="boton boton-sec boton-ancho" id="b-pegar">${icono('texto')}Pegar desde el portapapeles</button>
    </form>
    <div id="resultado"></div>
  </div>`;
  const $url = document.getElementById('url');
  document.getElementById('b-pegar').onclick = async () => {
    try { const t = await navigator.clipboard.readText(); const m = /https?:\/\/\S+/.exec(t || ''); if (m) $url.value = m[0]; else aviso('En el portapapeles no hay ningún enlace'); }
    catch (e) { aviso('Mantén pulsado el campo y elige «Pegar»'); }
  };
  document.getElementById('f-enlace').onsubmit = (ev) => {
    ev.preventDefault();
    const url = $url.value.trim();
    if (!/^https?:\/\//i.test(url)) { aviso('Pega un enlace que empiece por https://', 'error'); return; }
    ocupado(document.getElementById('b-leer'), async () => {
      const $r = document.getElementById('resultado');
      $r.innerHTML = '<div class="esqueleto esqueleto-bajo"></div>';
      try {
        const d = (await Api.llamar('importar.url', { url: url.replace(/^http:/i, 'https:') })).datos;
        if (!vigente()) return;
        if (d.receta) {
          abrirEnEditor(d.receta, { metodo: 'JSON-LD', plataforma: d.plataforma, url: d.url, autor: d.receta.autor },
            { foto: d.foto || '', duplicados: d.duplicados || [], bandejaId: entrada.bandejaId || '',
              avisos: [`Leída de ${new URL(d.url).hostname}: ${d.receta.ingredientes.length} ingredientes y ${d.receta.pasos.length} pasos.`] });
          return;
        }
        $r.innerHTML = `<div class="tarjeta">
          <h3>No se ha podido leer sola</h3><p class="suave">${esc(d.motivo)}</p>
          ${d.og && d.og.title ? `<p><b>${esc(d.og.title)}</b></p>` : ''}
          <button class="boton boton-ancho" id="b-asistente">${icono('idea')}Usar mi asistente${d.texto ? ' con esta página' : ''}</button></div>`;
        document.getElementById('b-asistente').onclick = () => {
          pasarEntrada({ texto: d.texto ? `${d.og && d.og.title ? d.og.title + '\n' : ''}${d.texto}` : '', url: d.url, plataforma: d.plataforma, bandejaId: entrada.bandejaId || '' });
          location.hash = '#/importar/asistente';
        };
      } catch (e) { $r.innerHTML = ''; aviso(textoError(e), 'error'); }
    });
  };
  if (entrada.url && entrada.auto) document.getElementById('b-leer').click();
}

/* ---------- Con tu asistente (sin API) ---------- */

function pintarAsistente($app, entrada) {
  const prompt = PROMPT_EXTERNO + (entrada.texto ? `\n<<<RECETA\n${entrada.texto}\nRECETA>>>` : entrada.url ? `\n${entrada.url}` : '');
  $app.innerHTML = `<div class="contenido">
    ${cabecera('Con mi asistente', 'Para recetas de Instagram, TikTok, fotos, capturas o textos. Usa tu propia app de ChatGPT, Claude o Gemini: Bocao no envía nada a ninguna IA.')}
    <ol class="pasos-guia">
      <li><b>Copia las instrucciones</b>${entrada.texto ? ' (ya llevan el texto de la página)' : ''}.
        <button class="boton boton-ancho separado" id="b-copiar-prompt">${icono('texto')}Copiar instrucciones</button></li>
      <li><b>Abre tu asistente y pégalas allí</b>${entrada.texto ? '' : '; debajo, añade la receta: el texto, una captura o la foto'}. Te devolverá un bloque de datos que empieza por <code>{</code>.
        <div class="fila-botones separado">
          <a class="boton boton-sec" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPT</a>
          <a class="boton boton-sec" href="https://claude.ai/new" target="_blank" rel="noopener">Claude</a>
          <a class="boton boton-sec" href="https://gemini.google.com/app" target="_blank" rel="noopener">Gemini</a>
        </div></li>
      <li><b>Copia la respuesta del asistente</b> (no las instrucciones) y pégala aquí:
        <textarea id="respuesta" rows="8" placeholder='{"formato": "bocao.receta.v1", …}'></textarea>
        <button class="boton boton-ancho" id="b-revisar">${icono('check')}Revisar la receta</button></li>
    </ol>
    <div id="errores"></div>
  </div>`;
  document.getElementById('b-copiar-prompt').onclick = async () => {
    try { await navigator.clipboard.writeText(prompt); aviso('Instrucciones copiadas. Ahora pégalas en tu asistente.'); }
    catch (e) { aviso('No se ha podido copiar', 'error'); }
  };
  document.getElementById('b-revisar').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    const $e = document.getElementById('errores');
    const texto = document.getElementById('respuesta').value;
    if (!texto.trim()) { $e.innerHTML = `<div class="tarjeta aviso-error"><b>El recuadro está vacío</b><p>Pega aquí la respuesta de tu asistente.</p></div>`; return; }
    if (texto.includes('Reglas obligatorias') || texto.includes('Eres un asistente que convierte recetas')) {
      $e.innerHTML = `<div class="tarjeta aviso-error"><b>Has pegado las instrucciones, no la respuesta</b><p>Las instrucciones van en ChatGPT, Claude o Gemini (paso 2). Pégalas allí con la receta debajo, espera su respuesta y copia <b>lo que te conteste</b>: un bloque que empieza por <code>{</code>. Eso es lo que va aquí.</p></div>`; return;
    }
    let res;
    try { res = validarReceta(extraerJson(texto)); }
    catch (e) { $e.innerHTML = `<div class="tarjeta aviso-error"><b>No se puede leer</b><p>Esto no parece la respuesta del asistente. Copia su respuesta entera: un bloque que empieza por <code>{</code> y termina por <code>}</code>. Si el asistente la cortó, pídele «Repite el JSON completo».</p><p class="suave">Detalle: ${esc(e.message)}</p></div>`; return; }
    if (!res.receta) { $e.innerHTML = `<div class="tarjeta aviso-error"><b>Hay que corregir algo</b><ul>${res.errores.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="suave">Pide a tu asistente que lo arregle y vuelve a pegar la respuesta.</p></div>`; return; }
    let duplicados = [];
    try { duplicados = (await Api.llamar('recetas.duplicados', { nombre: res.receta.nombre, fuente_url: entrada.url || '' })).datos.duplicados; } catch (e) { /* sin conexión: se sigue */ }
    abrirEnEditor(res.receta, { metodo: 'ASISTENTE', plataforma: entrada.plataforma || (entrada.url ? 'web' : 'texto'), url: entrada.url || '' },
      { avisos: res.avisos, duplicados, bandejaId: entrada.bandejaId || '' });
  });
}

/* ---------- Desde un archivo JSON ---------- */

function pintarArchivo($app) {
  $app.innerHTML = `<div class="contenido">
    ${cabecera('Desde un archivo', 'Recetas en el formato de Bocao (bocao.receta.v1): una o varias en el mismo archivo.')}
    <label class="boton boton-ancho" for="f-json">${icono('codigo')}Elegir archivo .json</label>
    <input type="file" id="f-json" accept="application/json,.json" hidden>
    <div id="lista-json"></div>
  </div>`;
  document.getElementById('f-json').onchange = async (ev) => {
    const a = ev.target.files[0];
    if (!a) return;
    const $l = document.getElementById('lista-json');
    let datos;
    try { if (a.size > 5e6) throw new Error('El archivo es demasiado grande (máximo 5 MB).'); datos = JSON.parse(await a.text()); }
    catch (e) { $l.innerHTML = `<div class="tarjeta aviso-error"><b>No se puede leer</b><p>${esc(e.message)}</p></div>`; return; }
    const lista = (Array.isArray(datos) ? datos : Array.isArray(datos.recetas) ? datos.recetas : [datos]).slice(0, 300).map(validarReceta);
    const buenas = lista.filter((x) => x.receta);
    if (lista.length === 1 && buenas.length === 1) { abrirEnEditor(buenas[0].receta, { metodo: 'JSON' }, { avisos: buenas[0].avisos }); return; }
    const nombres = new Set(((Estado.inicio && Estado.inicio.recetas) || []).map((r) => r.nombre.toLowerCase()));
    $l.innerHTML = `<div class="tarjeta"><b>${buenas.length} de ${lista.length} recetas se pueden importar</b>
      <ul class="lista-importar">${lista.map((x, i) => `<li>${x.receta ? icono('check') : icono('cerrar')} ${esc(x.receta ? x.receta.nombre : `Receta ${i + 1}: ${x.errores[0]}`)}${x.receta && nombres.has(x.receta.nombre.toLowerCase()) ? ' <span class="chip chip-aviso">Ya existe una igual</span>' : ''}</li>`).join('')}</ul>
      <p class="suave">Se guardan como privadas; luego puedes revisarlas y compartirlas.</p>
      <button class="boton boton-ancho" id="b-importar-todas" ${buenas.length ? '' : 'disabled'}>Importar ${buenas.length}</button></div>`;
    document.getElementById('b-importar-todas').onclick = (e2) => ocupado(e2.currentTarget, async () => {
      let ok = 0;
      for (const x of buenas) {
        try { await Api.llamar('recetas.guardar', aGuardar(x.receta, { metodo: 'JSON' })); ok++; e2.currentTarget && (e2.currentTarget.textContent = `Importando… ${ok}/${buenas.length}`); }
        catch (err) { aviso(`«${x.receta.nombre}»: ${textoError(err)}`, 'error'); }
      }
      await Estado.refrescar(true).catch(() => {});
      aviso(`${ok} receta(s) importadas`);
      location.hash = '#/recetario/mias';
    });
  };
}
