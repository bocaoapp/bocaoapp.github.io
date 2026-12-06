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
