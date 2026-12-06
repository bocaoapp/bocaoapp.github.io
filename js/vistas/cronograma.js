// Cronograma secuencial de cocina. No asigna tiempos a tareas que carecen de ellos.
import { crearCronograma, transcurrido, relojCronograma, estadoInicial, avanzar } from '../cronograma.js';
import { esc, aviso, abrirHoja } from '../ui.js';
import { prepararSonido, pitar } from './cocina.js';

export function abrirCronograma(receta) {
  const tareas = crearCronograma(receta.pasos || []);
  if (!tareas.length) { aviso('Esta receta aún no tiene pasos.'); return; }
  const total = tareas.reduce((n, t) => n + (t.duracion || 0), 0);
  const completas = tareas.every(t => t.duracion !== null);
  const panel = abrirHoja(`<section class="cronograma"><h2>Cronograma</h2>
    <p class="suave">${esc(receta.nombre)} · ${relojCronograma(total)} de tiempos registrados${completas ? '' : ' + tareas sin duración'}</p>
    <p class="suave pequeno">Plan secuencial orientativo. No presupone tareas simultáneas. Los pasos sin tiempo se completan manualmente.</p>
    <div class="campo"><label for="cr-servir">Hora deseada de servir</label><input id="cr-servir" type="time"><p id="cr-inicio" class="suave pequeno"></p></div>
    <div class="cr-grafico" aria-label="Duraciones de los pasos">${tareas.map(t => `<div class="cr-fila"><span>Paso ${t.orden}</span><progress max="${Math.max(total,1)}" value="${t.duracion || 0}" aria-label="Duración del paso ${t.orden}"></progress><span>${t.duracion === null ? '—' : relojCronograma(t.duracion)}</span></div>`).join('')}</div>
    <ol class="cr-lista">${tareas.map(t => `<li><b>${esc(t.seccion || 'Paso ' + t.orden)}</b><p>${esc(t.texto)}</p></li>`).join('')}</ol>
    <p id="cr-actual" aria-live="polite"></p><p id="cr-reloj" class="reloj-grande"></p>
    <div class="fila-botones"><button class="boton" id="cr-pausa">Empezar</button><button class="boton boton-sec" id="cr-sig">Completar paso</button></div>
    <button class="boton boton-sec boton-ancho separado" id="cr-reset">Reiniciar</button>
    <p class="suave pequeno">Mantén esta pantalla abierta para recibir avisos. El sistema puede suspender el sonido en segundo plano.</p></section>`);
  let s = estadoInicial();
  const q = id => panel.querySelector('#' + id);
  const hora = q('cr-servir');
  hora.oninput = () => {
    if (!hora.value) { q('cr-inicio').textContent = ''; return; }
    const [h,m] = hora.value.split(':').map(Number);
    const min = h*60+m-Math.ceil(total/60);
    const normal = ((min%1440)+1440)%1440;
    q('cr-inicio').textContent = (completas ? 'Empezar a las ' : 'Empezar como muy tarde a las ') + String(Math.floor(normal/60)).padStart(2,'0') + ':' + String(normal%60).padStart(2,'0') + (min<0 ? ' (día anterior)' : '') + (completas ? '.' : '; reserva tiempo adicional para los pasos sin duración.');
  };
  const actualizar = () => {
    const t = tareas[s.indice], tiempo = transcurrido(s);
    q('cr-actual').textContent = t ? 'Paso ' + t.orden + ' de ' + tareas.length + ': ' + (t.seccion || t.texto) : '¡Cronograma terminado!';
    q('cr-reloj').textContent = t ? (t.duracion === null ? 'Sin tiempo fijado' : relojCronograma(t.duracion-tiempo)) : '0:00';
    q('cr-pausa').textContent = s.desde !== null ? 'Pausar' : s.acumulado ? 'Continuar' : 'Empezar';
    q('cr-pausa').disabled = !t || t.duracion === null || s.avisado;
    q('cr-sig').disabled = !t;
    panel.querySelectorAll('.cr-lista li').forEach((el,i) => { el.classList.toggle('cr-hecho', i<s.indice); if(i===s.indice) el.setAttribute('aria-current','step'); else el.removeAttribute('aria-current'); });
    if (t && t.duracion !== null && s.desde !== null && tiempo >= t.duracion && !s.avisado) {
      s.acumulado = t.duracion; s.desde = null; s.avisado = true; pitar(); aviso('Paso ' + t.orden + ': ¡tiempo!'); q('cr-pausa').disabled = true;
    }
  };
  q('cr-pausa').onclick = () => { prepararSonido(); if(s.desde !== null) { s.acumulado=transcurrido(s); s.desde=null; } else s.desde=Date.now(); actualizar(); };
  q('cr-sig').onclick = () => { s=avanzar(s,tareas.length); actualizar(); };
  q('cr-reset').onclick = () => { s=estadoInicial(); actualizar(); };
  const tic = setInterval(() => { if (!panel.isConnected) { clearInterval(tic); return; } actualizar(); }, 500);
  actualizar();
}
