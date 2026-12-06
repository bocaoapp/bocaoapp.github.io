// Cronograma · funciones puras. Las duraciones son segundos; un paso sin duración es una espera manual.
export function crearCronograma(pasos = []) {
  let inicio = 0;
  return pasos.map((p, i) => {
    const n = Number(p.temporizador_seg);
    const duracion = Number.isFinite(n) && n > 0 ? Math.round(n) : null;
    const tarea = { id: String(p.id || i + 1), orden: i + 1, texto: String(p.texto || ''), seccion: String(p.seccion || ''), inicio, duracion };
    inicio += duracion || 0;
    return tarea;
  });
}
export function transcurrido(s, ahora = Date.now()) {
  return Math.max(0, Math.floor((s.acumulado || 0) + (s.desde == null ? 0 : (ahora - s.desde) / 1000)));
}
export function relojCronograma(seg) {
  const n = Math.max(0, Math.ceil(seg));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
export function estadoInicial() { return { indice: 0, acumulado: 0, desde: null, avisado: false }; }
export function avanzar(s, total) {
  return { ...estadoInicial(), indice: Math.min(total, s.indice + 1) };
}

export function planInicial(pasos = []) {
  let cursor=0, origen=null, bloque=[];
  const salida=[];
  for(const p of crearCronograma(pasos)){
    const h=p.texto.match(/^\s*minuto\s+(\d+)\s*:/i);
    if(h && Number(h[1])===0){origen=cursor;bloque=[];}
    const inicio=h && origen!==null ? origen+Number(h[1])*60 : cursor;
    const tarea={...p,nombre:p.seccion ? p.seccion+' · '+p.orden : 'Paso '+p.orden, inicio, dia:'hoy', aviso:true};
    const fin=p.texto.match(/cocci[oó]n total[^.]*?:\s*(\d+)\s*minutos/i);
    if(h && Number(h[1])===0 && fin) tarea.duracion=Number(fin[1])*60;
    if(h && origen!==null){
      if(/^\s*minuto\s+\d+\s*:\s*apagar/i.test(p.texto)){
        for(const x of bloque.slice(1)) x.duracion=Math.max(0,inicio-x.inicio);
        origen=null;
      } else bloque.push(tarea);
    } else {origen=null;}
    salida.push(tarea);cursor=Math.max(cursor,inicio+(tarea.duracion||0));
  }
  return salida;
}
export function tareasDelDia(tareas, dia = 'hoy') {
  return tareas.filter(t => (t.dia === 'anterior' ? 'anterior' : 'hoy') === dia);
}
export function finPlan(tareas, dia = 'hoy') {
  return Math.max(0, ...tareasDelDia(tareas, dia).map(t => t.inicio + (t.duracion || 0)));
}

export function partesDuracion(segundos) {
  if (segundos === null) return { horas: '', minutos: '' };
  return { horas: Math.floor(segundos / 3600), minutos: Number(((segundos % 3600) / 60).toFixed(3)) };
}

export function segundosDuracion(horas, minutos) {
  if (horas === '' && minutos === '') return null;
  const h = Number(horas), m = Number(minutos);
  const segundos = Math.round(h * 3600 + m * 60);
  if (!Number.isInteger(h) || h < 0 || !Number.isSafeInteger(segundos) || m < 0 || m >= 60) return undefined;
  return segundos;
}

export function duracionLegible(segundos) {
  const horas = Math.floor(segundos / 3600), minutos = Math.floor((segundos % 3600) / 60);
  const resto = segundos % 60;
  return [horas && horas + ' h', minutos && minutos + ' min', resto && resto + ' s'].filter(Boolean).join(' ') || '0 min';
}
export function horaInicio(hora,total){const [h,m]=hora.split(':').map(Number);const n=h*60+m-Math.ceil(total/60),v=((n%1440)+1440)%1440;return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0')+(n<0?' (día anterior)':'');}

/** Agrupa tareas del mismo día sin tocar los pasos de la receta. Los intervalos solapados no se suman. */
export function agruparTareas(tareas, ids, nombre, id) {
  const seleccion=tareas.filter(t=>ids.includes(t.id));
  if(seleccion.length<2 || seleccion.some(t=>t.dia!==seleccion[0].dia)) throw new Error('Selecciona al menos dos tareas del mismo día.');
  const inicio=Math.min(...seleccion.map(t=>t.inicio));
  const duracion=seleccion.some(t=>t.duracion===null)?null:Math.max(...seleccion.map(t=>t.inicio+t.duracion))-inicio;
  const nueva={id,nombre:nombre.trim()||'Tarea agrupada',texto:seleccion.map(t=>t.texto).filter(Boolean).join('\n'),inicio,duracion,dia:seleccion[0].dia,aviso:seleccion.some(t=>t.aviso),pasos_origen:[...new Set(seleccion.flatMap(t=>t.pasos_origen||[t.id]))]};
  return tareas.flatMap(t=>t.id===seleccion[0].id?[nueva]:ids.includes(t.id)?[]:[t]);
}

// Desplazamiento/redimensionado relativo al inicio del gesto; conserva las demás tareas.
export function ajustarBarra(t, modo, deltaMin) {
  const d=Math.round(deltaMin)*60, inicio=t.inicio, dur=t.duracion;
  if(modo==='mover'||dur===null) return {...t,inicio:Math.max(0,Math.min(86400,inicio+d))};
  if(modo==='fin') return {...t,duracion:Math.max(60,Math.min(Number.MAX_SAFE_INTEGER-inicio,dur+d))};
  const fin=inicio+dur, nuevo=Math.max(0,Math.min(fin-60,inicio+d));
  return {...t,inicio:nuevo,duracion:fin-nuevo};
}

/** Mueve una tarea a una posición de la lista sin alterar sus tiempos. */
export function reordenarTarea(tareas, id, destino) {
  const origen = tareas.findIndex(t => t.id === id);
  if (origen < 0 || !Number.isInteger(destino) || destino < 0 || destino >= tareas.length || destino === origen) return tareas;
  const ordenadas = tareas.slice();
  const [tarea] = ordenadas.splice(origen, 1);
  ordenadas.splice(destino, 0, tarea);
  return ordenadas;
}

// Ajusta el eje de tiempo a la anchura del contenedor a 1×. Las filas conservan su altura.
export function escalaGantt(disponible, total, zoom) {
  const x0 = Math.min(96, Math.round(disponible * .32));
  const margen = 24;
  const ancho = Math.round(x0 + Math.max(1, disponible - x0) * zoom);
  const objetivo = zoom >= 2 ? 5 : zoom >= .9 ? 10 : 15;
  const max = Math.max(objetivo, Math.ceil(total / 60 / objetivo) * objetivo);
  const eje = Math.max(1, ancho - x0 - margen);
  const paso = objetivo * Math.max(1, Math.ceil((max / objetivo) / Math.max(1, Math.floor(eje / 36))));
  return { escala: eje / (max * 60), x0, paso, max, ancho };
}
