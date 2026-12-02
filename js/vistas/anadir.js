// «Añadir receta»: todas las formas de meter una receta en Bocao.
import { icono } from '../iconos.js';
import { abrirHoja } from '../ui.js';
import { Estado } from '../estado.js';

const OPCIONES = [
  ['editar', 'Escribirla a mano', 'Ingredientes y pasos, con foto', '#/nueva'],
  ['enlace', 'Desde un enlace', 'Blogs y webs de recetas, sin IA', '#/importar/enlace'],
  ['idea', 'Con mi asistente de IA', 'ChatGPT, Claude o Gemini: Instagram, fotos, capturas o texto', '#/importar/asistente'],
  ['bandeja', 'Bandeja de entrada', 'Lo que guardas desde otras apps con «Compartir»', '#/bandeja'],
  ['codigo', 'Archivo JSON', 'Una o varias recetas en el formato de Bocao', '#/importar/archivo']
];

export function abrirAnadir() {
  const pendientes = (Estado.inicio && Estado.inicio.estadisticas && Estado.inicio.estadisticas.bandeja) || 0;
  abrirHoja(`<h2 class="hoja-titulo">Añadir receta</h2>
    <ul class="opciones">${OPCIONES.map(([i, t, d, h]) => `<li><a class="opcion" href="${h}" data-cerrar><span class="opcion-ico">${icono(i)}</span><div><b>${t}</b><small>${d}</small></div>${i === 'bandeja' && pendientes ? `<span class="chip chip-acento">${pendientes}</span>` : icono('siguiente')}</a></li>`).join('')}</ul>
    <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
}
