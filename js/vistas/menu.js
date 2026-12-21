// Menús: lista, vista de un menú (platos por apartados, comensales), lista de la compra unida y plan de preparación.
import { Api } from '../api.js';
import { montarCompartir, textoCompartido } from './compartir-con.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, vacio, aviso, textoError, abrirHoja, cerrarHoja, ocupado, claseFoto, cantidad, unidad, minutos, confirmar } from '../ui.js';
import { catalogo, nombreApartado, apartadoDe } from '../clasificacion.js';
import { normalizar, coincide } from './recetario.js';
import { hacerArrastrable } from '../arrastrar.js';
import { anadirACompra, ingredientesParaCompra, claveCompra, recetasEnLista, avisoEnvio } from './compra.js';

const CLAVE_MENU = (id) => 'bocao_menu_' + id;
const CLAVE_COMPRA = (id) => 'bocao_compra_' + id; // marcas de antes de la 0.11 (se suben al servidor una vez)
const CLAVE_COLA_MENU = (id) => 'bocao_compra_menu_cola_' + id;
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno */ } };

function asaOrden(indice, nombre) {
  return `<button class="asa-mover asa-menu" type="button" data-asa-menu data-indice="${indice}"
    aria-label="Mover ${esc(nombre)}" title="Arrastra o usa las flechas arriba y abajo">${icono('asa')}</button>`;
}

function enlazarOrden(lista, elementos, guardarOrden, zonas) {
  if (!lista || elementos.length < (zonas ? 1 : 2)) return;
  const guardar = async (ids, foco, destino, platoId) => {
    if (lista.getAttribute('aria-busy') === 'true') return;
    lista.setAttribute('aria-busy', 'true');
    lista.querySelectorAll('[data-asa-menu]').forEach(asa => { asa.disabled = true; });
    try { await guardarOrden(ids, foco, destino, platoId); }
    finally {
      lista.removeAttribute('aria-busy');
      lista.querySelectorAll('[data-asa-menu]').forEach(asa => { asa.disabled = false; });
    }
  };
  hacerArrastrable(lista, '[data-asa-menu]', (orden, destino, movido) => {
    if (zonas) guardar(orden.map(li => li.dataset.idPlato), undefined, destino.dataset.apartado,
      destino === lista ? undefined : movido.dataset.idPlato);
    else guardar(orden.map(i => elementos[i].id));
  }, { zonas });
  lista.querySelectorAll('[data-asa-menu]').forEach(asa => {
    asa.onkeydown = e => {
      const inicio = Number(asa.dataset.indice);
      const destino = inicio + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0);
      if (destino === inicio || destino < 0 || destino >= elementos.length) return;
      e.preventDefault();
      const indices = elementos.map((_, i) => i);
      [indices[inicio], indices[destino]] = [indices[destino], indices[inicio]];
      guardar(indices.map(i => elementos[i].id), destino);
    };
  });
}

export function fechaBonita(f) {
  if (!f) return '';
  const d = new Date(f + 'T12:00:00');
  return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Tarjeta de un menú para listas. */
export function tarjetaMenu(m) {
  return `<a class="fila-menu" href="#/menu/${encodeURIComponent(m.id)}">
    <span class="icono-menu">${icono('cocinar')}</span>
    <div><b>${esc(m.nombre)}</b><small>${[m.fecha ? fechaBonita(m.fecha) : '', m.comensales ? m.comensales + ' comensales' : '', (m.recetas.length + (m.libres || 0)) + ' plato' + (m.recetas.length + (m.libres || 0) === 1 ? '' : 's'), m.mia && m.visibilidad !== 'TODOS' && !m.compartido_con ? '' : esc(textoCompartido(m))].filter(Boolean).join(' · ')}</small></div>
    ${icono('siguiente')}</a>`;
}

/** Lista de menús (pestaña del Recetario). */
/** Borrar un menú (solo quien lo creó), con confirmación de Bocao. */
async function borrarMenu(m) {
  if (!(await confirmar({ titulo: `¿Borrar «${m.nombre}»?`, texto: 'Las recetas no se tocan. Si lo compartiste, desaparece también para esas personas.', si: 'Borrar menú' }))) return;
  try { await Api.llamar('menus.borrar', { id: m.id }); await Estado.refrescar(true); aviso('Menú borrado'); location.hash = '#/menus'; }
  catch (e) { aviso(textoError(e), 'error'); }
}

/** Pestañas de arriba de «Menús» (barra de abajo): el plan de la semana y los menús para ocasiones. */
export const pestanasMenus = (activa) => `<div class="segmentado pestanas-seccion pestanas-2" role="tablist">
  <a role="tab" href="#/menus" aria-selected="${activa === 'menus'}">${icono('cocinar')}Menús</a>
  <a role="tab" href="#/semana" aria-selected="${activa === 'semana'}">${icono('calendario')}Semana</a></div>`;

/** #/menus: los menús para comidas y celebraciones. */
export async function pintarMenus($app, params, vigente) {
  $app.innerHTML = `<div class="contenido contenido-semana">${pestanasMenus('menus')}
    <div class="cab-compra"><div><h1 class="titulo-pagina">Menús</h1><p class="suave">Para comidas y celebraciones</p></div></div>
    <div id="lista"></div></div>`;
  const repintar = () => vigente() && pintarListaMenus(document.getElementById('lista'), vigente);
  repintar();
  const quitar = Estado.alCambiar(repintar);
  try { await Estado.refrescar(); } finally { setTimeout(quitar, 0); }
  repintar();
}

export function pintarListaMenus($c, vigente) {
  const usuarioId = Estado.usuario?.id;
  const porId = new Map(Estado.menus.map(m => [m.id, m]));
  const orden = Estado.usuario?.preferencias?.orden_menus || [];
  const menus = [...new Set([...orden, ...porId.keys()])].filter(id => porId.has(id)).map(id => porId.get(id));
  $c.innerHTML = `${menus.length ? `<ul class="lista-menus lista-menu-ordenable" id="orden-menus">${menus.map((m, i) =>
    `<li class="fila-menu-ordenable">${menus.length > 1 ? asaOrden(i, m.nombre) : ''}${tarjetaMenu(m)}</li>`).join('')}</ul>`
    : vacio('cocinar', 'Aún no hay menús', 'Crea uno para una ocasión (Navidad, un cumpleaños…): eliges los platos, cuántos seréis y Bocao te prepara la lista de la compra.')}
    <button class="boton boton-ancho separado" id="b-nuevo-menu">${icono('mas')}Nuevo menú</button>`;
  document.getElementById('b-nuevo-menu').onclick = () => editarMenu(null, (id) => { location.hash = '#/menu/' + encodeURIComponent(id); });
  enlazarOrden($c.querySelector('#orden-menus'), menus, async (orden, foco) => {
    try {
      await Api.llamar('menus.ordenarLista', { orden });
      if (Estado.usuario?.id === usuarioId && usuarioId) {
        Estado.actualizarUsuario({ ...Estado.usuario, preferencias: { ...Estado.usuario.preferencias, orden_menus: orden } });
      }
    } catch (e) {
      aviso(textoError(e), 'error');
      if (e.codigo === 'conflicto') await Estado.refrescar(true).catch(() => {});
    }
    if (!vigente()) return;
    pintarListaMenus($c, vigente);
    if (foco !== undefined) $c.querySelector(`[data-asa-menu][data-indice="${foco}"]`)?.focus();
  });
}

/** Crear o editar los datos de un menú. alTerminar(id) */
export function editarMenu(m, alTerminar, recetaInicial) {
  const panel = abrirHoja(`<h2 class="hoja-titulo">${m ? 'Editar menú' : 'Nuevo menú'}</h2>
    <div class="campo"><label for="m-nombre">Nombre</label><input id="m-nombre" maxlength="80" value="${esc(m ? m.nombre : '')}" placeholder="Nochebuena 2026"></div>
    <div class="rejilla-campos"><div class="campo"><label for="m-fecha">Fecha (opcional)</label><input id="m-fecha" type="date" value="${esc(m ? m.fecha || '' : '')}"></div>
    <div class="campo"><label for="m-com">Comensales</label><input id="m-com" type="number" inputmode="numeric" min="1" max="200" value="${esc(m ? m.comensales || '' : '')}" placeholder="12"></div></div>
    <div class="campo"><label for="m-notas">Notas (opcional)</label><textarea id="m-notas" rows="2" maxlength="1500" placeholder="Quién trae qué, horarios…">${esc(m ? m.notas || '' : '')}</textarea></div>
    ${!m || m.mia ? '<div id="m-compartir"></div>' : ''}
    <button class="boton boton-ancho" id="m-guardar">${m ? 'Guardar' : 'Crear menú'}</button>
    ${m && m.mia ? `<button class="boton boton-contorno boton-ancho peligro" id="m-borrar">${icono('papelera')}Borrar menú</button>` : ''}
    <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
  const $mc = panel.querySelector('#m-compartir');
  const compartir = $mc ? montarCompartir($mc, 'menu', m ? m.id : '') : null;
  panel.querySelector('#m-guardar').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    const nombre = panel.querySelector('#m-nombre').value.trim();
    if (!nombre) { aviso('Ponle un nombre', 'error'); return; }
    try {
      const res = await Api.llamar('menus.guardar', { id: m ? m.id : undefined, nombre, fecha: panel.querySelector('#m-fecha').value, comensales: panel.querySelector('#m-com').value,
        notas: panel.querySelector('#m-notas').value, receta_id: recetaInicial || undefined });
      const comp = compartir ? await compartir.guardar(res.datos.menu.id) : null;
      await Estado.refrescar(true);
      cerrarHoja();
      aviso(m ? 'Menú guardado' : 'Menú creado');
      if (comp && comp.modo !== 'PRIVADA') await ofrecerCompartirLista(res.datos.menu.id).catch(() => {}); // 0.20: antes de cambiar de pantalla
      if (alTerminar) alTerminar(res.datos.menu.id);
    } catch (e) { aviso(textoError(e), 'error'); }
  });
  const $b = panel.querySelector('#m-borrar');
  if ($b) $b.onclick = () => borrarMenu(m);
}

/**
 * 0.20: al compartir un menú, ofrece compartir también tu lista de la compra con esas personas (para que «Pasar a mi lista»
 * y lo que marquéis vaya a la misma). Solo suma personas (con Editar); no quita a nadie de la lista.
 */
async function ofrecerCompartirLista(menuId) {
  const cm = (await Api.llamar('compartir.ver', { tipo: 'menu', id: menuId })).datos;
  const lista = (await Api.llamar('compra.ver', {})).datos.lista;
  if (!lista || !lista.mia) return;
  const cl = (await Api.llamar('compartir.ver', { tipo: 'lista', id: lista.id })).datos;
  if (cl.modo === 'TODOS' && (cl.permiso_todos === 'EDITAR' || cm.modo !== 'TODOS' || cm.permiso_todos !== 'EDITAR')) return;
  let nuevo, quienes, varias = true;
  if (cm.modo === 'TODOS') { nuevo = { modo: 'TODOS', permiso_todos: 'EDITAR', personas: [] }; quienes = 'todas las personas de Bocao'; }
  else {
    const delMenu = new Set(cm.personas.filter((p) => p.permiso).map((p) => p.id));
    const faltan = cl.personas.filter((p) => delMenu.has(p.id) && p.permiso !== 'EDITAR');
    if (!faltan.length) return;
    nuevo = { modo: 'PERSONAS', permiso_todos: '', personas: cl.personas.map((p) => ({ id: p.id, permiso: delMenu.has(p.id) ? 'EDITAR' : p.permiso })).filter((p) => p.permiso) };
    quienes = faltan.map((p) => p.nombre.split(' ')[0]).join(', ').replace(/, ([^,]*)$/, ' y $1');
    varias = faltan.length > 1;
  }
  if (!(await confirmar({ titulo: '¿Compartir también tu lista de la compra?', texto: `Así ${quienes} ${varias ? 'podrán' : 'podrá'} ver tu lista, añadir y marcar lo comprado, y lo que paséis del menú a la compra irá a la misma lista.`, si: 'Compartir la lista', no: 'Ahora no', peligro: false }))) return;
  try { await Api.llamar('compartir.guardar', { tipo: 'lista', id: lista.id, ...nuevo }); aviso('Lista de la compra compartida'); }
  catch (e) { aviso(textoError(e), 'error'); }
}

/* ---------- Lista de la compra ---------- */

/** Lo que se compra por unidades se redondea hacia arriba (no se compran 8 ½ huevos). */
const POR_UNIDADES = ['', 'unidad', 'diente', 'lata', 'sobre', 'manojo', 'rama', 'hoja', 'loncha', 'rebanada', 'vaso', 'puñado'];
const BASE = { kg: ['g', 1000], g: ['g', 1], l: ['ml', 1000], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100] };

/**
 * Reparto de raciones (0.18), igual que el servidor: con varios platos en un apartado, cada uno se hace para una parte
 * de los comensales (total = comensales × (1 + 0,15 por plato de más), sin pasar del doble; hacia arriba). Los platos
 * sin receta cuentan. Las raciones fijadas a mano mandan. Devuelve las raciones de cada plato (o null sin comensales).
 */
export function racionesReparto(comensales, k) {
  const n = Number(comensales) || 0;
  if (!n) return null;
  k = Math.max(1, k || 1);
  return Math.ceil(Math.min(2 * n, n * (1 + 0.15 * (k - 1))) / k);
}
export function racionesPlato(menu, p) {
  if (p.raciones_fijas) return p.raciones_fijas;
  if (!menu.comensales) return null;
  if (menu.reparto === false) return menu.comensales;
  return racionesReparto(menu.comensales, menu.platos.filter((x) => x.apartado === p.apartado).length);
}
export function factorPlato(menu, p) {
  const rac = racionesPlato(menu, p), base = p.receta && p.receta.raciones;
  return rac && base ? rac / base : 1;
}

/**
 * Lista de la compra del menú (0.15.3): junta los ingredientes como la lista de la compra (mismo nombre aunque cambie
 * el plural, la talla o el tamaño; kilos con gramos y litros con mililitros) y, si uno lleva cantidad y otro no, queda
 * una sola línea con la cantidad. Cada línea lleva «clave» (la nueva) y «antigua» (la de antes, para respetar lo marcado).
 */
export function listaCompra(menu) {
  const grupos = new Map();
  menu.platos.filter((p) => !p.libre).forEach((p) => { // los platos sin receta no van a la compra
    const r = p.receta;
    const factor = factorPlato(menu, p);
    r.ingredientes.forEach((i) => {
      if (!i.nombre) return;
      const k = claveCompra(i.nombre);
      const g = grupos.get(k) || { nombre: i.nombre, unidades: new Map(), sinCantidad: false, platos: [], antiguas: new Set() };
      const tiene = i.cantidad !== null && i.cantidad !== undefined && i.cantidad !== '';
      const [u, mult] = BASE[i.unidad] || [i.unidad || '', 1];
      if (tiene) g.unidades.set(u, (g.unidades.get(u) || 0) + Number(i.cantidad) * mult * factor);
      else g.sinCantidad = true;
      g.antiguas.add(normalizar(i.nombre).replace(/s\b/g, '') + '|' + (tiene ? u : '-'));
      if (!g.platos.includes(r.nombre)) g.platos.push(r.nombre);
      grupos.set(k, g);
    });
  });
  const lineas = [];
  grupos.forEach((g, k) => {
    if (!g.unidades.size) { lineas.push({ clave: k + '|-', antiguas: [...g.antiguas], nombre: g.nombre, cant: '', platos: g.platos, sinCantidad: true }); return; }
    g.unidades.forEach((total, u0) => {
      let n = total, u = u0;
      if (u === 'g' && n >= 1000) { n /= 1000; u = 'kg'; }
      if (u === 'ml' && n >= 1000) { n /= 1000; u = 'l'; }
      if (POR_UNIDADES.includes(u)) n = Math.ceil(n - 0.05);
      lineas.push({ clave: k + '|' + u0, antiguas: [...g.antiguas], nombre: g.nombre, cant: `${cantidad(n, u)} ${unidad(u, n)}`.trim(), platos: g.platos, sinCantidad: false });
    });
  });
  return lineas.sort((a, b) => (a.sinCantidad - b.sinCantidad) || a.nombre.localeCompare(b.nombre, 'es'));
}

/* ---------- Plan de preparación ---------- */

const ETAPAS = [['dias', 'Uno o dos días antes'], ['antes', 'El día antes'], ['manana', 'Unas horas antes'], ['momento', 'Al momento']];

/** Coloca cada plato según su reposo o su paso más largo. */
export function planPreparacion(menu) {
  const etapas = Object.fromEntries(ETAPAS.map(([k]) => [k, []]));
  menu.platos.filter((p) => !p.libre).forEach((p) => {
    const r = p.receta;
    const largo = Math.max(r.t_reposo_min || 0, ...(r.pasos || []).map((s) => Math.round((s.temporizador_seg || 0) / 60)));
    const k = largo >= 720 ? 'dias' : largo >= 180 ? 'antes' : largo >= 60 ? 'manana' : 'momento';
    const motivo = largo >= 60 ? `necesita ${minutos(largo)} de reposo o espera` : (r.t_total_min ? `${minutos(r.t_total_min)} en total` : '');
    etapas[k].push({ r, motivo });
  });
  return ETAPAS.map(([k, t]) => ({ clave: k, titulo: t, platos: etapas[k] })).filter((e) => e.platos.length);
}

/* ---------- Vista de un menú ---------- */

export async function pintarMenu($app, params, vigente) {
  const id = decodeURIComponent(params[0] || '');
  let pestana = params[1] === 'compra' ? 'compra' : params[1] === 'plan' ? 'plan' : 'platos';
  let menu = leer(CLAVE_MENU(id), null);
  let enviadas = {}; // 0.19: recetas del menú que ya están en tu lista
  let ordenando = false;
  const puedeEditar = () => !!menu && (menu.mia || menu.permiso === 'EDITAR');
  let tGuardar = null;
  const marcados = new Set([...((menu && menu.compra_marcados) || []), ...leer(CLAVE_COMPRA(id), [])]);
  let relojCompra = null;

  const guardarComensales = () => {
    clearTimeout(tGuardar);
    tGuardar = setTimeout(async () => {
      try { await Api.llamar('menus.guardar', { id: menu.id, nombre: menu.nombre, fecha: menu.fecha, comensales: menu.comensales, notas: menu.notas }); Estado.refrescar(true).catch(() => {}); }
      catch (e) { aviso(textoError(e), 'error'); }
    }, 800);
  };

  const contenido = () => {
    if (pestana === 'compra') {
      const lista = listaCompra(menu);
      // 0.15.3: lo marcado con la clave de antes pasa a la clave nueva (una vez, también en el servidor)
      const pasar = lista.filter((it) => !marcados.has(it.clave) && it.antiguas.some((a) => marcados.has(a)));
      if (pasar.length) {
        const viejas = [...new Set(pasar.flatMap((it) => it.antiguas.filter((a) => marcados.has(a))))];
        pasar.forEach((it) => marcados.add(it.clave));
        viejas.forEach((a) => marcados.delete(a));
        escribir(CLAVE_COLA_MENU(id), [...leer(CLAVE_COLA_MENU(id), []), { claves: pasar.map((it) => it.clave), comprado: true }, { claves: viejas, comprado: false }]);
        setTimeout(() => enviarMarcas().catch(() => {}), 0);
      }
      if (!lista.length) return vacio('cocinar', 'Lista vacía', 'Añade platos al menú y aquí aparecerá todo lo que hay que comprar.');
      return `<p class="suave">${menu.comensales ? (menu.reparto === false ? `Cantidades para <b>${menu.comensales} comensales</b> en cada plato.` : `Cantidades con las raciones de cada plato (<b>${menu.comensales} comensales</b>).`) : 'Cantidades de las recetas tal cual (pon los comensales arriba para ajustarlas).'} Marca lo que ya tienes o has comprado: lo ven también las demás personas del menú.</p>
        <ul class="lista-compra">${lista.map((it) => `<li><button class="ing ${marcados.has(it.clave) ? 'hecho' : ''}" data-compra="${esc(it.clave)}" aria-pressed="${marcados.has(it.clave)}">
          <div><b>${esc(it.nombre)}</b><small>${esc([it.cant || (it.sinCantidad ? 'al gusto' : ''), it.platos.join(', ')].filter(Boolean).join(' · '))}</small></div>
          <span class="marca">${icono('check')}</span></button></li>`).join('')}</ul>
        ${botonPasar()}
        <div class="fila separado"><button class="boton boton-sec" id="b-copiar">${icono('texto')}Copiar lista</button>${navigator.share ? `<button class="boton boton-sec" id="b-compartir">${icono('compartir')}Compartir</button>` : ''}${marcados.size ? '<button class="boton boton-contorno" id="b-desmarcar">Desmarcar todo</button>' : ''}</div>`;
    }
    if (pestana === 'plan') {
      const plan = planPreparacion(menu);
      if (!plan.length) return vacio('reloj', 'Sin plan todavía', 'Añade platos y Bocao te dirá qué conviene preparar antes.');
      return `<p class="suave">Calculado con el reposo y los temporizadores de cada receta.</p>
        ${plan.map((e) => `<h3 class="seccion">${e.titulo}</h3><div class="lista-recetas">${e.platos.map(({ r, motivo }) => `<a class="fila-receta" href="#/receta/${encodeURIComponent(r.id)}">
          <div class="foto ${claseFoto(r.id)}">${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" alt="" loading="lazy">` : ''}</div>
          <div><h4>${esc(r.nombre)}</h4><small>${esc(motivo)}</small></div></a>`).join('')}</div>`).join('')}`;
    }
    if (!menu.platos.length) return vacio('cocinar', 'Menú sin platos', puedeEditar() ? 'Añade platos con el botón de abajo o desde el botón Guardar de cualquier receta.' : 'Este menú aún no tiene platos que puedas ver.');
    const reparto = menu.comensales && menu.platos.length > 1 ? `<label class="fila-reparto"><span><b>Repartir raciones entre los platos</b><small>${menu.reparto === false ? 'Cada plato se hace para los ' + menu.comensales + ' comensales' : 'Con varios platos en un apartado, cada uno se hace para una parte'}</small></span>
      <input type="checkbox" class="interruptor" id="b-reparto" ${menu.reparto === false ? '' : 'checked'} ${puedeEditar() ? '' : 'disabled'}></label>` : '';
    return reparto + (puedeEditar() ? '<p class="suave pequeno">Arrastra el asa para ordenar un plato o soltarlo en otro apartado. Toca {aj} para cambiar sus raciones.</p>'.replace('{aj}', icono('ajustes')) : '') + catalogo().apartados.map(([k, t]) => {
      const platos = menu.platos.filter((p) => p.apartado === k);
      if (!platos.length && !puedeEditar()) return '';
      const reordenable = puedeEditar() && !ordenando;
      return `<section class="apartado-menu"><h3 class="seccion">${esc(t)}</h3><ul class="lista-recetas lista-menu-ordenable" data-apartado="${esc(k)}">${platos.map((p, i) => {
        if (p.libre) return `<li class="fila-plato${reordenable ? ' con-asa' : ''}" data-id-plato="${esc(p.id)}">${reordenable ? asaOrden(i, p.nombre) : ''}<div class="fila-receta fila-libre">
          <div class="foto foto-libre">${icono('bandeja')}</div>
          <div><h4>${esc(p.nombre)}</h4><small>${[p.trae ? 'Lo trae ' + esc(p.trae) : 'Sin receta', p.nota ? esc(p.nota) : ''].filter(Boolean).join('<span class="punto">·</span>')}</small></div></div>
          ${puedeEditar() ? `<button class="boton-icono plano" data-libre="${esc(p.id)}" aria-label="Opciones del plato">${icono('ajustes')}</button>` : ''}</li>`;
        const r = p.receta, rac = racionesPlato(menu, p), factor = rac && r.raciones ? rac / r.raciones : null;
        return `<li class="fila-plato${reordenable ? ' con-asa' : ''}" data-id-plato="${esc(p.id)}">${reordenable ? asaOrden(i, r.nombre) : ''}<a class="fila-receta" href="#/receta/${encodeURIComponent(r.id)}${rac ? '/' + rac : ''}">
          <div class="foto ${claseFoto(r.id)}">${r.foto_archivo_id ? `<img data-foto="${esc(r.foto_archivo_id)}" alt="" loading="lazy">` : ''}</div>
          <div><h4>${esc(r.nombre)}</h4><small>${[r.t_total_min ? icono('reloj') + minutos(r.t_total_min) : '', r.raciones ? 'Receta para ' + r.raciones : ''].filter(Boolean).join('<span class="punto">·</span>')}</small>${enviadas[r.id] ? `<span class="chip-en-lista">${icono('check')}En la lista</span>` : ''}</div>
          ${rac ? `<div class="rac-plato${p.raciones_fijas ? ' fija' : ''}"><b>${rac} rac.</b><small>${p.raciones_fijas ? 'a mano' : factor && Math.abs(factor - 1) > 0.01 ? '×' + String(Math.round(factor * 10) / 10).replace('.', ',') : '×1'}</small></div>` : ''}</a>
          ${puedeEditar() ? `<button class="boton-icono plano" data-plato="${esc(r.id)}" aria-label="Opciones del plato">${icono('ajustes')}</button>` : ''}</li>`;
      }).join('')}</ul><p class="apartado-vacio pequeno">Suelta un plato aquí</p></section>`;
    }).join('');
  };

  const pintar = () => {
    if (!vigente()) return;
    if (!menu) { $app.innerHTML = '<div class="contenido"><div class="esqueleto esqueleto-alto"></div><div class="esqueleto esqueleto-bajo"></div></div>'; return; }
    $app.innerHTML = `<div class="contenido">
      <div class="barra-superior"><a class="boton-icono" href="#/menus" aria-label="Volver">${icono('atras')}</a>
        <span class="fila">${puedeEditar() ? `<button class="boton-icono" id="b-editar-menu" aria-label="Editar menú">${icono('editar')}</button>` : ''}
        ${menu.mia ? `<button class="boton-icono" id="b-borrar-menu" aria-label="Borrar menú">${icono('papelera')}</button>` : ''}</span></div>
      <section class="heroe heroe-menu">
        <span class="etiqueta">${menu.fecha ? esc(fechaBonita(menu.fecha)) : 'Menú'}${menu.mia && menu.visibilidad !== 'TODOS' && !menu.compartido_con ? '' : ' · ' + esc(textoCompartido(menu))}</span>
        <h1 class="heroe-titulo">${esc(menu.nombre)}</h1>
        <div class="raciones raciones-heroe"><span>Comensales</span>
          <div class="contador"><button id="c-menos" aria-label="Menos comensales" ${puedeEditar() ? '' : 'disabled'}>−</button><b>${menu.comensales || '—'}</b><button id="c-mas" aria-label="Más comensales" ${puedeEditar() ? '' : 'disabled'}>+</button></div></div>
        ${menu.notas ? `<p class="notas-menu">${esc(menu.notas)}</p>` : ''}
      </section>
      <div class="segmentado segmentado-3" role="tablist">
        ${[['platos', 'Platos', 'libro'], ['compra', 'Compra', 'check'], ['plan', 'Plan', 'reloj']].map(([k, t, i]) => `<button role="tab" data-pestana="${k}" aria-checked="${pestana === k}">${icono(i)}${t}</button>`).join('')}
      </div>
      <div id="contenido-menu">${contenido()}</div>
      ${menu.platos_ocultos ? `<p class="nota">${icono('candado')}<span>${menu.platos_ocultos} plato(s) de este menú son recetas que no puedes ver.</span></p>` : ''}
      ${puedeEditar() && pestana === 'platos' ? `<button class="boton boton-ancho" id="b-anadir-plato">${icono('mas')}Añadir plato</button>` : ''}
    </div>`;
    enlazar();
  };

  const enlazar = () => {
    $app.querySelectorAll('[data-pestana]').forEach((b) => { b.onclick = () => { pestana = b.dataset.pestana; history.replaceState(null, '', `#/menu/${encodeURIComponent(id)}${pestana === 'platos' ? '' : '/' + pestana}`); pintar(); }; });
    const cambiar = (d) => { menu.comensales = Math.max(1, Math.min(200, (menu.comensales || 0) + d)); escribir(CLAVE_MENU(id), menu); pintar(); guardarComensales(); };
    const $m = document.getElementById('c-menos'), $p = document.getElementById('c-mas');
    if (puedeEditar()) { $m.onclick = () => cambiar(-1); $p.onclick = () => cambiar(+1); }
    const $e = document.getElementById('b-editar-menu');
    if ($e) $e.onclick = () => editarMenu(menu, () => cargar());
    const $bm = document.getElementById('b-borrar-menu');
    if ($bm) $bm.onclick = () => borrarMenu(menu);
    const $a = document.getElementById('b-anadir-plato');
    if ($a) $a.onclick = () => elegirPlato(menu, () => cargar());
    $app.querySelectorAll('[data-plato]').forEach((b) => { b.onclick = () => opcionesPlato(menu, b.dataset.plato, () => cargar()); });
    const $rep = document.getElementById('b-reparto');
    if ($rep && puedeEditar()) $rep.onchange = async () => {
      menu.reparto = $rep.checked; escribir(CLAVE_MENU(id), menu); pintar();
      try { await Api.llamar('menus.guardar', { id: menu.id, nombre: menu.nombre, fecha: menu.fecha, comensales: menu.comensales, notas: menu.notas, reparto: menu.reparto }); }
      catch (e) { aviso(textoError(e), 'error'); cargar(); }
    };
    $app.querySelectorAll('[data-libre]').forEach((b) => { b.onclick = () => editarLibre(menu, menu.platos.find((p) => p.id === b.dataset.libre), null, () => cargar()); });
    const zonas = [...$app.querySelectorAll('[data-apartado]')];
    if (puedeEditar() && !ordenando) zonas.forEach(lista => {
      const apartado = lista.dataset.apartado;
      const platos = menu.platos.filter(p => p.apartado === apartado);
      enlazarOrden(lista, platos, async (orden, foco, destino = apartado, platoId) => {
        if (ordenando) return;
        ordenando = true;
        const version = menu.version;
        try {
          const { datos } = await Api.llamar('menus.ordenarPlatos', { menu_id: id, apartado: destino, orden, version, plato_id: platoId });
          if (menu.version === version) {
            const porId = new Map(menu.platos.map(p => [p.id, p]));
            const otros = menu.platos.filter(p => p.apartado !== destino && p.id !== platoId);
            menu.platos = [...otros, ...orden.map(id => ({ ...porId.get(id), apartado: destino }))];
            menu.version = datos.version;
            escribir(CLAVE_MENU(id), menu);
          }
        } catch (e) {
          aviso(textoError(e), 'error');
          if (e.codigo === 'conflicto') await cargar().catch(() => {});
        } finally {
          ordenando = false;
          pintar();
          if (vigente() && foco !== undefined) $app.querySelector(`[data-apartado="${apartado}"] [data-indice="${foco}"]`)?.focus();
        }
      }, zonas);
    });
    $app.querySelectorAll('[data-compra]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.compra, ahora = !marcados.has(k);
        ahora ? marcados.add(k) : marcados.delete(k);
        b.classList.toggle('hecho', ahora); b.setAttribute('aria-pressed', ahora);
        escribir(CLAVE_COLA_MENU(id), [...leer(CLAVE_COLA_MENU(id), []), { clave: k, comprado: ahora }]);
        enviarMarcas().catch(() => {});
      };
    });
    const texto = () => `${menu.nombre}${menu.comensales ? ` (${menu.comensales} comensales)` : ''}\n` + listaCompra(menu).filter((it) => !marcados.has(it.clave)).map((it) => `• ${it.nombre}${it.cant ? ': ' + it.cant : ''}`).join('\n');
    const $c = document.getElementById('b-copiar');
    if ($c) $c.onclick = async () => { try { await navigator.clipboard.writeText(texto()); aviso('Lista copiada: pégala en WhatsApp o en Notas'); } catch (e) { aviso('No se ha podido copiar', 'error'); } };
    const $s = document.getElementById('b-compartir');
    if ($s) $s.onclick = () => navigator.share({ title: menu.nombre, text: texto() }).catch(() => {});
    const $d = document.getElementById('b-desmarcar');
    if ($d) $d.onclick = () => {
      escribir(CLAVE_COLA_MENU(id), [...leer(CLAVE_COLA_MENU(id), []), { claves: [...marcados], comprado: false }]);
      marcados.clear(); pintar(); enviarMarcas().catch(() => {});
    };
    const $ac = document.getElementById('b-a-compra');
    if ($ac) $ac.onclick = (ev) => ocupado(ev.currentTarget, async () => {
      // 0.19: cada plato por separado (para saber cuáles están ya en la lista) y solo los que faltan
      const envios = menu.platos.filter((p) => !p.libre && !enviadas[p.receta.id]).map((p) => {
        const rac = racionesPlato(menu, p);
        return { receta_id: p.receta.id, raciones: rac || p.receta.raciones || null, menu_id: menu.id, items: ingredientesParaCompra([{ receta: p.receta, factor: factorPlato(menu, p) }]) };
      }).filter((e) => e.items.length);
      if (!envios.length) { aviso('Todo el menú está ya en tu lista'); return; }
      try { avisoEnvio(await anadirACompra(null, envios)); await cargarEnviadas(); pintar(); } catch (e) { aviso(textoError(e), 'error'); }
    });
  };

  /** Envía las marcas de la compra pendientes (también sin conexión: se reintenta al volver a cargar). */
  const enviarMarcas = async () => {
    const viejas = leer(CLAVE_COMPRA(id), []);
    if (viejas.length) { escribir(CLAVE_COLA_MENU(id), [{ claves: viejas, comprado: true }, ...leer(CLAVE_COLA_MENU(id), [])]); try { localStorage.removeItem(CLAVE_COMPRA(id)); } catch (e) { /* */ } }
    let cola = leer(CLAVE_COLA_MENU(id), []);
    while (cola.length) {
      const op = cola[0];
      try { const r = await Api.llamar('menus.marcarCompra', { menu_id: id, ...op }); if (cola.length === 1 && menu) menu.compra_marcados = r.datos.marcados; }
      catch (e) { if (e.codigo === 'red' || e.codigo === 'http' || e.codigo === 'ocupado') return; }
      cola = leer(CLAVE_COLA_MENU(id), []).slice(1);
      escribir(CLAVE_COLA_MENU(id), cola);
    }
  };

  // 0.19: qué platos están ya en tu lista de la compra (se pide aparte y no retrasa el menú)
  const recetasMenu = () => menu.platos.filter((p) => !p.libre).map((p) => p.receta);
  const pendientes = () => recetasMenu().filter((r) => !enviadas[r.id]);
  const botonPasar = () => {
    const total = recetasMenu().length, faltan = pendientes().length;
    if (!total) return '';
    if (!faltan) return `<div class="todo-en-lista">${icono('check')}<div><b>Todo el menú está en tu lista</b><small>Podrás volver a pasarlo cuando hayas comprado lo suyo o vacíes la lista.</small></div></div>`;
    return `<button class="boton boton-ancho" id="b-a-compra">${icono('carrito')}${faltan === total ? 'Pasar a mi lista de la compra' : `Pasar a mi lista (${faltan} plato${faltan === 1 ? '' : 's'} pendiente${faltan === 1 ? '' : 's'})`}</button>`;
  };
  const cargarEnviadas = async () => {
    if (!menu) return;
    const antes = JSON.stringify(Object.keys(enviadas).sort());
    enviadas = await recetasEnLista(recetasMenu().map((r) => r.id));
    if (JSON.stringify(Object.keys(enviadas).sort()) !== antes && vigente() && !document.querySelector('.hoja-panel')) pintar();
  };

  const cargar = async (silencioso) => {
    try {
      await enviarMarcas().catch(() => {});
      menu = (await Api.llamar('menus.ver', { id })).datos;
      marcados.clear(); (menu.compra_marcados || []).forEach((k) => marcados.add(k));
      leer(CLAVE_COLA_MENU(id), []).forEach((op) => (op.claves || [op.clave]).forEach((k) => (op.comprado === false ? marcados.delete(k) : marcados.add(k))));
      if (silencioso && (pestana !== 'compra' || document.querySelector('.hoja-panel'))) { escribir(CLAVE_MENU(id), menu); return; }
      escribir(CLAVE_MENU(id), menu);
      pintar();
      cargarEnviadas().catch(() => {});
    } catch (e) {
      if (e.codigo === 'red' && menu) { if (!silencioso) aviso('Sin conexión: ves la última copia guardada'); return; }
      if (silencioso) return;
      if (e.codigo === 'no_encontrado') { if (vigente()) $app.innerHTML = `<div class="contenido">${vacio('cocinar', 'Menú no disponible', esc(e.mensaje))}<a class="boton boton-sec boton-ancho" href="#/menus">Ver menús</a></div>`; return; }
      throw e;
    }
  };
  pintar();
  await cargar();
  // En la pestaña Compra se refresca cada 20 s para ver lo que marcan los demás
  relojCompra = setInterval(() => {
    if (!vigente()) { clearInterval(relojCompra); return; }
    if (pestana === 'compra' && document.visibilityState === 'visible') cargar(true).catch(() => {});
  }, 20000);
}

/** Hoja para buscar una receta y añadirla al menú. */
function elegirPlato(menu, alTerminar) {
  const dentro = new Set(menu.platos.filter((p) => !p.libre).map((p) => p.receta.id));
  const panel = abrirHoja(`<h2 class="hoja-titulo">Añadir plato</h2>
    <div class="segmentado" role="radiogroup">
      <button type="button" role="radio" aria-checked="true">${icono('libro')}Receta</button>
      <button type="button" role="radio" aria-checked="false" id="p-libre">${icono('bandeja')}Sin receta</button></div>
    <p class="suave pequeno separado">¿Lo trae alguien o lo compráis hecho? Elige <b>Sin receta</b>.</p>
    <label class="buscador"><span class="sr">Buscar</span>${icono('buscar')}<input id="p-q" type="search" placeholder="Plato, ingrediente, categoría…" autocomplete="off"></label>
    <div class="lista-elegir" id="p-lista"></div>
    <button class="boton boton-sec boton-ancho" data-cerrar>Listo</button>`);
  const pintarLista = () => {
    const q = panel.querySelector('#p-q').value;
    const recetas = ((Estado.inicio && Estado.inicio.recetas) || []).filter((r) => coincide(r, q)).slice(0, 40);
    panel.querySelector('#p-lista').innerHTML = recetas.map((r) => `<button class="fila-elegir" data-elegir="${esc(r.id)}" ${dentro.has(r.id) ? 'disabled' : ''}>
      <span><b>${esc(r.nombre)}</b><small>${esc(nombreApartado(apartadoDe(r)))}${r.autor ? ' · ' + esc(r.autor) : ''}</small></span>${dentro.has(r.id) ? icono('check') : icono('mas')}</button>`).join('') || '<p class="suave">Sin resultados.</p>';
    panel.querySelectorAll('[data-elegir]').forEach((b) => {
      b.onclick = () => ocupado(b, async () => {
        try { await Api.llamar('menus.plato', { menu_id: menu.id, receta_id: b.dataset.elegir }); dentro.add(b.dataset.elegir); aviso('Plato añadido'); pintarLista(); Estado.refrescar(true).catch(() => {}); alTerminar(); }
        catch (e) { aviso(textoError(e), 'error'); }
      });
    });
  };
  panel.querySelector('#p-q').oninput = pintarLista;
  panel.querySelector('#p-libre').onclick = () => editarLibre(menu, null, null, alTerminar);
  pintarLista();
}

/** Plato sin receta (0.14): nombre, apartado, quién lo trae y nota. Nuevo (p = null) o para cambiarlo. */
function editarLibre(menu, p, _, alTerminar) {
  const apartadoInicial = p ? p.apartado : 'postres';
  const panel = abrirHoja(`<h2 class="hoja-titulo">${p ? 'Plato sin receta' : 'Añadir plato sin receta'}</h2>
    <form id="f-libre" class="formulario">
      <label class="etiqueta-campo" for="l-nombre">Plato</label>
      <input id="l-nombre" maxlength="80" required autocomplete="off" placeholder="Tarta de queso, turrón, vino…" value="${p ? esc(p.nombre) : ''}">
      <label class="etiqueta-campo" for="l-trae">¿Quién lo trae?</label>
      <input id="l-trae" maxlength="60" autocomplete="off" placeholder="Ana, los compañeros, la pastelería…" value="${p ? esc(p.trae) : ''}">
      <label class="etiqueta-campo" for="l-nota">Nota <span class="suave">(opcional)</span></label>
      <input id="l-nota" maxlength="120" autocomplete="off" placeholder="Para 12, sin gluten…" value="${p ? esc(p.nota) : ''}">
      <label class="etiqueta-campo">Apartado</label>
      <div class="lista-casillas">${catalogo().apartados.map(([k, t]) => `<label class="casilla"><input type="radio" name="l-apartado" value="${k}" ${apartadoInicial === k ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      <p class="suave pequeno">No va a la lista de la compra.</p>
      <button class="boton boton-ancho" type="submit">${p ? 'Guardar' : 'Añadir al menú'}</button>
      ${p ? `<button class="boton boton-contorno boton-ancho peligro" type="button" id="l-quitar">${icono('cerrar')}Quitar del menú</button>` : ''}
      <button class="boton boton-sec boton-ancho" type="button" data-cerrar>Cancelar</button>
    </form>`);
  setTimeout(() => panel.querySelector('#l-nombre').focus(), 50);
  const terminar = (texto) => { cerrarHoja(); aviso(texto); Estado.refrescar(true).catch(() => {}); alTerminar(); };
  panel.querySelector('#f-libre').onsubmit = (ev) => {
    ev.preventDefault();
    const nombre = panel.querySelector('#l-nombre').value.trim();
    if (!nombre) { aviso('Escribe el nombre del plato', 'error'); return; }
    ocupado(ev.submitter || panel.querySelector('[type=submit]'), async () => {
      try {
        await Api.llamar('menus.platoLibre', { menu_id: menu.id, id: p ? p.id : undefined, nombre, trae: panel.querySelector('#l-trae').value.trim(),
          nota: panel.querySelector('#l-nota').value.trim(), apartado: (panel.querySelector('[name=l-apartado]:checked') || {}).value || 'otros' });
        terminar(p ? 'Guardado' : 'Plato añadido');
      } catch (e) { aviso(textoError(e), 'error'); }
    });
  };
  const $q = panel.querySelector('#l-quitar');
  if ($q) $q.onclick = (ev) => ocupado(ev.currentTarget, async () => {
    try { await Api.llamar('menus.platoLibre', { menu_id: menu.id, id: p.id, quitar: true }); terminar('Plato quitado'); }
    catch (e) { aviso(textoError(e), 'error'); }
  });
}

/** Mover un plato de apartado o quitarlo. */
function opcionesPlato(menu, recetaId, alTerminar) {
  const p = menu.platos.find((x) => x.receta && x.receta.id === recetaId);
  const reparto = (() => { const q = { ...p, raciones_fijas: null }; return racionesPlato(menu, q); })();
  let n = racionesPlato(menu, p) || p.receta.raciones || 1;
  const panel = abrirHoja(`<h2 class="hoja-titulo">${esc(p.receta.nombre)}</h2>
    ${menu.comensales ? `<label class="etiqueta-campo">Raciones de este plato</label>
    <div class="raciones"><span>${p.receta.raciones ? 'Receta para ' + p.receta.raciones : 'Raciones'}</span><div class="contador"><button type="button" id="pl-menos" aria-label="Menos">−</button><b id="pl-n">${n}</b><button type="button" id="pl-mas" aria-label="Más">+</button></div></div>
    <p class="suave pequeno" id="pl-info"></p>
    <div class="fila-botones"><button class="boton" id="pl-guardar-rac">Usar estas raciones</button>${p.raciones_fijas ? `<button class="boton boton-sec" id="pl-reparto">Volver al reparto (${reparto})</button>` : ''}</div>` : ''}
    <label class="etiqueta-campo">Apartado</label>
    <div class="lista-casillas">${catalogo().apartados.map(([k, t]) => `<label class="casilla"><input type="radio" name="apartado" value="${k}" ${p.apartado === k ? 'checked' : ''}> ${t}</label>`).join('')}</div>
    <button class="boton boton-contorno boton-ancho peligro" id="pl-quitar">${icono('cerrar')}Quitar del menú</button>
    <button class="boton boton-sec boton-ancho" data-cerrar>Listo</button>`);
  panel.querySelectorAll('[name=apartado]').forEach((r) => {
    r.onchange = async () => {
      try { await Api.llamar('menus.plato', { menu_id: menu.id, receta_id: recetaId, apartado: r.value }); cerrarHoja(); alTerminar(); }
      catch (e) { aviso(textoError(e), 'error'); }
    };
  });
  if (menu.comensales) {
    const info = () => {
      panel.querySelector('#pl-n').textContent = n;
      const f = p.receta.raciones ? n / p.receta.raciones : null;
      panel.querySelector('#pl-info').textContent = `${f && Math.abs(f - 1) > 0.01 ? 'Multiplica la receta ×' + String(Math.round(f * 10) / 10).replace('.', ',') + '. ' : ''}Con el reparto le tocarían ${reparto}.`;
    };
    panel.querySelector('#pl-menos').onclick = () => { n = Math.max(1, n - 1); info(); };
    panel.querySelector('#pl-mas').onclick = () => { n = Math.min(200, n + 1); info(); };
    const fijar = (raciones, msg) => async (ev) => ocupado(ev.currentTarget, async () => {
      try { await Api.llamar('menus.platoRaciones', { menu_id: menu.id, id: p.id, raciones }); cerrarHoja(); aviso(msg); alTerminar(); }
      catch (e) { aviso(textoError(e), 'error'); }
    });
    panel.querySelector('#pl-guardar-rac').onclick = (ev) => (n === reparto && !p.raciones_fijas ? (cerrarHoja(), undefined) : fijar(n, `${n} raciones para ${p.receta.nombre}`)(ev));
    const $vr = panel.querySelector('#pl-reparto');
    if ($vr) $vr.onclick = fijar(null, 'Vuelve al reparto');
    info();
  }
  panel.querySelector('#pl-quitar').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    try { await Api.llamar('menus.plato', { menu_id: menu.id, receta_id: recetaId, quitar: true }); cerrarHoja(); aviso('Plato quitado'); Estado.refrescar(true).catch(() => {}); alTerminar(); }
    catch (e) { aviso(textoError(e), 'error'); }
  });
}
