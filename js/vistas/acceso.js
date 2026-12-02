// Entrada con código por correo.
import { Api } from '../api.js';
import { esc, ocupado, textoError, plataforma, instalada } from '../ui.js';

export function pintarAcceso($app, alEntrar) {
  let email = '';
  try { email = localStorage.getItem('bocao_ultimo_email') || ''; } catch (e) { /* nada */ }
  $app.innerHTML = `<div class="acceso">
    <img class="acceso-logo logo-claro-tema" src="marca/logo-tomate.svg" alt="Bocao" width="160" height="49">
    <img class="acceso-logo logo-oscuro" src="marca/logo-claro.svg" alt="" width="160" height="49">
    <p class="eslogan">RECETAS PARA COMPARTIR</p>
    <section class="tarjeta">
      <form id="f-email">
        <div class="campo"><label for="email">Tu correo</label>
          <input id="email" type="email" autocomplete="email" inputmode="email" placeholder="tu@correo.com" value="${esc(email)}" required></div>
        <button class="boton boton-ancho" id="pedir">Enviarme el código</button>
      </form>
      <form id="f-codigo" hidden>
        <p class="suave" id="msg-codigo"></p>
        <div class="campo"><label for="codigo">Código de 6 cifras</label>
          <input id="codigo" class="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></div>
        <button class="boton boton-ancho" id="entrar">Entrar</button>
        <button type="button" class="boton boton-contorno boton-ancho separado" id="otro">Usar otro correo</button>
      </form>
      <p class="error" id="error" role="alert"></p>
    </section>
    <p class="suave centrado">Bocao es privado: solo pueden entrar las personas invitadas.</p>
  </div>`;
  const $ = (id) => document.getElementById(id);
  const error = (t) => { $('error').textContent = t || ''; };

  $('f-email').onsubmit = (ev) => {
    ev.preventDefault();
    error('');
    ocupado($('pedir'), async () => {
      try {
        const correo = $('email').value.trim();
        const r = await Api.llamar('acceso.pedirCodigo', { email: correo });
        try { localStorage.setItem('bocao_ultimo_email', correo); } catch (e) { /* nada */ }
        $('msg-codigo').textContent = r.datos.mensaje;
        $('f-email').hidden = true; $('f-codigo').hidden = false;
        $('codigo').focus();
      } catch (e) { error(textoError(e)); }
    });
  };
  $('f-codigo').onsubmit = (ev) => {
    ev.preventDefault();
    error('');
    ocupado($('entrar'), async () => {
      try {
        const r = await Api.llamar('acceso.verificarCodigo', { email: $('email').value.trim(), codigo: $('codigo').value, dispositivo: plataforma() + (instalada() ? ' · app' : ' · navegador') });
        Api.guardarToken(r.datos.token);
        alEntrar();
      } catch (e) { error(textoError(e)); }
    });
  };
  $('otro').onclick = () => { $('f-codigo').hidden = true; $('f-email').hidden = false; error(''); };
}
