// Gantt editable con plan personal y reloj de sesión.
import { ajustarBarra, agruparTareas, reordenarTarea, planInicial, tareasDelDia, finPlan, horaInicio, transcurrido, relojCronograma, estadoInicial, escalaGantt, partesDuracion, segundosDuracion, duracionLegible } from '../cronograma.js';
import { esc, aviso, confirmar, pedirTexto } from '../ui.js';
import { icono } from '../iconos.js';
import { Estado } from '../estado.js';
import { Api } from '../api.js';
import { sincronizarCronograma } from '../cronograma-sync.js';
import { prepararSonido, pitar } from './cocina.js';

const FILA_GANTT = 35;
const INICIO_FILAS = 25;

function camposDuracion(duracion, desactivado = false) {
  const { horas, minutos } = partesDuracion(duracion);
  return `<fieldset class="cr-duracion-campos" ${desactivado ? 'disabled' : ''}>
    <legend class="sr">Duración</legend>
    <label>Duración (h)<input data-cr="duracion" data-cr-horas type="number" min="0" step="1" value="${horas}"></label>
    <label>Duración (min)<input data-cr="duracion" data-cr-minutos type="number" min="0" max="59.999" step="any" value="${minutos}"></label>
  </fieldset>`;
}

function mostrarDuracion(campos, duracion) {
  const { horas, minutos } = partesDuracion(duracion);
  campos.querySelector('[data-cr-horas]').value = horas;
  campos.querySelector('[data-cr-minutos]').value = minutos;
}

function leerDuracion(campos) {
  const horas = campos.querySelector('[data-cr-horas]');
  const minutos = campos.querySelector('[data-cr-minutos]');
  if (!horas.validity.valid || !minutos.validity.valid) return undefined;
  return segundosDuracion(horas.value, minutos.value);
}

export function pintarCronograma(panel, receta, consultado = false){
  const u=Estado.usuario;
  if (!u && Api.token() && !consultado) {
    panel.textContent = 'Cargando cronograma…';
    const continuar = () => { if (panel.isConnected) pintarCronograma(panel, receta, true); };
    Estado.refrescar().then(continuar, continuar);
    return;
  }
  const clave=u&&u.id?'bocao_gantt_'+u.id+'_'+receta.id:null;
  const firma=JSON.stringify((receta.pasos||[]).map(p=>[p.id,p.texto,p.temporizador_seg]));
  const token = Api.token();
  const sync = clave && sincronizarCronograma(clave, receta.id, token, Api.llamar,
    () => !!token && Api.token() === token && Estado.usuario?.id === u.id);
  let visto, tareas, hora, firmaPlan;
  let s=estadoInicial(), avisados=new Set(), hechos=new Set(), edicion=false, seleccion=new Set();
  const cargarPlan = () => {
    visto = sync?.plan;
    tareas = visto ? JSON.parse(JSON.stringify(visto.tareas)) : planInicial(receta.pasos || []);
    hora = visto?.hora || '';
    firmaPlan = visto?.firma ?? firma;
  };
  cargarPlan();
  const guardar = () => {
    if (sync?.guardar({ firma: firmaPlan, tareas, hora }, visto)) visto = sync.plan;
    pintarEstadoSync();
  };
  const activo=()=>s.desde!==null||s.acumulado>0;
  let diaGantt = 'hoy';
  const min=n=>String(Math.round(n/6)/10);
  let zoom=1, elegida=null, historial=[], scrollX=0, gesto=null;
  const fotoPlan = () => JSON.stringify({ tareas, firmaPlan });
  const recordar=()=>{historial.push(fotoPlan());if(historial.length>30)historial.shift();};
  const qg=id=>panel.querySelector('#'+id);
  const conservarScroll=()=>{const el=qg('cr-scroll');if(el)scrollX=el.scrollLeft;};
  const cambiarDia = (dia, id = null) => {
    diaGantt = dia;
    elegida = id;
    scrollX = 0;
    dibujarGrafico();
    qg('cr-scroll').scrollLeft = 0;
  };
  const puedeRecibir = () => panel.isConnected && !activo() && !edicion && !gesto &&
    !panel.querySelector('input:focus, select:focus, textarea:focus');
  const actualizarSync = () => { if (panel.isConnected && !document.hidden) sync?.actualizar(); };
  const actualizarAgrupacion = () => {
    const elegidas = tareas.filter(t => seleccion.has(t.id));
    const grupo = qg('cr-agrupar');
    const mezcladas = elegidas.some(t => t.dia !== elegidas[0].dia);
    qg('cr-barra-agrupar').hidden = !elegidas.length;
    grupo.disabled = elegidas.length < 2 || mezcladas;
    qg('cr-seleccion-estado').textContent = elegidas.length === 1 ? '1 tarea seleccionada' : elegidas.length + ' tareas seleccionadas';
    qg('cr-seleccion-ayuda').textContent = mezcladas ? 'Las tareas deben ser del mismo día.'
      : elegidas.length === 1 ? 'Selecciona otra tarea del mismo día.' : '';
  };
  const pintarEstadoSync = () => {
    const estado = qg('cr-sync');
    if (!estado || !sync) return;
    const mensaje = sync.plan !== visto && sync.mensaje === 'Sincronizado'
      ? 'Hay una versión nueva. Se mostrará cuando termines de editar o reinicies el reloj.'
      : sync.mensaje;
    if (estado.textContent !== mensaje) estado.textContent = mensaje;
    qg('cr-recuperacion').hidden = !sync.recuperacion;
  };
  const dibujarGrafico=()=>{
    const svg=qg('cr-svg');if(!svg)return;
    const visibles = tareasDelDia(tareas, diaGantt), total = finPlan(tareas, diaGantt);
    const conReloj = diaGantt === 'hoy' && activo();
    qg('cr-vista-hoy').setAttribute('aria-pressed', diaGantt === 'hoy');
    qg('cr-vista-anterior').setAttribute('aria-pressed', diaGantt === 'anterior');
    qg('cr-vacio').hidden = !!visibles.length;
    qg('cr-vacio').textContent = diaGantt === 'hoy' ? 'No hay tareas para hoy.' : 'No hay tareas para el día anterior.';
    qg('cr-scroll').hidden = !visibles.length;
    qg('cr-detalle').hidden = !visibles.some(t => t.id === elegida);
    qg('cr-zoom').textContent = Math.round(zoom * 100) + '%';
    if (!visibles.length) return;
    const disponible = qg('cr-scroll').clientWidth;
    if (!disponible) return;
    const medidas = gesto?.medidas || escalaGantt(disponible, total, zoom);
    const { escala, x0, paso, max, ancho } = medidas;
    const alto = 37 + visibles.length * FILA_GANTT;
    svg.medidasGantt = medidas;
    svg.setAttribute('width',ancho);svg.setAttribute('height',alto);svg.setAttribute('viewBox','0 0 '+ancho+' '+alto);
    const tiempo=transcurrido(s);
    svg.innerHTML=Array.from({length:Math.floor(max/paso)+1},(_,i)=>{const m=i*paso,x=x0+m*60*escala;const etiqueta=m<60?m+'′':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'');return `<line x1="${x}" x2="${x}" y1="23" y2="${alto-4}" stroke="currentColor" opacity=".14"/><text x="${x}" y="15" font-size="10" text-anchor="middle" fill="currentColor">${etiqueta}</text>`;}).join('')+visibles.map((t,i)=>{
      const y=INICIO_FILAS+i*FILA_GANTT,x=x0+t.inicio*escala,w=Math.max(8,(t.duracion||0)*escala), color=i%3===1?'cr-b2':i%3===2?'cr-b3':'', etiqueta=min(t.inicio)+'–'+(t.duracion===null?'?':min(t.inicio+t.duracion))+'′', progreso=conReloj&&t.duracion!==null?Math.max(0,Math.min(t.duracion,tiempo-t.inicio))*escala:0;
      const fila = !activo() && visibles.length > 1
        ? `<g class="cr-reordenar" data-cr-bar="${esc(t.id)}" data-cr-fila-gantt>
             <title>Arrastra arriba o abajo para reordenar ${esc(t.nombre)}</title>
             <rect x="0" y="${y}" width="${x0}" height="30" fill="${gesto?.modo === 'orden' && gesto.id === t.id ? 'currentColor' : 'transparent'}" fill-opacity="0.12"/>
             <text x="4" y="${y+18}" fill="currentColor" font-size="12" pointer-events="none">⠿</text>
             <text x="18" y="${y+17}" fill="currentColor" font-size="10" pointer-events="none">${esc(t.nombre.slice(0,11))}</text>
           </g>`
        : `<text x="5" y="${y+17}" fill="currentColor" font-size="11">${esc(t.nombre.slice(0,14))}</text>`;
      return `${fila}<g data-cr-bar="${esc(t.id)}"><title>${esc(t.nombre)} · ${etiqueta} · ${t.duracion===null?'sin duración':duracionLegible(t.duracion)}</title><rect class="cr-barra cr-mover ${color}" data-cr-modo="mover" x="${x}" y="${y}" width="${w}" height="26" rx="5" stroke="${elegida===t.id?'currentColor':'none'}" stroke-width="1.5"/><rect data-cr-progreso="${esc(t.id)}" x="${x}" y="${y}" width="${progreso}" height="26" rx="5" fill="#000" opacity=".23" pointer-events="none"/><text x="${w>=65?x+w/2:x+w+4}" y="${y+17}" text-anchor="${w>=65?'middle':'start'}" fill="${w>=65?'#fff':'currentColor'}" font-size="10" pointer-events="none">${w>=65?etiqueta:t.duracion===null?'?':min(t.duracion)+'′'}</text>${t.duracion!==null&&w>=30?`<rect class="cr-tirador" data-cr-modo="inicio" x="${x}" y="${y}" width="10" height="26" fill="transparent"/><rect class="cr-tirador" data-cr-modo="fin" x="${x+w-10}" y="${y}" width="10" height="26" fill="transparent"/><path d="M${x+5} ${y+7}v12 M${x+w-5} ${y+7}v12" stroke="#fff" opacity=".8" pointer-events="none"/>`:''}</g>`;
    }).join('')+`<line id="cr-linea" x1="${x0+Math.min(tiempo,total)*escala}" x2="${x0+Math.min(tiempo,total)*escala}" y1="23" y2="${alto-4}" stroke="currentColor" stroke-width="2" visibility="${conReloj?'visible':'hidden'}" pointer-events="none"/>`;
    const t = visibles.find(t => t.id === elegida);
    const detalles = qg('cr-detalle');
    if(t && !detalles.contains(document.activeElement)) {
      qg('cr-nombre').textContent = t.nombre;
      qg('cr-inicio-rapido').value = min(t.inicio);
      mostrarDuracion(detalles, t.duracion);
    }
  };
  const vincularGrafico=()=>{
    const svg=qg('cr-svg'), sc=qg('cr-scroll');
    svg.addEventListener('pointerdown',e=>{
      if(activo()||e.button!==0||gesto||!svg.medidasGantt)return;
      const g=e.target.closest('[data-cr-bar]');if(!g)return;
      const t=tareas.find(t=>t.id===g.dataset.crBar);if(!t)return;
      const modo = g.hasAttribute('data-cr-fila-gantt') ? 'orden' : e.target.dataset.crModo || 'mover';
      e.preventDefault();
      elegida = t.id;
      gesto = { id: t.id, t: { ...t }, x: e.clientX, y: e.clientY, scroll: sc.scrollLeft,
        medidas: svg.medidasGantt, modo, pointer: e.pointerId, antes: fotoPlan(), cambio: false };
      if (modo === 'orden') {
        gesto.originales = tareas;
        gesto.indices = tareas.flatMap((t, i) => (t.dia === 'anterior' ? 'anterior' : 'hoy') === diaGantt ? [i] : []);
        gesto.origen = gesto.indices.indexOf(tareas.indexOf(t));
        gesto.destino = gesto.origen;
      }
      svg.setPointerCapture(e.pointerId);dibujarGrafico();
    });
    svg.addEventListener('pointermove',e=>{
      if(!gesto||e.pointerId!==gesto.pointer)return;
      if (gesto.modo === 'orden') {
        const fila = gesto.origen + Math.round((e.clientY - gesto.y) / FILA_GANTT);
        const destino = Math.max(0, Math.min(gesto.indices.length - 1, fila));
        if (destino === gesto.destino) return;
        gesto.destino = destino;
        tareas = reordenarTarea(gesto.originales, gesto.id, gesto.indices[destino]);
        gesto.cambio = tareas !== gesto.originales;
        dibujarGrafico();
        return;
      }
      const delta=Math.round((e.clientX-gesto.x+sc.scrollLeft-gesto.scroll)/(gesto.medidas.escala*60));
      if(delta===0&&!gesto.cambio)return;
      const t=ajustarBarra(gesto.t,gesto.modo,delta);
      tareas=tareas.map(x=>x.id===t.id?t:x);gesto.cambio=JSON.stringify(t)!==JSON.stringify(gesto.t);dibujarGrafico();
    });
    const terminar=(e,cancelar)=>{
      if(!gesto||e.pointerId!==gesto.pointer)return;
      const g=gesto;gesto=null;
      if(cancelar)tareas=JSON.parse(g.antes).tareas;
      else if(g.cambio){historial.push(g.antes);if(historial.length>30)historial.shift();guardar();}
      conservarScroll();dibujar();
    };
    svg.addEventListener('pointerup',e=>terminar(e,false));svg.addEventListener('pointercancel',e=>terminar(e,true));
    svg.addEventListener('lostpointercapture',e=>terminar(e,true));
    for(const [id,d] of [['cr-menos',-.25],['cr-mas',.25]])qg(id).onclick=()=>{zoom=Math.max(.5,Math.min(3,zoom+d));conservarScroll();dibujar();};
    qg('cr-zoom').onclick=()=>{zoom=1;scrollX=0;dibujar();};
    qg('cr-deshacer').onclick = () => {
      if (activo() || !historial.length) return;
      ({ tareas, firmaPlan } = JSON.parse(historial.pop()));
      const tarea = tareas.find(t => t.id === elegida);
      if (tarea?.dia && tarea.dia !== diaGantt) cambiarDia(tarea.dia, tarea.id);
      seleccion.clear();
      guardar();
      conservarScroll();
      dibujar();
    };
    qg('cr-vista-hoy').onclick = () => cambiarDia('hoy');
    qg('cr-vista-anterior').onclick = () => cambiarDia('anterior');
    qg('cr-detalle').onchange = e => {
      if (activo()) return;
      const t = tareas.find(t => t.id === elegida);
      if (!t) return;
      const campo = e.target.dataset.cr || 'inicio';
      const valor = campo === 'duracion' ? leerDuracion(qg('cr-detalle')) : e.target.valueAsNumber * 60;
      if (valor === undefined || (valor !== null && !Number.isFinite(valor))) {
        if (campo === 'duracion') mostrarDuracion(qg('cr-detalle'), t.duracion);
        else e.target.value = min(t.inicio);
        return;
      }
      recordar();
      t[campo] = campo === 'inicio' ? Math.round(Math.max(0, Math.min(86400, valor))) : valor;
      guardar();
      const tarjeta = panel.querySelector(`[data-cr-fila="${tareas.indexOf(t)}"]`);
      if (campo === 'duracion' && tarjeta) mostrarDuracion(tarjeta, t.duracion);
      if (campo === 'inicio') {
        e.target.value = min(t.inicio);
        if (tarjeta) tarjeta.querySelector('[data-cr="inicio"]').value = min(t.inicio);
      }
      actualizarResumen();
      dibujarGrafico();
      qg('cr-deshacer').disabled = false;
      actualizar();
    };
    dibujarGrafico();
    sc.scrollLeft=scrollX;
  };
  const actualizarResumen = () => {
    const hoy = tareas.filter(t => t.dia !== 'anterior');
    const anterior = tareas.filter(t => t.dia === 'anterior');
    const total = finPlan(tareas);
    const faltaDuracion = hoy.some(t => t.duracion === null);
    qg('cr-duracion').innerHTML = `Duración programada para hoy: <b>${duracionLegible(total)}</b>${faltaDuracion ? ' + tareas sin duración' : ''}. Estimación, revisa los tiempos.`;
    qg('cr-inicio').textContent = hora ? 'Inicio orientativo: ' + horaInicio(hora, total) +
      (faltaDuracion ? ' · añade margen para las tareas sin duración' : '') : '';
    qg('cr-dia-anterior').hidden = !anterior.length;
    qg('cr-dia-anterior').querySelector('ul').innerHTML = anterior.map(t => `<li>${esc(t.nombre)}: ${esc(t.texto)}</li>`).join('');
    qg('cr-lista').innerHTML = hoy.map(t => `<li data-cr-tarea="${esc(t.id)}"><label><input type="checkbox" ${hechos.has(t.id) ? 'checked' : ''}>
      <b>${esc(t.nombre)}</b> · ${min(t.inicio)}′–${t.duracion === null ? '?' : min(t.inicio + t.duracion) + '′'}</label><p>${esc(t.texto)}</p><small data-cr-status></small></li>`).join('');
  };
  const dibujar=()=>{
    if(!panel.isConnected)return;
    const sincronizacion = sync ? `<div class="cr-sincronizacion">
      <p class="suave pequeno" id="cr-sync" role="status"></p>
      <details class="cr-recuperacion" id="cr-recuperacion" hidden>
        <summary>Copia de recuperación disponible</summary>
        <p class="suave pequeno" id="cr-copia-ayuda">Contiene borradores de este navegador que entraron en conflicto con el plan guardado. Puedes descargar un archivo JSON para consultar los cambios y volver a introducirlos si los necesitas.</p>
        <button class="boton boton-sec" id="cr-copia" type="button" aria-describedby="cr-copia-ayuda">Descargar copia de recuperación</button>
      </details>
      ${firmaPlan !== firma ? '<p class="suave pequeno">La elaboración ha cambiado desde que se guardó este plan. Puedes revisarlo o restaurar el plan inicial.</p>' : ''}
    </div>` : '';
    const grafico=`<div class="cr-herramientas"><b>Gantt</b><div><button id="cr-menos" aria-label="Reducir zoom">−</button><button id="cr-zoom" type="button" aria-label="Ajustar el Gantt al ancho disponible"></button><button id="cr-mas" aria-label="Ampliar zoom">+</button><button id="cr-deshacer" ${activo()||!historial.length?'disabled':''}>Deshacer</button></div></div><div class="cr-vistas" role="group" aria-label="Día del Gantt"><button type="button" id="cr-vista-anterior">Día anterior</button><button type="button" id="cr-vista-hoy">Hoy</button></div><p class="suave pequeno" id="cr-vacio" hidden></p><div class="cr-scroll" id="cr-scroll"><svg id="cr-svg" class="cr-interactivo" role="group" aria-label="Cronograma interactivo"></svg></div><p class="suave pequeno">Desliza por el fondo para navegar. Arrastra el asa junto al nombre para reordenar la fila. Mueve la barra para cambiar su inicio o arrastra sus extremos para cambiar la duración.</p><div id="cr-detalle" class="cr-campos" hidden><label>Tarea<b id="cr-nombre"></b></label><label>Inicio (min)<input id="cr-inicio-rapido" type="number" min="0" max="1440" step="1" ${activo()?'disabled':''}></label>${camposDuracion(null, activo())}</div>`;
    const recuperacionAbierta = qg('cr-recuperacion')?.open;
    panel.innerHTML=`<section class="cronograma"><h2 class="subtitulo-receta">Plan de cocina</h2><p id="cr-duracion" class="suave"></p>
    <div class="campo"><label for="cr-servir">Hora de servir</label><input id="cr-servir" type="time" value="${esc(hora)}"><p id="cr-inicio" class="suave"></p></div>
    ${sincronizacion}
    ${grafico}
    <div class="fila-botones"><button class="boton boton-sec" id="cr-editar" ${activo()?'disabled':''}>${edicion?'Terminar edición':'Editar tareas'}</button><button class="boton boton-sec" id="cr-restaurar" ${activo()?'disabled':''}>Restaurar plan</button></div>
    ${edicion?`<section class="cr-tareas" aria-labelledby="cr-tareas-titulo">
      <h3 id="cr-tareas-titulo">Editar tareas del cronograma</h3>
      <div class="fila-botones">
        <button class="boton boton-sec" id="cr-anadir" type="button">Añadir tarea</button>
      </div>
      <p class="suave pequeno">Selecciona tareas del mismo día para agruparlas.</p>
      <div class="cr-barra-agrupar" id="cr-barra-agrupar" hidden>
        <div role="status">
          <strong id="cr-seleccion-estado"></strong>
          <p class="suave pequeno" id="cr-seleccion-ayuda"></p>
        </div>
        <button class="boton" id="cr-agrupar" type="button" aria-describedby="cr-seleccion-estado cr-seleccion-ayuda">Agrupar</button>
      </div>
      ${tareas.map((t,i)=>`<article class="cr-editor" data-cr-fila="${i}" aria-label="Tarea ${esc(t.nombre)}">
        <div class="cr-cabecera-tarea">
          <label class="cr-nombre-tarea">Nombre de la tarea
            <input data-cr="nombre" maxlength="80" value="${esc(t.nombre)}">
          </label>
          <button type="button" class="boton-icono cr-aviso-tarea" data-cr-aviso aria-label="Aviso sonoro" aria-pressed="${t.aviso}"
            title="${t.aviso ? 'Silenciar aviso sonoro' : 'Activar aviso sonoro'}">${icono(t.aviso ? 'campana' : 'campanaSilenciada')}</button>
        </div>
        ${t.texto ? `<p class="suave pequeno">${esc(t.texto)}</p>` : ''}
        <div class="cr-campos">
          <label>Inicio (min)<input data-cr="inicio" type="number" min="0" max="1440" step="0.5" value="${min(t.inicio)}"></label>
          ${camposDuracion(t.duracion)}
          <label>Día<select data-cr="dia"><option value="hoy" ${t.dia==='hoy'?'selected':''}>Hoy</option><option value="anterior" ${t.dia==='anterior'?'selected':''}>Día anterior</option></select></label>
        </div>
        <footer class="cr-acciones-tarea">
          <label class="cr-posicion-tarea">Posición
            <input data-cr="posicion" type="number" min="1" max="${tareas.length}" step="1" value="${i+1}">
          </label>
          <label class="cr-seleccion-tarea"><input data-cr-seleccion type="checkbox" ${seleccion.has(t.id)?'checked':''}> Seleccionar para agrupar</label>
          <button class="cr-eliminar-tarea" data-cr-eliminar type="button">Eliminar tarea</button>
        </footer>
      </article>`).join('')}
    </section>`:''}
    <section id="cr-dia-anterior" hidden><h3>Día anterior</h3><ul></ul></section>
    <p id="cr-reloj" class="reloj-grande"></p><p id="cr-estado" aria-live="polite"></p>
    <div class="fila-botones"><button id="cr-pausa" class="boton" ${edicion?'disabled':''}>Empezar</button><button id="cr-reset" class="boton boton-sec">Reiniciar reloj</button></div>
    <ol class="cr-lista" id="cr-lista"></ol>
    <p class="suave pequeno">Mantén esta pestaña abierta para recibir avisos.</p></section>`;
    const q=id=>panel.querySelector('#'+id);
    q('cr-servir').onchange=e=>{hora=e.target.value;guardar();actualizarResumen();actualizar();};
    actualizarResumen();
    if (sync) {
      q('cr-recuperacion').open = !!recuperacionAbierta;
      q('cr-copia').onclick = () => {
        const url = URL.createObjectURL(new Blob([sync.recuperacion], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Bocao-cronograma-recuperacion.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      pintarEstadoSync();
    }
    q('cr-editar').onclick=()=>{edicion=!edicion;seleccion.clear();dibujar();};
    q('cr-restaurar').onclick=async()=>{if(await confirmar({titulo:'¿Restaurar el plan inicial?',texto:'Se perderán los cambios que hayas hecho en el cronograma.',si:'Restaurar'})){recordar();tareas=planInicial(receta.pasos||[]);firmaPlan=firma;seleccion.clear();guardar();dibujar();}};
    if(edicion){
      actualizarAgrupacion();
      q('cr-agrupar').onclick = async () => {
        const primera = tareas.find(t => seleccion.has(t.id));
        if (!primera || q('cr-agrupar').disabled) return;
        const nombre = await pedirTexto({ titulo: 'Agrupar tareas', etiqueta: 'Nombre de la tarea agrupada', valor: primera.nombre, si: 'Agrupar' });
        if (nombre === null) return;
        try {
          const id = crypto.randomUUID();
          const agrupadas = agruparTareas(tareas, [...seleccion], nombre.slice(0, 80), id);
          recordar();
          tareas = agrupadas;
          seleccion.clear();
          guardar();
          conservarScroll();
          dibujar();
          const indice = tareas.findIndex(t => t.id === id);
          const tarjeta = panel.querySelector(`[data-cr-fila="${indice}"]`);
          tarjeta.querySelector('[data-cr="nombre"]').focus({ preventScroll: true });
          tarjeta.scrollIntoView({ block: 'center' });
        } catch (e) { aviso(e.message); }
      };
      q('cr-anadir').onclick = () => {
        recordar();
        elegida = crypto.randomUUID();
        tareas.unshift({id:elegida,nombre:'Nueva tarea',texto:'',inicio:0,duracion:null,dia:diaGantt,aviso:true,pasos_origen:[]});
        guardar();
        conservarScroll();
        dibujar();
        const nombre = panel.querySelector('[data-cr-fila="0"] [data-cr="nombre"]');
        nombre.focus();
        nombre.select();
      };
    }
    panel.querySelectorAll('[data-cr-fila]').forEach(el => {
      const t = tareas[Number(el.dataset.crFila)];
      const campana = el.querySelector('[data-cr-aviso]');
      campana.onclick = () => {
        recordar();
        t.aviso = !t.aviso;
        campana.setAttribute('aria-pressed', t.aviso);
        campana.title = t.aviso ? 'Silenciar aviso sonoro' : 'Activar aviso sonoro';
        campana.innerHTML = icono(t.aviso ? 'campana' : 'campanaSilenciada');
        guardar();
        q('cr-deshacer').disabled = false;
      };
      el.querySelector('[data-cr-seleccion]').onchange = e => {
        e.target.checked ? seleccion.add(t.id) : seleccion.delete(t.id);
        actualizarAgrupacion();
      };
      el.querySelector('[data-cr-eliminar]').onclick = async () => {
        if (!(await confirmar({ titulo: '¿Eliminar esta tarea?', texto: 'Solo del cronograma: la receta no cambia.', si: 'Eliminar' }))) return;
        recordar();
        tareas = tareas.filter(x => x.id !== t.id);
        seleccion.delete(t.id);
        guardar();
        dibujar();
      };
      el.onchange = e => {
        const { target } = e;
        const campo = target.dataset.cr;
        if (!campo) return;
        if (campo === 'posicion') {
          const destino = target.valueAsNumber - 1;
          const ordenadas = reordenarTarea(tareas, t.id, destino);
          if (ordenadas === tareas) {
            target.value = tareas.indexOf(t) + 1;
            return;
          }
          recordar();
          tareas = ordenadas;
          guardar();
          conservarScroll();
          dibujar();
          panel.querySelector(`[data-cr-fila="${destino}"] [data-cr="posicion"]`).focus();
          return;
        }
        const duracion = campo === 'duracion' ? leerDuracion(el) : undefined;
        if (campo === 'duracion' && duracion === undefined) {
          mostrarDuracion(el, t.duracion);
          return;
        }
        recordar();
        if (campo === 'duracion') {
          t.duracion = duracion;
        } else if (campo === 'inicio') {
          if (Number.isFinite(target.valueAsNumber)) t.inicio = Math.round(Math.max(0, Math.min(1440, target.valueAsNumber)) * 60);
          target.value = min(t.inicio);
        } else t[campo] = target.value;
        if (campo === 'nombre') el.setAttribute('aria-label', 'Tarea ' + t.nombre);
        guardar();
        actualizarAgrupacion();
        actualizarResumen();
        if (campo === 'dia') cambiarDia(t.dia, t.id);
        else dibujarGrafico();
        q('cr-deshacer').disabled = false;
        actualizar();
      };
    });
    q('cr-lista').onchange = e => {
      const { crTarea } = e.target.closest('[data-cr-tarea]').dataset;
      e.target.checked ? hechos.add(crTarea) : hechos.delete(crTarea);
    };
    q('cr-pausa').onclick=()=>{prepararSonido();if(s.desde!==null){s.acumulado=transcurrido(s);s.desde=null;}else s.desde=Date.now();dibujar();};
    q('cr-reset').onclick=()=>{s=estadoInicial();avisados.clear();hechos.clear();dibujar();};
    vincularGrafico();
    actualizar();
  };
  const actualizar=()=>{
    const q=id=>panel.querySelector('#'+id);if(!q('cr-reloj'))return;
    const tiempo=transcurrido(s), total=finPlan(tareas);
    q('cr-reloj').textContent=relojCronograma(tiempo)+' / '+relojCronograma(total);
    q('cr-pausa').textContent=s.desde!==null?'Pausar':s.acumulado?'Continuar':'Empezar';
    const svg=q('cr-svg');if(diaGantt === 'hoy' && svg?.medidasGantt){const { escala, x0 } = svg.medidasGantt, linea=q('cr-linea');if(linea){const x=x0+Math.min(tiempo,total)*escala;linea.setAttribute('x1',x);linea.setAttribute('x2',x);linea.setAttribute('visibility',activo()?'visible':'hidden');}svg.querySelectorAll('[data-cr-progreso]').forEach(el=>{const t=tareas.find(t=>t.id===el.dataset.crProgreso);if(t)el.setAttribute('width',activo()&&t.duracion!==null?Math.max(0,Math.min(t.duracion,tiempo-t.inicio))*escala:0);});}
    const activos=[], alertas=[];
    for(const t of tareas.filter(x=>x.dia!=='anterior')){
      const iniciado=tiempo>=t.inicio, final=t.duracion!==null&&tiempo>=t.inicio+t.duracion;
      if(activo()&&iniciado&&!final)activos.push(t.nombre);
      for(const [tipo,vence] of [['Inicio',t.inicio],['Fin',t.duracion===null?Infinity:t.inicio+t.duracion]]){
        const k=t.id+tipo;if(s.desde!==null&&tiempo>=vence&&!avisados.has(k)){avisados.add(k);if(t.aviso)alertas.push(tipo+': '+t.nombre);}
      }
      const el=[...panel.querySelectorAll('[data-cr-tarea]')].find(x=>x.dataset.crTarea===t.id);
      if(el){el.classList.toggle('cr-hecho',hechos.has(t.id));el.querySelector('[data-cr-status]').textContent=!activo()?'':final?'Tiempo cumplido':iniciado?'En curso':'Pendiente';}
    }
    q('cr-estado').textContent=activos.length?'En curso: '+activos.join(', '):activo()&&tiempo>=total?'Tiempos programados cumplidos':'';
    if(alertas.length){pitar();aviso(alertas.join(' · '));}
  };
  const aplicarRemoto = () => {
    cargarPlan();
    historial = [];
    seleccion.clear();
    hechos.clear();
    elegida = null;
    conservarScroll();
    dibujar();
  };
  dibujar();
  const observarAnchura = new ResizeObserver(() => {
    if (!gesto && panel.isConnected) dibujarGrafico();
  });
  observarAnchura.observe(panel);
  actualizarSync();
  window.addEventListener('focus', actualizarSync);
  window.addEventListener('online', actualizarSync);
  document.addEventListener('visibilitychange', actualizarSync);
  const sondeo = setInterval(actualizarSync, 30000);
  const tic = setInterval(() => {
    if (!panel.isConnected) {
      clearInterval(tic);
      clearInterval(sondeo);
      observarAnchura.disconnect();
      window.removeEventListener('focus', actualizarSync);
      window.removeEventListener('online', actualizarSync);
      document.removeEventListener('visibilitychange', actualizarSync);
      return;
    }
    if (sync?.plan !== visto && puedeRecibir()) aplicarRemoto();
    pintarEstadoSync();
    actualizar();
  }, 500);
}
