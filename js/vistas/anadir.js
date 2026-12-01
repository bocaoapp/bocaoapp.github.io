// Botón central «＋»: formas de añadir una receta. En la 0.1 se muestran las que llegarán y cuándo.
import { icono } from '../iconos.js';
import { abrirHoja } from '../ui.js';

const OPCIONES = [
  ['editar', 'Escribirla a mano', 'Ingredientes y pasos, con fotos', '0.2'],
  ['enlace', 'Desde un enlace', 'Blogs y webs de recetas, sin IA', '0.4'],
  ['idea', 'Con mi asistente de IA', 'ChatGPT, Claude o Gemini: foto, texto o enlace', '0.4'],
  ['bandeja', 'Bandeja de entrada', 'Lo que guardas desde Instagram con el Atajo', '0.4'],
  ['codigo', 'Archivo JSON', 'Recetas en el formato de Bocao', '0.4']
];

export function abrirAnadir() {
  abrirHoja(`<h2 class="hoja-titulo">Añadir receta</h2>
    <ul class="opciones">${OPCIONES.map(([i, t, d, v]) => `<li><span class="opcion-ico">${icono(i)}</span><div><b>${t}</b><small>${d}</small></div><span class="chip">Llega en la ${v}</span></li>`).join('')}</ul>
    <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
}
