// Gantt editable. Ajustes personales locales, nunca modifica la receta del servidor.
import { agruparTareas, planInicial, finPlan, horaInicio, transcurrido, relojCronograma, estadoInicial } from '../cronograma.js';
import { esc, aviso } from '../ui.js';
import { Estado } from '../estado.js';
import { prepararSonido, pitar } from './cocina.js';
export function pintarCronograma(panel, receta){
  const u=Estado.usuario;
  const clave=u&&u.id?'bocao_gantt_'+u.id+'_'+receta.id:null;
  const firma=JSON.stringify((receta.pasos||[]).map(p=>[p.id,p.texto,p.temporizador_seg]));
  let tareas=planInicial(receta.pasos||[]), hora='', s=estadoInicial(), avisados=new Set(), hechos=new Set(), edicion=false, seleccion=new Set();
  try {const v=clave&&JSON.parse(localStorage.getItem(clave)||'null'); if(v&&v.firma===firma&&Array.isArray(v.tareas)){tareas=v.tareas;hora=v.hora||'';}} catch(e){}
  const guardar=()=>{try{if(clave)localStorage.setItem(clave,JSON.stringify({firma,tareas,hora}));}catch(e){aviso('No se pudieron guardar los ajustes.');}};
  const activo=()=>s.desde!==null||s.acumulado>0;
  const min=n=>String(Math.round(n/6)/10);
  const dibujar=()=>{
    if(!panel.isConnected)return;
    const total=finPlan(tareas), ancho=340, x0=105, escala=(ancho-x0-8)/Math.max(total,60);
    const hoy=tareas.filter(t=>t.dia!=='anterior'), anterior=tareas.filter(t=>t.dia==='anterior'), alto=44+hoy.length*34;
    const grafico=`<svg class="cr-gantt" viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="Gantt: inicio y fin de las tareas">${Array.from({length:5},(_,i)=>{const seg=total*i/4,x=x0+seg*escala;return `<line x1="${x}" x2="${x}" y1="24" y2="${alto-5}" stroke="currentColor" opacity=".14"/><text x="${x}" y="14" font-size="9" text-anchor="middle" fill="currentColor">${min(seg)}′</text>`;}).join('')}${hoy.map((t,i)=>{const y=27+i*34;return `<text x="0" y="${y+15}" font-size="10" fill="currentColor">${esc(t.nombre.slice(0,17))}</text><rect x="${x0+t.inicio*escala}" y="${y}" width="${Math.max(3,(t.duracion||0)*escala)}" height="20" rx="4" class="cr-barra ${i%3===1?'cr-b2':i%3===2?'cr-b3':''}"/>`;}).join('')}</svg>`;
    panel.innerHTML=`<section class="cronograma"><h2 class="subtitulo-receta">Plan de cocina</h2><p class="suave">Duración programada: <b>${relojCronograma(total)} min</b>${hoy.some(t=>t.duracion===null)?' + tareas sin duración':''}. Estimación, revisa los tiempos.</p>
    <div class="campo"><label for="cr-servir">Hora de servir</label><input id="cr-servir" type="time" value="${esc(hora)}"><p id="cr-inicio" class="suave"></p></div>
    ${grafico}
    <div class="fila-botones"><button class="boton boton-sec" id="cr-editar" ${activo()?'disabled':''}>${edicion?'Terminar edición':'Editar tareas'}</button><button class="boton boton-sec" id="cr-restaurar" ${activo()?'disabled':''}>Restaurar plan</button></div>
    ${edicion?`<p class="suave pequeno">Inicio y duración en minutos. Los intervalos pueden solaparse. Selecciona varias tareas del mismo día para agruparlas. Eliminar aquí no modifica Elaboración.</p><div class="fila-botones"><button class="boton boton-sec" id="cr-agrupar">Agrupar selección</button><button class="boton boton-sec" id="cr-anadir">Añadir tarea</button></div>${tareas.map((t,i)=>`<div class="cr-editor" data-cr-fila="${i}"><div class="fila-botones"><label><input data-cr-seleccion type="checkbox" ${seleccion.has(t.id)?'checked':''}> Seleccionar</label><button class="boton boton-sec" data-cr-eliminar type="button">Eliminar tarea</button></div><label>Nombre<input data-cr="nombre" maxlength="80" value="${esc(t.nombre)}"></label><p class="suave pequeno">${esc(t.texto)}</p><div class="cr-campos"><label>Inicio<input data-cr="inicio" type="number" min="0" max="1440" step="0.5" value="${min(t.inicio)}"></label><label>Duración<input data-cr="duracion" type="number" min="0" max="1440" step="0.5" value="${t.duracion===null?'':min(t.duracion)}"></label><label>Día<select data-cr="dia"><option value="hoy" ${t.dia==='hoy'?'selected':''}>Hoy</option><option value="anterior" ${t.dia==='anterior'?'selected':''}>Anterior</option></select></label></div><label><input data-cr="aviso" type="checkbox" ${t.aviso?'checked':''}> Aviso sonoro</label></div>`).join('')}`:''}
    ${anterior.length?`<h3>Día anterior</h3><ul>${anterior.map(t=>`<li>${esc(t.nombre)}: ${esc(t.texto)}</li>`).join('')}</ul>`:''}
    <p id="cr-reloj" class="reloj-grande"></p><p id="cr-estado" aria-live="polite"></p>
    <div class="fila-botones"><button id="cr-pausa" class="boton" ${edicion?'disabled':''}>Empezar</button><button id="cr-reset" class="boton boton-sec">Reiniciar reloj</button></div>
    <ol class="cr-lista">${hoy.map(t=>`<li data-cr-tarea="${esc(t.id)}"><label><input type="checkbox" ${hechos.has(t.id)?'checked':''}> <b>${esc(t.nombre)}</b> · ${min(t.inicio)}′–${t.duracion===null?'?':min(t.inicio+t.duracion)+'′'}</label><p>${esc(t.texto)}</p><small data-cr-status></small></li>`).join('')}</ol>
    <p class="suave pequeno">Ajustes en este dispositivo. Mantén esta pestaña abierta para recibir avisos.</p></section>`;
    const q=id=>panel.querySelector('#'+id);
    const actualHora=()=>{q('cr-inicio').textContent=hora?'Inicio orientativo: '+horaInicio(hora,total)+(hoy.some(t=>t.duracion===null)?' · añade margen para las tareas sin duración':''):'';};
    q('cr-servir').onchange=e=>{hora=e.target.value;guardar();actualHora();};actualHora();
    q('cr-editar').onclick=()=>{edicion=!edicion;seleccion.clear();dibujar();};
    q('cr-restaurar').onclick=()=>{if(confirm('¿Restaurar el plan inicial?')){tareas=planInicial(receta.pasos||[]);seleccion.clear();guardar();dibujar();}};
    if(edicion){
      q('cr-agrupar').onclick=()=>{try{const elegidas=tareas.filter(t=>seleccion.has(t.id));if(elegidas.length<2||elegidas.some(t=>t.dia!==elegidas[0].dia)){aviso('Selecciona al menos dos tareas del mismo día.');return;}const nombre=prompt('Nombre de la tarea agrupada',elegidas[0].nombre);if(nombre===null)return;tareas=agruparTareas(tareas,[...seleccion],nombre.slice(0,80),crypto.randomUUID());seleccion.clear();guardar();dibujar();}catch(e){aviso(e.message);}};
      q('cr-anadir').onclick=()=>{tareas.push({id:crypto.randomUUID(),nombre:'Nueva tarea',texto:'',inicio:0,duracion:null,dia:'hoy',aviso:true,pasos_origen:[]});guardar();dibujar();};
    }
    panel.querySelectorAll('[data-cr-fila]').forEach(el=>{const t=tareas[Number(el.dataset.crFila)];el.querySelector('[data-cr-seleccion]').onchange=e=>{e.target.checked?seleccion.add(t.id):seleccion.delete(t.id);};el.querySelector('[data-cr-eliminar]').onclick=()=>{if(confirm('¿Eliminar esta tarea solo del cronograma?')){tareas=tareas.filter(x=>x.id!==t.id);seleccion.delete(t.id);guardar();dibujar();}};el.onchange=e=>{const campo=e.target.dataset.cr;if(!campo)return;const t=tareas[Number(el.dataset.crFila)],v=e.target.value;if(campo==='inicio'||campo==='duracion'){if(v===''&&campo==='duracion')t.duracion=null;else if(v!==''&&Number.isFinite(Number(v)))t[campo]=Math.round(Math.max(0,Math.min(1440,Number(v)))*60);}else if(campo==='aviso')t.aviso=e.target.checked;else t[campo]=v;guardar();dibujar();};});
    panel.querySelectorAll('[data-cr-tarea]').forEach(el=>{el.querySelector('input').onchange=e=>{e.target.checked?hechos.add(el.dataset.crTarea):hechos.delete(el.dataset.crTarea);};});
    q('cr-pausa').onclick=()=>{prepararSonido();if(s.desde!==null){s.acumulado=transcurrido(s);s.desde=null;}else s.desde=Date.now();dibujar();};
    q('cr-reset').onclick=()=>{s=estadoInicial();avisados.clear();hechos.clear();dibujar();};
    actualizar();
  };
  const actualizar=()=>{
    const q=id=>panel.querySelector('#'+id);if(!q('cr-reloj'))return;
    const tiempo=transcurrido(s), total=finPlan(tareas);
    q('cr-reloj').textContent=relojCronograma(tiempo)+' / '+relojCronograma(total);
    q('cr-pausa').textContent=s.desde!==null?'Pausar':s.acumulado?'Continuar':'Empezar';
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
  dibujar();const tic=setInterval(()=>{if(!panel.isConnected){clearInterval(tic);return;}actualizar();},500);
}
