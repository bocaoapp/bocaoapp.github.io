// Gantt editable. Ajustes personales locales, nunca modifica la receta del servidor.
import { ajustarBarra, agruparTareas, planInicial, finPlan, horaInicio, transcurrido, relojCronograma, estadoInicial } from '../cronograma.js';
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
  let zoom=1, elegida=null, historial=[], scrollX=0;
  const recordar=()=>{historial.push(JSON.stringify(tareas));if(historial.length>30)historial.shift();};
  const qg=id=>panel.querySelector('#'+id);
  const conservarScroll=()=>{const el=qg('cr-scroll');if(el)scrollX=el.scrollLeft;};
  const dibujarGrafico=()=>{
    const svg=qg('cr-svg');if(!svg)return;
    const hoy=tareas.filter(t=>t.dia!=='anterior'), total=finPlan(tareas);
    const escala=4.5*zoom/60, x0=96, paso=zoom>=2?5:zoom>=0.9?10:15;
    const max=Math.max(paso,Math.ceil(total/60/paso)*paso), ancho=x0+max*60*escala+20, alto=29+hoy.length*35+8;
    svg.setAttribute('width',ancho);svg.setAttribute('height',alto);svg.setAttribute('viewBox','0 0 '+ancho+' '+alto);
    const tiempo=transcurrido(s);
    svg.innerHTML=Array.from({length:Math.floor(max/paso)+1},(_,i)=>{const m=i*paso,x=x0+m*60*escala;return `<line x1="${x}" x2="${x}" y1="23" y2="${alto-4}" stroke="currentColor" opacity=".14"/><text x="${x}" y="15" font-size="10" text-anchor="middle" fill="currentColor">${m}′</text>`;}).join('')+hoy.map((t,i)=>{
      const y=25+i*35,x=x0+t.inicio*escala,w=Math.max(8,(t.duracion||0)*escala), color=i%3===1?'cr-b2':i%3===2?'cr-b3':'', etiqueta=min(t.inicio)+'–'+(t.duracion===null?'?':min(t.inicio+t.duracion))+'′', progreso=activo()&&t.duracion!==null?Math.max(0,Math.min(t.duracion,tiempo-t.inicio))*escala:0;
      return `<text x="5" y="${y+17}" fill="currentColor" font-size="11">${esc(t.nombre.slice(0,14))}</text><g data-cr-bar="${esc(t.id)}"><title>${esc(t.nombre)} · ${etiqueta} · ${t.duracion===null?'sin duración':min(t.duracion)+' min'}</title><rect class="cr-barra cr-mover ${color}" data-cr-modo="mover" x="${x}" y="${y}" width="${w}" height="26" rx="5" stroke="${elegida===t.id?'currentColor':'none'}" stroke-width="1.5"/><rect data-cr-progreso="${esc(t.id)}" x="${x}" y="${y}" width="${progreso}" height="26" rx="5" fill="#000" opacity=".23" pointer-events="none"/><text x="${w>=65?x+w/2:x+w+4}" y="${y+17}" text-anchor="${w>=65?'middle':'start'}" fill="${w>=65?'#fff':'currentColor'}" font-size="10" pointer-events="none">${w>=65?etiqueta:t.duracion===null?'?':min(t.duracion)+'′'}</text>${t.duracion!==null&&w>=30?`<rect class="cr-tirador" data-cr-modo="inicio" x="${x}" y="${y}" width="10" height="26" fill="transparent"/><rect class="cr-tirador" data-cr-modo="fin" x="${x+w-10}" y="${y}" width="10" height="26" fill="transparent"/><path d="M${x+5} ${y+7}v12 M${x+w-5} ${y+7}v12" stroke="#fff" opacity=".8" pointer-events="none"/>`:''}</g>`;
    }).join('')+`<line id="cr-linea" x1="${x0+Math.min(tiempo,total)*escala}" x2="${x0+Math.min(tiempo,total)*escala}" y1="23" y2="${alto-4}" stroke="currentColor" stroke-width="2" visibility="${activo()?'visible':'hidden'}" pointer-events="none"/>`;
    svg.dataset.escala=escala;
    const t=tareas.find(t=>t.id===elegida&&t.dia!=='anterior');
    const detalles=qg('cr-detalle');if(detalles){detalles.hidden=!t;if(t){qg('cr-nombre').textContent=t.nombre;qg('cr-inicio-rapido').value=min(t.inicio);qg('cr-duracion-rapida').value=t.duracion===null?'':min(t.duracion);}}
    qg('cr-zoom').textContent=Math.round(zoom*100)+'%';
  };
  const vincularGrafico=()=>{
    const svg=qg('cr-svg'), sc=qg('cr-scroll');let gesto=null;
    sc.scrollLeft=scrollX;
    svg.addEventListener('pointerdown',e=>{
      if(activo()||e.button!==0||gesto)return;
      const g=e.target.closest('[data-cr-bar]');if(!g)return;
      const t=tareas.find(t=>t.id===g.dataset.crBar);if(!t)return;
      e.preventDefault();elegida=t.id;gesto={id:t.id,t:{...t},x:e.clientX,scroll:sc.scrollLeft,escala:Number(svg.dataset.escala),modo:e.target.dataset.crModo||'mover',pointer:e.pointerId,antes:JSON.stringify(tareas),cambio:false};
      svg.setPointerCapture(e.pointerId);dibujarGrafico();
    });
    svg.addEventListener('pointermove',e=>{
      if(!gesto||e.pointerId!==gesto.pointer)return;
      const delta=Math.round((e.clientX-gesto.x+sc.scrollLeft-gesto.scroll)/(gesto.escala*60));
      if(delta===0&&!gesto.cambio)return;
      const t=ajustarBarra(gesto.t,gesto.modo,delta);
      tareas=tareas.map(x=>x.id===t.id?t:x);gesto.cambio=JSON.stringify(t)!==JSON.stringify(gesto.t);dibujarGrafico();
    });
    const terminar=(e,cancelar)=>{
      if(!gesto||e.pointerId!==gesto.pointer)return;
      const g=gesto;gesto=null;
      if(cancelar)tareas=JSON.parse(g.antes);
      else if(g.cambio){historial.push(g.antes);if(historial.length>30)historial.shift();guardar();}
      conservarScroll();dibujar();
    };
    svg.addEventListener('pointerup',e=>terminar(e,false));svg.addEventListener('pointercancel',e=>terminar(e,true));
    for(const [id,d] of [['cr-menos',-.25],['cr-mas',.25]])qg(id).onclick=()=>{zoom=Math.max(.5,Math.min(3,zoom+d));conservarScroll();dibujar();};
    qg('cr-deshacer').onclick=()=>{if(activo()||!historial.length)return;tareas=JSON.parse(historial.pop());seleccion.clear();guardar();conservarScroll();dibujar();};
    for(const [id,campo] of [['cr-inicio-rapido','inicio'],['cr-duracion-rapida','duracion']])qg(id).onchange=e=>{
      if(activo())return;const t=tareas.find(t=>t.id===elegida);if(!t)return;
      const v=e.target.value;if(v===''&&campo!=='duracion')return;if(v!==''&&!Number.isFinite(Number(v)))return;
      recordar();t[campo]=v===''?null:Math.round(Math.max(0,Math.min(1440,Number(v)))*60);guardar();conservarScroll();dibujar();
    };
    dibujarGrafico();
  };
  const dibujar=()=>{
    if(!panel.isConnected)return;
    const total=finPlan(tareas), ancho=340, x0=105, escala=(ancho-x0-8)/Math.max(total,60);
    const hoy=tareas.filter(t=>t.dia!=='anterior'), anterior=tareas.filter(t=>t.dia==='anterior'), alto=44+hoy.length*34;
    const grafico=`<div class="cr-herramientas"><b>Gantt</b><div><button id="cr-menos" aria-label="Reducir zoom">−</button><span id="cr-zoom"></span><button id="cr-mas" aria-label="Ampliar zoom">+</button><button id="cr-deshacer" ${activo()||!historial.length?'disabled':''}>Deshacer</button></div></div><div class="cr-scroll" id="cr-scroll"><svg id="cr-svg" class="cr-interactivo" role="group" aria-label="Cronograma interactivo"></svg></div><p class="suave pequeno">Desliza por el fondo para navegar. Arrastra una barra para moverla o sus extremos para cambiar la duración. Toca una barra para ajustar los minutos.</p><div id="cr-detalle" class="cr-campos" hidden><label>Tarea<b id="cr-nombre"></b></label><label>Inicio (min)<input id="cr-inicio-rapido" type="number" min="0" max="1440" step="1" ${activo()?'disabled':''}></label><label>Duración (min)<input id="cr-duracion-rapida" type="number" min="0" max="1440" step="1" ${activo()?'disabled':''}></label></div>`;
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
    q('cr-restaurar').onclick=()=>{if(confirm('¿Restaurar el plan inicial?')){recordar();tareas=planInicial(receta.pasos||[]);seleccion.clear();guardar();dibujar();}};
    if(edicion){
      q('cr-agrupar').onclick=()=>{try{const elegidas=tareas.filter(t=>seleccion.has(t.id));if(elegidas.length<2||elegidas.some(t=>t.dia!==elegidas[0].dia)){aviso('Selecciona al menos dos tareas del mismo día.');return;}const nombre=prompt('Nombre de la tarea agrupada',elegidas[0].nombre);if(nombre===null)return;recordar();tareas=agruparTareas(tareas,[...seleccion],nombre.slice(0,80),crypto.randomUUID());seleccion.clear();guardar();dibujar();}catch(e){aviso(e.message);}};
      q('cr-anadir').onclick=()=>{recordar();tareas.push({id:crypto.randomUUID(),nombre:'Nueva tarea',texto:'',inicio:0,duracion:null,dia:'hoy',aviso:true,pasos_origen:[]});guardar();dibujar();};
    }
    panel.querySelectorAll('[data-cr-fila]').forEach(el=>{const t=tareas[Number(el.dataset.crFila)];el.querySelector('[data-cr-seleccion]').onchange=e=>{e.target.checked?seleccion.add(t.id):seleccion.delete(t.id);};el.querySelector('[data-cr-eliminar]').onclick=()=>{if(confirm('¿Eliminar esta tarea solo del cronograma?')){recordar();tareas=tareas.filter(x=>x.id!==t.id);seleccion.delete(t.id);guardar();dibujar();}};el.onchange=e=>{const campo=e.target.dataset.cr;if(!campo)return;recordar();const t=tareas[Number(el.dataset.crFila)],v=e.target.value;if(campo==='inicio'||campo==='duracion'){if(v===''&&campo==='duracion')t.duracion=null;else if(v!==''&&Number.isFinite(Number(v)))t[campo]=Math.round(Math.max(0,Math.min(1440,Number(v)))*60);}else if(campo==='aviso')t.aviso=e.target.checked;else t[campo]=v;guardar();dibujar();};});
    panel.querySelectorAll('[data-cr-tarea]').forEach(el=>{el.querySelector('input').onchange=e=>{e.target.checked?hechos.add(el.dataset.crTarea):hechos.delete(el.dataset.crTarea);};});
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
    const svg=q('cr-svg');if(svg){const escala=Number(svg.dataset.escala),linea=q('cr-linea');if(linea){const x=96+Math.min(tiempo,total)*escala;linea.setAttribute('x1',x);linea.setAttribute('x2',x);linea.setAttribute('visibility',activo()?'visible':'hidden');}svg.querySelectorAll('[data-cr-progreso]').forEach(el=>{const t=tareas.find(t=>t.id===el.dataset.crProgreso);if(t)el.setAttribute('width',activo()&&t.duracion!==null?Math.max(0,Math.min(t.duracion,tiempo-t.inicio))*escala:0);});}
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
