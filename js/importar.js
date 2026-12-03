// Convierte una receta importada (bocao.receta.v1, venga de una web, de tu asistente o de un archivo) en el formulario del editor,
// y adivina tipo de plato y categoría a partir de las categorías y palabras clave de la fuente. Siempre la revisa una persona antes de guardar.
import { textoIngrediente } from './ingredientes.js';

const CLAVE = 'bocao_importada';

const quitarTildes = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const TIPOS = [['postre', /postre|dulce|tarta|bizcocho|dessert|flan|helado|galleta/], ['aperitivo', /aperitivo|tapa|picoteo|appetizer|snack|canape/],
  ['entrante', /entrante|primer plato|starter|ensalada|sopa|crema/], ['principal', /principal|segundo plato|main|plato fuerte/],
  ['guarnicion', /guarnicion|acompanamiento|side dish/], ['desayuno', /desayuno|merienda|breakfast|brunch/], ['salsa', /salsa|aliño|vinagreta|sauce|dip/],
  ['bebida', /bebida|coctel|batido|zumo|smoothie|drink/]];
const CATEGORIAS = [['aves', /pollo|pavo|pato|codorniz|chicken|turkey/], ['carnes', /carne|ternera|cerdo|cordero|jamon|chorizo|solomillo|beef|pork|lamb/],
  ['pescados', /pescado|marisco|bacalao|merluza|atun|salmon|gamba|langostino|boqueron|sardina|calamar|pulpo|mejillon|fish|seafood/],
  ['potajes', /potaje|guiso|cocido|estofado|lenteja|garbanzo|alubia|fabada|stew/], ['arroces', /arroz|paella|risotto|rice/],
  ['pastas', /pasta|espagueti|macarron|lasana|tallarin|noodle|canelon/], ['ensaladas', /ensalada|salad/], ['sopas', /sopa|crema de|caldo|gazpacho|salmorejo|soup/],
  ['huevos', /huevo|tortilla|revuelto|egg|omelette/], ['panes', /pan|masa|pizza|empanada|bread|dough/],
  ['dulces', /postre|dulce|tarta|bizcocho|galleta|flan|torrija|chocolate|cake|cookie/], ['verduras', /verdura|vegetal|berenjena|calabacin|espinaca|vegan|vegetariano/]];

/** Tipo de plato y categorías probables (códigos de la lista fija). */
export function adivinarClasificacion(textos) {
  const t = quitarTildes((textos || []).join(' · '));
  return {
    tipos_plato: TIPOS.filter(([, re]) => re.test(t)).map(([k]) => k).slice(0, 2),
    categorias: CATEGORIAS.filter(([, re]) => re.test(t)).map(([k]) => k).slice(0, 3)
  };
}

/** bocao.receta.v1 → formulario del editor. origen: {metodo, plataforma, url, autor} */
export function aFormulario(r, origen = {}) {
  const filas = [];
  let grupo = '';
  (r.ingredientes || []).forEach((i) => {
    if ((i.grupo || '') !== grupo) { grupo = i.grupo || ''; if (grupo) filas.push({ tipo: 'grupo', texto: grupo }); }
    // De una web se conserva la línea original; del asistente o de un archivo, se compone.
    filas.push({ tipo: 'ing', texto: i.texto || textoIngrediente({ ...i, cantidad_max: i.cantidad_max || null }) });
  });
  const pasos = (r.pasos || []).map((p) => ({ texto: p.texto || '', min: p.temporizador_min || '', temp: p.temperatura_c || '', consejo: p.consejo || '', foto: '' }));
  const clasif = r.clasificacion || adivinarClasificacion([...(r.categorias || []), ...(r.etiquetas || []).slice(0, 10), r.nombre]);
  return {
    id: null, version: null, nombre: r.nombre || '', subtitulo: r.subtitulo || '', descripcion: r.descripcion || '', autoria_original: origen.autor || r.autor || r.autoria_original || '',
    raciones: r.raciones || '', t_preparacion_min: r.tiempo_preparacion_min || '', t_coccion_min: r.tiempo_coccion_min || '', t_reposo_min: r.tiempo_reposo_min || '',
    dificultad: r.dificultad || '', es_familiar: !!r.es_familiar, visibilidad: 'PRIVADA', compartir_con: [], foto_archivo_id: '', galeria: [],
    consejos: (r.consejos || []).join('\n'), conservacion: r.conservacion || '', fuente_url: origen.url || (r.fuente && r.fuente.url) || r.fuente_url || '',
    fuente_metodo: origen.metodo || 'JSON', fuente_plataforma: origen.plataforma || (origen.url ? 'web' : ''),
    etiquetas: (r.etiquetas || []).slice(0, 8).join(', '), tipos_plato: clasif.tipos_plato, categorias: clasif.categorias,
    filas: filas.length ? filas : [{ tipo: 'ing', texto: '' }], pasos: pasos.length ? pasos : [{ texto: '', min: '', temp: '', consejo: '' }]
  };
}

/** bocao.receta.v1 → datos para recetas.guardar (importación directa de varias recetas desde un archivo). */
export function aGuardar(r, origen = {}) {
  const c = r.clasificacion || adivinarClasificacion([...(r.categorias || []), ...(r.etiquetas || []), r.nombre]);
  return {
    nombre: r.nombre, subtitulo: r.subtitulo || '', autoria_original: r.autoria_original || '', fuente_url: r.fuente_url || '', es_familiar: !!r.es_familiar, descripcion: r.descripcion || '', raciones: r.raciones || '', dificultad: r.dificultad || '',
    t_preparacion_min: r.tiempo_preparacion_min || '', t_coccion_min: r.tiempo_coccion_min || '', t_reposo_min: r.tiempo_reposo_min || '',
    consejos: (r.consejos || []).join('\n'), conservacion: r.conservacion || '', visibilidad: 'PRIVADA', fuente_metodo: origen.metodo || 'JSON',
    etiquetas: (r.etiquetas || []).slice(0, 8), tipos_plato: c.tipos_plato, categorias: c.categorias,
    ingredientes: (r.ingredientes || []).map((i) => ({ grupo: i.grupo || '', cantidad: i.cantidad, unidad: i.unidad || '', nombre: i.nombre, nota: i.nota || '', opcional: !!i.opcional, al_gusto: !!i.al_gusto })),
    pasos: (r.pasos || []).map((p) => ({ texto: p.texto, seccion: p.seccion || '', temporizador_seg: p.temporizador_min ? Math.round(p.temporizador_min * 60) : '', temperatura_c: p.temperatura_c || '', consejo: p.consejo || '' }))
  };
}

/** Deja la receta lista para que el editor la abra (#/nueva). foto: data URL opcional. */
export function prepararParaEditor(f, { foto = '', avisos = [], duplicados = [], bandejaId = '' } = {}) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ f, foto, avisos, duplicados, bandejaId }));
  } catch (e) {
    // Sin espacio (fotos grandes): se intenta sin la foto.
    localStorage.setItem(CLAVE, JSON.stringify({ f, foto: '', avisos, duplicados, bandejaId }));
  }
}

/** El editor la recoge una sola vez. */
export function recogerImportada() {
  try { const v = JSON.parse(localStorage.getItem(CLAVE) || 'null'); localStorage.removeItem(CLAVE); return v; } catch (e) { return null; }
}

/** data URL → Blob (para pasar la foto de la web al recorte del editor). */
export function dataUrlABlob(d) {
  const [cab, datos] = d.split(',');
  const tipo = /data:([^;]+)/.exec(cab)[1];
  const bin = atob(datos), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}
