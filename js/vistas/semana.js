// Plan de la semana (0.12): de lunes a domingo, comida y cena. En cada hueco, recetas, menús o notas.
// Raciones de la casa (una vez) y por hueco; copiar la semana pasada; pasar los días elegidos a la lista de la compra;
// «¿Quién lo ve?» como los menús. Se refresca cada 20 s para ver lo que ponen los demás.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, vacio, aviso, textoError, abrirHoja, cerrarHoja, ocupado, claseFoto, minutos } from '../ui.js';
import { montarCompartir } from './compartir-con.js';
import { coincide } from './recetario.js';
import { fechaBonita } from './menu.js';

const CLAVE_COPIA = 'bocao_plan_copia';
const CLAVE_PLAN = 'bocao_plan_id';
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o privado */ } };

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const COMIDAS = [['COMIDA', 'comida', 'Comida', 'sol'], ['CENA', 'cena', 'Cena', 'luna']];
const ICONO_TIPO = { receta: 'libro', menu: 'calendario', nota: 'texto' };

const aFecha = (f) => new Date(f + 'T12:00:00');
const sumar = (f, n) => { const d = aFecha(f); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const corta = (f) => aFecha(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
function rango(desde, hasta) {
  const a = aFecha(desde), b = aFecha(hasta);
  const mes = (d) => d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${mes(b)}` : `${a.getDate()} ${mes(a)} – ${b.getDate()} ${mes(b)}`;
}
const raciones = (n) => `${n} ración${n === 1 ? '' : 'es'}`;

/** Recetas que puedo poner: las del recetario y las que me han compartido dentro de algo. */
const recetasElegibles = () => [...((Estado.inicio && Estado.inicio.recetas) || []), ...((Estado.inicio && Estado.inicio.recetas_compartidas) || [])];

export async function pintarSemana($app, params, vigente) {
  let datos = leer(CLAVE_COPIA, null);
  let desde = /^\d{4}-\d{2}-\d{2}$/.test(params[0] || '') ? params[0] : '';
  let planId = leer(CLAVE_PLAN, '') || '';
  const hoyLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (datos && (desde ? datos.desde !== desde : !(hoyLocal >= datos.desde && hoyLocal <= datos.hasta))) datos = null;

  const puede = () => datos && (datos.plan.mia || datos.plan.permiso === 'EDITAR');

  const entrada = (e) => {
    const sub = [e.tipo === 'menu' ? 'Menú' : '', e.raciones ? raciones(e.raciones) : '', e.t_total_min ? minutos(e.t_total_min) : '', e.en_compra ? 'en la compra' : ''].filter(Boolean).join(' · ');
    const foto = e.tipo === 'receta' && e.puede_abrir ? `<span class="mini-foto foto ${claseFoto(e.receta_id)}">${e.foto_archivo_id ? `<img data-foto="${esc(e.foto_archivo_id)}" alt="" loading="lazy">` : icono('libro')}</span>`
      : `<span class="mini-foto mini-${e.tipo}">${icono(ICONO_TIPO[e.tipo] || 'texto')}</span>`;
    return `<button class="entrada-plan${e.tipo === 'nota' ? ' es-nota' : ''}${e.puede_abrir || e.tipo === 'nota' ? '' : ' no-disponible'}" data-entrada="${esc(e.id)}">
      ${foto}<span class="texto-entrada"><b>${esc(e.nombre)}</b>${sub ? `<small>${esc(sub)}${e.en_compra ? ' ' + icono('check') : ''}</small>` : ''}</span></button>`;
  };

  const dia = (d, i) => {
    const esHoy = d.fecha === datos.hoy, pasado = d.fecha < datos.hoy;
    return `<section class="dia-plan${esHoy ? ' hoy' : ''}${pasado ? ' pasado' : ''}" id="dia-${d.fecha}">
      <h3><span>${DIAS[i]}</span><small>${esc(corta(d.fecha))}${esHoy ? ' · hoy' : ''}</small></h3>
      ${COMIDAS.map(([k, prop, t, ico]) => `<div class="hueco-plan">
        <span class="etiqueta-hueco">${icono(ico)}${t}</span>
        <div class="entradas-plan">${d[prop].map(entrada).join('')}
          ${puede() && d[prop].length < 6 ? `<button class="poner-plan" data-poner="${d.fecha}|${k}" aria-label="Añadir a la ${t.toLowerCase()} del ${DIAS[i].toLowerCase()}">${icono('mas')}${d[prop].length ? '' : '<span>Añadir</span>'}</button>` : ''}
          ${!puede() && !d[prop].length ? '<span class="suave pequeno">—</span>' : ''}</div></div>`).join('')}
    </section>`;
  };

  const pintar = () => {
    if (!vigente()) return;
    if (!datos) { $app.innerHTML = '<div class="contenido"><div class="esqueleto esqueleto-alto"></div><div class="esqueleto esqueleto-bajo"></div><div class="esqueleto esqueleto-bajo"></div></div>'; return; }
    const pl = datos.plan;
    const sub = pl.mia ? (pl.visibilidad === 'TODOS' ? 'Lo ven todos' : pl.compartido_con ? `Compartido con ${pl.compartido_con}` : 'Solo tú') : `De ${pl.propietario}${pl.permiso === 'EDITAR' ? ' · puedes editar' : ' · solo ver'}`;
    const planes = [{ id: pl.id, mia: pl.mia, propietario: pl.propietario }, ...datos.otros].sort((a, b) => b.mia - a.mia);
    const esEsta = datos.hoy >= datos.desde && datos.hoy <= datos.hasta;
    const vacia = datos.dias.every((d) => !d.comida.length && !d.cena.length);
    const platos = datos.dias.reduce((n, d) => n + [...d.comida, ...d.cena].filter((e) => e.tipo !== 'nota').length, 0);
    $app.innerHTML = `<div class="contenido contenido-semana">
      <div class="segmentado pestanas-seccion pestanas-2" role="tablist">
        <a role="tab" href="#/semana" aria-selected="true">${icono('calendario')}Semana</a>
        <a role="tab" href="#/recetario/menus" aria-selected="false">${icono('cocinar')}Menús</a>
      </div>
      <div class="cab-compra"><div><h1 class="titulo-pagina">Plan de la semana</h1><p class="suave">${esc(sub)}</p></div>
        ${pl.mia ? `<button class="boton-icono" id="b-quien" aria-label="Quién ve el plan">${icono('usuarios')}</button>` : ''}</div>
      ${planes.length > 1 ? `<div class="chips-listas" role="tablist">${planes.map((x) => `<button class="chip" role="tab" data-plan="${esc(x.id)}" aria-selected="${x.id === pl.id}">${x.mia ? 'Mi plan' : 'De ' + esc(x.propietario)}</button>`).join('')}</div>` : ''}
      <div class="nav-semana">
        <button class="boton-icono" id="b-antes" aria-label="Semana anterior">${icono('anterior')}</button>
        <div><b>${esc(rango(datos.desde, datos.hasta))}</b>${esEsta ? '<small>Esta semana</small>' : `<button class="enlace-accion" id="b-hoy">Ir a hoy</button>`}</div>
        <button class="boton-icono" id="b-despues" aria-label="Semana siguiente">${icono('siguiente')}</button>
      </div>
      <button class="fila-raciones" id="b-raciones" ${puede() ? '' : 'disabled'}>${icono('raciones')}
        <span>${pl.raciones ? `En casa sois <b>${pl.raciones}</b>` : '<b>¿Cuántos sois en casa?</b>'}<small>${pl.raciones ? 'Las recetas se ajustan a estas raciones' : 'Ponlo una vez y las recetas se ajustan solas'}</small></span>
        ${puede() ? icono('editar') : ''}</button>
      ${vacia && puede() && datos.semana_pasada ? `<div class="tarjeta aviso-copiar">${icono('refrescar')}<div><b>Semana vacía</b><small>¿Repetimos lo de la semana pasada? (${datos.semana_pasada})</small></div>
        <button class="boton boton-peq" id="b-copiar">Copiar</button></div>` : ''}
      <div class="semana-plan">${datos.dias.map(dia).join('')}</div>
      <div class="fila acciones-compra acciones-semana">
        ${platos ? `<button class="boton" id="b-compra">${icono('carrito')}Pasar a la compra</button>` : ''}
        ${!vacia && puede() && datos.semana_pasada ? `<button class="boton boton-sec" id="b-copiar2">${icono('refrescar')}Copiar la semana pasada</button>` : ''}
      </div>
      ${vacia && !datos.semana_pasada ? `<p class="nota">${icono('info')}<span>Toca <b>Añadir</b> en cualquier comida o cena para poner una receta, un menú o una nota (por ejemplo, «Cenamos fuera»).</span></p>` : ''}
    </div>`;
    enlazar();
    if (esEsta && !params[0]) { const h = document.getElementById('dia-' + datos.hoy); if (h && h.getBoundingClientRect().top > innerHeight * 0.7) h.scrollIntoView({ block: 'start' }); }
  };

  const aplicar = (d) => {
    datos = d; planId = d.plan.id; desde = d.desde;
    escribir(CLAVE_COPIA, d); escribir(CLAVE_PLAN, d.plan.mia ? '' : d.plan.id);
  };

  const cargar = async (silencioso) => {
    try {
      const res = await Api.llamar('plan.ver', { plan_id: planId || undefined, desde: desde || undefined });
      aplicar(res.datos);
      if (!(silencioso && document.querySelector('.hoja-panel'))) pintar();
    } catch (e) {
      if (e.codigo === 'red') { if (!silencioso && datos) aviso('Sin conexión: ves la última copia guardada'); if (!datos) $app.innerHTML = `<div class="contenido">${vacio('calendario', 'Sin conexión', 'Abre el plan una vez con conexión para tenerlo guardado en el móvil.')}</div>`; return; }
      if ((e.codigo === 'no_encontrado' || e.codigo === 'sin_permiso') && planId) { planId = ''; escribir(CLAVE_PLAN, ''); return cargar(silencioso); }
      if (!silencioso) aviso(textoError(e), 'error');
    }
  };

  const conVista = async (b, accion, args) => {
    const hacer = async () => {
      try { const d = (await Api.llamar(accion, { plan_id: datos.plan.id, desde: datos.desde, ...args })).datos; aplicar(d); pintar(); Estado.refrescar(true).catch(() => {}); return d; } // el inicio enseña lo de hoy
      catch (e) { aviso(textoError(e), 'error'); return null; }
    };
    return b ? ocupado(b, hacer) : hacer();
  };

  const irA = (f) => { location.replace('#/semana/' + f); };

  const buscarEntrada = (id) => { for (const d of datos.dias) for (const e of [...d.comida, ...d.cena]) if (e.id === id) return e; return null; };

  const enlazar = () => {
    $app.querySelectorAll('[data-plan]').forEach((b) => { b.onclick = () => { planId = b.dataset.plan; escribir(CLAVE_PLAN, planId); datos = null; pintar(); cargar(); }; });
    document.getElementById('b-antes').onclick = () => irA(sumar(datos.desde, -7));
    document.getElementById('b-despues').onclick = () => irA(sumar(datos.desde, 7));
    const $h = document.getElementById('b-hoy'); if ($h) $h.onclick = () => { location.replace('#/semana'); };
    const $q = document.getElementById('b-quien');
    if ($q) $q.onclick = () => {
      const panel = abrirHoja(`<h2 class="hoja-titulo">¿Quién ve tu plan?</h2><div id="q-compartir"></div>
        <button class="boton boton-ancho" id="q-guardar">Guardar</button><button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
      const comp = montarCompartir(panel.querySelector('#q-compartir'), 'plan', datos.plan.id);
      panel.querySelector('#q-guardar').onclick = (ev) => ocupado(ev.currentTarget, async () => { if (await comp.guardar(datos.plan.id)) { cerrarHoja(); aviso('Guardado'); cargar(); } });
    };
    const $r = document.getElementById('b-raciones');
    if ($r && puede()) $r.onclick = () => elegirRaciones('¿Cuántos sois en casa?', datos.plan.raciones || 2, 'Usar las de cada receta',
      'Las recetas y los menús del plan se ajustan a estas raciones al pasarlos a la compra. En cada comida puedes poner otras.',
      (n, b) => conVista(b, 'plan.raciones', { raciones: n || '' }));
    ['b-copiar', 'b-copiar2'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.onclick = (ev) => conVista(ev.currentTarget, 'plan.copiar', {}).then((d) => { if (d) aviso(d.copiadas ? `${d.copiadas} cosa${d.copiadas === 1 ? '' : 's'} copiada${d.copiadas === 1 ? '' : 's'} de la semana pasada` : 'Ya estaba todo copiado'); });
    });
    $app.querySelectorAll('[data-poner]').forEach((b) => { const [f, c] = b.dataset.poner.split('|'); b.onclick = () => poner(f, c); });
    $app.querySelectorAll('[data-entrada]').forEach((b) => { b.onclick = () => opciones(buscarEntrada(b.dataset.entrada)); });
    const $c = document.getElementById('b-compra'); if ($c) $c.onclick = aCompra;
  };

  /** Hoja con un contador de raciones. alGuardar(n | null, boton) */
  const elegirRaciones = (titulo, inicial, textoNinguna, ayuda, alGuardar) => {
    let n = inicial;
    const panel = abrirHoja(`<h2 class="hoja-titulo">${esc(titulo)}</h2><p class="suave">${esc(ayuda)}</p>
      <div class="raciones"><span>Raciones</span><div class="contador"><button type="button" id="r-menos" aria-label="Menos">−</button><b id="r-n">${n}</b><button type="button" id="r-mas" aria-label="Más">+</button></div></div>
      <button class="boton boton-ancho" id="r-ok">Guardar</button>
      ${textoNinguna ? `<button class="boton boton-sec boton-ancho" id="r-no">${esc(textoNinguna)}</button>` : ''}
      <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
    const ver = () => { panel.querySelector('#r-n').textContent = n; };
    panel.querySelector('#r-menos').onclick = () => { n = Math.max(1, n - 1); ver(); };
    panel.querySelector('#r-mas').onclick = () => { n = Math.min(50, n + 1); ver(); };
    panel.querySelector('#r-ok').onclick = (ev) => alGuardar(n, ev.currentTarget).then((ok) => ok && cerrarHoja());
    const $no = panel.querySelector('#r-no'); if ($no) $no.onclick = (ev) => alGuardar(null, ev.currentTarget).then((ok) => ok && cerrarHoja());
  };

  /** Hoja para poner algo en un hueco: receta, menú o nota. */
  const poner = (fecha, comida) => {
    const i = datos.dias.findIndex((d) => d.fecha === fecha);
    let tipo = 'receta';
    const panel = abrirHoja(`<h2 class="hoja-titulo">${DIAS[i]} · ${comida === 'CENA' ? 'Cena' : 'Comida'}</h2>
      <div class="segmentado" role="radiogroup">${[['receta', 'Receta', 'libro'], ['menu', 'Menú', 'calendario'], ['nota', 'Nota', 'texto']].map(([k, t, ic]) =>
        `<button type="button" role="radio" data-tipo="${k}" aria-checked="${k === tipo}">${icono(ic)}${t}</button>`).join('')}</div>
      <div id="p-cuerpo" class="separado"></div>
      <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`);
    const meter = (b, args) => conVista(b, 'plan.poner', { fecha, comida, ...args }).then((d) => { if (d) { cerrarHoja(); aviso('Añadido al plan'); } });
    const pinta = () => {
      panel.querySelectorAll('[data-tipo]').forEach((b) => b.setAttribute('aria-checked', b.dataset.tipo === tipo));
      const $c = panel.querySelector('#p-cuerpo');
      if (tipo === 'receta') {
        $c.innerHTML = `<label class="buscador"><span class="sr">Buscar</span>${icono('buscar')}<input id="p-q" type="search" placeholder="Plato, ingrediente, categoría…" autocomplete="off"></label><div class="lista-elegir" id="p-lista"></div>`;
        const lista = () => {
          const q = panel.querySelector('#p-q').value;
          const rs = recetasElegibles().filter((r) => coincide(r, q)).slice(0, 40);
          panel.querySelector('#p-lista').innerHTML = rs.map((r) => `<button class="fila-elegir" data-r="${esc(r.id)}"><span><b>${esc(r.nombre)}</b><small>${[r.raciones ? raciones(r.raciones) : '', r.t_total_min ? minutos(r.t_total_min) : '', r.autor || ''].filter(Boolean).map(esc).join(' · ')}</small></span>${icono('mas')}</button>`).join('')
            || '<p class="suave">Sin resultados.</p>';
          panel.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => meter(b, { receta_id: b.dataset.r }); });
        };
        panel.querySelector('#p-q').oninput = lista;
        lista();
      } else if (tipo === 'menu') {
        const ms = Estado.menus || [];
        $c.innerHTML = ms.length ? `<div class="lista-elegir">${ms.map((m) => `<button class="fila-elegir" data-m="${esc(m.id)}"><span><b>${esc(m.nombre)}</b><small>${[m.fecha ? fechaBonita(m.fecha) : '', m.recetas.length + ' plato' + (m.recetas.length === 1 ? '' : 's')].filter(Boolean).map(esc).join(' · ')}</small></span>${icono('mas')}</button>`).join('')}</div>`
          : '<p class="suave">Todavía no hay menús. Créalos en Menús → Nuevo menú.</p>';
        $c.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => meter(b, { menu_id: b.dataset.m }); });
      } else {
        $c.innerHTML = `<form id="p-nota" class="anadir-compra"><input id="p-texto" maxlength="120" autocomplete="off" placeholder="${comida === 'CENA' ? 'Cenamos fuera, sobras, pizza…' : 'Comemos fuera, sobras, táper…'}" aria-label="Nota"><button class="boton" type="submit" aria-label="Añadir">${icono('mas')}</button></form>
          <div class="pildoras separado">${(comida === 'CENA' ? ['Cenamos fuera', 'Sobras', 'Algo ligero', 'Libre'] : ['Comemos fuera', 'Sobras', 'Táper', 'Libre']).map((t) => `<button type="button" class="pildora" data-sug="${t}">${t}</button>`).join('')}</div>`;
        $c.querySelector('#p-nota').onsubmit = (ev) => { ev.preventDefault(); const t = $c.querySelector('#p-texto').value.trim(); if (t) meter(ev.submitter || null, { nota: t }); };
        $c.querySelectorAll('[data-sug]').forEach((b) => { b.onclick = () => meter(b, { nota: b.dataset.sug }); });
        setTimeout(() => $c.querySelector('#p-texto')?.focus(), 50);
      }
    };
    panel.querySelectorAll('[data-tipo]').forEach((b) => { b.onclick = () => { tipo = b.dataset.tipo; pinta(); }; });
    pinta();
  };

  /** Lo que se puede hacer con algo del plan: abrirlo, cambiar raciones, moverlo o quitarlo. */
  const opciones = (e) => {
    if (!e) return;
    const enlace = e.puede_abrir ? (e.tipo === 'receta' ? '#/receta/' + encodeURIComponent(e.receta_id) : e.tipo === 'menu' ? '#/menu/' + encodeURIComponent(e.menu_id) : '') : '';
    if (!puede()) { if (enlace) location.hash = enlace; return; }
    const idx = datos.dias.findIndex((d) => d.fecha === e.fecha);
    const panel = abrirHoja(`<h2 class="hoja-titulo">${esc(e.nombre)}</h2>
      <p class="suave">${DIAS[idx]} ${esc(corta(e.fecha))} · ${e.comida === 'CENA' ? 'cena' : 'comida'}${e.anadido_por ? ' · lo puso ' + esc(e.anadido_por) : ''}</p>
      ${enlace ? `<a class="boton boton-ancho" href="${enlace}">${icono(e.tipo === 'menu' ? 'calendario' : 'libro')}Abrir ${e.tipo === 'menu' ? 'el menú' : 'la receta'}</a>` : ''}
      ${e.tipo !== 'nota' ? `<button class="boton boton-sec boton-ancho" id="o-rac">${icono('raciones')}${e.raciones ? raciones(e.raciones) + ' (cambiar)' : 'Otras raciones solo aquí'}</button>` : ''}
      <label class="etiqueta-campo separado">Mover a</label>
      <div class="rejilla-campos"><select id="o-dia">${datos.dias.map((d, i) => `<option value="${d.fecha}" ${d.fecha === e.fecha ? 'selected' : ''}>${DIAS[i]} ${esc(corta(d.fecha))}</option>`).join('')}</select>
        <select id="o-com">${COMIDAS.map(([k, , t]) => `<option value="${k}" ${k === e.comida ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <button class="boton boton-sec boton-ancho" id="o-mover">Mover</button>
      <button class="boton boton-contorno boton-ancho peligro" id="o-quitar">${icono('cerrar')}Quitar del plan</button>
      <button class="boton boton-sec boton-ancho" data-cerrar>Cerrar</button>`);
    const $rac = panel.querySelector('#o-rac');
    if ($rac) $rac.onclick = () => elegirRaciones('Raciones de este plato', e.raciones || datos.plan.raciones || e.raciones_receta || 2,
      e.raciones ? 'Las de la casa' : '', 'Solo para este día (por ejemplo, si tenéis invitados).', (n, b) => conVista(b, 'plan.cambiar', { id: e.id, raciones: n || '' }).then((d) => !!d));
    panel.querySelector('#o-mover').onclick = (ev) => conVista(ev.currentTarget, 'plan.cambiar', { id: e.id, fecha: panel.querySelector('#o-dia').value, comida: panel.querySelector('#o-com').value }).then((d) => d && cerrarHoja());
    panel.querySelector('#o-quitar').onclick = (ev) => conVista(ev.currentTarget, 'plan.cambiar', { id: e.id, quitar: true }).then((d) => { if (d) { cerrarHoja(); aviso('Quitado del plan'); } });
  };

  /** Elegir los días y pasar sus platos a la lista de la compra. */
  const aCompra = () => {
    const conPlatos = datos.dias.map((d, i) => ({ ...d, i, platos: [...d.comida, ...d.cena].filter((x) => x.tipo !== 'nota') })).filter((d) => d.platos.length);
    const elegidos = new Set(conPlatos.filter((d) => d.fecha >= datos.hoy && d.platos.some((x) => !x.en_compra)).map((d) => d.fecha));
    let repetir = false;
    const panel = abrirHoja(`<h2 class="hoja-titulo">Pasar a la compra</h2><div id="c-cuerpo"></div>`);
    const pinta = () => {
      const n = conPlatos.filter((d) => elegidos.has(d.fecha)).reduce((s, d) => s + d.platos.filter((x) => repetir || !x.en_compra).length, 0);
      const yaPasados = conPlatos.some((d) => d.platos.some((x) => x.en_compra));
      panel.querySelector('#c-cuerpo').innerHTML = `<p class="suave">Elige los días. Se suman los ingredientes de sus platos, ajustados a las raciones. Lo que tienes en la despensa no se añade.</p>
        <div class="lista-casillas">${conPlatos.map((d) => `<label class="casilla"><input type="checkbox" data-d="${d.fecha}" ${elegidos.has(d.fecha) ? 'checked' : ''}>
          <span><b>${DIAS[d.i]} ${esc(corta(d.fecha))}</b><small class="suave"> · ${d.platos.map((x) => esc(x.nombre) + (x.en_compra ? ' ✓' : '')).join(', ')}</small></span></label>`).join('')}</div>
        ${yaPasados ? `<label class="casilla"><input type="checkbox" id="c-rep" ${repetir ? 'checked' : ''}><span>Volver a pasar lo marcado con ✓ (ya está en la compra)</span></label>` : ''}
        <button class="boton boton-ancho" id="c-ok" ${n ? '' : 'disabled'}>${icono('carrito')}${n ? `Pasar ${n} plato${n === 1 ? '' : 's'}` : 'Nada nuevo que pasar'}</button>
        <button class="boton boton-sec boton-ancho" data-cerrar>Cancelar</button>`;
      panel.querySelectorAll('[data-d]').forEach((c) => { c.onchange = () => { c.checked ? elegidos.add(c.dataset.d) : elegidos.delete(c.dataset.d); pinta(); }; });
      const $rep = panel.querySelector('#c-rep'); if ($rep) $rep.onchange = () => { repetir = $rep.checked; pinta(); };
      panel.querySelector('[data-cerrar]').onclick = cerrarHoja;
      panel.querySelector('#c-ok').onclick = (ev) => conVista(ev.currentTarget, 'plan.aCompra', { fechas: [...elegidos], repetir }).then((d) => {
        if (!d) return;
        cerrarHoja();
        try { localStorage.removeItem('bocao_compra_copia'); } catch (e) { /* nada */ }
        aviso(`${d.anadidas} cosa${d.anadidas === 1 ? '' : 's'} añadida${d.anadidas === 1 ? '' : 's'} a la compra${d.en_despensa ? ` · ${d.en_despensa} ya las tienes en la despensa` : ''}`);
      });
    };
    pinta();
  };

  pintar();
  await cargar();
  const reloj = setInterval(() => {
    if (!vigente()) { clearInterval(reloj); return; }
    if (document.visibilityState === 'visible' && navigator.onLine !== false) cargar(true);
  }, 20000);
}

/** Tarjeta del inicio: lo que toca hoy. */
export function tarjetaHoy(h) {
  if (!h) return '';
  const linea = (lista) => lista.map((e) => esc(e.nombre)).join(', ');
  const enlace = h.comida.length + h.cena.length === 1 && (h.comida[0] || h.cena[0]).tipo === 'receta' && (h.comida[0] || h.cena[0]).puede_abrir
    ? '#/receta/' + encodeURIComponent((h.comida[0] || h.cena[0]).receta_id) : '#/semana';
  return `<a class="tarjeta hoy-plan" href="${enlace}">
    <span class="icono-menu">${icono('calendario')}</span>
    <span><small>Hoy en ${h.mia ? 'tu plan' : 'el plan de ' + esc(h.propietario)}</small>
      ${h.comida.length ? `<span class="linea-hoy">${icono('sol')}<b>${linea(h.comida)}</b></span>` : ''}
      ${h.cena.length ? `<span class="linea-hoy">${icono('luna')}<b>${linea(h.cena)}</b></span>` : ''}</span>
    ${icono('siguiente')}</a>`;
}
