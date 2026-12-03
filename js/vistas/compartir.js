// Compartir una receta: PDF «ficha rápida» o «receta clásica» (lo crea el servidor) y texto para WhatsApp.
import { Api } from '../api.js';
import { icono } from '../iconos.js';
import { esc, abrirHoja, cerrarHoja, aviso, textoError } from '../ui.js';
import { textoWhatsApp } from '../receta-texto.js';
import { base64ABlob, ofrecerArchivos } from '../archivos.js';

export function abrirCompartir(r, raciones) {
  const conRaciones = r.raciones && raciones && raciones !== r.raciones ? ` para ${raciones} raciones` : '';
  const panel = abrirHoja(`<h2>Compartir «${esc(r.nombre)}»</h2>
    ${conRaciones ? `<p class="suave">Con las cantidades${esc(conRaciones)}.</p>` : ''}
    <ul class="opciones">
      <li><button class="opcion" data-pdf="ficha"><span class="opcion-ico">${icono('texto')}</span><div><b>PDF · Ficha rápida</b><small>Una página con ingredientes y pasos, para tenerla a mano en la cocina</small></div>${icono('siguiente')}</button></li>
      <li><button class="opcion" data-pdf="clasica"><span class="opcion-ico">${icono('libro')}</span><div><b>PDF · Receta clásica</b><small>Con la foto grande, consejos y conservación, para guardar o regalar</small></div>${icono('siguiente')}</button></li>
      <li><button class="opcion" id="b-whatsapp"><span class="opcion-ico">${icono('enviar')}</span><div><b>Texto para WhatsApp</b><small>La receta escrita, lista para enviar por WhatsApp o por mensaje</small></div>${icono('siguiente')}</button></li>
    </ul>
    <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
  panel.querySelectorAll('[data-cerrar]').forEach((b) => { b.onclick = cerrarHoja; });
  panel.querySelectorAll('[data-pdf]').forEach((b) => { b.onclick = () => crearPdf(r, raciones, b.dataset.pdf, b); });
  panel.querySelector('#b-whatsapp').onclick = () => abrirWhatsApp(r, raciones);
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
