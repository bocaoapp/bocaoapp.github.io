// Textos de una receta para cocinar y compartir: líneas de ingredientes con raciones, ingredientes de cada paso,
// tiempos escritos en el texto y el mensaje para WhatsApp.
import { cantidad, unidad, minutos } from './ui.js';

const quitarTildes = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** {cant, nombre, extra, texto} con las raciones elegidas (factor = raciones / raciones originales). */
export function lineaIngrediente(i, factor = 1) {
  const n = i.cantidad !== null && i.cantidad !== undefined && i.cantidad !== '' ? i.cantidad * factor : null;
  const cant = n !== null ? `${cantidad(n, i.unidad)} ${unidad(i.unidad, n)}`.trim() : '';
  const conDe = cant && unidad(i.unidad, n) ? ' de ' : ' ';
  const extra = [i.nota, i.al_gusto && n === null ? 'al gusto' : '', i.opcional ? 'opcional' : ''].filter(Boolean).join(', ');
  return { cant, nombre: i.nombre, extra, texto: (cant ? cant + conDe : '') + i.nombre + (extra ? ` (${extra})` : '') };
}

const GENERICAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'para', 'y', 'o', 'al', 'a', 'en', 'un', 'una', 'unos', 'unas',
  'fresco', 'fresca', 'frescos', 'frescas', 'picado', 'picada', 'picados', 'picadas', 'grande', 'grandes', 'pequeno', 'pequena', 'mediano', 'mediana',
  'entero', 'entera', 'virgen', 'extra', 'molido', 'molida', 'rallado', 'rallada', 'cocido', 'cocida', 'tipo', 'trozo', 'trozos', 'gusto', 'opcional']);

/** Raíces de las palabras útiles de un ingrediente («huevos camperos» → ['huevo', 'camper']; «caldo de pollo» → ['caldo']). */
function raices(nombre) {
  // Solo lo que va antes de «de/con/para…»: «caldo de pollo» es caldo, no pollo
  const cabeza = quitarTildes(nombre).split(/\b(?:de|del|con|para|sin|en)\b/)[0];
  return cabeza.split(/[^a-zñ]+/).filter((w) => w.length >= 3 && !GENERICAS.has(w))
    .map((w) => w.replace(/(es|s)$/, (m) => (w.length > 4 ? '' : m)));
}

/** Ingredientes que se nombran en el texto de un paso (aproximado: busca las palabras del ingrediente). */
export function ingredientesDelPaso(textoPaso, ingredientes) {
  const t = quitarTildes(textoPaso);
  return ingredientes.filter((i) => {
    const rs = raices(i.nombre);
    // Palabras cortas («sal», «ajo»), enteras; las largas, por la raíz («huevo» encuentra «huevos»)
    return rs.length && rs.some((r) => new RegExp(r.length <= 3 ? `\\b${r}(es|s)?\\b` : `\\b${r}`).test(t));
  });
}

/** Primer tiempo escrito en el texto («hornea 25-30 minutos» → 30 min), en segundos. */
export function tiempoEnTexto(texto) {
  const m = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|a)\s*(\d+(?:[.,]\d+)?))?\s*(minutos?|mins?|horas?|h|segundos?|seg)\b/i.exec(String(texto || ''));
  if (!m) return 0;
  const n = parseFloat((m[2] || m[1]).replace(',', '.'));
  const u = m[3].toLowerCase();
  const seg = /^h/.test(u) ? n * 3600 : /^s/.test(u) ? n : n * 60;
  return seg >= 10 && seg <= 12 * 3600 ? Math.round(seg) : 0;
}

/** «04:32» o «1:04:32». */
export function reloj(seg) {
  seg = Math.max(0, Math.round(seg));
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = seg % 60;
  const dd = (x) => String(x).padStart(2, '0');
  return h ? `${h}:${dd(m)}:${dd(s)}` : `${dd(m)}:${dd(s)}`;
}

const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

/** Mensaje para WhatsApp (negritas con *, cursivas con _). */
export function textoWhatsApp(r, raciones) {
  const base = r.raciones || null;
  const factor = base && raciones ? raciones / base : 1;
  const l = [];
  l.push(`*${r.nombre}*`);
  if (r.subtitulo) l.push(`_${r.subtitulo}_`);
  if (r.autoria_original) l.push(`Receta de ${r.autoria_original}`);
  const meta = [raciones ? `👥 ${raciones} ${raciones === 1 ? 'ración' : 'raciones'}` : '', r.t_total_min ? `⏱️ ${minutos(r.t_total_min)}` : '',
    r.dificultad ? `📊 ${DIFICULTAD[r.dificultad] || r.dificultad}` : ''].filter(Boolean).join(' · ');
  if (meta) l.push(meta);
  if (r.descripcion) l.push('', r.descripcion);
  l.push('', '🛒 *Ingredientes*');
  let grupo = null;
  (r.ingredientes || []).forEach((i) => {
    if (i.grupo && i.grupo !== grupo) { grupo = i.grupo; l.push(`_${i.grupo}_`); }
    l.push(`• ${lineaIngrediente(i, factor).texto}`);
  });
  l.push('', '👩‍🍳 *Elaboración*');
  let seccion = null;
  (r.pasos || []).forEach((p, k) => {
    if (p.seccion && p.seccion !== seccion) { seccion = p.seccion; l.push(`_${p.seccion}_`); }
    const datos = [p.temporizador_seg ? `⏲️ ${minutos(Math.round(p.temporizador_seg / 60)) || p.temporizador_seg + ' s'}` : '', p.temperatura_c ? `🌡️ ${p.temperatura_c} °C` : ''].filter(Boolean).join(' ');
    l.push(`${k + 1}. ${p.texto}${datos ? ' ' + datos : ''}`);
    if (p.consejo) l.push(`   💡 ${p.consejo}`);
  });
  if (r.consejos) l.push('', '💡 *Consejos*', r.consejos);
  if (r.conservacion) l.push('', '🧊 *Conservación*', r.conservacion);
  l.push('', '— Enviada desde Bocao 🍅');
  return l.join('\n');
}
