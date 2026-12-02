// Estado de la app y caché en el móvil: se pinta al instante con lo último conocido y se refresca después.
import { Api } from './api.js';

const CLAVE_INICIO = 'bocao_inicio';
const CLAVE_RECETAS = 'bocao_recetas';
const MAX_RECETAS_CACHE = 30;

const leer = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o privado */ } };

export const Estado = {
  inicio: leer(CLAVE_INICIO, null),
  actualizadoEn: 0,
  oyentes: new Set(),

  get usuario() { return this.inicio && this.inicio.usuario; },
  get recetas() { return (this.inicio && this.inicio.recetas) || []; },

  /** Pide la carga inicial al servidor (como mucho una vez cada 30 s salvo que se fuerce). */
  async refrescar(forzar = false) {
    if (!forzar && Date.now() - this.actualizadoEn < 30000 && this.inicio) return this.inicio;
    if (this._pendiente) return this._pendiente;
    this._pendiente = Api.llamar('app.inicio').then((r) => {
      this.inicio = r.datos;
      this.actualizadoEn = Date.now();
      escribir(CLAVE_INICIO, r.datos);
      aplicarTema(r.datos.usuario.preferencias && r.datos.usuario.preferencias.tema);
      this.oyentes.forEach((f) => f());
      return r.datos;
    }).finally(() => { this._pendiente = null; });
    return this._pendiente;
  },

  alCambiar(f) { this.oyentes.add(f); return () => this.oyentes.delete(f); },

  actualizarUsuario(u) {
    if (!this.inicio) return;
    this.inicio.usuario = u;
    escribir(CLAVE_INICIO, this.inicio);
    aplicarTema(u.preferencias && u.preferencias.tema);
  },

  get colecciones() { return (this.inicio && this.inicio.colecciones) || []; },
  get menus() { return (this.inicio && this.inicio.menus) || []; },

  /** Cambio inmediato en el móvil (antes de que conteste el servidor). */
  actualizarResumen(id, cambios) {
    if (!this.inicio) return;
    const r = this.inicio.recetas.find((x) => x.id === id);
    if (r) Object.assign(r, cambios);
    const c = this.receta(id);
    if (c) this.guardarReceta({ ...c, ...cambios });
    escribir(CLAVE_INICIO, this.inicio);
    this.oyentes.forEach((f) => f());
  },

  receta(id) { return leer(CLAVE_RECETAS, {})[id] || null; },
  guardarReceta(r) {
    const todas = leer(CLAVE_RECETAS, {});
    todas[r.id] = { ...r, _guardada: Date.now() };
    const ids = Object.keys(todas).sort((a, b) => todas[b]._guardada - todas[a]._guardada);
    ids.slice(MAX_RECETAS_CACHE).forEach((id) => delete todas[id]);
    escribir(CLAVE_RECETAS, todas);
  },

  olvidarTodo() {
    this.inicio = null;
    this.actualizadoEn = 0;
    try { localStorage.removeItem(CLAVE_INICIO); localStorage.removeItem(CLAVE_RECETAS); } catch (e) { /* nada */ }
  }
};

export function aplicarTema(tema) {
  const t = tema || (leer('bocao_tema', 'auto'));
  escribir('bocao_tema', t);
  if (t === 'claro' || t === 'oscuro') document.documentElement.dataset.tema = t;
  else delete document.documentElement.dataset.tema;
}
