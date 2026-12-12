// Tarjeta de receta en imagen (0.13): una sola imagen JPEG que se ve entera en la pantalla del móvil,
// para enviar por WhatsApp o guardar. Se dibuja en el móvil con <canvas> (sin servidor ni servicios externos):
// foto, nombre, datos, ingredientes con las raciones elegidas y los pasos resumidos.
// El resumen es automático y sin IA: la primera frase de cada paso, sin paréntesis, en una o dos líneas.
// Si aun así no cabe, se encoge la foto, los pasos pasan a una línea y, en último caso, se indica cuántos faltan.
import { minutos } from './ui.js';
import { lineaIngrediente } from './receta-texto.js';
import { urlFoto } from './fotos.js';

const ANCHO = 1080, MARGEN = 72, ALTO_MAX = 1920; // cabe en la pantalla del móvil sin desplazarla
const C = { fondo: '#FBF8F4', texto: '#1E1E1C', suave: '#6E6A66', acento: '#C93A27', acentoSuave: '#FBE3DF', pie: '#F1EBE4', banda: '#E0452F' };
const LETRA = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, system-ui, sans-serif";
const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
const f = (peso, px) => `${peso} ${px}px ${LETRA}`;
const LINEA_PASO = 46;

/** Corta un texto en líneas que quepan en «ancho». */
function lineas(ctx, texto, ancho) {
  const res = [];
  String(texto || '').split('\n').forEach((parrafo) => {
    let linea = '';
    parrafo.split(/\s+/).filter(Boolean).forEach((p) => {
      const prueba = linea ? linea + ' ' + p : p;
      if (ctx.measureText(prueba).width <= ancho || !linea) linea = prueba;
      else { res.push(linea); linea = p; }
    });
    if (linea) res.push(linea);
  });
  return res;
}

/** Como mucho «max» líneas; si sobra, la última acaba en «…». */
function recortar(ctx, texto, ancho, max) {
  const ls = lineas(ctx, texto, ancho);
  if (ls.length <= max) return ls;
  const res = ls.slice(0, max);
  let ult = res[max - 1];
  while (ult && ctx.measureText(ult + '…').width > ancho) ult = ult.replace(/\s*\S+$/, '');
  res[max - 1] = ult.replace(/[,;:.]$/, '') + '…';
  return res;
}

/** Resumen de un paso: sin paréntesis y solo la primera frase (o las dos primeras si la primera es muy corta). */
export function resumirPaso(texto) {
  const limpio = String(texto || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  const frases = limpio.split(/(?<=[.!?;])\s+/).filter(Boolean);
  let r = frases[0] || '';
  if (r.length < 30 && frases[1]) r += ' ' + frases[1];
  return r.replace(/[.;]$/, '');
}

async function cargarFoto(id) {
  if (!id) return null;
  try {
    const url = await urlFoto(id, 'media');
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch (e) { return null; }
}

/** Devuelve [Blob] (una imagen JPEG). opciones: { raciones, pasos: true|false } */
export async function crearTarjetas(r, { raciones, pasos = true } = {}) {
  const foto = await cargarFoto(r.foto_archivo_id);
  const medir = document.createElement('canvas').getContext('2d');
  const W = ANCHO - 2 * MARGEN;
  const base = r.raciones || null;
  const factor = base && raciones ? raciones / base : 1;

  // --- Textos ya cortados en líneas
  medir.font = f(700, 60);
  const titulo = recortar(medir, r.nombre, W, 3);
  const autor = r.autoria_original ? `Receta de ${r.autoria_original}` : r.autor ? `Receta de ${r.autor}` : '';
  const n = raciones || base;
  const datos = [n ? `${n} ${n === 1 ? 'ración' : 'raciones'}` : '', r.t_total_min ? minutos(r.t_total_min) : '', r.dificultad ? DIFICULTAD[r.dificultad] || r.dificultad : ''].filter(Boolean).join('   ·   ');

  // En la tarjeta, sin las notas entre paréntesis («(sin piel)», «(opcional)»): así caben en una línea
  const ings = (r.ingredientes || []).map((i) => lineaIngrediente(i, factor).texto.replace(/\s*\([^)]*\)?/g, '').trim());
  medir.font = f(400, 32);
  const colW = (W - 40) / 2;
  const dosCol = ings.length > 4;
  const filasIng = [];
  if (dosCol) {
    const mitad = Math.ceil(ings.length / 2);
    const corto = (t) => recortar(medir, '• ' + t, colW, 1)[0];
    for (let k = 0; k < mitad; k++) filasIng.push({ izq: corto(ings[k]), der: ings[k + mitad] ? corto(ings[k + mitad]) : '' });
  } else ings.forEach((t) => recortar(medir, t, W - 34, 2).forEach((l, k) => filasIng.push({ linea: l, vineta: k === 0 })));

  const resumenes = pasos ? (r.pasos || []).map((p) => resumirPaso(p.texto)).filter(Boolean) : [];
  medir.font = f(400, 32);

  // --- Encajar en una pantalla: primero pasos de 2 líneas y foto grande; si no cabe, se va reduciendo
  const altoFijo = (altoFoto) => altoFoto + (altoFoto ? 56 : 88) + titulo.length * 70 + (autor ? 48 : 0) + (datos ? 60 : 0)
    + 36 + 60 + filasIng.length * 46 + 136;
  const altoPasos = (filas, extra) => (filas.length ? 36 + 60 + filas.reduce((s, x) => s + x.lineas.length * LINEA_PASO + 10, 0) + (extra ? 52 : 0) : 0);
  const preparar = (maxLineas) => resumenes.map((t, k) => ({ n: k + 1, lineas: recortar(medir, t, W - 66, maxLineas) }));
  let altoFoto = foto ? 600 : 0, filas = preparar(2), faltan = 0;
  const cabe = () => altoFijo(altoFoto) + altoPasos(filas, faltan) <= ALTO_MAX;
  if (!cabe() && foto) altoFoto = Math.max(380, altoFoto - (altoFijo(altoFoto) + altoPasos(filas, 0) - ALTO_MAX));
  if (!cabe()) filas = preparar(1);
  while (!cabe() && filas.length > 1) { filas = filas.slice(0, -1); faltan = resumenes.length - filas.length; }

  // --- Dibujo
  const alto = Math.ceil(altoFijo(altoFoto) + altoPasos(filas, faltan));
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO; lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = C.fondo; ctx.fillRect(0, 0, ANCHO, alto);
  let y = 0;
  if (foto) {
    const e = Math.max(ANCHO / foto.naturalWidth, altoFoto / foto.naturalHeight);
    const w = foto.naturalWidth * e, h = foto.naturalHeight * e;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, ANCHO, altoFoto); ctx.clip();
    ctx.drawImage(foto, (ANCHO - w) / 2, (altoFoto - h) / 2, w, h);
    ctx.restore();
    y = altoFoto + 56;
  } else { ctx.fillStyle = C.banda; ctx.fillRect(0, 0, ANCHO, 20); y = 88; }
  ctx.fillStyle = C.texto; ctx.font = f(700, 60);
  titulo.forEach((l) => { ctx.fillText(l, MARGEN, y + 50); y += 70; });
  if (autor) { ctx.fillStyle = C.suave; ctx.font = f(400, 32); ctx.fillText(autor, MARGEN, y + 32); y += 48; }
  if (datos) { ctx.fillStyle = C.texto; ctx.font = f(500, 32); ctx.fillText(datos, MARGEN, y + 44); y += 60; }

  const titulo2 = (t) => { y += 36; ctx.fillStyle = C.acento; ctx.font = f(700, 34); ctx.fillText(t, MARGEN, y + 34); y += 60; };
  titulo2('Ingredientes');
  ctx.font = f(400, 32); ctx.fillStyle = C.texto;
  filasIng.forEach((fi) => {
    if (fi.izq !== undefined) { ctx.fillText(fi.izq, MARGEN, y + 32); if (fi.der) ctx.fillText(fi.der, MARGEN + colW + 40, y + 32); }
    else ctx.fillText((fi.vineta ? '•  ' : '    ') + fi.linea, MARGEN, y + 32);
    y += 46;
  });

  if (filas.length) {
    titulo2('Pasos');
    filas.forEach((p) => {
      ctx.fillStyle = C.acentoSuave; ctx.beginPath(); ctx.arc(MARGEN + 20, y + 20, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.acento; ctx.font = f(700, 24); ctx.textAlign = 'center'; ctx.fillText(String(p.n), MARGEN + 20, y + 28); ctx.textAlign = 'left';
      ctx.fillStyle = C.texto; ctx.font = f(400, 32);
      p.lineas.forEach((l) => { ctx.fillText(l, MARGEN + 66, y + 32); y += LINEA_PASO; });
      y += 10;
    });
    if (faltan) { ctx.fillStyle = C.suave; ctx.font = f(400, 30); ctx.fillText(`… y ${faltan} paso${faltan === 1 ? '' : 's'} más`, MARGEN + 66, y + 32); y += 52; }
  }

  // Pie
  const fecha = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
  const yp = alto - 96;
  ctx.fillStyle = C.pie; ctx.fillRect(0, yp, ANCHO, 96);
  ctx.fillStyle = C.acento; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(MARGEN, yp + 26, 44, 44, 12); else ctx.rect(MARGEN, yp + 26, 44, 44); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = f(700, 28); ctx.textAlign = 'center'; ctx.fillText('B', MARGEN + 22, yp + 58); ctx.textAlign = 'left';
  ctx.fillStyle = C.suave; ctx.font = f(500, 28); ctx.fillText('Bocao · recetas de la familia', MARGEN + 62, yp + 58);
  ctx.textAlign = 'right'; ctx.fillText(fecha, ANCHO - MARGEN, yp + 58); ctx.textAlign = 'left';

  return [await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.9))];
}
