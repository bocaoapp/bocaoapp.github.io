// Panel del propietario: resumen, invitar, personas, recetas de demostración y nombre de la app.
import { Api } from '../api.js';
import { Estado } from '../estado.js';
import { icono } from '../iconos.js';
import { esc, aviso, ocupado, textoError, hace, confirmar } from '../ui.js';

const ESTADO = { ACTIVO: ['chip-ok', 'Activo'], INVITADO: ['chip-acento', 'Invitado'], DESACTIVADO: ['chip-fallo', 'Sin acceso'] };

export async function pintarAdmin($app, params, vigente) {
  if (!Estado.inicio) await Estado.refrescar();
  if (!vigente()) return;
  if (!Estado.usuario.es_propietario) { location.hash = '#/perfil'; return; }
  $app.innerHTML = `<div class="contenido">
    <a class="volver" href="#/perfil">${icono('atras')}Perfil</a>
    <h1 class="titulo-pagina">Administración</h1>
    <div id="resumen" class="mosaico"><div class="esqueleto esqueleto-bajo"></div></div>

    <h3 class="seccion">Invitar a alguien</h3>
    <form class="tarjeta" id="f-invitar">
      <div class="campo"><label for="i-nombre">Nombre</label><input id="i-nombre" type="text" maxlength="60" placeholder="Ana" required></div>
      <div class="campo"><label for="i-email">Correo</label><input id="i-email" type="email" inputmode="email" placeholder="ana@correo.com" required></div>
      <div class="campo"><label for="i-mensaje">Mensaje (opcional)</label><textarea id="i-mensaje" rows="2" maxlength="400" placeholder="¡Ya tenemos recetario de la familia!"></textarea></div>
      <label class="casilla"><input type="checkbox" id="i-adulto" checked> Es mayor de edad</label>
      <button class="boton boton-ancho" id="b-invitar">${icono('enviar')}Enviar invitación</button>
      <p class="suave">Le llegará un correo con el enlace a Bocao y cómo entrar. Caduca en 30 días.</p>
    </form>

    <h3 class="seccion">Personas</h3>
    <div class="tarjeta" id="usuarios"><div class="esqueleto esqueleto-bajo"></div></div>

    <h3 class="seccion">Recetas de demostración</h3>
    <div class="tarjeta"><p class="suave">Sirven para ver cómo queda la app. Se pueden borrar sin tocar las recetas reales.</p>
      <div class="fila"><button class="boton boton-sec" id="b-demo-borrar">${icono('papelera')}Borrar ejemplos</button><button class="boton boton-sec" id="b-demo-cargar">${icono('refrescar')}Cargar ejemplos</button></div></div>

    <h3 class="seccion">Nombre de la app</h3>
    <form class="tarjeta fila" id="f-nombre"><input id="n-app" type="text" maxlength="40" required><button class="boton boton-sec" id="b-nombre">Guardar</button></form>

    <h3 class="seccion">Últimos errores</h3>
    <div class="tarjeta" id="errores"><p class="suave">—</p></div>
  </div>`;

  const pintarResumen = (r) => {
    document.getElementById('resumen').innerHTML = [
      ['usuarios', r.usuarios.activos, 'activos'], ['correo', r.usuarios.invitados, 'invitados'], ['libro', r.recetas.total, 'recetas'], ['enviar', r.correos_restantes_hoy, 'correos hoy']
    ].map(([i, n, t]) => `<div class="tesela">${icono(i)}<b>${n}</b><small>${t}</small></div>`).join('') +
      `<p class="suave mosaico-pie">Servidor ${esc(r.version_servidor)} · esquema ${esc(r.version_esquema)}${r.recetas.demo ? ` · ${r.recetas.demo} de ejemplo` : ''}</p>`;
    document.getElementById('n-app').value = r.nombre_app;
    document.getElementById('errores').innerHTML = r.errores.length
      ? `<ul class="lista">${r.errores.map((e) => `<li>${icono('info')}<div><b>${esc(e.accion || '—')}</b><small>${esc(hace(e.fecha))} · ${esc(e.mensaje)}</small></div></li>`).join('')}</ul>`
      : '<p class="suave">Ninguno. Todo en orden.</p>';
  };

  const pintarUsuarios = (lista) => {
    const $u = document.getElementById('usuarios');
    $u.innerHTML = `<ul class="lista">${lista.map((u) => {
      const [clase, texto] = ESTADO[u.estado] || ['', u.estado];
      const acciones = u.rol === 'PROPIETARIO' ? '' : [
        u.estado === 'INVITADO' ? `<button class="boton boton-sec boton-peq" data-a="reenviar" data-id="${esc(u.id)}">Reenviar</button>` : '',
        u.estado !== 'DESACTIVADO' ? `<button class="boton boton-sec boton-peq" data-a="quitar" data-id="${esc(u.id)}" data-nombre="${esc(u.nombre)}">Quitar acceso</button>`
          : `<button class="boton boton-sec boton-peq" data-a="activar" data-id="${esc(u.id)}">Devolver acceso</button>`,
        u.sesiones ? `<button class="boton boton-sec boton-peq" data-a="sesiones" data-id="${esc(u.id)}">Cerrar ${u.sesiones} sesión${u.sesiones > 1 ? 'es' : ''}</button>` : ''
      ].join('');
      return `<li class="persona"><span class="avatar">${esc((u.nombre || '?')[0].toUpperCase())}</span>
        <div><b>${esc([u.nombre, u.apellidos].filter(Boolean).join(' '))}${u.rol === 'PROPIETARIO' ? ' · propietario' : ''}</b>
        <small>${esc(u.email)} · ${u.ultimo_acceso ? 'entró ' + esc(hace(u.ultimo_acceso)) : u.invitacion && u.invitacion.enviada ? 'invitado ' + esc(hace(u.invitacion.enviada)) : 'sin entrar'}${u.es_mayor_de_edad ? '' : ' · menor'}</small>
        ${acciones ? `<div class="fila acciones">${acciones}</div>` : ''}</div>
        <span class="chip ${clase}">${texto}</span></li>`;
    }).join('')}</ul>`;
    $u.querySelectorAll('[data-a]').forEach((b) => {
      b.onclick = async () => {
        if (b.dataset.a === 'quitar' && !(await confirmar({ titulo: `¿Quitar el acceso a ${b.dataset.nombre}?`, texto: 'Se cerrarán sus sesiones. Sus recetas no se borran.', si: 'Quitar acceso' }))) return;
        return ocupado(b, async () => {
        const id = b.dataset.id, a = b.dataset.a;
        try {
          const r = a === 'reenviar' ? await Api.llamar('admin.reenviarInvitacion', { usuario_id: id })
            : a === 'sesiones' ? await Api.llamar('admin.cerrarSesiones', { usuario_id: id })
            : await Api.llamar('admin.cambiarEstado', { usuario_id: id, estado: a === 'activar' ? 'ACTIVO' : 'DESACTIVADO' });
          aviso(r.datos.mensaje);
          pintarUsuarios(r.datos.usuarios);
        } catch (e) { aviso(textoError(e), 'error'); }
      });
      };
    });
  };

  const cargar = async () => {
    try {
      const [res, usu] = await Promise.all([Api.llamar('admin.resumen'), Api.llamar('admin.usuarios')]);
      if (!vigente()) return;
      pintarResumen(res.datos);
      pintarUsuarios(usu.datos);
    } catch (e) { aviso(textoError(e), 'error'); }
  };

  document.getElementById('f-invitar').onsubmit = (ev) => {
    ev.preventDefault();
    ocupado(document.getElementById('b-invitar'), async () => {
      try {
        const r = await Api.llamar('admin.invitar', {
          nombre: document.getElementById('i-nombre').value, email: document.getElementById('i-email').value,
          mensaje: document.getElementById('i-mensaje').value, es_mayor_de_edad: document.getElementById('i-adulto').checked
        });
        aviso(r.datos.mensaje);
        ev.target.reset();
        pintarUsuarios(r.datos.usuarios);
      } catch (e) { aviso(textoError(e), 'error'); }
    });
  };
  const demo = (accion, pregunta) => async (ev) => {
    const b = ev.currentTarget;
    if (!(await confirmar({ titulo: pregunta, si: 'Sí, continuar', peligro: accion === 'borrar' }))) return;
    return ocupado(b, async () => {
    try { const r = await Api.llamar('admin.demo', { accion }); aviso(r.datos.mensaje); pintarResumen(r.datos.resumen); Estado.refrescar(true).catch(() => {}); }
    catch (e) { aviso(textoError(e), 'error'); }
  });
  };
  document.getElementById('b-demo-borrar').onclick = demo('borrar', '¿Borrar las recetas de ejemplo? Las recetas reales no se tocan.');
  document.getElementById('b-demo-cargar').onclick = demo('cargar', '¿Volver a cargar las recetas de ejemplo?');
  document.getElementById('f-nombre').onsubmit = (ev) => {
    ev.preventDefault();
    ocupado(document.getElementById('b-nombre'), async () => {
      try { const r = await Api.llamar('admin.config', { nombre_app: document.getElementById('n-app').value }); pintarResumen(r.datos); aviso('Nombre guardado'); Estado.refrescar(true).catch(() => {}); }
      catch (e) { aviso(textoError(e), 'error'); }
    });
  };
  cargar();
}
