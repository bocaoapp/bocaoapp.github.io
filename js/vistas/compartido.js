// Compartido: recetas de otras personas que puedes ver.
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, tarjetaReceta, vacio } from '../ui.js';

export async function pintarCompartido($app, params, vigente) {
  const pintar = () => {
    if (!vigente()) return;
    const d = Estado.inicio;
    const yo = d && d.usuario.id;
    const ajenas = d ? d.recetas.filter((r) => r.autor_id !== yo) : [];
    const porPersona = {};
    ajenas.forEach((r) => { (porPersona[r.autor || 'Alguien'] = porPersona[r.autor || 'Alguien'] || []).push(r); });
    $app.innerHTML = `<div class="contenido">
      <h1 class="titulo-pagina">Compartido</h1>
      <p class="suave intro">Recetas que otras personas han compartido contigo o con todos.</p>
      ${!d ? '<div class="esqueleto esqueleto-bajo"></div>' : ajenas.length ? Object.keys(porPersona).sort().map((p) => `
        <h3 class="seccion">${esc(p)} <span>${porPersona[p].length}</span></h3>
        <div class="carrusel">${porPersona[p].map((r) => tarjetaReceta(r, 'mini')).join('')}</div>`).join('')
        : vacio('personas', 'Todavía nadie ha compartido recetas', 'Cuando alguien de la familia comparta una receta contigo, la verás aquí.')}
      <p class="nota">${icono('info')}<span>Los grupos (Familia, Amigos…) y las novedades llegan en la Fase 3.</span></p>
    </div>`;
  };
  pintar();
  const quitar = Estado.alCambiar(pintar);
  try { await Estado.refrescar(); } finally { setTimeout(quitar, 0); }
  pintar();
}
