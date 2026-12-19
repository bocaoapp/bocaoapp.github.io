// Compartir una receta: imagen para WhatsApp (0.13, se dibuja en el móvil), PDF «ficha rápida» o «receta clásica»
// (lo crea el servidor) y texto para WhatsApp.
import { Api } from '../api.js';
import { icono } from '../iconos.js';
import { esc, abrirHoja, cerrarHoja, aviso, textoError } from '../ui.js';
import { textoWhatsApp } from '../receta-texto.js';
import { base64ABlob, ofrecerArchivos, descargar } from '../archivos.js';
import { crearTarjetas } from '../tarjeta-imagen.js';
import { abrirEnlace } from './enlace.js';

export function abrirCompartir(r, raciones) {
  const conRaciones = r.raciones && raciones && raciones !== r.raciones ? ` para ${raciones} raciones` : '';
  const panel = abrirHoja(`<h2>Compartir «${esc(r.nombre)}»</h2>
    ${conRaciones ? `<p class="suave">Con las cantidades${esc(conRaciones)}.</p>` : ''}
    <ul class="opciones">
      ${r.puede_editar ? `<li><button class="opcion" id="b-enlace"><span class="opcion-ico">${icono('compartir')}</span><div><b>Enlace para compartir</b><small>Un enlace y un código QR para verla sin Bocao. Caduca cuando tú digas</small></div>${icono('siguiente')}</button></li>` : ''}
      <li><button class="opcion" id="b-imagen"><span class="opcion-ico">${icono('camara')}</span><div><b>Imagen para WhatsApp</b><small>Una tarjeta con la foto, los ingredientes y los pasos resumidos, para enviar como foto</small></div>${icono('siguiente')}</button></li>
      <li><button class="opcion" data-pdf="ficha"><span class="opcion-ico">${icono('texto')}</span><div><b>PDF · Ficha rápida</b><small>Una página con ingredientes y pasos, para tenerla a mano en la cocina</small></div>${icono('siguiente')}</button></li>
      <li><button class="opcion" data-pdf="clasica"><span class="opcion-ico">${icono('libro')}</span><div><b>PDF · Receta clásica</b><small>Con la foto grande, consejos y conservación, para guardar o regalar</small></div>${icono('siguiente')}</button></li>
      <li><button class="opcion" id="b-whatsapp"><span class="opcion-ico">${icono('enviar')}</span><div><b>Texto para WhatsApp</b><small>La receta escrita, lista para enviar por WhatsApp o por mensaje</small></div>${icono('siguiente')}</button></li>
    </ul>
    <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
  panel.querySelectorAll('[data-cerrar]').forEach((b) => { b.onclick = cerrarHoja; });
  panel.querySelectorAll('[data-pdf]').forEach((b) => { b.onclick = () => crearPdf(r, raciones, b.dataset.pdf, b); });
  panel.querySelector('#b-whatsapp').onclick = () => abrirWhatsApp(r, raciones);
  panel.querySelector('#b-imagen').onclick = () => abrirImagen(r, raciones);
  const $en = panel.querySelector('#b-enlace');
  if ($en) $en.onclick = () => abrirEnlace(r);
}

async function crearPdf(r, raciones, formato, boton) {
  const antes = boton.innerHTML;
  document.querySelectorAll('[data-pdf]').forEach((b) => { b.disabled = true; });
  boton.innerHTML = `<span class="opcion-ico">${icono('refrescar')}</span><div><b>Creando el PDF…</b><small>Tarda unos segundos</small></div><span></span>`;
  boton.classList.add('cargando');
  try {
    const res = await Api.llamar('recetas.pdf', { id: r.id, formato, raciones: raciones || null });
    const blob = base64ABlob(res.datos.pdf, 'application/pdf');
    ofrecerArchivos('Tu PDF está listo', [{ blob, nombre: res.datos.nombre, titulo: formato === 'clasica' ? 'Receta clásica' : 'Ficha rápida', detalle: `${res.datos.nombre} · ${Math.max(1, Math.round(res.datos.bytes / 1024))} KB` }],
      'Con «Compartir o guardar» puedes enviarlo, guardarlo en Archivos o imprimirlo.');
  } catch (e) {
    aviso(textoError(e), 'error');
    boton.innerHTML = antes; boton.classList.remove('cargando');
    document.querySelectorAll('[data-pdf]').forEach((b) => { b.disabled = false; });
  }
}

function abrirWhatsApp(r, raciones) {
  const texto = textoWhatsApp(r, raciones);
  const panel = abrirHoja(`<h2>Texto para WhatsApp</h2>
    <textarea class="texto-compartir" id="t-whatsapp" rows="12">${esc(texto)}</textarea>
    <p class="suave pequeno">Puedes retocarlo antes de enviarlo.</p>
    <div class="fila-botones">
      <a class="boton" id="b-wa" href="#" target="_blank" rel="noopener">${icono('enviar')}WhatsApp</a>
      ${navigator.share ? `<button class="boton boton-sec" id="b-compartir-texto">${icono('compartir')}Otra app</button>` : ''}
      <button class="boton boton-sec" id="b-copiar-texto">${icono('texto')}Copiar</button>
    </div>
    <button class="boton boton-sec boton-ancho separado" data-cerrar>Cerrar</button>`);
  const $t = panel.querySelector('#t-whatsapp');
  panel.querySelectorAll('[data-cerrar]').forEach((b) => { b.onclick = cerrarHoja; });
  const wa = panel.querySelector('#b-wa');
  const actualizar = () => { wa.href = 'https://wa.me/?text=' + encodeURIComponent($t.value); };
  actualizar(); $t.oninput = actualizar;
  const otra = panel.querySelector('#b-compartir-texto');
  if (otra) otra.onclick = async () => { try { await navigator.share({ text: $t.value }); } catch (e) { /* cancelado */ } };
  panel.querySelector('#b-copiar-texto').onclick = async () => {
    try { await navigator.clipboard.writeText($t.value); aviso('Texto copiado'); }
    catch (e) { $t.select(); document.execCommand('copy'); aviso('Texto copiado'); }
  };
}

const puedeCopiarImagen = !!(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write);

/** JPEG → PNG (el portapapeles solo admite PNG). */
async function aPng(jpeg) {
  const img = new Image();
  const url = URL.createObjectURL(jpeg);
  try {
    img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return await new Promise((ok) => c.toBlob(ok, 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

/** Tarjeta en imagen: vista previa, con o sin pasos, y compartir (WhatsApp, Fotos…) o descargar. */
function abrirImagen(r, raciones) {
  let conPasos = true, blobs = [], urls = [], turno = 0;
  const nombreBase = (r.nombre || 'receta').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'receta';
  const panel = abrirHoja(`<h2>Imagen para WhatsApp</h2>
    <div class="segmentado" role="radiogroup" aria-label="Qué lleva">
      <button type="button" role="radio" data-pasos="1" aria-checked="true">Con pasos resumidos</button>
      <button type="button" role="radio" data-pasos="0" aria-checked="false">Solo ingredientes</button></div>
    ${r.raciones && raciones && raciones !== r.raciones ? `<p class="suave pequeno">Con las cantidades para ${raciones} raciones (las que tienes puestas en la receta).</p>` : ''}
    <div class="vista-tarjeta" id="t-vista"><div class="esqueleto esqueleto-alto"></div></div>
    <div class="fila-botones">
      <button class="boton" id="t-compartir" disabled>${icono('compartir')}Compartir</button>
      ${puedeCopiarImagen ? `<button class="boton boton-sec" id="t-copiar" disabled>${icono('texto')}Copiar</button>` : ''}
      <button class="boton boton-sec" id="t-descargar" disabled>${icono('guardar')}Guardar</button></div>
    <p class="suave pequeno">En el iPhone, <b>Compartir</b> abre WhatsApp, Mensajes o «Guardar imagen» en Fotos. En el ordenador, <b>Copiar</b> y pega en el chat de WhatsApp (Cmd + V o Ctrl + V).</p>
    <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
  panel.querySelectorAll('[data-cerrar]').forEach((b) => { b.onclick = () => { urls.forEach((u) => URL.revokeObjectURL(u)); cerrarHoja(); }; });
  const archivos = () => blobs.map((b, k) => new File([b], `${nombreBase}${blobs.length > 1 ? '-' + (k + 1) : ''}.jpg`, { type: 'image/jpeg' }));
  const preparar = async () => {
    const mio = ++turno;
    panel.querySelectorAll('#t-compartir, #t-descargar, #t-copiar').forEach((b) => { b.disabled = true; });
    panel.querySelector('#t-vista').innerHTML = '<div class="esqueleto esqueleto-alto"></div>';
    try {
      const nuevos = await crearTarjetas(r, { raciones, pasos: conPasos });
      if (mio !== turno) return;
      urls.forEach((u) => URL.revokeObjectURL(u));
      blobs = nuevos; urls = blobs.map((b) => URL.createObjectURL(b));
      panel.querySelector('#t-vista').innerHTML = urls.map((u, k) => `<img src="${u}" alt="Tarjeta de la receta${urls.length > 1 ? ', imagen ' + (k + 1) + ' de ' + urls.length : ''}">`).join('')
        + (urls.length > 1 ? `<p class="suave pequeno">Para que cada imagen se vea entera en la pantalla, la receta va en ${urls.length} imágenes.</p>` : '');
      panel.querySelectorAll('#t-compartir, #t-descargar, #t-copiar').forEach((b) => { b.disabled = false; });
    } catch (e) {
      if (mio === turno) panel.querySelector('#t-vista').innerHTML = '<p class="suave">No se ha podido crear la imagen. Prueba otra vez.</p>';
    }
  };
  panel.querySelectorAll('[data-pasos]').forEach((b) => {
    b.onclick = () => {
      conPasos = b.dataset.pasos === '1';
      panel.querySelectorAll('[data-pasos]').forEach((x) => x.setAttribute('aria-checked', x === b));
      preparar();
    };
  });
  panel.querySelector('#t-compartir').onclick = async () => {
    const fs = archivos();
    let puede = false;
    try { puede = !!(navigator.canShare && navigator.canShare({ files: fs })); } catch (e) { puede = false; }
    if (!puede) { fs.forEach((x) => descargar(x, x.name)); aviso(fs.length > 1 ? 'Imágenes descargadas' : 'Imagen descargada'); return; }
    try { await navigator.share({ files: fs, title: r.nombre }); }
    catch (e) { if (e && e.name !== 'AbortError') aviso('No se ha podido compartir. Prueba con Guardar.', 'error'); }
  };
  const $copiar = panel.querySelector('#t-copiar');
  if ($copiar) $copiar.onclick = async () => {
    // Una sola imagen PNG en el portapapeles (el «Copiar» del menú del Mac la pega dos veces en WhatsApp)
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': aPng(blobs[0]) })]);
      aviso('Imagen copiada: pégala en el chat');
    } catch (e) { aviso('No se ha podido copiar. Prueba con Guardar.', 'error'); }
  };
  panel.querySelector('#t-descargar').onclick = () => { archivos().forEach((x) => descargar(x, x.name)); aviso('Guardada en Descargas'); };
  preparar();
}
