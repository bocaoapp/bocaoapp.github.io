// Bocao · pantalla de la PRUEBA TÉCNICA (Fase 0). Cada tarjeta comprueba un riesgo de docs/FASE0_ANALISIS.md §14.
import { Api } from './api.js';
import { PROMPT_EXTERNO, extraerJson, validarReceta } from './receta-json.js';

const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CLAVE_ESTADO = 'bocao_prueba_estado';
const estado = (() => { try { return JSON.parse(localStorage.getItem(CLAVE_ESTADO) || '{}'); } catch (e) { return {}; } })();
const guardarEstado = () => { try { localStorage.setItem(CLAVE_ESTADO, JSON.stringify(estado)); } catch (e) { /* nada */ } };

function aviso(texto) {
  const el = document.getElementById('aviso');
  el.textContent = texto; el.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => { el.hidden = true; }, 3200);
}
const instalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const plataforma = () => /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'iPhone/iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Ordenador';

function marcar(id, ok, detalle) {
  estado[id] = { ok, detalle: String(detalle || '').slice(0, 200), fecha: new Date().toISOString(), plataforma: plataforma(), instalada: instalada() };
  guardarEstado();
  const chip = document.querySelector(`[data-chip="${id}"]`);
  if (chip) { chip.className = 'chip ' + (ok ? 'chip-ok' : 'chip-fallo'); chip.textContent = ok ? 'Funciona' : 'Falla'; }
}
function chip(id) {
  const e = estado[id];
  if (!e) return `<span class="chip" data-chip="${id}">Pendiente</span>`;
  return `<span class="chip ${e.ok ? 'chip-ok' : 'chip-fallo'}" data-chip="${id}">${e.ok ? 'Funciona' : 'Falla'}</span>`;
}
function tarjeta(id, titulo, cuerpo) {
  return `<section class="tarjeta" id="t-${id}"><div class="tarjeta-cab"><h3>${esc(titulo)}</h3>${chip(id)}</div>${cuerpo}<div class="resultado" id="r-${id}"></div></section>`;
}
const salida = (id, html) => { document.getElementById('r-' + id).innerHTML = String(html).replace(/>\s*\n\s*</g, '><').trim(); };
const textoError = (e) => esc(e && e.mensaje ? e.mensaje : String(e));

async function conBoton(boton, fn) {
  const txt = boton.textContent; boton.disabled = true; boton.textContent = 'Un momento…';
  try { await fn(); } finally { boton.disabled = false; boton.textContent = txt; }
}

/* ---------------- Pantallas ---------------- */

function pintarSinConfig() {
  $app.innerHTML = `<section class="tarjeta portada"><h1>Bocao</h1><p class="suave">La pantalla está publicada, pero todavía no está conectada al servidor de prueba.</p>
  <p class="suave">Sigue <b>docs/PRUEBA_TECNICA.md</b> (paso 4) para pegar la URL en <code>config.js</code>.</p></section>
  ${tarjetaInstalacion()}`;
  enlazarInstalacion();
}

function pintarAcceso() {
  $app.innerHTML = `<section class="tarjeta portada"><h1>Hola</h1><p class="suave">Entra con el correo con el que te han invitado. Te enviamos un código de 6 cifras.</p></section>
  <section class="tarjeta">
    <div class="campo"><label for="email">Correo electrónico</label><input id="email" type="email" autocomplete="email" inputmode="email" placeholder="tu@correo.com"></div>
    <button class="boton boton-ancho" id="pedir">Enviarme el código</button>
    <div id="paso-codigo" hidden>
      <div class="campo separado"><label for="codigo">Código</label><input id="codigo" class="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></div>
      <button class="boton boton-ancho" id="entrar">Entrar</button>
    </div>
    <div class="resultado" id="r-acceso"></div>
  </section>`;
  const email = () => document.getElementById('email').value;
  document.getElementById('pedir').onclick = (ev) => conBoton(ev.target, async () => {
    try {
      const r = await Api.llamar('acceso.pedirCodigo', { email: email() });
      document.getElementById('paso-codigo').hidden = false;
      document.getElementById('codigo').focus();
      document.getElementById('r-acceso').textContent = r.datos.mensaje;
    } catch (e) { document.getElementById('r-acceso').innerHTML = textoError(e); }
  });
  document.getElementById('entrar').onclick = (ev) => conBoton(ev.target, async () => {
    try {
      const r = await Api.llamar('acceso.verificarCodigo', { email: email(), codigo: document.getElementById('codigo').value, dispositivo: plataforma() + (instalada() ? ' · app' : ' · navegador') });
      Api.guardarToken(r.datos.token);
      try { sessionStorage.setItem('bocao_recien_entrado', '1'); } catch (e2) { /* nada */ }
      marcar('p1', true, `Entrada correcta (${r.ms_total} ms)`);
      pintarPruebas();
    } catch (e) { document.getElementById('r-acceso').innerHTML = textoError(e); }
  });
}

function tarjetaInstalacion() {
  return tarjeta('p3', 'P0-3 · Instalar en el móvil', `
    <p>Ahora mismo: <b>${esc(plataforma())}</b> · ${instalada() ? '<b>abierta como app instalada</b> ✓' : 'abierta en el navegador'}.</p>
    <p class="suave">iPhone: Safari → Compartir → «Añadir a pantalla de inicio». Android: Chrome → ⋮ → «Instalar aplicación». Después abre Bocao desde el icono, entra y <b>ciérrala del todo</b>: al volver a abrirla debes seguir dentro.</p>
    <div class="fila"><button class="boton boton-sec" id="b-pantalla">Probar «pantalla siempre encendida»</button></div>`);
}
function enlazarInstalacion() {
  if (instalada()) marcar('p3', true, 'Abierta como app instalada en ' + plataforma());
  document.getElementById('b-pantalla').onclick = async () => {
    try { const w = await navigator.wakeLock.request('screen'); aviso('Pantalla encendida mientras esté abierta ✓'); salida('p3', 'Bloqueo de pantalla activo: ' + esc(!w.released)); }
    catch (e) { salida('p3', 'Este navegador no permite mantener la pantalla encendida: ' + esc(e.message || e)); }
  };
}

function pintarPruebas() {
  $app.innerHTML = `
  <section class="tarjeta portada"><h1>Prueba técnica</h1><p class="suave">Pulsa cada prueba en el móvil y en el ordenador. Los resultados se guardan en este dispositivo y en la hoja del servidor (tiempos).</p>
    <div class="fila"><button class="boton boton-sec" id="b-salir">Cerrar sesión</button><button class="boton boton-sec" id="b-informe">Copiar informe</button></div></section>

  ${tarjeta('p1', 'P0-1 · Sesión y velocidad', `<p class="suave">Mide cuánto tarda una llamada al servidor (3 veces).</p><button class="boton" id="b-p1">Medir</button>`)}

  ${tarjetaInstalacion()}

  ${tarjeta('p2', 'P0-2 · Foto privada', `<p class="suave">Se reduce en el móvil, se guarda en tu Drive privado y se vuelve a pedir por la API (sin enlace público).</p>
    <input type="file" id="f-foto" accept="image/*" hidden><button class="boton" id="b-p2">Elegir o hacer foto</button><img id="img-p2" class="foto-prueba" alt="" hidden>`)}

  ${tarjeta('p4', 'P0-4 · PDF con foto', `<p class="suave">Tres formas de hacer el mismo PDF (con la última foto subida, si hay). Prueba las tres para comparar tiempo y aspecto.</p>
    <div class="fila"><button class="boton" id="b-p4">1 · Con Google Docs</button><button class="boton boton-sec" id="b-p4h">2 · Rápido (HTML)</button><button class="boton boton-sec" id="b-p4m">3 · En el móvil</button></div>
    <p class="suave separado">La 3 abre la hoja de imprimir: en iPhone, pulsa Compartir/Opciones → «Guardar en Archivos» o compártelo por WhatsApp.</p>`)}

  ${tarjeta('p5', 'P0-5 · Importar desde una web', `<div class="campo"><label for="u-p5">Enlace de una receta</label><input id="u-p5" type="url" placeholder="https://…"></div><button class="boton" id="b-p5">Importar sin IA</button>`)}

  ${tarjeta('p6', 'P0-6 · YouTube, TikTok, Instagram', `<div class="campo"><label for="u-p6">Enlace de una publicación</label><input id="u-p6" type="url" placeholder="https://…"></div><button class="boton" id="b-p6">Ver qué da la plataforma</button>`)}

  ${tarjeta('p7', 'P0-7 · Importar con mi asistente (sin API)', `<p class="suave">1) Copia el prompt. 2) Pégalo en ChatGPT, Claude o Gemini junto con la receta (texto, foto o enlace). 3) Pega aquí la respuesta.</p>
    <div class="fila"><button class="boton boton-sec" id="b-prompt">Copiar prompt</button></div>
    <div class="campo separado"><label for="j-p7">Respuesta del asistente</label><textarea id="j-p7" rows="6" placeholder="Pega aquí el JSON"></textarea></div>
    <button class="boton" id="b-p7">Validar y ver</button>`)}

  ${tarjeta('pb', 'Bandeja · Atajo de iPhone y compartir en Android', `<p class="suave">Crea la dirección personal para el Atajo de iPhone (guía, paso 5). En Android no hace falta: Bocao instalada aparece en Compartir.</p>
    <div class="fila"><button class="boton boton-sec" id="b-token">Crear dirección del Atajo</button><button class="boton boton-sec" id="b-bandeja">Ver mi bandeja</button></div>`)}

  ${tarjeta('p8', 'P0-8 · Límites (solo propietario)', `<button class="boton boton-sec" id="b-p8">Ver cuotas y tiempos</button>`)}`;
  enlazarInstalacion();
  enlazarPruebas();
  recibirCompartido();
  comprobarSesion();
}

/** P0-1b · Al abrir (sin pedir código), ¿sigue la sesión? Lo importante es probarlo con la app instalada y cerrada del todo. */
async function comprobarSesion() {
  if (sessionStorage.getItem('bocao_recien_entrado')) return; // justo después de entrar no cuenta
  try {
    const r = await Api.llamar('prueba.yo');
    marcar('p1s', true, `Sesión conservada al abrir ${instalada() ? 'la app instalada' : 'en el navegador'} (${r.ms_total} ms)`);
  } catch (e) { if (e.codigo === 'sin_sesion') pintarAcceso(); }
}

/* ---------------- Pruebas ---------------- */

function enlazarPruebas() {
  const on = (id, fn) => { document.getElementById(id).onclick = (ev) => conBoton(ev.target, fn); };

  document.getElementById('b-salir').onclick = async () => { try { await Api.llamar('acceso.cerrarSesion'); } catch (e) { /* da igual */ } Api.olvidar(); pintarAcceso(); };
  document.getElementById('b-informe').onclick = async () => {
    const txt = 'Informe prueba técnica Bocao\n' + Object.entries(estado).map(([k, v]) => `${k}: ${v.ok ? 'OK' : 'FALLA'} · ${v.detalle} · ${v.plataforma}${v.instalada ? ' (app)' : ''} · ${v.fecha}`).join('\n');
    await navigator.clipboard.writeText(txt).then(() => aviso('Informe copiado'), () => salida('p1', esc(txt)));
  };

  on('b-p1', async () => {
    const tiempos = [];
    try {
      for (let i = 0; i < 3; i++) { const r = await Api.llamar('prueba.yo'); tiempos.push(`${r.ms_total} ms (servidor ${r.ms_servidor} ms)`); }
      salida('p1', 'Llamadas: ' + esc(tiempos.join(' · ')));
      marcar('p1', true, tiempos.join(' · '));
    } catch (e) { salida('p1', textoError(e)); marcar('p1', false, e.mensaje); if (e.codigo === 'sin_sesion') pintarAcceso(); }
  });

  const fFoto = document.getElementById('f-foto');
  document.getElementById('b-p2').onclick = () => fFoto.click();
  fFoto.onchange = () => conBoton(document.getElementById('b-p2'), async () => {
    const archivo = fFoto.files[0]; if (!archivo) return;
    try {
      const t0 = performance.now();
      const media = await reducir(archivo, 1600, 0.82), mini = await reducir(archivo, 400, 0.78);
      const kb = (d) => Math.round(d.length * 0.75 / 1024);
      const sub = await Api.llamar('foto.subir', { media, mini });
      const ver = await Api.llamar('foto.ver', { ids: [sub.datos.id] });
      const img = document.getElementById('img-p2'); img.src = ver.datos[0].dataUrl; img.hidden = false;
      localStorage.setItem('bocao_ultima_foto', sub.datos.id);
      const d = `Original ${Math.round(archivo.size / 1024)} KB → media ${kb(media)} KB, miniatura ${kb(mini)} KB · subir ${sub.ms_total} ms · leer miniatura ${ver.ms_total} ms (servidor ${ver.ms_servidor} ms) · total ${Math.round(performance.now() - t0)} ms`;
      salida('p2', esc(d)); marcar('p2', true, d);
    } catch (e) { salida('p2', textoError(e)); marcar('p2', false, e.mensaje || e); }
  });

  const pdf = (boton, accion, clave) => on(boton, async () => {
    try {
      const r = await Api.llamar(accion, { foto_id: localStorage.getItem('bocao_ultima_foto') || '' });
      const bytes = Uint8Array.from(atob(r.datos.pdf), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const d = `${Math.round(r.datos.bytes / 1024)} KB · total ${r.ms_total} ms (crear ${r.datos.ms} ms, descargar ${r.ms_descarga} ms)`;
      salida('p4', `${esc(d)}. <a href="${url}" download="${esc(r.datos.nombre)}" target="_blank" rel="noopener">Abrir el PDF</a>`);
      marcar(clave, true, d);
    } catch (e) { salida('p4', textoError(e)); marcar(clave, false, e.mensaje); }
  });
  pdf('b-p4', 'pdf.generar', 'p4');
  pdf('b-p4h', 'pdf.generarHtml', 'p4h');
  document.getElementById('b-p4m').onclick = () => {
    const t0 = performance.now();
    const foto = document.getElementById('img-p2');
    const hoja = document.createElement('div');
    hoja.className = 'impresion';
    hoja.innerHTML = `<p class="imp-et">Recetas familiares</p><h1>Croquetas de la abuela</h1><p class="imp-meta">4 raciones · Bocao</p>
      ${foto && !foto.hidden ? `<img src="${foto.src}" alt="">` : ''}
      <h2>Ingredientes</h2><ul>${['1 l de leche entera', '100 g de mantequilla', '100 g de harina', '150 g de jamón serrano picado', 'Nuez moscada al gusto', '2 huevos', 'Pan rallado'].map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
      <h2>Elaboración</h2><ol>${['Derrite la mantequilla y tuesta la harina 3 minutos.', 'Añade la leche caliente poco a poco sin dejar de remover.', 'Incorpora el jamón y cocina 15 minutos a fuego suave.', 'Enfría la masa en una fuente tapada con film a piel.', 'Forma las croquetas, pásalas por huevo y pan rallado y fríe a 180 °C.'].map((i) => `<li>${esc(i)}</li>`).join('')}</ol>
      <p class="imp-pie">Generado con Bocao · prueba técnica</p>`;
    document.body.appendChild(hoja);
    document.body.classList.add('imprimiendo');
    const limpiar = () => { document.body.classList.remove('imprimiendo'); hoja.remove(); window.removeEventListener('afterprint', limpiar); };
    window.addEventListener('afterprint', limpiar);
    marcar('p4m', true, `Hoja de imprimir abierta en ${Math.round(performance.now() - t0)} ms (sin servidor)`);
    window.print();
    setTimeout(limpiar, 60000);
  };

  on('b-p5', async () => {
    try {
      const r = await Api.llamar('importar.url', { url: document.getElementById('u-p5').value });
      if (r.datos.ok) { salida('p5', `<p><b>Importada sin IA</b> en ${r.ms_total} ms</p>` + previa(r.datos.receta)); marcar('p5', true, r.datos.receta.nombre + ' · ' + r.ms_total + ' ms'); }
      else { salida('p5', esc(r.datos.motivo) + (r.datos.og && r.datos.og.title ? `<br><small>Título de la página: ${esc(r.datos.og.title)}</small>` : '')); marcar('p5', false, r.datos.motivo); }
    } catch (e) { salida('p5', textoError(e)); marcar('p5', false, e.mensaje); }
  });

  on('b-p6', async () => {
    try {
      const r = await Api.llamar('importar.oembed', { url: document.getElementById('u-p6').value });
      const d = r.datos;
      salida('p6', `<b>${esc(d.plataforma)}</b> · HTTP ${esc(d.http || '-')} · ${d.ok ? 'datos recibidos' : 'sin datos'}${d.resumen ? `<br><b>Texto:</b> ${esc(d.resumen.titulo)}<br><b>Autor:</b> ${esc(d.resumen.autor)}` : ''}${d.error ? `<br><small>${esc(d.error)}</small>` : ''}${d.motivo ? '<br>' + esc(d.motivo) : ''}`);
      marcar('p6', d.ok, `${d.plataforma}: ${d.ok ? 'texto ' + (d.resumen.titulo || '').length + ' caracteres' : 'sin datos'}`);
    } catch (e) { salida('p6', textoError(e)); }
  });

  document.getElementById('b-prompt').onclick = () => navigator.clipboard.writeText(PROMPT_EXTERNO).then(() => aviso('Prompt copiado. Pégalo en tu asistente.'), () => salida('p7', esc(PROMPT_EXTERNO)));
  on('b-p7', async () => {
    try {
      const v = validarReceta(extraerJson(document.getElementById('j-p7').value));
      const avisos = v.avisos.length ? `<p><b>Avisos:</b><br>${v.avisos.map(esc).join('<br>')}</p>` : '';
      if (v.errores.length) { salida('p7', `<p><b>No se puede importar:</b><br>${v.errores.map(esc).join('<br>')}</p>` + avisos); marcar('p7', false, v.errores[0]); return; }
      salida('p7', avisos + previa(v.receta)); marcar('p7', true, v.receta.nombre);
    } catch (e) { salida('p7', esc(e.message)); marcar('p7', false, e.message); }
  });

  on('b-token', async () => {
    try {
      const r = await Api.llamar('bandeja.crearToken');
      const urlAtajo = `${window.BOCAO_API}?accion=bandeja&t=${r.datos.token}&u=`;
      salida('pb', `<p><b>Dirección para tu Atajo</b> (cópiala entera; solo sirve para añadir enlaces a tu bandeja y deja de valer si creas otra):</p>
        <p class="partir"><code>${esc(urlAtajo)}</code></p><button class="boton" id="b-copiar-token">Copiar dirección del Atajo</button>
        <p class="suave separado">Al crear una dirección nueva, la anterior deja de funcionar.</p>`);
      document.getElementById('b-copiar-token').onclick = () => navigator.clipboard.writeText(urlAtajo).then(() => aviso('Dirección copiada'));
    } catch (e) { salida('pb', textoError(e)); }
  });
  on('b-bandeja', async () => {
    try {
      const r = await Api.llamar('bandeja.listar');
      salida('pb', r.datos.length ? r.datos.map((f) => `• ${esc(f.origen)} · ${esc(f.url || f.texto)}`).join('<br>') : 'La bandeja está vacía.');
      if (r.datos.some((f) => f.origen === 'atajo')) marcar('pb', true, 'Llegan enlaces desde el Atajo');
    } catch (e) { salida('pb', textoError(e)); }
  });

  on('b-p8', async () => {
    try { const r = await Api.llamar('prueba.cuotas'); salida('p8', esc(JSON.stringify(r.datos, null, 2))); marcar('p8', true, 'Correos restantes hoy: ' + r.datos.correos_restantes_hoy); }
    catch (e) { salida('p8', textoError(e)); }
  });
}

/** Android: la app instalada aparece en el menú Compartir (share_target del manifest). */
async function recibirCompartido() {
  const q = new URLSearchParams(location.search);
  const partes = ['compartido_titulo', 'compartido_texto', 'compartido_url'].map((k) => q.get(k)).filter(Boolean);
  if (!partes.length) return;
  history.replaceState(null, '', location.pathname);
  try { await Api.llamar('bandeja.anadirSesion', { texto: partes.join(' '), origen: 'compartir' }); aviso('Guardado en tu bandeja'); marcar('pb', true, 'Compartir de Android funciona'); }
  catch (e) { aviso(e.mensaje || 'No se pudo guardar'); }
}

function previa(r) {
  const t = (m) => (m === null || m === undefined ? '—' : m + ' min');
  return `<div class="receta-previa">${r.imagen_url ? `<img class="foto-prueba" src="${esc(r.imagen_url)}" alt="" referrerpolicy="no-referrer">` : ''}
    <h3>${esc(r.nombre)}</h3><p class="suave">${esc(r.raciones ?? '—')} raciones · preparación ${t(r.tiempo_preparacion_min)} · cocción ${t(r.tiempo_coccion_min)}</p>
    <p><b>Ingredientes</b></p><ul>${r.ingredientes.map((i) => `<li>${esc([i.cantidad, i.unidad, i.nombre].filter((x) => x !== null && x !== '').join(' '))}${i.nota ? ' <small>(' + esc(i.nota) + ')</small>' : ''}${i.origen_dato && i.origen_dato !== 'EXPLICITO' ? ' <span class="chip chip-acento">' + esc(i.origen_dato.toLowerCase()) + '</span>' : ''}</li>`).join('')}</ul>
    <p><b>Pasos</b></p><ol>${r.pasos.map((p) => `<li>${p.seccion ? '<b>' + esc(p.seccion) + ':</b> ' : ''}${esc(p.texto)}</li>`).join('')}</ol></div>`;
}

/** Reduce una imagen en el móvil (lado mayor = max) y la devuelve como data URL JPEG. */
async function reducir(archivo, max, calidad) {
  const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' }).catch(() => null);
  const fuente = bmp || await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = URL.createObjectURL(archivo); });
  const w = fuente.width, h = fuente.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(fuente, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', calidad);
}

/* ---------------- Arranque ---------------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* sin conexión de momento */ });
if (!Api.configurada()) pintarSinConfig();
else if (!Api.token()) pintarAcceso();
else pintarPruebas();
