// Perfil: datos, tema, sesiones abiertas, instalar la app, cerrar sesión y acceso al panel del propietario.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { SECCIONES } from './inicio.js';
import { icono } from '../iconos.js';
import { esc, aviso, ocupado, textoError, hace, iniciales, instalada, plataforma } from '../ui.js';

const VERSION_WEB = '0.4.1';

export async function pintarPerfil($app, params, vigente) {
  if (!Estado.inicio) await Estado.refrescar();
  if (!vigente()) return;
  const u = Estado.usuario;
  const tema = (u.preferencias && u.preferencias.tema) || 'auto';
  const ocultas = (u.preferencias && u.preferencias.ocultas) || [];
  $app.innerHTML = `<div class="contenido">
    <h1 class="titulo-pagina">Perfil</h1>
    <section class="tarjeta perfil-cab">
      <span class="avatar avatar-grande">${esc(iniciales(u.nombre))}</span>
      <div><h3>${esc([u.nombre, u.apellidos].filter(Boolean).join(' '))}</h3><p class="suave">${esc(u.email)}${u.es_propietario ? ' · Propietario' : ''}</p></div>
    </section>

    ${u.es_propietario ? `<a class="tarjeta fila-enlace" href="#/admin">${icono('escudo')}<div><b>Administración</b><small>Invitar a la familia, personas y estado de la app</small></div>${icono('siguiente')}</a>` : ''}

    <h3 class="seccion">Tus datos</h3>
    <form class="tarjeta" id="f-datos">
      <div class="campo"><label for="nombre">Nombre</label><input id="nombre" type="text" maxlength="60" value="${esc(u.nombre)}" required></div>
      <div class="campo"><label for="apellidos">Apellidos</label><input id="apellidos" type="text" maxlength="80" value="${esc(u.apellidos || '')}"></div>
      <button class="boton" id="b-datos">Guardar</button>
    </form>

    <h3 class="seccion">Aspecto</h3>
    <div class="tarjeta"><div class="segmentado" role="radiogroup" aria-label="Tema">
      ${[['auto', 'Automático', 'movil'], ['claro', 'Claro', 'sol'], ['oscuro', 'Oscuro', 'luna']].map(([k, t, i]) => `<button role="radio" data-tema="${k}" aria-checked="${k === tema}">${icono(i)}${t}</button>`).join('')}
    </div></div>

    <h3 class="seccion">Qué ver en el inicio</h3>
    <div class="tarjeta lista-casillas">${SECCIONES.map(([k, t]) => `<label class="casilla"><input type="checkbox" data-seccion="${k}" ${ocultas.includes(k) ? '' : 'checked'}> ${t}</label>`).join('')}</div>

    ${instalada() ? '' : `<h3 class="seccion">Instalar Bocao</h3><div class="tarjeta">${plataforma() === 'iPhone'
      ? `<p>En <b>Safari</b>: botón <b>Compartir</b> → <b>Añadir a pantalla de inicio</b>. Después abre Bocao desde el icono.</p>`
      : plataforma() === 'Android' ? `<p>En <b>Chrome</b>: menú <b>⋮</b> → <b>Instalar aplicación</b>.</p>` : `<p>Abre <b>bocaoapp.github.io</b> en el móvil para instalarla como una app.</p>`}</div>`}

    <h3 class="seccion">Dispositivos con la sesión abierta</h3>
    <div class="tarjeta" id="sesiones"><div class="esqueleto esqueleto-bajo"></div></div>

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
  $app.querySelectorAll('[data-seccion]').forEach((c) => {
    c.onchange = async () => {
      const lista = [...$app.querySelectorAll('[data-seccion]')].filter((x) => !x.checked).map((x) => x.dataset.seccion);
      Estado.actualizarUsuario({ ...Estado.usuario, preferencias: { ...(Estado.usuario.preferencias || {}), ocultas: lista } });
      try { await Api.llamar('perfil.actualizar', { preferencias: { ocultas: lista } }); } catch (e) { aviso('No se ha podido guardar en el servidor; se aplica en este móvil.'); }
    };
  });
  document.getElementById('b-salir').onclick = (ev) => ocupado(ev.currentTarget, async () => {
    try { await Api.llamar('acceso.cerrarSesion'); } catch (e) { /* aunque falle, se cierra aquí */ }
    window.dispatchEvent(new CustomEvent('bocao:salir', { detail: 'Sesión cerrada' }));
  });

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
