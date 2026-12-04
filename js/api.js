// Bocao · cliente de la API. POST con text/plain para evitar la petición previa de CORS (Apps Script no la admite).
const CLAVE_TOKEN = 'bocao_token';

function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function escribir(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }

export const Api = {
  token: () => leer(CLAVE_TOKEN),
  guardarToken: (t) => escribir(CLAVE_TOKEN, t),
  olvidar: () => escribir(CLAVE_TOKEN, null),
  configurada: () => /\/exec$/.test(window.BOCAO_API || ''),

  /** Llama a una acción. Resuelve con {datos, ms_total, ms_servidor} o rechaza con {mensaje, codigo}. */
  async llamar(accion, datos = {}, opciones = {}) {
    if (!Api.configurada()) throw { mensaje: 'Falta la URL del servidor en config.js.', codigo: 'sin_config' };
    const t0 = performance.now();
    const ctrl = new AbortController();
    const reloj = setTimeout(() => ctrl.abort(), opciones.espera || 45000); // los libros PDF pueden tardar más
    let res, tCabecera = 0;
    try {
      const r = await fetch(window.BOCAO_API, {
        method: 'POST', redirect: 'follow', signal: ctrl.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion, token: Api.token(), datos })
      });
      if (!r.ok) throw { mensaje: `El servidor respondió ${r.status}.`, codigo: 'http' };
      tCabecera = performance.now();
      res = await r.json();
    } catch (e) {
      if (e && e.mensaje) throw e;
      throw { mensaje: 'No hay conexión con el servidor.', codigo: 'red' };
    } finally { clearTimeout(reloj); }
    if (!res || res.ok !== true) {
      if (res && res.codigo === 'sin_sesion') Api.olvidar();
      throw { mensaje: (res && res.error) || 'Error desconocido.', codigo: (res && res.codigo) || 'error' };
    }
    const fin = performance.now();
    // ms_descarga: tiempo en recibir el cuerpo (pesa en respuestas grandes como PDF o fotos)
    return { datos: res.datos, ms_total: Math.round(fin - t0), ms_servidor: res.ms, ms_descarga: Math.round(fin - tCabecera) };
  }
};
