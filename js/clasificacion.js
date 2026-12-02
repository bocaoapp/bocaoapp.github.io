// Tipo de plato, categoría y apartados de menú. La lista viene del servidor (app.inicio.catalogo); aquí hay una copia por si aún no ha llegado.
import { Estado } from './estado.js';

const RESERVA = {
  tipos_plato: [['aperitivo', 'Aperitivo'], ['entrante', 'Entrante'], ['principal', 'Principal'], ['guarnicion', 'Guarnición'], ['postre', 'Postre'],
    ['desayuno', 'Desayuno o merienda'], ['salsa', 'Salsa'], ['bebida', 'Bebida']],
  categorias: [['carnes', 'Carnes'], ['aves', 'Aves'], ['pescados', 'Pescados y mariscos'], ['potajes', 'Potajes y guisos'], ['arroces', 'Arroces'],
    ['pastas', 'Pastas'], ['verduras', 'Verduras y legumbres'], ['ensaladas', 'Ensaladas'], ['sopas', 'Sopas y cremas'], ['huevos', 'Huevos'],
    ['panes', 'Panes y masas'], ['dulces', 'Dulces y repostería']],
  apartados: [['aperitivos', 'Aperitivos'], ['entrantes', 'Entrantes'], ['principales', 'Principales'], ['postres', 'Postres'], ['otros', 'Otros']],
  apartado_de_tipo: { aperitivo: 'aperitivos', entrante: 'entrantes', principal: 'principales', guarnicion: 'principales', postre: 'postres' }
};

export const catalogo = () => (Estado.inicio && Estado.inicio.catalogo) || RESERVA;
const nombre = (lista, k) => (lista.find((x) => x[0] === k) || [k, k])[1];
export const nombreTipo = (k) => nombre(catalogo().tipos_plato, k);
export const nombreCategoria = (k) => nombre(catalogo().categorias, k);
export const nombreApartado = (k) => nombre(catalogo().apartados, k);

/** Apartado del menú que le toca a una receta según su tipo de plato. */
export function apartadoDe(r) {
  const m = catalogo().apartado_de_tipo;
  const t = (r.tipos_plato || []).find((x) => m[x]);
  return t ? m[t] : 'otros';
}

/** Nombre corto para las píldoras (una sola línea). */
const CORTOS = { pescados: 'Pescados', potajes: 'Potajes', verduras: 'Verduras', sopas: 'Sopas', panes: 'Panes', dulces: 'Dulces', desayuno: 'Desayunos' };
export const nombreCorto = (k) => CORTOS[k] || nombreCategoria(k);
