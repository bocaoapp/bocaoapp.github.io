// Lista de la compra y despensa (0.11). Una lista por persona, compartible con «¿Quién la ve?».
// Se ordena por secciones del súper; lo de la despensa sale aparte. Lo marcado se envía al servidor y,
// si no hay conexión (en el súper pasa), se guarda en una cola y se envía al volver. Mientras la pantalla
// está abierta se refresca cada 15 s para ver lo que marcan los demás.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, vacio, aviso, textoError, abrirHoja, cerrarHoja, ocupado, cantidad, unidad } from '../ui.js';
import { montarCompartir } from './compartir-con.js';

const CLAVE_COPIA = 'bocao_compra_copia';
const CLAVE_COLA = 'bocao_compra_cola';
const CLAVE_LISTA = 'bocao_compra_lista';
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o privado */ } };

const ICONO_SECCION = { fruteria: 'hoja', carniceria: 'cocinar', pescaderia: 'gota', lacteos: 'huevo', panaderia: 'trigo', despensa: 'bandeja', congelados: 'estrella', bebidas: 'gota', otros: 'carrito' };

const POR_UNIDADES = ['', 'unidad', 'diente', 'lata', 'sobre', 'manojo', 'rama', 'hoja', 'loncha', 'rebanada', 'vaso', 'puñado'];
const BASE = { kg: ['g', 1000], g: ['g', 1], l: ['ml', 1000], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100] };

/** «500 g», «1,3 kg», «3», «2 latas». Lo que se compra por unidades se redondea hacia arriba. */
export function textoCantidad(n, u) {
  if (n === null || n === undefined || n === '') return '';
  if (u === 'g' && n >= 1000) { n /= 1000; u = 'kg'; }
  if (u === 'ml' && n >= 1000) { n /= 1000; u = 'l'; }
  if (POR_UNIDADES.includes(u || '')) n = Math.ceil(n - 0.05);
  return `${cantidad(n, u)} ${unidad(u, n)}`.trim();
}

/**
 * Clave para juntar ingredientes, igual que en el servidor (claveCompra_): sin tildes ni paréntesis, en singular y sin
 * tallas ni tamaños. «Huevos L o XL» → «huevo», «Tomates cherry (maduros)» → «tomate cherry». (0.15.3)
 */
const singular = (w) => (w.length > 4 && /ces$/.test(w) ? w.slice(0, -3) + 'z' : w.length > 4 && /[rlndj]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) ? w.slice(0, -1) : w);
export function claveCompra(nombre) {
  let t = String(nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const sinTalla = (' ' + t + ' ').replace(/ (talla )?(xs|s|m|l|xl|xxl)( o (xs|s|m|l|xl|xxl))* /g, ' ')
    .replace(/ (grandes?|medianos?|medianas?|pequenos?|pequenas?|hermosos?) /g, ' ').trim();
  if (sinTalla) t = sinTalla;
  return t.split(' ').filter(Boolean).map(singular).join(' ');
}

/** Ingredientes de varias recetas con su factor, sumados por nombre y unidad base: [{ nombre, cantidad, unidad, origen }]. */
export function ingredientesParaCompra(platos) {
  const items = new Map();
  platos.forEach(({ receta: r, factor }) => {
    (r.ingredientes || []).forEach((i) => {
      if (!i.nombre) return;
      const tiene = i.cantidad !== null && i.cantidad !== undefined && i.cantidad !== '';
      const [u, mult] = BASE[i.unidad] || [i.unidad || '', 1];
      const clave = claveCompra(i.nombre) + '|' + (tiene ? u : '-');
      const it = items.get(clave) || { nombre: i.nombre, unidad: tiene ? u : '', cantidad: tiene ? 0 : null, origen: [] };
      if (tiene) it.cantidad += Number(i.cantidad) * mult * (factor || 1);
      if (!it.origen.includes(r.nombre)) it.origen.push(r.nombre);
      items.set(clave, it);
    });
  });
  return [...items.values()].map((it) => ({ ...it, cantidad: it.cantidad === null ? null : Math.round(it.cantidad * 1000) / 1000, origen: it.origen.join('; ') }));
}

/** Añade a mi lista (o a la última lista abierta en la que puedo editar). Devuelve cuántas cosas. */
export async function anadirACompra(items, envios) {
  const lista = leer(CLAVE_LISTA, '');
  const datos = envios ? { envios } : { items };
  let res;
  try { res = await Api.llamar('compra.anadir', { lista_id: lista || undefined, ...datos }); }
  catch (e) {
    if (lista && (e.codigo === 'no_encontrado' || e.codigo === 'sin_permiso')) { escribir(CLAVE_LISTA, ''); res = await Api.llamar('compra.anadir', datos); }
    else throw e;
  }
  escribir(CLAVE_COPIA, res.datos);
  return envios ? res.datos : res.datos.anadidas;
}

/** 0.19: qué recetas están ya en tu lista: { receta_id: { id, raciones, fecha, menu, plan, por } }. */
export async function recetasEnLista(ids) {
  if (!ids.length) return {};
  const lista = leer(CLAVE_LISTA, '');
  try { return (await Api.llamar('compra.enviadas', { lista_id: lista || undefined, receta_ids: ids })).datos.envios || {}; }
  catch (e) { return {}; }
}

/** 0.19: quita de la lista lo que añadió una receta. */
export async function quitarDeLista(envioId) {
  const res = await Api.llamar('compra.quitarEnvio', { envio_id: envioId });
  escribir(CLAVE_COPIA, res.datos);
  Estado.actualizadoEn = 0;
  return res.datos;
}

/** 0.19: «Pasada el 19 de diciembre · 8 raciones · desde el menú Navidad · por Ana». */
export function textoEnvio(e) {
  const f = new Date(e.fecha);
  const hoy = new Date(), ayer = new Date(Date.now() - 86400000);
  const dia = f.toDateString() === hoy.toDateString() ? 'hoy' : f.toDateString() === ayer.toDateString() ? 'ayer' : 'el ' + f.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  return [`Pasada ${dia}`, e.raciones ? `${e.raciones} raciones` : '', e.menu ? `desde el menú «${e.menu}»` : e.plan ? 'desde el plan de la semana' : '', e.por ? `por ${e.por}` : ''].filter(Boolean).join(' · ');
}

/** 0.19: aviso tras pasar recetas. */
export function avisoEnvio(d) {
  const ya = d.ya_en_lista || [];
  if (!d.recetas_pasadas && ya.length) { aviso(ya.length === 1 ? `«${ya[0]}» ya estaba en tu lista` : `Ya estaban todas en tu lista`); return; }
  aviso(`${d.anadidas} cosa${d.anadidas === 1 ? '' : 's'} añadida${d.anadidas === 1 ? '' : 's'} a la lista${ya.length ? ` · ${ya.length === 1 ? '«' + ya[0] + '» ya estaba' : ya.length + ' recetas ya estaban'}` : ''}`);
  Estado.actualizadoEn = 0;
}

/** Botón para avisos: «Añadido a la compra · Ver». */
export function avisoAnadido(n) { aviso(`${n} cosa${n === 1 ? '' : 's'} añadida${n === 1 ? '' : 's'} a la lista de la compra`); }

/* ---------- Cola de marcas sin conexión ---------- */

async function enviarCola() {
  let cola = leer(CLAVE_COLA, []);
  while (cola.length) {
    const op = cola[0];
    try { await Api.llamar('compra.marcar', op); }
    catch (e) { if (e.codigo === 'red' || e.codigo === 'http' || e.codigo === 'ocupado') return false; } // se intenta luego
    cola = leer(CLAVE_COLA, []).slice(1);
    escribir(CLAVE_COLA, cola);
  }
  return true;
}
window.addEventListener('online', () => { enviarCola().catch(() => {}); });

/* ---------- Pantalla ---------- */

/** «2 l leche», «leche 2 l», «3 huevos», «papel de cocina». */
function leerEntrada(t) {
  t = t.trim().replace(/\s+/g, ' ');
  const U = '(kg|g|gr|grs|gramos?|l|litros?|ml|cl|dl|ud|uds|unidades?|latas?|paquetes?|botes?|botellas?|docenas?)';
  let m = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*${U}?\\.?\\s+(?:de\\s+)?(.+)$`, 'i')) || null;
  let n, u, nombre;
  if (m) { [, n, u, nombre] = m; }
  else if ((m = t.match(new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*${U}?\\.?$`, 'i')))) { [, nombre, n, u] = m; }
  else return { nombre: t };
  u = (u || '').toLowerCase();
  const NORM = { gr: 'g', grs: 'g', gramo: 'g', gramos: 'g', litro: 'l', litros: 'l', ud: '', uds: '', unidad: '', unidades: '', docena: 'docena', docenas: 'docena' };
  u = u in NORM ? NORM[u] : u.replace(/s$/, '');
  let cant = Number(String(n).replace(',', '.'));
  if (u === 'docena') { cant *= 12; u = ''; }
  return { nombre, cantidad: cant, unidad: u };
}

export async function pintarCompra($app, params, vigente) {
  Estado.actualizadoEn = 0; // 0.17: al volver al inicio se vuelve a pedir lo que falta de la compra
  let datos = leer(CLAVE_COPIA, null);
  let listaId = params[0] || leer(CLAVE_LISTA, '') || '';
  let verDespensa = false;
  let reloj = null;

  const puede = () => datos && (datos.lista.mia || datos.lista.permiso === 'EDITAR');
  const ocupada = () => document.querySelector('.hoja-panel') || (document.activeElement && document.activeElement.id === 'c-nuevo' && document.activeElement.value);

  const linea = (it) => {
    // Como mucho dos líneas: «Nombre  cantidad» y, debajo, quién lo cogió y la receta (cortada con «…» si no cabe)
    const cant = textoCantidad(it.cantidad, it.unidad);
    const recetas = it.origen ? it.origen.split(/;\s*/).filter(Boolean) : [];
    const quien = it.comprado && it.comprado_por ? '✓ ' + it.comprado_por : '';
    // Primero la receta (se corta con «…»), luego «+N» si es de varias y, al final, quién lo cogió
    const sub = quien || recetas.length ? `${recetas.length ? `<span class="receta-item">${esc(recetas[0])}</span>` : ''}${recetas.length > 1 ? `<span class="mas-item">+${recetas.length - 1}</span>` : ''}${quien ? `<span class="quien-item">${recetas.length ? '· ' : ''}${esc(quien)}</span>` : ''}` : '';
    return `<li class="item-compra${it.comprado ? ' hecho' : ''}">
      <button class="ing ${it.comprado ? 'hecho' : ''}" data-marcar="${esc(it.id)}" aria-pressed="${it.comprado}" ${puede() ? '' : 'disabled'}${recetas.length ? ` title="${esc(recetas.join(', '))}"` : ''}>
        <div class="texto-item"><span class="linea-item"><b>${esc(it.nombre)}</b>${cant ? `<span class="cant-item">${esc(cant)}</span>` : ''}</span>${sub ? `<small class="sub-item">${sub}</small>` : ''}</div><span class="marca">${icono('check')}</span></button>
      ${puede() ? `<button class="boton-icono plano" data-opciones="${esc(it.id)}" aria-label="Opciones de ${esc(it.nombre)}">${icono('ajustes')}</button>` : ''}</li>`;
  };

  const cuerpo = () => {
    const pendientes = datos.items.filter((x) => !x.en_despensa);
    const tengo = datos.items.filter((x) => x.en_despensa && !x.comprado);
    const secciones = datos.secciones.map(([k, t]) => {
      const its = pendientes.filter((x) => x.seccion === k).sort((a, b) => (a.comprado - b.comprado) || a.nombre.localeCompare(b.nombre, 'es'));
      const faltan = its.filter((x) => !x.comprado).length;
      return its.length ? `<h3 class="seccion-compra${faltan ? '' : ' completa'}"><span class="ico-seccion">${icono(ICONO_SECCION[k] || 'carrito')}</span><span>${esc(t)}</span>
        <span class="cuenta">${faltan ? faltan : icono('check')}</span></h3><ul class="lista-compra">${its.map(linea).join('')}</ul>` : '';
    }).join('');
    const comprados = datos.items.filter((x) => x.comprado).length;
    return `${puede() ? `<form class="anadir-compra" id="f-anadir"><input id="c-nuevo" autocomplete="off" enterkeyhint="done" placeholder="Añadir… (p. ej. 2 l de leche)" aria-label="Añadir a la lista">
        <button class="boton" type="submit" aria-label="Añadir">${icono('mas')}</button></form>` : ''}
      ${pendientes.length ? secciones : vacio('carrito', 'La lista está vacía', puede() ? 'Escribe arriba lo que necesitas, o usa «Añadir a la compra» en una receta o en un menú.' : 'Cuando añadan cosas, aparecerán aquí.')}
      ${tengo.length ? `<details class="ya-tienes"><summary>${icono('check')}Ya lo tienes en la despensa · ${tengo.length}</summary>
        <ul class="lista-compra">${tengo.map((it) => `<li class="item-compra"><div class="ing"><div><b>${esc(it.nombre)}</b><small>${esc(textoCantidad(it.cantidad, it.unidad))}</small></div></div>
          ${puede() ? `<button class="boton boton-sec boton-peq" data-necesito="${esc(it.id)}">Lo necesito</button>` : ''}</li>`).join('')}</ul></details>` : ''}
      <div class="fila acciones-compra">
        ${pendientes.length ? `<button class="boton boton-sec" id="b-copiar">${icono('texto')}Copiar para WhatsApp</button>` : ''}
        ${puede() && comprados ? `<button class="boton boton-sec" id="b-limpiar">${icono('check')}Quitar lo comprado (${comprados})</button>` : ''}
        ${puede() ? `<button class="boton boton-sec" id="b-despensa">${icono('libro')}Despensa</button>` : ''}
        ${puede() && datos.items.length ? '<button class="boton boton-contorno" id="b-vaciar">Vaciar lista</button>' : ''}
      </div>`;
  };

  const pintar = () => {
    if (!vigente()) return;
    if (!datos) { $app.innerHTML = '<div class="contenido"><div class="esqueleto esqueleto-alto"></div><div class="esqueleto esqueleto-bajo"></div></div>'; return; }
    const l = datos.lista;
    const sub = l.mia ? (l.visibilidad === 'TODOS' ? 'La ven todos' : l.compartido_con ? `Compartida con ${l.compartido_con}` : 'Solo tú') : `De ${l.propietario}${l.permiso === 'EDITAR' ? ' · puedes editar' : ' · solo ver'}`;
    const listas = [{ id: datos.lista.id, mia: l.mia, propietario: l.propietario }, ...datos.otras].sort((a, b) => b.mia - a.mia);
    $app.innerHTML = `<div class="contenido contenido-compra">
      <div class="cab-compra"><div><h1 class="titulo-pagina">Lista de la compra</h1><p class="suave">${esc(sub)}${leer(CLAVE_COLA, []).length ? ' · <b>sin conexión: lo marcado se enviará al volver</b>' : ''}</p></div>
        ${l.mia ? `<button class="boton-icono" id="b-quien" aria-label="Quién ve la lista">${icono('usuarios')}</button>` : ''}</div>
      ${listas.length > 1 ? `<div class="chips-listas" role="tablist">${listas.map((x) => `<button class="chip" role="tab" data-lista="${esc(x.id)}" aria-selected="${x.id === l.id}">${x.mia ? 'Mi lista' : 'De ' + esc(x.propietario)}</button>`).join('')}</div>` : ''}
      <div id="cuerpo-compra">${cuerpo()}</div></div>`;
    enlazar();
  };

  const aplicar = (d) => { datos = d; listaId = d.lista.id; escribir(CLAVE_COPIA, d); escribir(CLAVE_LISTA, d.lista.mia ? '' : d.lista.id); };

  const cargar = async (silencioso) => {
    await enviarCola().catch(() => {});
    try {
      const res = await Api.llamar('compra.ver', { lista_id: listaId || undefined });
      if (silencioso && ocupada()) { aplicar(res.datos); return; }
      aplicar(res.datos); pintar();
    } catch (e) {
      if (e.codigo === 'red') { if (!silencioso && datos) aviso('Sin conexión: ves la última copia guardada'); if (!datos) $app.innerHTML = `<div class="contenido">${vacio('carrito', 'Sin conexión', 'Abre la lista una vez con conexión para tenerla guardada en el móvil.')}</div>`; return; }
      if ((e.codigo === 'no_encontrado' || e.codigo === 'sin_permiso') && listaId) { listaId = ''; escribir(CLAVE_LISTA, ''); return cargar(silencioso); }
      if (!silencioso) aviso(textoError(e), 'error');
    }
  };

  const conVista = async (b, accion, args) => {
    const hacer = async () => { try { aplicar((await Api.llamar(accion, { lista_id: datos.lista.id, ...args })).datos); pintar(); return true; } catch (e) { aviso(textoError(e), 'error'); return false; } };
    return b ? ocupado(b, hacer) : hacer();
  };

  const enlazar = () => {
    $app.querySelectorAll('[data-lista]').forEach((b) => { b.onclick = () => { listaId = b.dataset.lista; datos = null; pintar(); cargar(); }; });
    const $q = document.getElementById('b-quien');
    if ($q) $q.onclick = () => {
      const panel = abrirHoja(`<h2 class="hoja-titulo">¿Quién ve tu lista?</h2><div id="q-compartir"></div>
        <button class="boton boton-ancho" id="q-guardar">Guardar</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
      const comp = montarCompartir(panel.querySelector('#q-compartir'), 'lista', datos.lista.id);
      panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
      panel.querySelector('#q-guardar').onclick = (ev) => ocupado(ev.currentTarget, async () => { if (await comp.guardar(datos.lista.id)) { cerrarHoja(); aviso('Guardado'); cargar(); } });
    };
    const $f = document.getElementById('f-anadir');
    if ($f) $f.onsubmit = (ev) => {
      ev.preventDefault();
      const $i = document.getElementById('c-nuevo'), t = $i.value.trim();
      if (!t) return;
      const partes = t.split(/\s*[,;\n]\s*/).filter(Boolean).map(leerEntrada);
      conVista(null, 'compra.anadir', { items: partes }).then((ok) => { if (ok) { const $n = document.getElementById('c-nuevo'); if ($n) $n.focus(); } });
    };
    $app.querySelectorAll('[data-marcar]').forEach((b) => {
      b.onclick = () => {
        const it = datos.items.find((x) => x.id === b.dataset.marcar);
        if (!it) return;
        it.comprado = !it.comprado; it.comprado_por = it.comprado && datos.lista.mia ? '' : it.comprado_por;
        escribir(CLAVE_COPIA, datos);
        escribir(CLAVE_COLA, [...leer(CLAVE_COLA, []), { lista_id: datos.lista.id, item_id: it.id, comprado: it.comprado }]);
        pintar();
        enviarCola().then(() => { if (vigente()) pintar(); }).catch(() => {});
      };
    });
    $app.querySelectorAll('[data-necesito]').forEach((b) => { b.onclick = () => conVista(b, 'compra.editar', { item_id: b.dataset.necesito, necesario: true }); });
    $app.querySelectorAll('[data-opciones]').forEach((b) => { b.onclick = () => opciones(datos.items.find((x) => x.id === b.dataset.opciones)); });
    const $c = document.getElementById('b-copiar');
    if ($c) $c.onclick = async () => {
      const txt = 'Lista de la compra\n' + datos.secciones.map(([k, t]) => {
        const its = datos.items.filter((x) => x.seccion === k && !x.en_despensa && !x.comprado);
        return its.length ? `\n*${t}*\n` + its.map((x) => `• ${x.nombre}${x.cantidad !== null ? ': ' + textoCantidad(x.cantidad, x.unidad) : ''}`).join('\n') : '';
      }).join('\n');
      try {
        if (navigator.share && /iPhone|iPad|Android/.test(navigator.userAgent)) await navigator.share({ title: 'Lista de la compra', text: txt });
        else { await navigator.clipboard.writeText(txt); aviso('Lista copiada: pégala en WhatsApp o en Notas'); }
      } catch (e) { /* cancelado */ }
    };
    const $l = document.getElementById('b-limpiar');
    if ($l) $l.onclick = (ev) => conVista(ev.currentTarget, 'compra.limpiar', {});
    const $v = document.getElementById('b-vaciar');
    if ($v) $v.onclick = () => {
      const panel = abrirHoja(`<h2 class="hoja-titulo">¿Vaciar la lista?</h2><p class="suave">Se quitan las ${datos.items.length} cosas de la lista${datos.lista.mia ? '' : ' de ' + esc(datos.lista.propietario)}. La despensa no se toca.</p>
        <button class="boton boton-ancho boton-peligro" id="v-si">Vaciar lista</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
      panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
      panel.querySelector('#v-si').onclick = (ev) => conVista(ev.currentTarget, 'compra.limpiar', { todo: true }).then((ok) => ok && cerrarHoja());
    };
    const $d = document.getElementById('b-despensa');
    if ($d) $d.onclick = () => despensa();
  };

  const opciones = (it) => {
    if (!it) return;
    const panel = abrirHoja(`<h2 class="hoja-titulo">${esc(it.nombre)}</h2>
      ${it.origen ? `<p class="suave pequeno">Para: ${esc(it.origen.split(/;\s*/).join(', '))}</p>` : ''}
      <div class="campo"><label for="o-nombre">Nombre</label><input id="o-nombre" maxlength="120" value="${esc(it.nombre)}"></div>
      <div class="campo"><label for="o-cant">Cantidad (opcional)</label><input id="o-cant" inputmode="decimal" value="${esc(textoCantidad(it.cantidad, it.unidad))}" placeholder="p. ej. 500 g, 2, 1 l"></div>
      <div class="campo"><label for="o-sec">Sección del súper</label><select id="o-sec">${datos.secciones.map(([k, t]) => `<option value="${k}" ${k === it.seccion ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <p class="suave pequeno">Si la cambias, Bocao lo recordará la próxima vez.</p></div>
      <button class="boton boton-ancho" id="o-guardar">Guardar</button>
      <button class="boton boton-sec boton-ancho" id="o-despensa">${icono('libro')}Lo tengo siempre: a la despensa</button>
      <button class="boton boton-contorno boton-ancho peligro" id="o-quitar">Quitar de la lista</button>`);
    panel.querySelector('#o-guardar').onclick = (ev) => {
      const nombre = panel.querySelector('#o-nombre').value.trim();
      const c = leerEntrada((panel.querySelector('#o-cant').value.trim() || '') + ' x');
      const args = { item_id: it.id, nombre, seccion: panel.querySelector('#o-sec').value };
      const tc = panel.querySelector('#o-cant').value.trim();
      if (tc !== textoCantidad(it.cantidad, it.unidad)) { args.cantidad = tc ? c.cantidad || '' : ''; args.unidad = tc ? c.unidad || '' : ''; }
      conVista(ev.currentTarget, 'compra.editar', args).then((ok) => ok && cerrarHoja());
    };
    panel.querySelector('#o-despensa').onclick = (ev) => conVista(ev.currentTarget, 'despensa.guardar', { anadir: [it.nombre] }).then((ok) => { if (ok) { cerrarHoja(); aviso(`${it.nombre} está ahora en la despensa`); } });
    panel.querySelector('#o-quitar').onclick = (ev) => conVista(ev.currentTarget, 'compra.editar', { item_id: it.id, quitar: true }).then((ok) => ok && cerrarHoja());
  };

  const despensa = () => {
    const panel = abrirHoja('<h2 class="hoja-titulo">Despensa</h2><div id="d-cuerpo"></div>');
    const pinta = () => {
      panel.querySelector('#d-cuerpo').innerHTML = `<p class="suave">Lo que siempre tienes en casa. No se suma a la compra: sale aparte en «Ya lo tienes».</p>
        <form class="anadir-compra" id="d-form"><input id="d-nuevo" autocomplete="off" placeholder="Añadir (p. ej. orégano)" aria-label="Añadir a la despensa"><button class="boton" type="submit" aria-label="Añadir">${icono('mas')}</button></form>
        <div class="chips-despensa">${datos.despensa.map((d) => `<span class="chip">${esc(d.nombre)}<button type="button" data-quitar-d="${esc(d.clave)}" aria-label="Quitar ${esc(d.nombre)}">${icono('cerrar')}</button></span>`).join('') || '<p class="suave">La despensa está vacía.</p>'}</div>
        <button class="boton boton-sec boton-ancho separado" data-cerrar>Hecho</button>`;
      panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
      panel.querySelector('#d-form').onsubmit = (ev) => {
        ev.preventDefault();
        const v = panel.querySelector('#d-nuevo').value.trim();
        if (v) conVista(null, 'despensa.guardar', { anadir: v.split(/\s*[,;]\s*/).filter(Boolean) }).then((ok) => { if (ok) { pinta(); panel.querySelector('#d-nuevo').focus(); } });
      };
      panel.querySelectorAll('[data-quitar-d]').forEach((b) => { b.onclick = () => conVista(null, 'despensa.guardar', { quitar: [b.dataset.quitarD] }).then((ok) => ok && pinta()); });
    };
    pinta();
  };

  pintar();
  await cargar();
  // Refresco mientras la pantalla esté abierta
  reloj = setInterval(() => {
    if (!vigente()) { clearInterval(reloj); return; }
    if (document.visibilityState === 'visible' && navigator.onLine !== false) cargar(true);
  }, 15000);
}
