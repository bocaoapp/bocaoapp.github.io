// Perfil: datos, tema, sesiones abiertas, instalar la app, cerrar sesión y acceso al panel del propietario.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { SECCIONES } from './inicio.js';
import { icono } from '../iconos.js';
import { esc, aviso, ocupado, textoError, hace, iniciales, instalada, plataforma, confirmar } from '../ui.js';
import { ofrecerArchivos } from '../archivos.js';
import { pintarMisEnlaces } from './enlace.js';

const VERSION_WEB = '0.20.1';

export async function pintarPerfil($app, params, vigente) {
  if (!Estado.inicio) await Estado.refrescar();
  if (!vigente()) return;
  const u = Estado.usuario;
  const tema = (u.preferencias && u.preferencias.tema) || 'auto';
  const ocultas = (u.preferencias && u.preferencias.ocultas) || [];
  const recetasNuevas = (u.preferencias && u.preferencias.recetas_nuevas) === 'TODOS' ? 'TODOS' : 'PRIVADA'; // 0.20
  $app.innerHTML = `<div class="contenido">
    <h1 class="titulo-pagina">Perfil</h1>
    <section class="tarjeta perfil-cab">
      <span class="avatar avatar-grande">${esc(iniciales(u.nombre))}</span>
      <div><h3>${esc([u.nombre, u.apellidos].filter(Boolean).join(' '))}</h3><p class="suave">${esc(u.email)}${u.es_propietario ? ' · Propietario' : ''}</p></div>
    </section>

    <a class="tarjeta fila-enlace" href="#/manual">${icono('libro')}<div><b>Manual de uso</b><small>Cómo se usa Bocao, paso a paso, y las novedades</small></div>${icono('siguiente')}</a>
    ${u.es_propietario ? `<a class="tarjeta fila-enlace" href="#/admin">${icono('escudo')}<div><b>Administración</b><small>Invitar a la familia, personas y estado de la app</small></div>${icono('siguiente')}</a>` : ''}

    <details class="tarjeta desplegable"><summary class="fila-enlace">${icono('perfil')}<div><b>Tus datos</b><small>Tu nombre y apellidos</small></div>${icono('siguiente')}</summary>
    <form id="f-datos" class="desplegable-cuerpo">
      <div class="campo"><label for="nombre">Nombre</label><input id="nombre" type="text" maxlength="60" value="${esc(u.nombre)}" required></div>
      <div class="campo"><label for="apellidos">Apellidos</label><input id="apellidos" type="text" maxlength="80" value="${esc(u.apellidos || '')}"></div>
      <button class="boton" id="b-datos">Guardar</button>
    </form></details>

    <details class="tarjeta desplegable"><summary class="fila-enlace">${icono(tema === 'oscuro' ? 'luna' : 'sol')}<div><b>Aspecto</b><small>Tema claro, oscuro o automático</small></div>${icono('siguiente')}</summary>
    <div class="desplegable-cuerpo"><div class="segmentado" role="radiogroup" aria-label="Tema">
      ${[['auto', 'Automático', 'movil'], ['claro', 'Claro', 'sol'], ['oscuro', 'Oscuro', 'luna']].map(([k, t, i]) => `<button role="radio" data-tema="${k}" aria-checked="${k === tema}">${icono(i)}${t}</button>`).join('')}
    </div></div></details>

    <details class="tarjeta desplegable"><summary class="fila-enlace">${icono('inicio')}<div><b>Qué ver en el inicio</b><small>Elige las secciones de tu pantalla de inicio</small></div>${icono('siguiente')}</summary>
    <div class="lista-casillas desplegable-cuerpo">${SECCIONES.map(([k, t]) => `<label class="casilla"><input type="checkbox" data-seccion="${k}" ${ocultas.includes(k) ? '' : 'checked'}> ${t}</label>`).join('')}</div></details>

    ${instalada() ? '' : `<details class="tarjeta desplegable"><summary class="fila-enlace">${icono('mas')}<div><b>Instalar Bocao</b><small>Tenerla como una app en tu móvil</small></div>${icono('siguiente')}</summary><div class="desplegable-cuerpo">${plataforma() === 'iPhone'
      ? `<p>En <b>Safari</b>: botón <b>Compartir</b> → <b>Añadir a pantalla de inicio</b>. Después abre Bocao desde el icono.</p>`
      : plataforma() === 'Android' ? `<p>En <b>Chrome</b>: menú <b>⋮</b> → <b>Instalar aplicación</b>.</p>` : `<p>Abre <b>bocaoapp.github.io</b> en el móvil para instalarla como una app.</p>`}</div></details>`}

    <details class="tarjeta desplegable"><summary class="fila-enlace">${icono('bandeja')}<div><b>Copia de seguridad</b><small>Tus recetas, colecciones, menús, plan, compra y notas</small></div>${icono('siguiente')}</summary>
    <div class="desplegable-cuerpo">
      <p>Descarga en dos archivos todo lo tuyo. El <b>JSON</b> lleva tus recetas (se pueden volver a importar en Bocao) y también tus colecciones, menús (con los platos sin receta), plan de la semana, listas de la compra con la despensa, favoritas, estados y notas privadas. El <b>CSV</b> se abre con Excel: una fila por receta.</p>
      <p class="suave pequeno">Las fotos no van dentro: siguen guardadas en Bocao.${u.es_propietario ? ' Además, cada copia queda guardada en tu Drive, en la carpeta 08_COPIAS_SEGURIDAD.' : ''}</p>
      <button class="boton boton-ancho" id="b-copia">${icono('guardar')}Hacer copia de mis recetas</button>
    </div></details>

    <details class="tarjeta desplegable"><summary class="fila-enlace">${icono('usuarios')}<div><b>Compartir mis recetas</b><small>${recetasNuevas === 'TODOS' ? 'Las nuevas las ven todos' : 'Las nuevas son solo tuyas'}</small></div>${icono('siguiente')}</summary>
    <div class="desplegable-cuerpo">
      <label class="etiqueta-campo">Recetas nuevas</label>
      <div class="segmentado" role="radiogroup">${[['PRIVADA', 'Solo yo', 'candado'], ['TODOS', 'Todos', 'usuarios']].map(([k, t, i]) => `<button type="button" role="radio" data-recetas-nuevas="${k}" aria-checked="${recetasNuevas === k}">${icono(i)}${t}</button>`).join('')}</div>
      <p class="suave pequeno">Es lo que sale marcado al crear o importar una receta; en cada una lo puedes cambiar.</p>
      <button class="boton boton-sec boton-ancho" id="b-compartir-todas">${icono('usuarios')}Compartir todas con todos</button>
      <p class="suave pequeno">Pasa a «Todos» las recetas que has creado tú. Las de otras personas no cambian.</p>
    </div></details>
    <details class="tarjeta desplegable" id="d-enlaces"><summary class="fila-enlace">${icono('compartir')}<div><b>Enlaces compartidos</b><small>Recetas que has compartido con un enlace</small></div>${icono('siguiente')}</summary>
    <div class="desplegable-cuerpo" id="mis-enlaces"></div></details>
    <details class="tarjeta desplegable"><summary class="fila-enlace">${icono('movil')}<div><b>Dispositivos con la sesión abierta</b><small>Dónde has entrado y cerrar la sesión en otros</small></div>${icono('siguiente')}</summary>
    <div class="desplegable-cuerpo" id="sesiones"><div class="esqueleto esqueleto-bajo"></div></div></details>

    <button class="boton boton-contorno boton-ancho" id="b-salir">${icono('salir')}Cerrar sesión en este dispositivo</button>
    <p class="suave centrado">Bocao · web ${VERSION_WEB} · servidor ${esc(Estado.inicio.app.version_servidor)}</p>
  </div>`;

  document.getElementById('f-datos').onsubmit = (ev) => {
    ev.preventDefault();
    ocupado(document.getElementById('b-datos'), async () => {
      try {
        const r = await Api.llamar('perfil.actualizar', { nombre: document.getElementById('nombre').value, apellidos: document.getElementById('apellidos').value });
        Estado.actualizarUsuario(r.datos.usuario);
        aviso('Datos guardados');
        pintarPerfil($app, params, vigente);
      } catch (e) { aviso(textoError(e), 'error'); }
    });
  };
  $app.querySelectorAll('[data-tema]').forEach((b) => {
    b.onclick = async () => {
      $app.querySelectorAll('[data-tema]').forEach((x) => x.setAttribute('aria-checked', x === b));
      const pref = { ...(Estado.usuario.preferencias || {}), tema: b.dataset.tema };
      Estado.actualizarUsuario({ ...Estado.usuario, preferencias: pref });
      try { await Api.llamar('perfil.actualizar', { preferencias: { tema: b.dataset.tema } }); } catch (e) { aviso('No se ha podido guardar en el servidor; se aplica en este móvil.'); }
    };
  });
  // 0.20: con quién se comparten las recetas nuevas, y compartir todas de una vez
  $app.querySelectorAll('[data-recetas-nuevas]').forEach((b) => {
    b.onclick = async () => {
      const v = b.dataset.recetasNuevas;
      $app.querySelectorAll('[data-recetas-nuevas]').forEach((x) => x.setAttribute('aria-checked', x === b));
      Estado.actualizarUsuario({ ...Estado.usuario, preferencias: { ...(Estado.usuario.preferencias || {}), recetas_nuevas: v } });
      try { await Api.llamar('perfil.actualizar', { preferencias: { recetas_nuevas: v } }); aviso(v === 'TODOS' ? 'Tus recetas nuevas las verán todos' : 'Tus recetas nuevas serán solo tuyas'); }
      catch (e) { aviso(textoError(e), 'error'); }
    };
  });
  document.getElementById('b-compartir-todas').onclick = async (ev) => {
    const $b = ev.currentTarget;
    if (!(await confirmar({ titulo: '¿Compartir todas tus recetas?', texto: 'Todas las recetas que has creado tú las podrán ver todas las personas de Bocao. Luego puedes volver a hacer privada la que quieras.', si: 'Compartir con todos', peligro: false }))) return;
    ocupado($b, async () => {
      try {
        const d = (await Api.llamar('recetas.compartirTodas', {})).datos;
        aviso(d.cambiadas ? `${d.cambiadas} receta${d.cambiadas === 1 ? '' : 's'} compartida${d.cambiadas === 1 ? '' : 's'} con todos` : 'Ya estaban todas compartidas con todos');
        await Estado.refrescar(true);
      } catch (e) { aviso(textoError(e), 'error'); }
    });
  };
  $app.querySelectorAll('[data-seccion]').forEach((c) => {
    c.onchange = async () => {
      const lista = [...$app.querySelectorAll('[data-seccion]')].filter((x) => !x.checked).map((x) => x.dataset.seccion);
      Estado.actualizarUsuario({ ...Estado.usuario, preferencias: { ...(Estado.usuario.preferencias || {}), ocultas: lista } });
      try { await Api.llamar('perfil.actualizar', { preferencias: { ocultas: lista } }); } catch (e) { aviso('No se ha podido guardar en el servidor; se aplica en este móvil.'); }
    };
  });
  document.getElementById('b-copia').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    try {
      const d = (await Api.llamar('copias.crear', {})).datos;
      const partes = [[d.recetas, 'receta', 'recetas'], [d.colecciones, 'colección', 'colecciones'], [d.menus, 'menú', 'menús'],
        [d.plan, 'comida del plan', 'comidas del plan'], [d.compra, 'cosa de la compra', 'cosas de la compra'], [d.personales, 'receta con notas o marcas', 'recetas con notas o marcas']]
        .filter(([n]) => n).map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`);
      if (!partes.length) { aviso('Todavía no tienes nada que copiar'); return; }
      ofrecerArchivos(`Copia: ${partes.join(', ')}`, [
        { blob: new Blob([d.json], { type: 'application/json' }), nombre: d.nombre + '.json', titulo: 'Para Bocao (JSON)', detalle: 'Todo lo tuyo. Las recetas se importan en Añadir receta › Archivo JSON' },
        { blob: new Blob(['\ufeff' + d.csv], { type: 'text/csv' }), nombre: d.nombre + '.csv', titulo: 'Para Excel (CSV)', detalle: 'Una fila por receta' }
      ], 'Guárdalos en un sitio seguro: Archivos, Drive o tu ordenador.');
    } catch (e) { aviso(textoError(e), 'error'); }
  });
  document.getElementById('b-salir').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    try { await Api.llamar('acceso.cerrarSesion'); } catch (e) { /* aunque falle, se cierra aquí */ }
    window.dispatchEvent(new CustomEvent('bocao:salir', { detail: 'Sesión cerrada' }));
  });

  // Enlaces compartidos (0.16): se cargan al abrir el apartado
  const $de = document.getElementById('d-enlaces');
  if ($de) $de.addEventListener('toggle', () => { if ($de.open) pintarMisEnlaces(document.getElementById('mis-enlaces')); });

  const pintarSesiones = async () => {
    const $s = document.getElementById('sesiones');
    try {
      const r = await Api.llamar('sesiones.listar');
      if (!vigente() || !$s) return;
      $s.innerHTML = `<ul class="lista">${r.datos.map((s) => `<li>${icono(/iPhone|Android/.test(s.dispositivo) ? 'movil' : 'perfil')}<div><b>${esc(s.dispositivo)}</b><small>${s.actual ? 'Este dispositivo' : 'Último uso ' + hace(s.ultimo_uso)}</small></div>
        ${s.actual ? '<span class="chip chip-ok">Actual</span>' : `<button class="boton boton-sec boton-peq" data-cerrar-sesion="${esc(s.id)}">Cerrar</button>`}</li>`).join('')}</ul>`;
      $s.querySelectorAll('[data-cerrar-sesion]').forEach((b) => {
        b.onclick = () => ocupado(b, async () => {
          try { await Api.llamar('sesiones.cerrar', { id: b.dataset.cerrarSesion }); aviso('Sesión cerrada en ese dispositivo'); pintarSesiones(); } catch (e) { aviso(textoError(e), 'error'); }
        });
      });
    } catch (e) { if ($s) $s.innerHTML = `<p class="suave">${esc(textoError(e))}</p>`; }
  };
  pintarSesiones();
}
