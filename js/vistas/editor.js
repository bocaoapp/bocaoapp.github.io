// Editor de recetas: rápido, con borrador automático, foto con recorte subida en segundo plano y aviso de conflictos.
import { Api } from '../api.js';
import { catalogo } from '../clasificacion.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, aviso, ocupado, textoError, hace, abrirHoja, cerrarHoja, cantidad, unidad, confirmar } from '../ui.js';
import { leerIngrediente, textoIngrediente } from '../ingredientes.js';
import { hacerArrastrable } from '../arrastrar.js';
import { cargarImagen, recortar, reducir, subir, urlFoto } from '../fotos.js';
import { recogerImportada, dataUrlABlob, visibilidadNueva } from '../importar.js';

const CLAVE_BORRADOR = (id) => 'bocao_borrador_' + (id || 'nueva');
const leerBorrador = (id) => { try { return JSON.parse(localStorage.getItem(CLAVE_BORRADOR(id)) || 'null'); } catch (e) { return null; } };
const guardarBorrador = (id, b) => { try { localStorage.setItem(CLAVE_BORRADOR(id), JSON.stringify(b)); } catch (e) { /* lleno */ } };
const borrarBorrador = (id) => { try { localStorage.removeItem(CLAVE_BORRADOR(id)); } catch (e) { /* nada */ } };

function imagenPegada(ev) {
  const datos = ev.clipboardData;
  if (!datos) return;
  return Array.from(datos.files || []).find(f => f.type.startsWith('image/')) ||
    Array.from(datos.items || []).find(i => i.kind === 'file' && i.type.startsWith('image/'))?.getAsFile();
}

function vacia() {
  return { id: null, version: null, nombre: '', subtitulo: '', descripcion: '', autoria_original: '', raciones: 4, t_preparacion_min: '', t_coccion_min: '', t_reposo_min: '',
    dificultad: '', es_familiar: false, visibilidad: visibilidadNueva(), compartir_con: [], foto_archivo_id: '', consejos: '', conservacion: '', fuente_url: '', etiquetas: '', tipos_plato: [], categorias: [], galeria: [],
    filas: [{ tipo: 'ing', texto: '' }], pasos: [{ texto: '', min: '', temp: '', consejo: '', foto: '' }] };
}

function desdeReceta(r) {
  const filas = [];
  let grupo = '';
  r.ingredientes.forEach((i) => {
    if ((i.grupo || '') !== grupo) { grupo = i.grupo || ''; if (grupo) filas.push({ tipo: 'grupo', texto: grupo }); }
    filas.push({ tipo: 'ing', texto: textoIngrediente(i) });
  });
  return { id: r.id, version: r.version, nombre: r.nombre || '', subtitulo: r.subtitulo || '', descripcion: r.descripcion || '', autoria_original: r.autoria_original || '',
    raciones: r.raciones || '', t_preparacion_min: r.t_preparacion_min || '', t_coccion_min: r.t_coccion_min || '', t_reposo_min: r.t_reposo_min || '',
    dificultad: r.dificultad || '', es_familiar: !!r.es_familiar, visibilidad: r.visibilidad || 'PRIVADA', compartir_con: r.compartir_con || [],
    foto_archivo_id: r.foto_archivo_id || '', consejos: r.consejos || '', conservacion: r.conservacion || '', fuente_url: r.fuente_url || '', etiquetas: (r.etiquetas || []).join(', '), tipos_plato: r.tipos_plato || [], categorias: r.categorias || [], galeria: r.galeria || [],
    filas: filas.length ? filas : [{ tipo: 'ing', texto: '' }],
    pasos: r.pasos.length ? r.pasos.map((p) => ({ texto: p.texto, min: p.temporizador_seg ? Math.round(p.temporizador_seg / 60) : '', temp: p.temperatura_c || '', consejo: p.consejo || '', foto: p.foto_archivo_id || '' })) : [{ texto: '', min: '', temp: '', consejo: '', foto: '' }] };
}

/** Lo que se envía al servidor. */
function paraGuardar(f) {
  let grupo = '';
  const ingredientes = [];
  f.filas.forEach((x) => {
    const t = x.texto.trim();
    if (!t) return;
    if (x.tipo === 'grupo') { grupo = t.replace(/:$/, ''); return; }
    const i = leerIngrediente(t);
    ingredientes.push({ ...i, grupo });
  });
  return {
    id: f.id || undefined, version: f.version || undefined, nombre: f.nombre, subtitulo: f.subtitulo, descripcion: f.descripcion, autoria_original: f.autoria_original,
    raciones: f.raciones, t_preparacion_min: f.t_preparacion_min, t_coccion_min: f.t_coccion_min, t_reposo_min: f.t_reposo_min, dificultad: f.dificultad,
    es_familiar: f.es_familiar, visibilidad: f.visibilidad, compartir_con: f.compartir_con, foto_archivo_id: f.foto_archivo_id,
    consejos: f.consejos, conservacion: f.conservacion, fuente_url: f.fuente_url, ingredientes,
    fuente_metodo: f.fuente_metodo || undefined, fuente_plataforma: f.fuente_plataforma || undefined,
    tipos_plato: f.tipos_plato || [], categorias: f.categorias || [],
    galeria: (f.galeria || []).filter(esIdReal),
    etiquetas: String(f.etiquetas || '').split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
    pasos: f.pasos.filter((p) => p.texto.trim()).map((p) => ({ texto: p.texto, temporizador_seg: p.min ? Math.round(Number(String(p.min).replace(',', '.')) * 60) : '', temperatura_c: p.temp, consejo: p.consejo, foto_archivo_id: esIdReal(p.foto) ? p.foto : '' }))
  };
}

const esIdReal = (k) => !!k && !String(k).startsWith('local:');
const MAX_GALERIA = 8;

function pista(texto) {
  const i = leerIngrediente(texto);
  if (!texto.trim()) return '';
  const cant = i.cantidad !== null ? `${cantidad(i.cantidad, i.unidad)}${i.cantidad_max ? '–' + i.cantidad_max : ''} ${unidad(i.unidad, i.cantidad)}`.trim() : (i.al_gusto ? 'al gusto' : '');
  return [cant && `<b>${esc(cant)}</b>`, esc(i.nombre), i.nota && `<i>${esc(i.nota)}</i>`, i.opcional && 'opcional'].filter(Boolean).join(' · ');
}

export async function pintarEditor($app, params, vigente) {
  const id = params[0] || null;
  let f;
  let eraEjemplo = false;
  if (id) {
    let r = Estado.receta(id);
    try { r = (await Api.llamar('recetas.ver', { id })).datos; Estado.guardarReceta(r); } catch (e) { if (!r) throw e; }
    if (!vigente()) return;
    if (!r.puede_editar) { aviso('Solo quien creó la receta puede editarla'); location.hash = '#/receta/' + encodeURIComponent(id); return; }
    f = desdeReceta(r);
    eraEjemplo = !!r.es_demo;
  } else f = vacia();
  // (eraEjemplo: receta de ejemplo de Bocao; al guardarla pasa a ser tuya)
  // Receta que llega de una importación (web, asistente, archivo o bandeja): se abre para revisarla
  const importada = id ? null : recogerImportada();
  if (importada) f = importada.f;

  let subida = null;          // promesa de la foto que se está subiendo
  let estadoFoto = '';        // '', 'subiendo', 'lista', 'error'
  let fotoLocal = null;       // objectURL de la foto recién elegida
  let directorio = null;
  let guardando = false;
  let borrador = importada ? null : leerBorrador(id);
  let tGuardar = 0;
  const anotar = () => { clearTimeout(tGuardar); tGuardar = setTimeout(() => guardarBorrador(id, { f, fecha: Date.now(), base: f.version }), 500); };
  if (importada) anotar(); // que no se pierda si se cierra la app antes de guardar

  const pintar = () => {
    if (!vigente()) return;
    $app.innerHTML = `<form class="editor" id="editor" novalidate>
      <header class="editor-cab">
        <a class="boton-icono" href="${id ? '#/receta/' + encodeURIComponent(id) : '#/inicio'}" aria-label="Cancelar">${icono('cerrar')}</a>
        <b>${id ? 'Editar receta' : 'Nueva receta'}</b>
        <span class="hueco"></span>
      </header>
      <div class="contenido editor-cuerpo">
        ${eraEjemplo ? `<div class="tarjeta aviso-importada">${icono('info')}<div><b>Es una receta de ejemplo</b><p>Al guardarla pasa a ser tuya: deja de llevar la etiqueta «Ejemplo» y ya no se borrará si quitas los ejemplos.</p></div></div>` : ''}
        ${importada ? `<div class="tarjeta aviso-importada">${icono('info')}<div><b>Receta importada: revísala antes de guardar</b>
          <small>Comprueba ingredientes, cantidades y pasos. Bocao no inventa datos: lo que falte, complétalo tú.</small>
          ${(importada.avisos || []).length ? `<ul>${importada.avisos.slice(0, 6).map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
          ${(importada.movidos || []).length ? `<div class="aviso-movidos"><p>${icono('intercambiar')}He pasado ${importada.movidos.length === 1 ? '1 línea' : importada.movidos.length + ' líneas'} de los ingredientes a los pasos porque parecían instrucciones (marcadas como «Movido»).</p>
            <button type="button" class="boton boton-sec boton-peq" id="b-deshacer-movidos">Deshacer</button></div>` : ''}
          ${(importada.duplicados || []).length ? `<p class="aviso-duplicado">Ya tienes algo parecido: ${importada.duplicados.map((d) => `<a href="#/receta/${encodeURIComponent(d.id)}">${esc(d.nombre)}</a>`).join(', ')}</p>` : ''}
          ${importada.foto && !f.foto_archivo_id && !fotoLocal ? `<button type="button" class="boton boton-sec boton-peq separado" id="b-foto-web">${icono('camara')}Usar la foto de la web</button>` : ''}</div></div>` : ''}
        ${borrador && borrador.f && JSON.stringify(borrador.f) !== JSON.stringify(f) ? `<div class="tarjeta aviso-borrador">${icono('info')}<div><b>Tienes cambios sin guardar</b><small>De ${esc(hace(new Date(borrador.fecha).toISOString()))}</small></div>
          <div class="fila"><button type="button" class="boton boton-peq" id="b-recuperar">Recuperar</button><button type="button" class="boton boton-sec boton-peq" id="b-descartar">Descartar</button></div></div>` : ''}

        <input type="file" id="f-foto" accept="image/*" hidden>
        <input type="file" id="f-extra" accept="image/*" hidden>
        <section class="fotos-editor" id="fotos-editor" aria-label="Fotos">
          <div class="galeria-cab"><b>Fotos</b><small class="suave">${hayPortada() ? `La primera es la portada · ${(f.galeria || []).filter(vivo).length}/${MAX_GALERIA} más · toca una para cambiarla` : 'Empieza por la foto de portada; luego puedes añadir hasta 8 más'}</small></div>
          <div class="galeria-tiras">
            ${hayPortada() ? `<button type="button" class="mini-foto mini-portada ${estadoFoto === 'subiendo' ? 'subiendo' : ''} ${estadoFoto === 'error' ? 'con-error' : ''}" id="b-portada" aria-label="Foto de portada: opciones">
              ${fotoLocal ? `<img src="${fotoLocal}" alt="">` : `<img id="img-foto" alt="">`}
              <span class="etiqueta-portada">${estadoFoto === 'error' ? 'No se subió · reintentar' : 'Portada'}</span></button>` : ''}
            ${(f.galeria || []).filter(vivo).map((k) => miniatura(k, `data-quita-galeria="${esc(k)}"`, `data-opciones-galeria="${esc(k)}"`)).join('')}
            ${!hayPortada() ? `<button type="button" class="galeria-anadir anadir-portada" id="b-anadir-foto">${icono('camara')}<span>Foto de portada</span></button>`
              : (f.galeria || []).filter(vivo).length < MAX_GALERIA ? `<button type="button" class="galeria-anadir" id="b-anadir-foto">${icono('camara')}<span>Añadir fotos</span></button>` : ''}
          </div>
          <p class="suave pequeno" tabindex="0">Haz clic aquí y pega una imagen para usarla como portada.</p>
        </section>

        <input class="input-titulo" id="nombre" placeholder="Nombre de la receta" maxlength="150" value="${esc(f.nombre)}" autocomplete="off" required>
        <input class="input-subtitulo" id="subtitulo" placeholder="Una frase que la describa (opcional)" maxlength="150" value="${esc(f.subtitulo)}">

        <section class="tarjeta">
          <div class="rejilla-campos">
            <div class="campo"><label for="raciones">Raciones</label><input id="raciones" type="number" inputmode="numeric" min="1" max="200" value="${esc(f.raciones)}"></div>
            <div class="campo"><label for="prep">Preparación (min)</label><input id="prep" type="number" inputmode="numeric" min="0" value="${esc(f.t_preparacion_min)}"></div>
            <div class="campo"><label for="coc">Cocción (min)</label><input id="coc" type="number" inputmode="numeric" min="0" value="${esc(f.t_coccion_min)}"></div>
            <div class="campo"><label for="rep">Reposo (min)</label><input id="rep" type="number" inputmode="numeric" min="0" value="${esc(f.t_reposo_min)}"></div>
          </div>
          <label>Dificultad</label>
          <div class="segmentado" role="radiogroup">${[['facil', 'Fácil'], ['media', 'Media'], ['dificil', 'Difícil']].map(([k, t]) => `<button type="button" role="radio" data-dif="${k}" aria-checked="${f.dificultad === k}">${t}</button>`).join('')}</div>
          <label class="separado">Tipo de plato <small class="suave">(puedes marcar varios)</small></label>
          <div class="chips chips-elegir">${catalogo().tipos_plato.map(([k, t]) => `<button type="button" class="chip chip-opcion" data-tipo="${k}" aria-pressed="${(f.tipos_plato || []).includes(k)}">${t}</button>`).join('')}</div>
          <label class="separado">Categoría</label>
          <div class="chips chips-elegir">${catalogo().categorias.map(([k, t]) => `<button type="button" class="chip chip-opcion" data-cat="${k}" aria-pressed="${(f.categorias || []).includes(k)}">${t}</button>`).join('')}</div>
          <label class="casilla separado"><input type="checkbox" id="familiar" ${f.es_familiar ? 'checked' : ''}> Receta familiar</label>
          <div class="campo"><label for="autoria">Receta de (persona o web)</label><input id="autoria" maxlength="120" placeholder="La abuela Carmen" value="${esc(f.autoria_original)}"></div>
          <div class="campo"><label for="etiquetas">Etiquetas (separadas por comas)</label><input id="etiquetas" maxlength="400" placeholder="verano, sin horno, para el táper" value="${esc(f.etiquetas)}" autocomplete="off"></div>
          ${sugerencias().length ? `<div class="chips">${sugerencias().map((t) => `<button type="button" class="chip chip-etiqueta" data-sugerida="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : ''}
        </section>

        <h2 class="subtitulo-receta">Ingredientes</h2>
        <p class="suave ayuda">Escribe cada ingrediente como lo dirías: «200 g de harina», «2 huevos», «sal al gusto». Pulsa Intro para añadir otro.</p>
        <ul class="filas-ing" id="filas">${f.filas.map((x, k) => x.tipo === 'grupo'
          ? `<li class="fila-grupo">${asa('fila', k)}<input data-fila="${k}" value="${esc(x.texto)}" placeholder="Nombre del grupo (p. ej. Para la masa)" maxlength="80">${botonesFila(k, f.filas.length)}</li>`
          : `<li class="fila-ing">${asa('fila', k)}<div><input data-fila="${k}" value="${esc(x.texto)}" placeholder="Ej.: 200 g de harina" maxlength="300" enterkeyhint="next"><small class="pista" id="pista-${k}">${pista(x.texto)}</small></div>${botonesFila(k, f.filas.length)}</li>`).join('')}</ul>
        <div class="fila"><button type="button" class="boton boton-sec boton-peq" id="b-ing">${icono('mas')}Ingrediente</button><button type="button" class="boton boton-sec boton-peq" id="b-grupo">${icono('mas')}Grupo</button><button type="button" class="boton boton-sec boton-peq" id="b-pegar">${icono('texto')}Pegar lista</button></div>

        <h2 class="subtitulo-receta">Elaboración</h2>
        <p class="suave ayuda">Puedes pegar una imagen copiada directamente en el texto del paso.</p>
        <ol class="pasos-editor" id="pasos">${f.pasos.map((p, k) => `<li class="tarjeta paso-editor${p.movido ? ' paso-movido' : ''}">
          <div class="paso-cab">${asa('paso', k)}<span class="numero">${k + 1}</span>${p.movido ? '<span class="chip chip-movido">Movido</span>' : ''}${botonesPaso(k, f.pasos.length)}</div>
          <div class="paso-texto-foto">
            <textarea data-paso="${k}" data-c="texto" rows="3" maxlength="3000" placeholder="Describe el paso">${esc(p.texto)}</textarea>
            ${p.foto && vivo(p.foto) ? miniatura(p.foto, `data-quita-foto-paso="${k}"`)
              : `<button type="button" class="galeria-anadir paso-foto-btn" data-foto-paso="${k}" aria-label="Añadir foto del paso ${k + 1}">${icono('camara')}<span>Foto del paso</span></button>`}
          </div>
          <div class="paso-extra">
            <label>${icono('temporizador')}<input data-paso="${k}" data-c="min" type="number" inputmode="decimal" min="0" placeholder="min" value="${esc(p.min)}"></label>
            <label>°C<input data-paso="${k}" data-c="temp" type="number" inputmode="numeric" min="0" max="400" placeholder="—" value="${esc(p.temp)}"></label>
          </div>
          <input data-paso="${k}" data-c="consejo" maxlength="1000" placeholder="Consejo para este paso (opcional)" value="${esc(p.consejo)}">
        </li>`).join('')}</ol>
        <button type="button" class="boton boton-sec boton-peq" id="b-paso">${icono('mas')}Añadir paso</button>

        <div class="campo separado"><label for="fuente">Enlace a un vídeo o a la página de la receta (opcional)</label><input id="fuente" type="text" inputmode="url" autocomplete="off" placeholder="https://… (YouTube, Instagram, Facebook, un blog…)" value="${esc(f.fuente_url)}"></div>

        <details class="tarjeta mas-detalles" ${f.descripcion || f.consejos || f.conservacion ? 'open' : ''}>
          <summary>Más detalles (opcional)</summary>
          <div class="campo separado"><label for="descripcion">Presentación</label><textarea id="descripcion" rows="3" maxlength="3000">${esc(f.descripcion)}</textarea></div>
          <div class="campo"><label for="consejos">Consejos y variantes</label><textarea id="consejos" rows="3" maxlength="3000">${esc(f.consejos)}</textarea></div>
          <div class="campo"><label for="conservacion">Conservación</label><textarea id="conservacion" rows="2" maxlength="1500">${esc(f.conservacion)}</textarea></div>
        </details>

        <h2 class="subtitulo-receta">¿Quién puede verla?</h2>
        <section class="tarjeta">
          <div class="segmentado" role="radiogroup">${[['PRIVADA', 'Solo yo', 'candado'], ['PERSONAS', 'Algunas', 'personas'], ['TODOS', 'Todos', 'usuarios']].map(([k, t, i]) => `<button type="button" role="radio" data-vis="${k}" aria-checked="${f.visibilidad === k}">${icono(i)}${t}</button>`).join('')}</div>
          <p class="suave separado">${f.visibilidad === 'PRIVADA' ? 'Nadie más puede verla, ni siquiera el propietario de la app.' : f.visibilidad === 'TODOS' ? 'La verán todas las personas invitadas a Bocao.' : 'Elige con quién compartirla:'}</p>
          ${f.visibilidad === 'PERSONAS' ? `<div id="directorio" class="directorio">${directorio ? directorio.map((p) => `<label class="casilla"><input type="checkbox" data-persona="${esc(p.id)}" ${f.compartir_con.includes(p.id) ? 'checked' : ''}> ${esc(p.nombre)}</label>`).join('') || '<p class="suave">Todavía no hay más personas en Bocao.</p>' : '<div class="esqueleto esqueleto-bajo"></div>'}</div>` : ''}
        </section>

        ${id ? `<button type="button" class="boton boton-contorno boton-ancho peligro" id="b-borrar">${icono('papelera')}Borrar receta</button>` : ''}
      </div>
      <div class="barra-guardar"><button class="boton boton-ancho" id="b-guardar">${icono('check')}Guardar receta</button></div>
    </form>`;
    enlazar();
    if (f.foto_archivo_id && !fotoLocal) urlFoto(f.foto_archivo_id, 'mini').then((u) => { const i = document.getElementById('img-foto'); if (i) i.src = u; }).catch(() => {});
    if (f.visibilidad === 'PERSONAS' && !directorio) cargarDirectorio();
  };

  /** Etiquetas que ya se usan en el recetario y que esta receta aún no tiene. */
  const sugerencias = () => {
    const cuenta = {}, puestas = String(f.etiquetas || '').toLowerCase().split(',').map((t) => t.trim());
    ((Estado.inicio && Estado.inicio.recetas) || []).forEach((r) => (r.etiquetas || []).forEach((t) => { cuenta[t] = (cuenta[t] || 0) + 1; }));
    return Object.keys(cuenta).filter((t) => !puestas.includes(t.toLowerCase())).sort((a, b) => cuenta[b] - cuenta[a]).slice(0, 8);
  };
  /* ---------- Fotos extra (galería y pasos): se suben en segundo plano ---------- */
  const locales = new Map(); // 'local:n' → { url, estado }
  const subidasExtra = new Set();
  const pasosCargando = new WeakSet();
  let nLocal = 0, destinoExtra = null, reintentarFoto = null;
  const $extraIn = () => document.getElementById('f-extra');
  const vivo = (k) => esIdReal(k) || locales.has(k);
  const hayPortada = () => !!(f.foto_archivo_id || fotoLocal);
  const miniatura = (k, quitar, opciones = '') => {
    const l = locales.get(k);
    return `<span class="mini-foto ${l && l.estado === 'subiendo' ? 'subiendo' : ''}" data-mini="${esc(k)}" ${opciones}>${l ? `<img src="${l.url}" alt="">` : `<img data-foto="${esc(k)}" data-tam="mini" alt="">`}
      <button type="button" ${quitar} aria-label="Quitar foto">${icono('cerrar')}</button></span>`;
  };
  const sustituir = (de, a) => {
    f.galeria = (f.galeria || []).map((k) => (k === de ? a : k)).filter(Boolean);
    f.pasos.forEach((p) => { if (p.foto === de) p.foto = a; });
  };
  const anadirExtra = async (archivos, destino) => {
    const subidas = [];
    for (const archivo of archivos) {
      if (destino.tipo === 'galeria' && (f.galeria || []).filter(vivo).length >= MAX_GALERIA) { aviso(`Como mucho ${MAX_GALERIA} fotos más`); break; }
      let fuente;
      try { fuente = await cargarImagen(archivo); } catch (e) { aviso('No se puede abrir esa imagen', 'error'); continue; }
      if (!vigente() || (destino.paso && !f.pasos.includes(destino.paso))) break;
      const datos = reducir(fuente);
      if (Math.max(fuente.width, fuente.height) < 1000) aviso('Hay una foto pequeña: en pantallas grandes se verá algo borrosa. Si es una captura, hazla a pantalla completa.');
      const k = 'local:' + (++nLocal);
      locales.set(k, { url: datos.mini, estado: 'subiendo' });
      leerFormulario();
      const anterior = destino.paso?.foto || '';
      if (destino.tipo === 'galeria') f.galeria = [...(f.galeria || []), k]; else destino.paso.foto = k;
      pintar(); anotar();
      const prom = subir(datos, destino.tipo === 'galeria' ? 'GALERIA' : 'PASO')
        .then((nuevo) => {
          locales.set(k, { ...locales.get(k), estado: 'lista' }); sustituir(k, nuevo); locales.set(nuevo, locales.get(k)); locales.delete(k); anotar();
          // La miniatura ya pintada pasa a usar el id definitivo (para «usar como portada» y quitar)
          const el = document.querySelector(`[data-mini="${k}"]`);
          if (el) {
            el.classList.remove('subiendo'); el.dataset.mini = nuevo;
            if (el.dataset.opcionesGaleria) el.dataset.opcionesGaleria = nuevo;
            const x = el.querySelector('[data-quita-galeria]'); if (x) x.dataset.quitaGaleria = nuevo;
          }
        })
        .catch(() => {
          locales.delete(k);
          sustituir(k, anterior);
          if (vigente()) {
            leerFormulario(); pintar(); anotar();
            aviso('Una foto no se ha podido subir. Vuelve a añadirla.', 'error');
          }
        });
      subidas.push(prom);
    }
    await Promise.allSettled(subidas);
  };
  const cargarExtra = (archivos, destino) => {
    const paso = destino.paso;
    if (paso && pasosCargando.has(paso)) {
      aviso('Espera a que termine de subirse la foto de este paso.');
      return;
    }
    if (paso) pasosCargando.add(paso);
    const trabajo = anadirExtra(archivos, destino).catch(() => {
      if (vigente()) aviso('No se ha podido preparar la imagen.', 'error');
    }).finally(() => {
      subidasExtra.delete(trabajo);
      if (paso) pasosCargando.delete(paso);
    });
    subidasExtra.add(trabajo);
  };

  const asa = (tipo, k) => `<span class="asa-mover" data-asa-${tipo} data-indice="${k}" role="button" tabindex="0" aria-label="Mantén pulsado y arrastra para mover (o usa las flechas del teclado)" title="Arrastra para mover">${icono('asa')}</span>`;
  // Solo «quitar»: para mover está el asa (arrastrar, o con el teclado ↑ ↓ en el ordenador)
  const botonesFila = (k) => `<span class="mover"><button type="button" data-quita-fila="${k}" aria-label="Quitar">${icono('cerrar')}</button></span>`;
  const botonesPaso = (k) => `<span class="mover"><button type="button" data-quita-paso="${k}" aria-label="Quitar paso">${icono('cerrar')}</button></span>`;

  const cargarDirectorio = async () => {
    try { directorio = (await Api.llamar('personas.directorio')).datos; } catch (e) { directorio = []; aviso(textoError(e), 'error'); }
    if (f.visibilidad === 'PERSONAS') { leerFormulario(); pintar(); }
  };

  /** Copia lo escrito al estado (antes de repintar). */
  const leerFormulario = () => {
    const v = (i) => { const el = document.getElementById(i); return el ? el.value : ''; };
    if (!document.getElementById('editor')) return;
    Object.assign(f, { nombre: v('nombre'), subtitulo: v('subtitulo'), raciones: v('raciones'), t_preparacion_min: v('prep'), t_coccion_min: v('coc'), t_reposo_min: v('rep'),
      autoria_original: v('autoria'), descripcion: v('descripcion'), consejos: v('consejos'), conservacion: v('conservacion'), fuente_url: normalizarEnlace(v('fuente')), etiquetas: v('etiquetas'),
      es_familiar: document.getElementById('familiar').checked });
    document.querySelectorAll('[data-fila]').forEach((el) => { f.filas[+el.dataset.fila].texto = el.value; });
    document.querySelectorAll('[data-paso]').forEach((el) => { f.pasos[+el.dataset.paso][el.dataset.c] = el.value; });
    const sel = document.querySelectorAll('[data-persona]');
    if (sel.length) f.compartir_con = [...sel].filter((c) => c.checked).map((c) => c.dataset.persona);
  };
  // Quien llama ya ha leído el formulario y cambiado «f»: aquí NO se vuelve a leer (lo deshacía; fallo desde la 0.2)
  const repintar = (enfocar) => { pintar(); anotar(); if (enfocar) { const el = document.querySelector(enfocar); if (el) el.focus(); } };

  const enlazar = () => {
    const $f = document.getElementById('editor');
    $f.addEventListener('input', (ev) => {
      leerFormulario();
      anotar();
      const k = ev.target.dataset && ev.target.dataset.fila;
      if (k !== undefined && f.filas[+k].tipo === 'ing') { const p = document.getElementById('pista-' + k); if (p) p.innerHTML = pista(ev.target.value); }
    });
    $f.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && ev.target.dataset.fila !== undefined) {
        ev.preventDefault();
        const k = +ev.target.dataset.fila;
        leerFormulario();
        f.filas.splice(k + 1, 0, { tipo: 'ing', texto: '' });
        repintar(`[data-fila="${k + 1}"]`);
      }
    });
    $f.onsubmit = (ev) => { ev.preventDefault(); guardar(); };
    const on = (sel, fn) => $f.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b); });
    on('[data-sugerida]', (b) => { leerFormulario(); const t = String(f.etiquetas || '').trim(); f.etiquetas = (t ? t.replace(/,\s*$/, '') + ', ' : '') + b.dataset.sugerida; repintar(); });
    const alternar = (lista, k) => (lista.includes(k) ? lista.filter((x) => x !== k) : [...lista, k]);
    on('[data-tipo]', (b) => { f.tipos_plato = alternar(f.tipos_plato || [], b.dataset.tipo); b.setAttribute('aria-pressed', f.tipos_plato.includes(b.dataset.tipo)); anotar(); });
    on('[data-cat]', (b) => { f.categorias = alternar(f.categorias || [], b.dataset.cat); b.setAttribute('aria-pressed', f.categorias.includes(b.dataset.cat)); anotar(); });
    on('[data-dif]', (b) => { leerFormulario(); f.dificultad = f.dificultad === b.dataset.dif ? '' : b.dataset.dif; repintar(); });
    on('[data-vis]', (b) => { leerFormulario(); f.visibilidad = b.dataset.vis; repintar(); });
    on('[data-quita-fila]', (b) => { leerFormulario(); f.filas.splice(+b.dataset.quitaFila, 1); if (!f.filas.length) f.filas.push({ tipo: 'ing', texto: '' }); repintar(); });
    on('[data-quita-paso]', (b) => { leerFormulario(); f.pasos.splice(+b.dataset.quitaPaso, 1); if (!f.pasos.length) f.pasos.push({ texto: '', min: '', temp: '', consejo: '', foto: '' }); repintar(); });
    // Teclado (ordenador): con el foco en el asa, ↑ ↓ mueven la línea
    $f.querySelectorAll('[data-asa-fila], [data-asa-paso]').forEach((asaEl) => {
      asaEl.onkeydown = (ev) => {
        if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
        ev.preventDefault();
        const esPaso = asaEl.hasAttribute('data-asa-paso'), lista = esPaso ? f.pasos : f.filas;
        const k = +asaEl.dataset.indice, d = ev.key === 'ArrowUp' ? -1 : 1;
        if (k + d < 0 || k + d >= lista.length) return;
        leerFormulario();
        [lista[k], lista[k + d]] = [lista[k + d], lista[k]];
        repintar(`[data-asa-${esPaso ? 'paso' : 'fila'}][data-indice="${k + d}"]`);
      };
    });
    hacerArrastrable(document.getElementById('filas'), '[data-asa-fila]', (orden) => { leerFormulario(); f.filas = orden.map((i) => f.filas[i]); repintar(); });
    hacerArrastrable(document.getElementById('pasos'), '[data-asa-paso]', (orden) => { leerFormulario(); f.pasos = orden.map((i) => f.pasos[i]); repintar(); });
    on('#b-ing', () => { leerFormulario(); f.filas.push({ tipo: 'ing', texto: '' }); repintar(`[data-fila="${f.filas.length - 1}"]`); });
    on('#b-grupo', () => { leerFormulario(); f.filas.push({ tipo: 'grupo', texto: '' }, { tipo: 'ing', texto: '' }); repintar(`[data-fila="${f.filas.length - 2}"]`); });
    on('#b-paso', () => { leerFormulario(); f.pasos.push({ texto: '', min: '', temp: '', consejo: '', foto: '' }); repintar(`[data-paso="${f.pasos.length - 1}"][data-c="texto"]`); });
    on('#b-pegar', () => pegarLista());
    const pegarPortada = (ev) => {
      const archivo = imagenPegada(ev);
      if (!archivo) return;
      ev.preventDefault();
      if (estadoFoto === 'subiendo') { aviso('Espera a que termine de subirse la portada'); return; }
      elegirFoto(archivo);
    };
    $app.querySelector('#fotos-editor').onpaste = pegarPortada;
    on('#b-anadir-foto', () => {
      if (!hayPortada()) { document.getElementById('f-foto').click(); return; }
      destinoExtra = { tipo: 'galeria' }; $extraIn().multiple = true; $extraIn().click();
    });
    on('#b-portada', () => {
      if (estadoFoto === 'error' && reintentarFoto) { reintentarFoto(); return; }
      const panel = abrirHoja(`<h2>Foto de portada</h2><p class="suave pequeno" tabindex="0">También puedes pegar aquí una imagen copiada.</p><ul class="opciones">
        <li><button class="opcion" data-acc="cambiar"><span class="opcion-ico">${icono('camara')}</span><div><b>Cambiar la portada</b><small>Elige otra foto y encuádrala</small></div></button></li>
        <li><button class="opcion" data-acc="quitar"><span class="opcion-ico">${icono('papelera')}</span><div><b>Quitar la portada</b><small>${(f.galeria || []).filter(esIdReal).length ? 'La primera de «más fotos» pasará a ser la portada' : 'La receta se quedará sin foto'}</small></div></button></li></ul>
        <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
      panel.onpaste = pegarPortada;
      panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
      panel.querySelector('[data-acc="cambiar"]').onclick = () => { cerrarHoja(); document.getElementById('f-foto').click(); };
      panel.querySelector('[data-acc="quitar"]').onclick = () => {
        cerrarHoja(); leerFormulario();
        const sig = (f.galeria || []).find(esIdReal);
        f.foto_archivo_id = sig || ''; f.galeria = (f.galeria || []).filter((k) => k !== sig);
        fotoLocal = null; estadoFoto = ''; repintar();
      };
    });
    $f.querySelectorAll('[data-opciones-galeria]').forEach((el) => { el.onclick = (ev) => {
      if (ev.target.closest('button')) return; // la × quita la foto sin abrir el menú
      const k = el.dataset.opcionesGaleria;
      if (!esIdReal(k)) { aviso('Espera a que termine de subirse'); return; }
      const panel = abrirHoja(`<h2>Foto</h2><ul class="opciones">
        <li><button class="opcion" data-acc="portada"><span class="opcion-ico">${icono('estrella')}</span><div><b>Usar como portada</b><small>La portada actual pasa a «más fotos»</small></div></button></li>
        <li><button class="opcion" data-acc="quitar"><span class="opcion-ico">${icono('papelera')}</span><div><b>Quitar esta foto</b></div></button></li></ul>
        <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
      panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
      panel.querySelector('[data-acc="portada"]').onclick = () => {
        cerrarHoja(); leerFormulario();
        if (estadoFoto === 'subiendo') { aviso('Espera a que termine de subirse la portada'); return; }
        const antes = f.foto_archivo_id;
        f.galeria = (f.galeria || []).map((x) => (x === k ? antes : x)).filter(Boolean);
        f.foto_archivo_id = k; fotoLocal = null; estadoFoto = ''; repintar();
      };
      panel.querySelector('[data-acc="quitar"]').onclick = () => { cerrarHoja(); leerFormulario(); f.galeria = (f.galeria || []).filter((x) => x !== k); repintar(); };
    }; });
    on('#b-foto-web', () => elegirFoto(dataUrlABlob(importada.foto)));
    on('#b-deshacer-movidos', () => {
      leerFormulario();
      f.pasos = f.pasos.filter((p) => !p.movido);
      if (!f.pasos.length) f.pasos = [{ texto: '', min: '', temp: '', consejo: '', foto: '' }];
      const vacias = f.filas.length === 1 && !f.filas[0].texto;
      f.filas = [...(vacias ? [] : f.filas), ...importada.movidos.map((m) => ({ tipo: 'ing', texto: m.original }))];
      importada.movidos = [];
      aviso('Las líneas han vuelto a los ingredientes');
      repintar();
    });
    document.getElementById('f-foto').onchange = (ev) => { const a = ev.target.files[0]; ev.target.value = ''; if (a) elegirFoto(a); };
    const $extra = $extraIn();
    $extra.onchange = (ev) => { const a = [...ev.target.files]; ev.target.value = ''; if (a.length && destinoExtra) cargarExtra(a, destinoExtra); };
    on('[data-foto-paso]', (b) => { destinoExtra = { tipo: 'paso', paso: f.pasos[+b.dataset.fotoPaso] }; $extra.multiple = false; $extra.click(); });
    $app.querySelectorAll('.paso-editor').forEach((fila) => {
      fila.onpaste = (ev) => {
        const archivo = imagenPegada(ev);
        if (!archivo) return;
        const campo = fila.querySelector('[data-paso][data-c="texto"]');
        const paso = f.pasos[+campo.dataset.paso];
        ev.preventDefault();
        cargarExtra([archivo], { tipo: 'paso', paso });
      };
    });
    on('[data-quita-galeria]', (b) => { leerFormulario(); f.galeria = (f.galeria || []).filter((k) => k !== b.dataset.quitaGaleria); repintar(); });
    on('[data-quita-foto-paso]', (b) => { leerFormulario(); f.pasos[+b.dataset.quitaFotoPaso].foto = ''; repintar(); });
    on('#b-recuperar', () => { f = borrador.f; borrador = null; pintar(); anotar(); aviso('Cambios recuperados'); });
    on('#b-descartar', () => { borrador = null; borrarBorrador(id); pintar(); });
    on('#b-borrar', (b) => borrarReceta(b));
  };

  const pegarLista = () => {
    const panel = abrirHoja(`<h2 class="hoja-titulo">Pegar ingredientes</h2>
      <p class="suave">Una línea por ingrediente. Las líneas que terminan en «:» se convierten en grupos («Para la salsa:»).</p>
      <textarea id="lista-pegada" rows="9" placeholder="1 kg de tomates&#10;200 g de pan&#10;Para servir:&#10;2 huevos duros"></textarea>
      <button class="boton boton-ancho" id="b-anadir-lista">Añadir a la receta</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
    panel.querySelector('#b-anadir-lista').onclick = () => {
      leerFormulario();
      const nuevas = panel.querySelector('#lista-pegada').value.split(/\n+/).map((l) => l.replace(/^\s*[-•*·]\s*/, '').trim()).filter(Boolean)
        .map((l) => (/:$/.test(l) ? { tipo: 'grupo', texto: l.replace(/:$/, '') } : { tipo: 'ing', texto: l }));
      f.filas = f.filas.filter((x) => x.texto.trim()).concat(nuevas);
      if (!f.filas.length) f.filas.push({ tipo: 'ing', texto: '' });
      cerrarHoja();
      repintar();
      aviso(`${nuevas.length} línea(s) añadida(s)`);
    };
  };

  const elegirFoto = async (archivo) => {
    let fuente;
    try { fuente = await cargarImagen(archivo); } catch (e) { aviso('No se puede abrir esa imagen', 'error'); return; }
    if (!vigente()) return;
    const W = fuente.width, H = fuente.height;
    const panel = abrirHoja(`<h2 class="hoja-titulo">Encuadra la foto</h2>
      <div class="recorte" id="recorte"><canvas id="lienzo"></canvas></div>
      <label class="zoom">${icono('buscar')}<input type="range" id="zoom" min="1" max="3" step="0.01" value="1" aria-label="Acercar"></label>
      <p class="suave centrado">Arrastra para mover y usa la barra para acercar.</p>
      <button class="boton boton-ancho" id="b-usar">Usar esta foto</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
    const marco = panel.querySelector('#recorte'), lienzo = panel.querySelector('#lienzo');
    const anchoMarco = marco.clientWidth || 320, altoMarco = Math.round(anchoMarco * 3 / 4);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    lienzo.width = anchoMarco * dpr; lienzo.height = altoMarco * dpr;
    const g = lienzo.getContext('2d');
    const escalaBase = Math.max(anchoMarco / W, altoMarco / H);
    let zoom = 1, ox = (anchoMarco - W * escalaBase) / 2, oy = (altoMarco - H * escalaBase) / 2;
    const limitar = () => { const s = escalaBase * zoom; ox = Math.min(0, Math.max(anchoMarco - W * s, ox)); oy = Math.min(0, Math.max(altoMarco - H * s, oy)); };
    const dibujar = () => { limitar(); const s = escalaBase * zoom; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, anchoMarco, altoMarco); g.drawImage(fuente, ox, oy, W * s, H * s); };
    dibujar();
    let arrastre = null;
    lienzo.onpointerdown = (e) => { arrastre = { x: e.clientX, y: e.clientY, ox, oy }; lienzo.setPointerCapture(e.pointerId); };
    lienzo.onpointermove = (e) => { if (!arrastre) return; ox = arrastre.ox + e.clientX - arrastre.x; oy = arrastre.oy + e.clientY - arrastre.y; dibujar(); };
    lienzo.onpointerup = lienzo.onpointercancel = () => { arrastre = null; };
    panel.querySelector('#zoom').oninput = (e) => {
      const cx = anchoMarco / 2, cy = altoMarco / 2, s0 = escalaBase * zoom;
      zoom = Number(e.target.value);
      const s1 = escalaBase * zoom;
      ox = cx - (cx - ox) * s1 / s0; oy = cy - (cy - oy) * s1 / s0;
      dibujar();
    };
    panel.querySelector('#b-usar').onclick = () => {
      const s = escalaBase * zoom;
      const zona = { x: -ox / s, y: -oy / s, w: anchoMarco / s, h: altoMarco / s };
      const datos = recortar(fuente, zona);
      cerrarHoja();
      if (zona.w < 1000) aviso(`Foto pequeña (${Math.round(zona.w)} px de ancho): en el ordenador o la tablet se verá algo borrosa. Si es una captura, hazla con el vídeo a pantalla completa y sin acercar.`);
      leerFormulario();
      fotoLocal = datos.media;
      estadoFoto = 'subiendo';
      pintar();
      const intento = () => subir(datos).then((nuevo) => { f.foto_archivo_id = nuevo; estadoFoto = 'lista'; anotar(); const c = document.getElementById('b-portada'); if (c) c.classList.remove('subiendo'); return nuevo; })
        .catch((e) => { estadoFoto = 'error'; reintentarFoto = () => { reintentarFoto = null; estadoFoto = 'subiendo'; leerFormulario(); pintar(); subida = intento(); subida.catch(() => {}); }; leerFormulario(); pintar(); throw e; });
      subida = intento();
      subida.catch(() => {});
    };
  };

  const guardar = async (forzar = false) => {
    if (guardando) return;
    leerFormulario();
    if (!f.nombre.trim()) { aviso('Ponle un nombre a la receta', 'error'); document.getElementById('nombre').focus(); return; }
    if (f.visibilidad === 'PERSONAS' && !f.compartir_con.length) { aviso('Elige al menos una persona', 'error'); return; }
    const b = document.getElementById('b-guardar');
    guardando = true;
    await ocupado(b, async () => {
      try {
        if (subida && estadoFoto === 'subiendo') { b.textContent = 'Subiendo la foto…'; await subida; }
        if (subidasExtra.size) { b.textContent = 'Subiendo las fotos…'; await Promise.allSettled([...subidasExtra]); }
        b.textContent = 'Guardando…';
        const r = await Api.llamar('recetas.guardar', { ...paraGuardar(f), forzar });
        clearTimeout(tGuardar);
        borrarBorrador(id);
        if (importada && importada.bandejaId) Api.llamar('bandeja.cerrar', { id: importada.bandejaId, receta_id: r.datos.id }).catch(() => {});
        Estado.guardarReceta(r.datos);
        Estado.refrescar(true).catch(() => {});
        aviso(id ? 'Cambios guardados' : 'Receta creada');
        location.hash = '#/receta/' + encodeURIComponent(r.datos.id);
      } catch (e) {
        if (e.codigo === 'conflicto') return conflicto();
        if (estadoFoto === 'error') aviso('La portada no se ha subido. Tócala para reintentar o quítala.', 'error');
        else aviso(textoError(e) + (e.codigo === 'red' ? ' Tus cambios siguen guardados en este móvil.' : ''), 'error');
      }
    });
    guardando = false;
  };

  const conflicto = () => {
    const panel = abrirHoja(`<h2 class="hoja-titulo">Se cambió en otro dispositivo</h2>
      <p>Mientras editabas, esta receta se guardó desde otro móvil u ordenador. ¿Qué quieres hacer?</p>
      <button class="boton boton-ancho" id="b-sobrescribir">Guardar mi versión</button>
      <button class="boton boton-sec boton-ancho" id="b-ver">Ver la otra y descartar mis cambios</button>`);
    panel.querySelector('#b-sobrescribir').onclick = () => { cerrarHoja(); guardar(true); };
    panel.querySelector('#b-ver').onclick = () => { cerrarHoja(); clearTimeout(tGuardar); borrarBorrador(id); location.hash = '#/receta/' + encodeURIComponent(id); };
  };

  const borrarReceta = async (b) => {
    if (!(await confirmar({ titulo: '¿Borrar esta receta?', texto: 'Dejará de verse para todos. No se puede deshacer.', si: 'Borrar receta' }))) return;
    return ocupado(b, async () => {
    try {
      await Api.llamar('recetas.borrar', { id });
      clearTimeout(tGuardar);
      borrarBorrador(id);
      Estado.refrescar(true).catch(() => {});
      aviso('Receta borrada');
      location.hash = '#/recetario';
    } catch (e) { aviso(textoError(e), 'error'); }
  });
  };

  pintar();
  if (!id) setTimeout(() => { const n = document.getElementById('nombre'); if (n && !n.value) n.focus(); }, 50);
}

/** Acepta «www.youtube.com/…» o «http://…» y lo guarda como https://. */
function normalizarEnlace(t) {
  t = String(t || '').trim();
  if (!t) return '';
  if (/^http:\/\//i.test(t)) return 'https://' + t.slice(7);
  if (!/^[a-z]+:\/\//i.test(t)) return 'https://' + t;
  return t;
}
