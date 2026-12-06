// Cola local por usuario y receta, compartida al volver a abrir la ficha en la misma página.
const sesiones = new Map();

export function sincronizarCronograma(claveAnterior, recetaId, sesion, llamar, sesionVigente, almacen = localStorage) {
  const clave = claveAnterior + '_sync';
  const anterior = sesiones.get(clave);
  if (anterior && anterior.sesion === sesion) return anterior;

  function leer(k) {
    try { return almacen.getItem(k); } catch { return null; }
  }

  function planValido(plan) {
    return plan && typeof plan.firma === 'string' && Array.isArray(plan.tareas) &&
      plan.tareas.every(t => t && typeof t.nombre === 'string' && typeof t.id === 'string');
  }

  let persistido = leer(clave);
  let estado = { version: 0, plan: null, pendiente: null };
  let estadoMensaje = 'Consultando cronograma…';
  let falloLocal = false, remoto = null, ocupado = false, temporizador;
  let recuperacion = leer(clave + '_recuperacion');
  try {
    const guardado = JSON.parse(persistido);
    if (guardado && Number.isSafeInteger(guardado.version) && planValido(guardado.plan)) {
      estado = guardado;
    } else {
      const plan = JSON.parse(leer(claveAnterior));
      if (planValido(plan)) {
        estado = { version: 0, plan, pendiente: crypto.randomUUID() };
        persistir();
      }
    }
  } catch {
    // Si una copia antigua no se puede leer, su valor original queda en localStorage.
  }

  function respaldar(plan) {
    try {
      const copias = JSON.parse(leer(clave + '_recuperacion')) || [];
      if (copias.length && JSON.stringify(copias.at(-1)) === JSON.stringify(plan)) return true;
      recuperacion = JSON.stringify([...copias, plan]);
      almacen.setItem(clave + '_recuperacion', recuperacion);
      return true;
    } catch { return false; }
  }

  function persistir(edicion = false) {
    try {
      const actual = almacen.getItem(clave);
      if (actual !== persistido) {
        const otro = JSON.parse(actual);
        // Un acuse de otra pestaña nunca reemplaza un borrador posterior.
        if (!edicion && (otro?.pendiente || otro?.version > estado.version)) return;
        if (otro?.pendiente && !respaldar(otro.plan)) throw new Error();
      }
      const nuevo = JSON.stringify(estado);
      almacen.setItem(clave, nuevo);
      persistido = nuevo;
      falloLocal = false;
    } catch { falloLocal = true; }
  }

  function programar() {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => actualizar(), 650);
  }

  function guardar(plan, visto = estado.plan) {
    // Una lectura puede terminar entre el último pintado y la primera edición.
    if (visto !== estado.plan && !estado.pendiente) remoto = { version: estado.version, plan: estado.plan };
    // Copia inmutable: el editor modifica las tareas durante el siguiente gesto.
    estado = { ...estado, plan: JSON.parse(JSON.stringify(plan)), pendiente: crypto.randomUUID() };
    persistir(true);
    estadoMensaje = 'Cambios pendientes de sincronizar';
    if (!remoto) programar();
  }

  async function actualizar(puedeRecibir = () => true) {
    if (ocupado || remoto || !sesionVigente()) return;
    clearTimeout(temporizador);
    const envio = estado;
    ocupado = true;
    estadoMensaje = envio.pendiente ? 'Guardando…' : 'Consultando cronograma…';
    let confirmado = false;
    try {
      const { datos } = await llamar(envio.pendiente ? 'cronogramas.guardar' : 'cronogramas.ver', {
        receta_id: recetaId,
        ...(envio.pendiente ? { version: envio.version, operacion_id: envio.pendiente, plan: envio.plan } : {})
      });
      if (datos.conflicto) {
        remoto = datos;
      } else if (envio.pendiente) {
        estado = { ...estado, version: datos.version, pendiente: estado === envio ? null : estado.pendiente };
        persistir();
        confirmado = true;
      } else if (estado === envio && puedeRecibir() && datos.version !== estado.version) {
        estado = { version: datos.version, plan: datos.plan, pendiente: null };
        if (estado.plan) persistir();
      }
      estadoMensaje = estado.pendiente ? 'Cambios pendientes de sincronizar' : 'Sincronizado';
    } catch (e) {
      estadoMensaje = e.codigo === 'accion_invalida'
        ? 'Sincronización pendiente de actualizar el servidor'
        : e.mensaje || 'Error al sincronizar';
    } finally {
      ocupado = false;
      if (!remoto && estado.pendiente && (confirmado || estado !== envio)) programar();
    }
  }

  function resolver(conservarLocal) {
    if (!remoto) return;
    if (!respaldar(conservarLocal ? remoto.plan : estado.plan)) {
      falloLocal = true;
      return;
    }
    estado = conservarLocal
      ? { ...estado, version: remoto.version, pendiente: crypto.randomUUID() }
      : { version: remoto.version, plan: remoto.plan, pendiente: null };
    remoto = null;
    persistir(true);
    if (estado.pendiente) programar();
    estadoMensaje = estado.pendiente ? 'Cambios pendientes de sincronizar' : 'Sincronizado';
  }

  const controlador = {
    sesion, guardar, actualizar, resolver,
    get plan() { return estado.plan; },
    get conflicto() { return !!remoto; },
    get recuperacion() { return recuperacion; },
    get mensaje() {
      const mensaje = remoto ? 'Hay dos versiones. Elige cuál conservar.' : estadoMensaje;
      return falloLocal ? mensaje + ' · El navegador no ha podido guardar una copia local.' : mensaje;
    }
  };
  sesiones.set(clave, controlador);
  return controlador;
}
