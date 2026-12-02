// Bandeja de entrada: lo que guardas desde Instagram, YouTube, Safari… con el Atajo de iPhone o «Compartir» en Android.
// Desde aquí se importa cada elemento (enlace → lector web; texto o redes → tu asistente) o se descarta.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, aviso, textoError, ocupado, vacio, hace, abrirHoja, instalada, plataforma } from '../ui.js';
import { pasarEntrada } from './importar.js';

const NOMBRE = { instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok', facebook: 'Facebook', pinterest: 'Pinterest', web: 'Web', texto: 'Texto' };

export async function pintarBandeja($app, params, vigente) {
  let datos = null;
  const pintar = () => {
    if (!vigente()) return;
    $app.innerHTML = `<div class="contenido">
      <div class="fila-titulo"><h1 class="titulo-pagina">Bandeja</h1><button class="boton boton-peq boton-sec" id="b-pegar">${icono('texto')}Pegar</button></div>
      <p class="suave intro">Guarda recetas cuando las veas y pásalas a Bocao con calma.</p>
      ${!datos ? '<div class="esqueleto esqueleto-bajo"></div>' : datos.items.length
        ? `<div class="lista-agrupada lista-bandeja">${datos.items.map((b) => `<div class="fila-bandeja">
            <span class="icono-menu">${icono(b.plataforma === 'texto' ? 'texto' : 'enlace')}</span>
            <div><b>${esc(b.url ? new URL(b.url).hostname.replace(/^www\./, '') : b.texto.slice(0, 60))}</b><small>${NOMBRE[b.plataforma] || 'Web'} · ${esc(hace(b.creado))}</small></div>
            <button class="boton boton-peq" data-importar="${esc(b.id)}">Importar</button>
            <button class="boton-icono plano" data-descartar="${esc(b.id)}" aria-label="Descartar">${icono('cerrar')}</button></div>`).join('')}</div>`
        : vacio('enlace', 'Tu bandeja está vacía', 'Cuando veas una receta en Instagram, YouTube o una web, compártela con Bocao y aparecerá aquí.')}
      <h3 class="seccion">Guardar desde otras apps</h3>
      <div class="tarjeta">${plataforma() === 'Android'
        ? `<p><b>Android:</b> instala Bocao (Chrome → ⋮ → <i>Instalar aplicación</i>). Después, en Instagram, YouTube o Chrome pulsa <b>Compartir → Bocao</b>.</p>${instalada() ? '<p class="suave">Ya la tienes instalada.</p>' : ''}`
        : `<p><b>iPhone y iPad:</b> crea el Atajo «Guardar en Bocao» una sola vez. Luego, en cualquier app, <b>Compartir → Guardar en Bocao</b>.</p>
           <button class="boton boton-ancho" id="b-atajo">${icono('movil')}${datos && datos.tiene_atajo ? 'Ver instrucciones del Atajo' : 'Crear mi Atajo'}</button>`}</div>
    </div>`;
    enlazar();
  };

  const enlazar = () => {
    $app.querySelectorAll('[data-importar]').forEach((b) => { b.onclick = () => importar(datos.items.find((x) => x.id === b.dataset.importar)); });
    $app.querySelectorAll('[data-descartar]').forEach((b) => {
      b.onclick = () => ocupado(b, async () => {
        try { await Api.llamar('bandeja.cerrar', { id: b.dataset.descartar }); datos.items = datos.items.filter((x) => x.id !== b.dataset.descartar); pintar(); aviso('Quitado de la bandeja'); Estado.refrescar(true).catch(() => {}); }
        catch (e) { aviso(textoError(e), 'error'); }
      });
    });
    const $a = document.getElementById('b-atajo');
    if ($a) $a.onclick = () => (datos.tiene_atajo ? instruccionesAtajo(null) : crearAtajo($a));
    document.getElementById('b-pegar').onclick = pegar;
  };

  const importar = (b) => {
    if (b.url && b.plataforma === 'web') { pasarEntrada({ url: b.url, auto: true, bandejaId: b.id }); location.hash = '#/importar/enlace'; return; }
    pasarEntrada({ texto: b.url ? '' : b.texto, url: b.url, plataforma: b.plataforma, bandejaId: b.id });
    location.hash = '#/importar/asistente';
  };

  const crearAtajo = (boton) => ocupado(boton, async () => {
    try { const t = (await Api.llamar('bandeja.token', {})).datos.token; datos.tiene_atajo = true; pintar(); instruccionesAtajo(t); }
    catch (e) { aviso(textoError(e), 'error'); }
  });

  const pegar = () => {
    const panel = abrirHoja(`<h2 class="hoja-titulo">Pegar en la bandeja</h2>
      <textarea id="t-bandeja" rows="6" placeholder="Un enlace o el texto de una receta"></textarea>
      <button class="boton boton-ancho" id="b-guardar-bandeja">Guardar</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
    panel.querySelector('#b-guardar-bandeja').onclick = (ev) => ocupado(ev.currentTarget, async () => {
      try { await Api.llamar('bandeja.anadir', { texto: panel.querySelector('#t-bandeja').value, origen: 'app' }); document.querySelector('[data-cerrar]').click(); await cargar(); aviso('Guardado en tu bandeja'); }
      catch (e) { aviso(textoError(e), 'error'); }
    });
  };

  const cargar = async () => { datos = (await Api.llamar('bandeja.listar', {})).datos; pintar(); };
  pintar();
  await cargar();
}

/** Instrucciones del Atajo de iPhone. Con token: incluye la dirección personal para copiarla (solo se muestra al crearla). */
function instruccionesAtajo(token) {
  const dir = token ? `${window.BOCAO_API}?accion=bandeja&t=${token}&u=` : '';
  const panel = abrirHoja(`<h2 class="hoja-titulo">Atajo «Guardar en Bocao»</h2>
    ${token ? `<p><b>1.</b> Copia tu dirección personal (solo sirve para añadir a tu bandeja):</p>
      <button class="boton boton-ancho" id="b-copiar-dir">${icono('texto')}Copiar dirección del Atajo</button>`
      : '<p class="suave">Por seguridad, la dirección solo se muestra al crearla. Si la necesitas otra vez, crea una nueva: la anterior dejará de funcionar.</p><button class="boton boton-sec boton-ancho" id="b-nueva-dir">Crear una dirección nueva</button>'}
    <ol class="pasos-guia">
      <li>Abre la app <b>Atajos</b> → <b>＋</b>. Toca <b>ⓘ</b> y activa <b>Mostrar en la hoja de compartir</b>. En «Recibe» deja <b>URL</b> y <b>Texto</b>.</li>
      <li>Añade la acción <b>Codificar URL</b> (usa la «Entrada del atajo»).</li>
      <li>Añade <b>Texto</b>: pega la dirección (termina en <code>&amp;u=</code>) y justo detrás, sin espacios, la variable <b>URL codificada</b>.</li>
      <li>Añade <b>Obtener contenido de URL</b> (usa el Texto anterior).</li>
      <li>Añade <b>Mostrar notificación</b> con la variable <b>Contenido de URL</b>.</li>
      <li>Llámalo <b>Guardar en Bocao</b>. Pruébalo: en Instagram → Compartir → Guardar en Bocao.</li>
    </ol>
    <button class="boton boton-sec boton-ancho" data-cerrar>Listo</button>`);
  const $c = panel.querySelector('#b-copiar-dir');
  if ($c) $c.onclick = async () => { try { await navigator.clipboard.writeText(dir); aviso('Dirección copiada'); } catch (e) { aviso('No se ha podido copiar', 'error'); } };
  const $n = panel.querySelector('#b-nueva-dir');
  if ($n) $n.onclick = () => ocupado($n, async () => {
    try { const t = (await Api.llamar('bandeja.token', {})).datos.token; instruccionesAtajo(t); } catch (e) { aviso(textoError(e), 'error'); }
  });
}
