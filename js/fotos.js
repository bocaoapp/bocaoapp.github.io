// Fotos: reducir y recortar en el móvil, subir en segundo plano y mostrar con caché local.
import { Api } from './api.js';

const CACHE = 'bocao-fotos-v1';
const urls = new Map();       // clave → objectURL ya creada en esta sesión
const pendientes = new Map(); // clave → promesa

const clave = (id, tam) => `${tam}:${id}`;
const rutaCache = (id, tam) => `/__fotos/${tam}/${encodeURIComponent(id)}`;

function dataUrlABlob(d) {
  const [cab, b64] = d.split(',');
  const tipo = (/data:([^;]+)/.exec(cab) || [])[1] || 'image/jpeg';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}

async function desdeCache(id, tam) {
  try {
    const c = await caches.open(CACHE);
    const r = await c.match(rutaCache(id, tam));
    return r ? await r.blob() : null;
  } catch (e) { return null; }
}
async function guardarCache(id, tam, blob) {
  try { const c = await caches.open(CACHE); await c.put(rutaCache(id, tam), new Response(blob, { headers: { 'Content-Type': blob.type } })); } catch (e) { /* sin caché */ }
}

/** Devuelve un objectURL para la foto (de la memoria, de la caché del móvil o del servidor). */
export async function urlFoto(id, tam = 'mini') {
  const k = clave(id, tam);
  if (urls.has(k)) return urls.get(k);
  if (pendientes.has(k)) return pendientes.get(k);
  const p = (async () => {
    let blob = await desdeCache(id, tam);
    if (!blob) {
      const r = await Api.llamar('fotos.ver', { ids: [id], tam });
      const f = r.datos[0];
      if (!f || !f.dataUrl) throw new Error(f && f.error || 'sin foto');
      blob = dataUrlABlob(f.dataUrl);
      guardarCache(id, tam, blob);
    }
    const u = URL.createObjectURL(blob);
    urls.set(k, u);
    return u;
  })().finally(() => pendientes.delete(k));
  pendientes.set(k, p);
  return p;
}

/** Busca <img data-foto="id" data-tam="mini|media"> sin cargar y las rellena. Pide las que faltan en lote. */
export async function rellenar(raiz = document) {
  const imgs = [...raiz.querySelectorAll('img[data-foto]:not([data-cargada])')];
  if (!imgs.length) return;
  const faltan = [];
  for (const img of imgs) {
    const id = img.dataset.foto, tam = img.dataset.tam || 'mini';
    img.dataset.cargada = '1';
    const k = clave(id, tam);
    if (urls.has(k)) { poner(img, urls.get(k)); continue; }
    const blob = await desdeCache(id, tam);
    if (blob) { const u = URL.createObjectURL(blob); urls.set(k, u); poner(img, u); } else faltan.push(img);
  }
  for (const tam of ['mini', 'media']) {
    const grupo = faltan.filter((i) => (i.dataset.tam || 'mini') === tam);
    const ids = [...new Set(grupo.map((i) => i.dataset.foto))];
    const tamLote = tam === 'media' ? 4 : 12;
    for (let n = 0; n < ids.length; n += tamLote) {
      try {
        const r = await Api.llamar('fotos.ver', { ids: ids.slice(n, n + tamLote), tam });
        for (const f of r.datos) {
          if (!f.dataUrl) continue;
          const blob = dataUrlABlob(f.dataUrl);
          guardarCache(f.id, tam, blob);
          const u = URL.createObjectURL(blob);
          urls.set(clave(f.id, tam), u);
          grupo.filter((i) => i.dataset.foto === f.id).forEach((i) => poner(i, u));
        }
      } catch (e) { /* sin conexión: se queda el dibujo provisional */ }
    }
  }
}

function poner(img, url) {
  img.src = url;
  img.onload = () => img.closest('.foto') && img.closest('.foto').classList.add('con-foto');
}

/* ---------- Preparar una foto nueva ---------- */

export async function cargarImagen(archivo) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(archivo, { imageOrientation: 'from-image' }); } catch (e) { /* sigue con <img> */ }
  }
  return new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('No se puede leer la imagen')); i.src = URL.createObjectURL(archivo); });
}

/** Recorta la zona elegida (en píxeles de la imagen) a 4:3 y devuelve media (1600×1200 máx.) y miniatura (400×300). */
export function recortar(fuente, zona) {
  const hacer = (ancho, calidad) => {
    const w = Math.min(ancho, Math.round(zona.w)), h = Math.round(w * 3 / 4);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(fuente, zona.x, zona.y, zona.w, zona.h, 0, 0, w, h);
    return c.toDataURL('image/jpeg', calidad);
  };
  return { media: hacer(1600, 0.82), mini: hacer(400, 0.78) };
}

/** Reduce sin recortar (galería y pasos): lado largo 1600 px (media) y 480 px (miniatura). */
export function reducir(fuente) {
  const W = fuente.width, H = fuente.height;
  const hacer = (lado, calidad) => {
    const k = Math.min(1, lado / Math.max(W, H));
    const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(fuente, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', calidad);
  };
  return { media: hacer(1600, 0.82), mini: hacer(480, 0.78) };
}

/** Sube la foto y la deja en caché para verla al momento. tipo: FOTO_PRINCIPAL, GALERIA o PASO. */
export async function subir({ media, mini }, tipo) {
  const r = await Api.llamar('fotos.subir', { media, mini, tipo });
  const id = r.datos.id;
  for (const [tam, d] of [['mini', mini], ['media', media]]) {
    const blob = dataUrlABlob(d);
    guardarCache(id, tam, blob);
    urls.set(clave(id, tam), URL.createObjectURL(blob));
  }
  return id;
}
