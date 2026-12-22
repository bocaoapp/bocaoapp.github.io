// «¿Quién lo ve?» de menús y colecciones (0.10), como en las recetas: Solo yo · Algunas · Todos.
// Con «Algunas», cada persona marcada puede Ver o Editar; con «Todos», el mismo permiso para todos.
// Va dentro de la hoja de editar; la pantalla solo propone: el servidor comprueba quién es el dueño y las personas.
import { Api } from '../api.js';
import { icono } from '../iconos.js';
import { esc, aviso, textoError } from '../ui.js';

const MODOS = [['PRIVADA', 'Solo yo', 'candado'], ['PERSONAS', 'Algunas', 'personas'], ['TODOS', 'Todos', 'usuarios']];

/**
 * Pinta la sección en $c y la carga del servidor. tipo: 'menu' | 'coleccion'; id: vacío si aún no existe.
 * Devuelve { guardar(id) }: guarda lo elegido (si llegó a cargarse) para el menú o colección con ese id.
 */
export function montarCompartir($c, tipo, id) {
  const que = tipo === 'menu' ? 'el menú' : tipo === 'plan' ? 'el plan' : tipo === 'lista' ? 'la lista' : 'la colección';
  const lo = tipo === 'menu' || tipo === 'plan' ? 'lo' : 'la';
  let datos = null;

  const pinta = () => {
    if (!datos) { $c.innerHTML = '<label class="etiqueta-campo">¿Quién lo ve?</label><div class="esqueleto esqueleto-bajo"></div>'; return; }
    const { modo, personas } = datos;
    $c.innerHTML = `<label class="etiqueta-campo">¿Quién ${lo} ve?</label>
      <div class="segmentado segmentado-3" role="radiogroup">${MODOS.map(([k, t, i]) => `<button type="button" role="radio" data-modo="${k}" aria-checked="${modo === k}">${icono(i)}${t}</button>`).join('')}</div>
      ${modo === 'PRIVADA' ? `<p class="suave separado">Nadie más puede ver ${que}.</p>` : ''}
      ${modo === 'TODOS' ? `<p class="suave separado">Todas las personas de Bocao, también las que entren más adelante.</p>
        <div class="compartir-fila"><span class="nombre">Pueden</span>${botones('todos', datos.permiso_todos, false, tipo)}</div>` : ''}
      ${modo === 'PERSONAS' ? (personas.length ? `<p class="suave separado">${tipo === 'lista' ? 'Elige con quién la compartes.' : 'Elige quién y qué puede hacer.'}</p>
        <div class="compartir-personas">${personas.map((p, k) => `<div class="compartir-fila"><span class="nombre">${esc(p.nombre)}${p.pendiente ? ' <small class="suave">· aún no ha entrado</small>' : ''}</span>${botones(k, p.permiso, true, tipo)}</div>`).join('')}</div>`
        : '<p class="suave separado">Todavía no hay más personas en Bocao.</p>') : ''}
      ${modo !== 'PRIVADA' ? (tipo === 'plan' ? '<p class="suave pequeno">Con <b>Ver</b> miran el plan y pueden pasar sus platos a su propia compra; con <b>Editar</b> además ponen, mueven y quitan comidas y cenas. Tus recetas privadas que estén en el plan las podrán abrir desde aquí. Decidir quién lo ve, solo tú.</p>' : tipo === 'lista' ? '<p class="suave pequeno">Quien la tenga puede añadir, marcar lo comprado y quitar cosas; lo que marca uno lo ven los demás al momento, y cualquiera puede seguir donde lo dejó otro. Decidir quién la tiene, solo tú.</p>'
        : `<p class="suave pequeno">Con <b>Ver</b> lo abren con sus recetas; con <b>Editar</b> además ${tipo === 'menu' ? 'cambian platos, comensales, fecha y notas' : 'añaden y quitan recetas'}. Tus recetas privadas que estén dentro las podrán abrir desde aquí. Borrar${tipo === 'menu' ? 'lo' : 'la'} y decidir quién ${tipo === 'menu' ? 'lo' : 'la'} ve, solo tú.</p>`) : ''}`;
    $c.querySelectorAll('[data-modo]').forEach((b) => { b.onclick = () => { datos.modo = b.dataset.modo; pinta(); }; });
    $c.querySelectorAll('[data-quien]').forEach((b) => {
      b.onclick = () => {
        const q = b.dataset.quien, v = b.dataset.p;
        if (q === 'todos') datos.permiso_todos = v; else datos.personas[+q].permiso = v;
        pinta();
      };
    });
  };

  pinta();
  Api.llamar('compartir.ver', { tipo, id: id || undefined })
    .then((res) => { datos = res.datos; if (document.body.contains($c)) pinta(); })
    .catch((e) => { $c.innerHTML = `<p class="suave">${esc(textoError(e))}</p>`; });

  return {
    async guardar(nuevoId) {
      if (!datos) return null;
      if (tipo === 'lista') { datos.permiso_todos = 'EDITAR'; datos.personas.forEach((p) => { if (p.permiso) p.permiso = 'EDITAR'; }); } // 0.20.1
      try {
        return (await Api.llamar('compartir.guardar', { tipo, id: nuevoId, modo: datos.modo, permiso_todos: datos.permiso_todos,
          personas: datos.personas.filter((p) => p.permiso).map((p) => ({ id: p.id, permiso: p.permiso })) })).datos;
      } catch (e) { aviso(textoError(e), 'error'); return null; }
    }
  };
}

function botones(quien, actual, conNo, tipo) {
  // 0.20.1: en la lista de la compra no hay «Ver»: quien la tiene puede marcar y añadir (para eso se comparte)
  if (tipo === 'lista') {
    if (!conNo) return '<span class="suave pequeno">Añadir, marcar y quitar</span>';
    actual = actual ? 'EDITAR' : '';
  }
  const ops = (conNo ? [['', 'No']] : []).concat(tipo === 'lista' ? [['EDITAR', 'Sí']] : [['VER', 'Ver'], ['EDITAR', 'Editar']]);
  return `<div class="segmentado ${conNo && tipo !== 'lista' ? 'segmentado-3' : ''}${tipo === 'lista' ? ' segmentado-2' : ''} compacto" role="radiogroup">${ops.map(([v, t]) =>
    `<button type="button" role="radio" data-quien="${quien}" data-p="${v}" aria-checked="${(actual || '') === v}">${t}</button>`).join('')}</div>`;
}

/** Texto corto para las listas: «solo tú», «la ven todos», «compartido con 3», «de Ana · puedes editar». */
export function textoCompartido(o, femenino) {
  if (o.mia) {
    if (o.visibilidad === 'TODOS') return femenino ? 'la ven todos' : 'lo ven todos';
    if (o.compartido_con) return `compartid${femenino ? 'a' : 'o'} con ${o.compartido_con}`;
    return femenino ? 'privada' : 'solo tú';
  }
  return 'de ' + (o.propietario || 'otra persona') + (o.permiso === 'EDITAR' ? ' · puedes editar' : '');
}
