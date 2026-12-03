// Entregar un archivo creado en la app (PDF, copia de seguridad): compartir (iPhone/Android) o descargar (ordenador).
// En el iPhone, una app instalada en la pantalla de inicio no puede imprimir ni descargar como Safari: se usa la hoja de compartir,
// que permite guardarlo en Archivos, imprimirlo o enviarlo. Compartir necesita un toque reciente, por eso se pide con un botón.
import { icono } from './iconos.js';
import { esc, abrirHoja, cerrarHoja, aviso } from './ui.js';

export function base64ABlob(b64, tipo) {
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}

const puedeCompartir = (archivo) => { try { return !!(navigator.canShare && navigator.canShare({ files: [archivo] })); } catch (e) { return false; } };

/** Descarga directa (ordenador) o abre el archivo en una pestaña nueva. */
export function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Hoja «Tu archivo está listo» con Compartir / Descargar / Abrir. archivos: [{blob, nombre, titulo, detalle}] */
export function ofrecerArchivos(titulo, archivos, nota = '') {
  const lista = archivos.map((x) => ({ ...x, archivo: new File([x.blob], x.nombre, { type: x.blob.type }) }));
  const panel = abrirHoja(`<h2>${esc(titulo)}</h2>${nota ? `<p class="suave">${nota}</p>` : ''}
    ${lista.map((x, k) => `<div class="tarjeta archivo-listo">
      <div><b>${esc(x.titulo || x.nombre)}</b><small class="suave">${esc(x.detalle || x.nombre)}</small></div>
      <div class="fila-botones">
        ${puedeCompartir(x.archivo) ? `<button class="boton" data-compartir="${k}">${icono('compartir')}Compartir o guardar</button>` : ''}
        <button class="boton ${puedeCompartir(x.archivo) ? 'boton-sec' : ''}" data-descargar="${k}">${icono('guardar')}Descargar</button>
        ${x.blob.type === 'application/pdf' ? `<button class="boton boton-sec" data-abrir="${k}">${icono('libro')}Abrir</button>` : ''}
      </div></div>`).join('')}
    <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
  panel.querySelectorAll('[data-cerrar]').forEach((b) => { b.onclick = cerrarHoja; });
  panel.querySelectorAll('[data-compartir]').forEach((b) => {
    b.onclick = async () => {
      const x = lista[+b.dataset.compartir];
      try { await navigator.share({ files: [x.archivo], title: x.titulo || x.nombre }); }
      catch (e) { if (e && e.name !== 'AbortError') { descargar(x.blob, x.nombre); } }
    };
  });
  panel.querySelectorAll('[data-descargar]').forEach((b) => { b.onclick = () => { const x = lista[+b.dataset.descargar]; descargar(x.blob, x.nombre); aviso('Descargado'); }; });
  panel.querySelectorAll('[data-abrir]').forEach((b) => {
    b.onclick = () => {
      const x = lista[+b.dataset.abrir];
      const url = URL.createObjectURL(x.blob);
      const w = window.open(url, '_blank', 'noopener');
      if (!w) location.href = url; // si se bloquea la ventana nueva
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    };
  });
  return panel;
}
