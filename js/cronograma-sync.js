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
  let falloLocal = false, falloRecuperacion = false, ocupado = false, temporizador;
  let recuperacion = leer(clave + '_recuperacion');
  try {
    const guardado = JSON.parse(persistido);
    if (guardado && Number.isSafeInteger(guardado.version) &&
        (planValido(guardado.plan) || (guardado.version === 0 && guardado.plan === null))) {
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
    if (!plan) return true;
    try {
      const copias = JSON.parse(leer(clave + '_recuperacion')) || [];
      const memoria = JSON.parse(recuperacion) || [];
      const unicas = new Set([...copias, ...memoria, plan].map(p => JSON.stringify(p)));
      recuperacion = JSON.stringify(Array.from(unicas, p => JSON.parse(p)));
      almacen.setItem(clave + '_recuperacion', recuperacion);
      falloRecuperacion = false;
      return true;
    } catch {
      falloRecuperacion = true;
      return false;
    }
  }

  function persistir(edicion = false) {
    if (falloRecuperacion) return; // Conserva en disco el borrador anterior si no se pudo archivar.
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
    // Un editor que aún muestra la revisión anterior no puede escribir sobre la nueva.
    if (visto !== estado.plan && !estado.pendiente) {
      respaldar(plan);
      return false;
    }
    // Copia inmutable: el editor modifica las tareas durante el siguiente gesto.
    estado = { ...estado, plan: JSON.parse(JSON.stringify(plan)), pendiente: crypto.randomUUID() };
    persistir(true);
    estadoMensaje = 'Cambios pendientes de sincronizar';
    programar();
    return true;
  }

  async function actualizar() {
    if (ocupado || !sesionVigente()) return;
    clearTimeout(temporizador);
    const envio = estado;
    ocupado = true;
    if (envio.pendiente) estadoMensaje = 'Guardando…';
    let confirmado = false;
    try {
      const { datos } = await llamar(envio.pendiente ? 'cronogramas.guardar' : 'cronogramas.ver', {
        receta_id: recetaId,
        ...(envio.pendiente ? { version: envio.version, operacion_id: envio.pendiente, plan: envio.plan } : {})
      });
      if (datos.conflicto) {
        respaldar(estado.plan);
        estado = { version: datos.version, plan: datos.plan, pendiente: null };
        persistir();
      } else if (envio.pendiente) {
        estado = { ...estado, version: datos.version, pendiente: estado === envio ? null : estado.pendiente };
        persistir();
        confirmado = true;
      } else if (estado === envio && datos.version !== estado.version) {
        estado = { version: datos.version, plan: datos.plan, pendiente: null };
        persistir();
      }
      estadoMensaje = estado.pendiente ? 'Cambios pendientes de sincronizar' : 'Sincronizado';
    } catch (e) {
      estadoMensaje = e.codigo === 'accion_invalida'
        ? 'Sincronización pendiente de actualizar el servidor'
        : e.mensaje || 'Error al sincronizar';
    } finally {
      ocupado = false;
      if (estado.pendiente && (confirmado || estado !== envio)) programar();
    }
  }

  const controlador = {
    sesion, guardar, actualizar,
    get plan() { return estado.plan; },
    get recuperacion() { return recuperacion; },
    get mensaje() {
      if (falloRecuperacion) return 'Descarga la copia de recuperación antes de cerrar la app.';
      return falloLocal ? estadoMensaje + ' · El navegador no ha podido guardar una copia local.' : estadoMensaje;
    }
  };
  sesiones.set(clave, controlador);
  return controlador;
}
