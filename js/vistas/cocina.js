// Modo cocina: un paso cada vez, en grande; ingredientes del paso; varios temporizadores a la vez; pantalla encendida;
// se retoma donde lo dejaste (aunque cierres la app) y, al terminar, «La he cocinado».
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, aviso, textoError, abrirHoja, cerrarHoja, minutos } from '../ui.js';
import { lineaIngrediente, ingredientesDelPaso, tiempoEnTexto, reloj } from '../receta-texto.js';
import { urlFoto } from '../fotos.js';

const CLAVE = (id) => 'bocao_cocina_' + id;

/** Estado guardado de una receta que se está cocinando (o null). */
export function cocinaGuardada(id) {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE(id)) || 'null');
    if (!s) return null;
    if (Date.now() - (s.tocado || 0) > 2 * 86400000) { localStorage.removeItem(CLAVE(id)); return null; } // más de 2 días: se empieza de nuevo
    return s;
  } catch (e) { return null; }
}
const guardar = (id, s) => { s.tocado = Date.now(); try { localStorage.setItem(CLAVE(id), JSON.stringify(s)); } catch (e) { /* sin espacio */ } };
const olvidar = (id) => { try { localStorage.removeItem(CLAVE(id)); } catch (e) { /* nada */ } };

/* ---------- Sonido y vibración del temporizador ---------- */
let audio = null;
export function prepararSonido() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
}
/* Sonidos de la alarma: se elige en el reloj de arriba (se recuerda en este móvil). Todos pasan por un compresor
   para que suenen fuertes sin distorsionar. */
const SONIDOS = { campana: 'Campana', marimba: 'Marimba', clasico: 'Pitido' };
const sonidoElegido = () => { try { return SONIDOS[localStorage.getItem('bocao_sonido')] ? localStorage.getItem('bocao_sonido') : 'campana'; } catch (e) { return 'campana'; } };

function salidaFuerte() {
  const comp = audio.createDynamicsCompressor();
  comp.threshold.value = -30; comp.knee.value = 0; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.15;
  const g = audio.createGain(); g.gain.value = 2.2;
  comp.connect(g).connect(audio.destination);
  return comp;
}
/** Una nota con caída natural: varios armónicos (forma, multiplicador de frecuencia, volumen relativo). */
function nota(destino, t, frec, dur, armonicos) {
  armonicos.forEach(([forma, mult, vol]) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = forma; o.frequency.value = frec * mult;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(destino); o.start(t); o.stop(t + dur + 0.02);
  });
}
export function pitar(tipo = sonidoElegido()) {
  if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400, 150, 400]);
  if (!audio) return;
  const t = audio.currentTime, d = salidaFuerte();
  if (tipo === 'clasico') {
    for (let k = 0; k < 8; k++) nota(d, t + k * 0.22, k % 2 ? 1568 : 2093, 0.2, [['square', 1, 1]]);
  } else if (tipo === 'marimba') {
    [523, 659, 784, 1047, 784, 1047].forEach((f, k) => nota(d, t + k * 0.16, f, 0.5, [['sine', 1, 1], ['sine', 4, 0.25], ['triangle', 1, 0.4]]));
  } else { // campana de cocina: «ding… ding… ding», cálida y larga
    [0, 0.7, 1.4].forEach((x) => nota(d, t + x, 880, 1.6, [['sine', 1, 1], ['sine', 2.76, 0.35], ['sine', 5.4, 0.15], ['triangle', 0.5, 0.3]]));
  }
}

/* ---------- Pantalla encendida ---------- */
let bloqueo = null;
async function mantenerEncendida() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible' && !bloqueo) { bloqueo = await navigator.wakeLock.request('screen'); bloqueo.addEventListener('release', () => { bloqueo = null; }); } }
  catch (e) { bloqueo = null; }
}
function soltarPantalla() { try { if (bloqueo) bloqueo.release(); } catch (e) { /* nada */ } bloqueo = null; }

export async function pintarCocina($app, params, vigente) {
  const id = params[0];
  let r = Estado.receta(id);
  const desdeCopia = !!r;
  if (!r) {
    $app.innerHTML = '<div class="contenido"><div class="esqueleto esqueleto-bajo"></div></div>';
    try { r = (await Api.llamar('recetas.ver', { id })).datos; Estado.guardarReceta(r); }
    catch (e) { if (vigente()) $app.innerHTML = `<div class="contenido"><div class="tarjeta"><p>${esc(textoError(e))}</p><a class="boton" href="#/receta/${encodeURIComponent(id)}">Volver</a></div></div>`; return; }
    if (!vigente()) return;
  }
  const base = r.raciones || null;
  const previo = cocinaGuardada(id);
  const s = previo || { paso: 0, raciones: Number(params[1]) || base, inicio: new Date().toISOString(), temporizadores: [], hechos: [] };
  if (previo && previo.paso > 0) aviso(`Sigues donde lo dejaste: ${previo.paso > r.pasos.length ? 'al final' : 'paso ' + previo.paso}`);
  const factor = () => (base && s.raciones ? s.raciones / base : 1);
  const total = r.pasos.length; // paso 0 = preparar ingredientes; 1..total = pasos; total+1 = terminado
  let pasosActualizados;
  guardar(id, s);
  mantenerEncendida();

  function mostrarFotoPaso() {
    const bloque = $app.querySelector('.cocina-foto');
    const paso = r.pasos[s.paso - 1];
    if (!bloque || !paso) return;
    const actual = pasosActualizados?.find(p => p.id === paso.id) || pasosActualizados?.[s.paso - 1];
    const coincide = actual && (actual.id === paso.id ||
      (actual.texto === paso.texto && actual.seccion === paso.seccion));
    const foto = coincide ? actual.foto_archivo_id : paso.foto_archivo_id;
    if ((bloque.dataset.archivo || '') === (foto || '')) return;
    bloque.dataset.archivo = foto || '';
    bloque.hidden = !foto;
    const img = bloque.querySelector('img');
    const estado = bloque.querySelector('p');
    img.hidden = true;
    img.removeAttribute('src');
    if (!foto) return;
    estado.hidden = false;
    estado.textContent = 'Cargando foto del paso…';
    const vigenteFoto = () => vigente() && bloque.isConnected && bloque.dataset.archivo === foto;
    urlFoto(foto, 'media').catch(() => urlFoto(foto, 'mini')).then(url => {
      if (!vigenteFoto()) return;
      img.src = url;
      img.hidden = false;
      estado.hidden = true;
    }).catch(() => {
      if (vigenteFoto()) estado.textContent = 'No se ha podido cargar la foto del paso.';
    });
  }

  const temporizadoresHtml = () => {
    const ahora = Date.now();
    return s.temporizadores.map((t, k) => {
      const resta = t.pausado ? t.resta : (t.fin - ahora) / 1000;
      const listo = resta <= 0;
      return `<button class="temporizador ${listo ? 'listo' : ''} ${t.pausado ? 'pausado' : ''}" data-tempo="${k}" aria-label="Temporizador ${esc(t.etiqueta)}">
        ${icono('temporizador')}<span><small>${esc(t.etiqueta)}</small><b>${listo ? '¡Listo!' : reloj(resta)}</b></span></button>`;
    }).join('');
  };

  const pasoHtml = () => {
    if (s.paso === 0) {
      const ings = r.ingredientes.map((i, k) => {
        const l = lineaIngrediente(i, factor());
        return `${i.grupo && (k === 0 || r.ingredientes[k - 1].grupo !== i.grupo) ? `<li class="ing-grupo">${esc(i.grupo)}</li>` : ''}
          <li><button class="ing ${s.hechos.includes(i.id) ? 'hecho' : ''}" data-ing="${esc(i.id)}"><div><b>${esc(l.cant ? l.cant + ' ' : '')}${esc(i.nombre)}</b>${l.extra ? `<small>${esc(l.extra)}</small>` : ''}</div><span class="marca">${icono('check')}</span></button></li>`;
      }).join('');
      return `<p class="cocina-etiqueta">Antes de empezar</p><h2 class="cocina-texto">Prepara los ingredientes</h2>
        ${base ? `<div class="raciones"><span>Raciones${s.raciones !== base ? ` <small>(original: ${base})</small>` : ''}</span><div class="contador"><button id="menos" aria-label="Menos raciones">−</button><b>${s.raciones}</b><button id="mas" aria-label="Más raciones">+</button></div></div>` : ''}
        <ul class="ingredientes">${ings || '<li class="suave">Sin ingredientes.</li>'}</ul>`;
    }
    if (s.paso > total) {
      return `<div class="cocina-fin"><span class="cocina-fin-ico">${icono('cocinar')}</span><h2 class="cocina-texto">¡Terminado!</h2>
        <p class="suave">${r.cocinada && r.cocinada.veces ? `La has cocinado ${r.cocinada.veces} ${r.cocinada.veces === 1 ? 'vez' : 'veces'} antes.` : 'Es la primera vez que la cocinas con Bocao.'}</p>
        <p><b>¿Qué tal ha salido?</b></p>
        <div class="estrellas" role="radiogroup" aria-label="Valoración">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${s.valoracion === n}" data-estrella="${n}" class="${s.valoracion >= n ? 'activa' : ''}" aria-label="${n} de 5">${icono('estrella')}</button>`).join('')}</div>
        <div class="campo"><label for="notas-cocina">Notas para la próxima vez (solo las ves tú)</label><textarea id="notas-cocina" rows="3" maxlength="2000" placeholder="Menos sal, 5 minutos más de horno…">${esc(s.notas || '')}</textarea></div>
        <button class="boton boton-ancho" id="b-cocinada">${icono('check')}La he cocinado</button>
        <button class="boton boton-sec boton-ancho" id="b-salir-sin">Salir sin guardar</button></div>`;
    }
    const p = r.pasos[s.paso - 1];
    const suyos = ingredientesDelPaso(p.texto, r.ingredientes);
    const seg = p.temporizador_seg || tiempoEnTexto(p.texto);
    return `${p.seccion ? `<p class="cocina-etiqueta">${esc(p.seccion)}</p>` : ''}
      <p class="cocina-texto">${esc(p.texto)}</p>
      <div class="cocina-foto" hidden><img alt="Foto del paso ${s.paso}" hidden><p class="suave pequeno" role="status"></p></div>
      ${p.temperatura_c ? `<div class="chips"><span class="chip">🌡️ ${p.temperatura_c} °C</span></div>` : ''}
      ${seg ? `<button class="boton boton-sec cocina-tempo" data-iniciar="${seg}">${icono('temporizador')}Temporizador de ${minutos(Math.round(seg / 60)) || seg + ' s'}${p.temporizador_seg ? '' : ' <small>(según el texto)</small>'}</button>` : ''}
      ${suyos.length ? `<div class="cocina-ings"><p class="cocina-etiqueta">En este paso</p><ul>${suyos.map((i) => { const l = lineaIngrediente(i, factor()); return `<li><b>${esc(l.cant)}</b> ${esc(i.nombre)}${l.extra ? ` <small>(${esc(l.extra)})</small>` : ''}</li>`; }).join('')}</ul></div>` : ''}
      ${p.consejo ? `<aside class="consejo">${icono('idea')}<div><b>Consejo</b><p>${esc(p.consejo)}</p></div></aside>` : ''}`;
  };

  const pintar = () => {
    if (!vigente()) return;
    const progreso = Math.min(1, s.paso / (total + 1));
    $app.innerHTML = `<section class="cocina">
      <header class="cocina-cab">
        <a class="boton-icono" href="#/receta/${encodeURIComponent(id)}" aria-label="Salir del modo cocina">${icono('cerrar')}</a>
        <div class="cocina-titulo"><b>${esc(r.nombre)}</b><small>${s.paso === 0 ? 'Ingredientes' : s.paso > total ? 'Terminado' : `Paso ${s.paso} de ${total}`}</small></div>
        <button class="boton-icono" id="b-mas-tempo" aria-label="Añadir temporizador">${icono('temporizador')}</button>
      </header>
      <div class="cocina-progreso"><span id="barra-progreso"></span></div>
      <div class="cocina-cuerpo" id="cuerpo">${pasoHtml()}</div>
      <div class="cocina-temporizadores" id="tempos">${temporizadoresHtml()}</div>
      ${s.paso <= total ? `<nav class="cocina-nav">
        <button class="boton boton-sec" id="b-ant" ${s.paso === 0 ? 'disabled' : ''}>${icono('anterior')}Anterior</button>
        <button class="boton" id="b-sig">${s.paso === 0 ? 'Empezar' : s.paso === total ? 'Terminar' : 'Siguiente'}${icono('siguiente')}</button>
      </nav>` : ''}
    </section>`;
    document.getElementById('barra-progreso').style.width = Math.round(progreso * 100) + '%'; // (estilos en línea prohibidos por la CSP)
    enlazar();
    mostrarFotoPaso();
  };

  const ir = (n) => { s.paso = Math.max(0, Math.min(total + 1, n)); guardar(id, s); pintar(); window.scrollTo(0, 0); };

  const anadirTemporizador = (seg, etiqueta) => {
    prepararSonido();
    s.temporizadores.push({ etiqueta, fin: Date.now() + seg * 1000, duracion: seg, avisado: false });
    guardar(id, s);
    document.getElementById('tempos').innerHTML = temporizadoresHtml(); enlazarTempos();
    aviso(`Temporizador: ${minutos(Math.round(seg / 60)) || seg + ' s'}`);
  };

  const enlazarTempos = () => {
    document.querySelectorAll('[data-tempo]').forEach((b) => {
      b.onclick = () => {
        prepararSonido();
        const k = +b.dataset.tempo, t = s.temporizadores[k];
        if (!t) return;
        const resta = t.pausado ? t.resta : (t.fin - Date.now()) / 1000;
        if (resta <= 0) { s.temporizadores.splice(k, 1); guardar(id, s); document.getElementById('tempos').innerHTML = temporizadoresHtml(); enlazarTempos(); return; }
        const panel = abrirHoja(`<h2>${esc(t.etiqueta)}</h2><p class="reloj-grande">${reloj(resta)}</p>
          <div class="fila-botones"><button class="boton boton-sec" data-acc="mas1">+1 min</button><button class="boton boton-sec" data-acc="mas5">+5 min</button>
          <button class="boton boton-sec" data-acc="pausa">${t.pausado ? 'Seguir' : 'Pausar'}</button></div>
          <button class="boton boton-sec boton-ancho separado" data-acc="quitar">${icono('papelera')}Quitar temporizador</button>`);
        panel.querySelectorAll('[data-acc]').forEach((x) => {
          x.onclick = () => {
            const a = x.dataset.acc;
            if (a === 'quitar') s.temporizadores.splice(k, 1);
            if (a === 'mas1' || a === 'mas5') { const extra = a === 'mas1' ? 60 : 300; if (t.pausado) t.resta += extra; else t.fin += extra * 1000; t.avisado = false; }
            if (a === 'pausa') { if (t.pausado) { t.fin = Date.now() + t.resta * 1000; t.pausado = false; } else { t.resta = (t.fin - Date.now()) / 1000; t.pausado = true; } }
            guardar(id, s); cerrarHoja(); document.getElementById('tempos').innerHTML = temporizadoresHtml(); enlazarTempos();
          };
        });
      };
    });
  };

  const enlazar = () => {
    const $c = document.getElementById('cuerpo');
    $c.onpointerdown = prepararSonido;
    const sig = document.getElementById('b-sig'), ant = document.getElementById('b-ant');
    if (sig) sig.onclick = () => { prepararSonido(); ir(s.paso + 1); };
    if (ant) ant.onclick = () => ir(s.paso - 1);
    const $m = document.getElementById('menos'), $p = document.getElementById('mas');
    if ($m) { $m.onclick = () => { if (s.raciones > 1) { s.raciones--; guardar(id, s); pintar(); } }; $p.onclick = () => { if (s.raciones < 99) { s.raciones++; guardar(id, s); pintar(); } }; }
    $c.querySelectorAll('[data-ing]').forEach((b) => {
      b.onclick = () => { const k = b.dataset.ing; s.hechos = s.hechos.includes(k) ? s.hechos.filter((x) => x !== k) : [...s.hechos, k]; guardar(id, s); b.classList.toggle('hecho'); };
    });
    $c.querySelectorAll('[data-iniciar]').forEach((b) => { b.onclick = () => anadirTemporizador(+b.dataset.iniciar, `Paso ${s.paso}`); });
    document.getElementById('b-mas-tempo').onclick = () => {
      prepararSonido();
      const panel = abrirHoja(`<h2>Nuevo temporizador</h2><div class="rejilla-tiempos">${[1, 3, 5, 10, 15, 20, 30, 45, 60].map((m) => `<button class="boton boton-sec" data-min="${m}">${minutos(m)}</button>`).join('')}</div>
        <div class="campo separado"><label for="min-libre">Otro tiempo (minutos)</label><div class="fila-botones"><input id="min-libre" type="number" inputmode="decimal" min="0.5" max="720" step="0.5"><button class="boton" id="b-min-libre">Iniciar</button></div></div>
        <p class="cocina-etiqueta separado">Sonido de la alarma</p>
        <div class="segmentado" role="radiogroup" aria-label="Sonido de la alarma">${Object.entries(SONIDOS).map(([k, n]) => `<button role="radio" aria-checked="${k === sonidoElegido()}" data-sonido="${k}">${n}</button>`).join('')}</div>
        <button class="boton boton-sec boton-ancho separado" id="b-probar-sonido">🔊 Probar el sonido</button>
        <p class="suave pequeno">Si suena bajo, sube el volumen con los botones del lateral mientras estás en Bocao. En el iPhone, quita también el modo silencio.</p>`);
      panel.querySelector('#b-probar-sonido').onclick = () => { prepararSonido(); pitar(); };
      panel.querySelectorAll('[data-sonido]').forEach((b) => {
        b.onclick = () => {
          try { localStorage.setItem('bocao_sonido', b.dataset.sonido); } catch (e) { /* nada */ }
          panel.querySelectorAll('[data-sonido]').forEach((x) => x.setAttribute('aria-checked', x === b));
          prepararSonido(); pitar(b.dataset.sonido);
        };
      });
      const etiqueta = s.paso > 0 && s.paso <= total ? `Paso ${s.paso}` : 'Temporizador';
      panel.querySelectorAll('[data-min]').forEach((b) => { b.onclick = () => { cerrarHoja(); anadirTemporizador(+b.dataset.min * 60, etiqueta); }; });
      panel.querySelector('#b-min-libre').onclick = () => { const m = parseFloat(String(panel.querySelector('#min-libre').value).replace(',', '.')); if (m > 0 && m <= 720) { cerrarHoja(); anadirTemporizador(Math.round(m * 60), etiqueta); } };
    };
    $c.querySelectorAll('[data-estrella]').forEach((b) => { b.onclick = () => { s.valoracion = +b.dataset.estrella; s.notas = (document.getElementById('notas-cocina') || {}).value || ''; guardar(id, s); pintar(); }; });
    const notas = document.getElementById('notas-cocina');
    if (notas) notas.oninput = () => { s.notas = notas.value; guardar(id, s); };
    const fin = document.getElementById('b-cocinada');
    if (fin) fin.onclick = async () => {
      fin.disabled = true; fin.textContent = 'Guardando…';
      try {
        const res = await Api.llamar('cocina.terminar', { receta_id: id, valoracion: s.valoracion || null, notas: s.notas || '', raciones: s.raciones, inicio: s.inicio });
        r.cocinada = res.datos; Estado.guardarReceta(r);
        olvidar(id); aviso('¡Apuntado! La has cocinado ' + (res.datos.veces === 1 ? '1 vez' : res.datos.veces + ' veces'));
        location.hash = '#/receta/' + encodeURIComponent(id);
      } catch (e) { fin.disabled = false; fin.innerHTML = `${icono('check')}La he cocinado`; aviso(textoError(e), 'error'); }
    };
    const salir = document.getElementById('b-salir-sin');
    if (salir) salir.onclick = () => { olvidar(id); location.hash = '#/receta/' + encodeURIComponent(id); };
    enlazarTempos();
    // Deslizar para cambiar de paso
    let x0 = null;
    $c.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
    $c.ontouchend = (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70 && s.paso <= total) ir(s.paso + (dx < 0 ? 1 : -1)); };
  };

  // Reloj de los temporizadores
  const tic = setInterval(() => {
    if (!vigente()) { clearInterval(tic); return; }
    let cambio = false;
    s.temporizadores.forEach((t) => { if (!t.pausado && !t.avisado && t.fin <= Date.now()) { t.avisado = true; cambio = true; pitar(); aviso(`⏰ ${t.etiqueta}: ¡tiempo!`); } });
    if (cambio) guardar(id, s);
    // Se actualiza el texto sin rehacer los botones, para que un toque no se pierda en mitad de la actualización
    const $t = document.getElementById('tempos');
    if ($t && $t.children.length === s.temporizadores.length) {
      s.temporizadores.forEach((t, k) => {
        const el = $t.children[k], resta = t.pausado ? t.resta : (t.fin - Date.now()) / 1000;
        el.classList.toggle('listo', resta <= 0); el.classList.toggle('pausado', !!t.pausado);
        el.querySelector('b').textContent = resta <= 0 ? '¡Listo!' : reloj(resta);
      });
    } else if ($t) { $t.innerHTML = temporizadoresHtml(); enlazarTempos(); }
    // Mientras haya alguno sonando, repetir el aviso cada 6 s (hasta que se toque)
    if (s.temporizadores.some((t) => !t.pausado && t.fin <= Date.now() && Math.floor((Date.now() - t.fin) / 1000) % 6 === 0 && Date.now() - t.fin > 1500)) pitar();
  }, 1000);
  const teclas = (e) => { if (!vigente()) return; if (e.target.closest('input, textarea')) return; if (e.key === 'ArrowRight') ir(s.paso + 1); if (e.key === 'ArrowLeft') ir(s.paso - 1); };
  const alVolver = () => { if (document.visibilityState === 'visible' && vigente()) mantenerEncendida(); };
  document.addEventListener('keydown', teclas);
  document.addEventListener('visibilitychange', alVolver);
  const alSalir = () => {
    if (vigente()) return;
    soltarPantalla(); clearInterval(tic);
    document.removeEventListener('keydown', teclas); document.removeEventListener('visibilitychange', alVolver); window.removeEventListener('hashchange', alCambio);
  };
  const alCambio = () => setTimeout(alSalir, 0);
  window.addEventListener('hashchange', alCambio);
  pintar();
  if (desdeCopia) {
    Api.llamar('recetas.ver', { id }).then(({ datos }) => {
      if (!vigente()) return;
      pasosActualizados = datos.pasos;
      Estado.guardarReceta(datos);
      mostrarFotoPaso();
    }).catch(() => {}); // La sesión puede continuar con la copia local.
  }
}
