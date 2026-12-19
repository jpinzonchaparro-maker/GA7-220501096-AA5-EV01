/**
 * auth.js
 * Lógica de la pantalla de acceso (index.html):
 *  - Alternar entre "Iniciar sesión" y "Crear cuenta".
 *  - Validar que no haya campos vacíos antes de llamar al servicio web.
 *  - Mostrar "Credenciales incorrectas" si el servicio rechaza el login.
 *  - Si el login es correcto, guardar el token y entrar al panel principal.
 */

// ---- Referencias a los elementos de la página ----
const formLogin = document.getElementById('form-login');
const formRegistro = document.getElementById('form-registro');
const tabLogin = document.getElementById('tab-login');
const tabRegistro = document.getElementById('tab-registro');
const cajaMensaje = document.getElementById('mensaje');

// ---------------------------------------------------------------------------
// Funciones auxiliares
// ---------------------------------------------------------------------------

/** Muestra un aviso. tipo: 'error' (rojo) o 'exito' (verde). */
function mostrarMensaje(texto, tipo) {
  cajaMensaje.textContent = texto;
  cajaMensaje.className = 'mensaje ' + tipo;
  cajaMensaje.hidden = false;
}

function ocultarMensaje() {
  cajaMensaje.hidden = true;
}

/** Marca en rojo los campos vacíos y devuelve true si TODOS están llenos. */
function validarCamposLlenos(campos) {
  let todosLlenos = true;
  let primerVacio = null;

  campos.forEach((campo) => {
    const vacio = campo.value.trim() === '';
    campo.setAttribute('aria-invalid', vacio ? 'true' : 'false');
    if (vacio) {
      todosLlenos = false;
      if (!primerVacio) primerVacio = campo;
    }
  });

  if (primerVacio) primerVacio.focus(); // lleva el cursor al primer campo vacío
  return todosLlenos;
}

/** Envía datos en formato JSON al servicio web y devuelve { ok, cuerpo }. */
async function enviar(url, datos) {
  const respuesta = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
  const cuerpo = await respuesta.json().catch(() => ({}));
  return { ok: respuesta.ok, cuerpo };
}

/** Cambia entre las pestañas de login y registro. */
function mostrarPestana(nombre) {
  const esLogin = nombre === 'login';
  formLogin.hidden = !esLogin;
  formRegistro.hidden = esLogin;
  tabLogin.setAttribute('aria-selected', String(esLogin));
  tabRegistro.setAttribute('aria-selected', String(!esLogin));
  ocultarMensaje();
}

tabLogin.addEventListener('click', () => mostrarPestana('login'));
tabRegistro.addEventListener('click', () => mostrarPestana('registro'));

// ---------------------------------------------------------------------------
// Inicio de sesión
// ---------------------------------------------------------------------------
formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault(); // evita que la página se recargue

  const campoUsuario = document.getElementById('login-usuario');
  const campoContrasena = document.getElementById('login-contrasena');

  // 1) Validar que se llenaron todos los campos
  if (!validarCamposLlenos([campoUsuario, campoContrasena])) {
    mostrarMensaje('Debe llenar todos los campos.', 'error');
    return;
  }

  // 2) Pedir la autenticación al servicio web
  try {
    const { ok, cuerpo } = await enviar('/api/login', {
      usuario: campoUsuario.value,
      contrasena: campoContrasena.value,
    });

    if (!ok) {
      // Credenciales incorrectas (o cualquier otro error que informe el servicio)
      mostrarMensaje(cuerpo.mensaje || 'Credenciales incorrectas.', 'error');
      return;
    }

    // 3) Login correcto: guardamos la sesión y pasamos al panel principal
    sessionStorage.setItem('token', cuerpo.token);
    sessionStorage.setItem('usuario', cuerpo.usuario);
    sessionStorage.setItem('bienvenida', '1'); // el panel mostrará "Hola de nuevo"
    mostrarMensaje('Autenticación satisfactoria. Entrando al panel...', 'exito');
    setTimeout(() => { window.location.href = 'panel.html'; }, 900);
  } catch (error) {
    mostrarMensaje('No se pudo conectar con el servidor. Verifica que esté encendido.', 'error');
  }
});

// ---------------------------------------------------------------------------
// Registro
// ---------------------------------------------------------------------------
formRegistro.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const campoUsuario = document.getElementById('reg-usuario');
  const campoContrasena = document.getElementById('reg-contrasena');
  const campoConfirmar = document.getElementById('reg-confirmar');

  // Validar campos vacíos
  if (!validarCamposLlenos([campoUsuario, campoContrasena, campoConfirmar])) {
    mostrarMensaje('Debe llenar todos los campos.', 'error');
    return;
  }

  // Las dos contraseñas deben ser iguales
  if (campoContrasena.value !== campoConfirmar.value) {
    campoConfirmar.setAttribute('aria-invalid', 'true');
    campoConfirmar.focus();
    mostrarMensaje('Las contraseñas no coinciden.', 'error');
    return;
  }

  try {
    const { ok, cuerpo } = await enviar('/api/registro', {
      usuario: campoUsuario.value,
      contrasena: campoContrasena.value,
    });

    if (!ok) {
      mostrarMensaje(cuerpo.mensaje || 'No se pudo crear la cuenta.', 'error');
      return;
    }

    // Registro correcto: pasamos a la pestaña de login con el usuario ya escrito
    const usuarioCreado = campoUsuario.value.trim();
    formRegistro.reset();
    mostrarPestana('login');
    document.getElementById('login-usuario').value = usuarioCreado;
    document.getElementById('login-contrasena').focus();
    mostrarMensaje(cuerpo.mensaje, 'exito');
  } catch (error) {
    mostrarMensaje('No se pudo conectar con el servidor. Verifica que esté encendido.', 'error');
  }
});
