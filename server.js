/**
 * server.js
 * ---------------------------------------------------------------------------
 * Servicio web (API REST) de REGISTRO e INICIO DE SESIÓN.
 *
 * Rutas del servicio:
 *   POST /api/registro  -> crea un usuario nuevo
 *   POST /api/login     -> valida usuario y contraseña
 *   GET  /api/perfil    -> devuelve el usuario de la sesión (ruta protegida)
 *   POST /api/logout    -> cierra la sesión
 *
 * Tecnologías: Node.js + Express.
 * - Los usuarios se guardan en un archivo JSON (data/usuarios.json).
 * - Las contraseñas NUNCA se guardan en texto plano: se cifran con scrypt.
 * - Al iniciar sesión se entrega un token aleatorio que el cliente envía en
 *   el encabezado "Authorization: Bearer <token>" para entrar a rutas protegidas.
 * ---------------------------------------------------------------------------
 */

const express = require('express');
const crypto = require('crypto'); // módulo nativo de Node: cifrado y tokens
const fs = require('fs');
const path = require('path');

const app = express();
const PUERTO = process.env.PORT || 3000;
const ARCHIVO_USUARIOS = path.join(__dirname, 'data', 'usuarios.json');

// Mensajes que devuelve el servicio (centralizados para no repetirlos)
const MSG = {
  CAMPOS_VACIOS: 'Debe llenar todos los campos.',
  LOGIN_OK: 'Autenticación satisfactoria.',
  LOGIN_ERROR: 'Credenciales incorrectas.',
  REGISTRO_OK: 'Registro exitoso. Ya puedes iniciar sesión.',
  USUARIO_CORTO: 'El usuario debe tener al menos 3 caracteres.',
  CONTRASENA_CORTA: 'La contraseña debe tener al menos 6 caracteres.',
  USUARIO_EXISTE: 'Ese usuario ya está registrado. Elige otro nombre.',
  SESION_INVALIDA: 'Sesión no válida. Inicia sesión de nuevo.',
};

// Sesiones activas en memoria: token -> nombre de usuario.
// (Si se reinicia el servidor, las sesiones se pierden y hay que volver a entrar.)
const sesiones = new Map();

// ---------------------------------------------------------------------------
// Configuración de Express
// ---------------------------------------------------------------------------
app.use(express.json()); // permite leer el cuerpo de las peticiones en formato JSON
app.use(express.static(path.join(__dirname, 'public'))); // sirve las pantallas web

// ---------------------------------------------------------------------------
// Funciones auxiliares: almacenamiento de usuarios
// ---------------------------------------------------------------------------

/** Lee la lista de usuarios. Si el archivo no existe todavía, devuelve []. */
function leerUsuarios() {
  try {
    return JSON.parse(fs.readFileSync(ARCHIVO_USUARIOS, 'utf8'));
  } catch (error) {
    return [];
  }
}

/** Guarda la lista completa de usuarios (crea la carpeta data/ si hace falta). */
function guardarUsuarios(lista) {
  fs.mkdirSync(path.dirname(ARCHIVO_USUARIOS), { recursive: true });
  fs.writeFileSync(ARCHIVO_USUARIOS, JSON.stringify(lista, null, 2));
}

/** Busca un usuario por nombre, sin distinguir mayúsculas de minúsculas. */
function buscarUsuario(lista, nombre) {
  return lista.find((u) => u.usuario.toLowerCase() === nombre.trim().toLowerCase());
}

// ---------------------------------------------------------------------------
// Funciones auxiliares: contraseñas
// ---------------------------------------------------------------------------

/** Cifra una contraseña con una "sal" aleatoria (así dos contraseñas iguales dan hashes distintos). */
function cifrarContrasena(contrasena) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(contrasena, sal, 64).toString('hex');
  return { sal, hash };
}

/** Compara la contraseña recibida con el hash guardado. */
function contrasenaValida(contrasena, sal, hashGuardado) {
  const hashIntento = crypto.scryptSync(contrasena, sal, 64);
  return crypto.timingSafeEqual(hashIntento, Buffer.from(hashGuardado, 'hex'));
}

/** Verifica que todos los valores sean texto y no estén vacíos (ni solo espacios). */
function camposLlenos(...valores) {
  return valores.every((v) => typeof v === 'string' && v.trim() !== '');
}

// ---------------------------------------------------------------------------
// Middleware de autenticación: protege las rutas que lo usan
// ---------------------------------------------------------------------------
function requiereSesion(req, res, next) {
  const encabezado = req.headers.authorization || '';
  const token = encabezado.startsWith('Bearer ') ? encabezado.slice(7) : '';
  const usuario = sesiones.get(token);

  if (!usuario) {
    return res.status(401).json({ mensaje: MSG.SESION_INVALIDA });
  }
  req.usuario = usuario; // dejamos los datos disponibles para la ruta
  req.token = token;
  next();
}

// ---------------------------------------------------------------------------
// RUTA 1: Registro
// Recibe { usuario, contrasena } y crea la cuenta.
// ---------------------------------------------------------------------------
app.post('/api/registro', (req, res) => {
  const { usuario, contrasena } = req.body || {};

  // 400 = petición incorrecta: falta algún campo
  if (!camposLlenos(usuario, contrasena)) {
    return res.status(400).json({ mensaje: MSG.CAMPOS_VACIOS });
  }
  if (usuario.trim().length < 3) {
    return res.status(400).json({ mensaje: MSG.USUARIO_CORTO });
  }
  if (contrasena.length < 6) {
    return res.status(400).json({ mensaje: MSG.CONTRASENA_CORTA });
  }

  const usuarios = leerUsuarios();

  // 409 = conflicto: ya existe un usuario con ese nombre
  if (buscarUsuario(usuarios, usuario)) {
    return res.status(409).json({ mensaje: MSG.USUARIO_EXISTE });
  }

  // Guardamos el hash y la sal, nunca la contraseña original
  const { sal, hash } = cifrarContrasena(contrasena);
  usuarios.push({ usuario: usuario.trim(), sal, hash, creado: new Date().toISOString() });
  guardarUsuarios(usuarios);

  // 201 = recurso creado
  res.status(201).json({ mensaje: MSG.REGISTRO_OK });
});

// ---------------------------------------------------------------------------
// RUTA 2: Inicio de sesión
// Recibe { usuario, contrasena }. Si coinciden devuelve un token.
// ---------------------------------------------------------------------------
app.post('/api/login', (req, res) => {
  const { usuario, contrasena } = req.body || {};

  // Validación: ningún campo puede ir vacío
  if (!camposLlenos(usuario, contrasena)) {
    return res.status(400).json({ mensaje: MSG.CAMPOS_VACIOS });
  }

  const registro = buscarUsuario(leerUsuarios(), usuario);

  // 401 = no autorizado. Se usa el mismo mensaje si falla el usuario o la
  // contraseña, para no revelar cuál de los dos datos existe.
  if (!registro || !contrasenaValida(contrasena, registro.sal, registro.hash)) {
    return res.status(401).json({ mensaje: MSG.LOGIN_ERROR });
  }

  // Credenciales correctas: generamos un token aleatorio y abrimos la sesión
  const token = crypto.randomBytes(32).toString('hex');
  sesiones.set(token, registro.usuario);

  res.status(200).json({ mensaje: MSG.LOGIN_OK, token, usuario: registro.usuario });
});

// ---------------------------------------------------------------------------
// RUTA 3: Perfil (protegida). El panel la usa para comprobar que la sesión es válida.
// ---------------------------------------------------------------------------
app.get('/api/perfil', requiereSesion, (req, res) => {
  res.json({ usuario: req.usuario });
});

// ---------------------------------------------------------------------------
// RUTA 4: Cierre de sesión. Elimina el token del servidor.
// ---------------------------------------------------------------------------
app.post('/api/logout', requiereSesion, (req, res) => {
  sesiones.delete(req.token);
  res.json({ mensaje: 'Sesión cerrada.' });
});

// ---------------------------------------------------------------------------
// Manejo de errores generales (por ejemplo, un JSON mal formado)
// ---------------------------------------------------------------------------
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ mensaje: 'El cuerpo de la petición no es un JSON válido.' });
  }
  console.error(err);
  res.status(500).json({ mensaje: 'Error interno del servidor.' });
});

// ---------------------------------------------------------------------------
// Arranque del servidor
// ---------------------------------------------------------------------------
app.listen(PUERTO, () => {
  console.log(`Servidor listo en http://localhost:${PUERTO}`);
});
