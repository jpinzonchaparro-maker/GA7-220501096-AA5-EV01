# Calculadora de áreas con registro e inicio de sesión

Servicio web (API REST) de **registro** y **autenticación de usuarios**, con una interfaz web
que, al iniciar sesión correctamente, da acceso a un panel que calcula el **área de figuras geométricas**.

## Qué hace

| Situación | Resultado |
|---|---|
| Se deja algún campo vacío | Aviso: **"Debe llenar todos los campos."** |
| Usuario o contraseña incorrectos | Aviso: **"Credenciales incorrectas."** |
| Credenciales correctas | **"Autenticación satisfactoria."** y entrada al panel principal |
| Ya dentro del panel | Mensaje **"¡Hola de nuevo, usuario!"** |

## Diseño

### Arquitectura

```
Navegador (HTML + CSS + JavaScript)  <--- JSON sobre HTTP --->  Servicio web (Node.js + Express)
  index.html  (login / registro)                                  server.js
  panel.html  (calculadora de áreas)                              data/usuarios.json (usuarios)
```

### Endpoints del servicio

| Método | Ruta | Cuerpo (JSON) | Respuestas |
|---|---|---|---|
| POST | `/api/registro` | `{ usuario, contrasena }` | `201` cuenta creada · `400` campos vacíos / datos muy cortos · `409` usuario ya existe |
| POST | `/api/login` | `{ usuario, contrasena }` | `200` autenticación satisfactoria + `token` · `400` campos vacíos · `401` credenciales incorrectas |
| GET | `/api/perfil` | (encabezado `Authorization: Bearer <token>`) | `200` usuario de la sesión · `401` sesión no válida |
| POST | `/api/logout` | (encabezado `Authorization: Bearer <token>`) | `200` sesión cerrada |

### Flujo del inicio de sesión

```mermaid
sequenceDiagram
    actor U as Usuario
    participant W as Pantalla de login
    participant S as Servicio web
    U->>W: Escribe usuario y contraseña
    alt Hay campos vacíos
        W-->>U: "Debe llenar todos los campos."
    else Campos completos
        W->>S: POST /api/login
        alt Credenciales incorrectas
            S-->>W: 401 "Credenciales incorrectas."
            W-->>U: Muestra el error
        else Credenciales correctas
            S-->>W: 200 "Autenticación satisfactoria." + token
            W-->>U: Entra al panel y muestra "Hola de nuevo"
        end
    end
```

### Decisiones de seguridad (nivel académico)

- Las contraseñas **no se guardan en texto plano**: se almacenan como hash `scrypt` con una sal aleatoria.
- Si falla el usuario o la contraseña se devuelve el **mismo mensaje**, para no revelar cuál de los dos datos existe.
- El panel pide al servidor que valide el token antes de mostrarse; sin sesión válida vuelve al login.
- Limitaciones conocidas: los usuarios se guardan en un archivo JSON y las sesiones viven en memoria
  (al reiniciar el servidor hay que iniciar sesión de nuevo). En un proyecto real se usaría una base de datos y HTTPS.

## Estructura del proyecto

```
calculadora-areas/
├── server.js            Servicio web (rutas, validaciones, cifrado)
├── package.json         Dependencias y script de arranque
├── .gitignore           Archivos que Git no debe versionar
├── data/                Se crea solo al registrar el primer usuario (no se sube a Git)
└── public/
    ├── index.html       Pantalla de login y registro
    ├── panel.html       Panel principal (calculadora de áreas)
    ├── css/estilos.css  Estilos
    └── js/
        ├── auth.js      Validación y llamadas al servicio desde el login
        └── panel.js     Verificación de sesión, saludo y cálculo de áreas
```

## Cómo ejecutarlo

Requisitos: [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install      # instala Express
npm start        # inicia el servidor
```

Abre <http://localhost:3000>, entra a **Crear cuenta**, registra un usuario y luego inicia sesión.

### Probar el servicio sin la interfaz (curl)

```bash
# Registro
curl -X POST http://localhost:3000/api/registro -H "Content-Type: application/json" \
     -d '{"usuario":"ana","contrasena":"secreto1"}'

# Login correcto -> 200 y token
curl -X POST http://localhost:3000/api/login -H "Content-Type: application/json" \
     -d '{"usuario":"ana","contrasena":"secreto1"}'

# Login incorrecto -> 401 "Credenciales incorrectas."
curl -X POST http://localhost:3000/api/login -H "Content-Type: application/json" \
     -d '{"usuario":"ana","contrasena":"mala"}'
```

## Control de versiones con Git

Historial del proyecto (un commit por etapa):

```bash
git log --oneline
```

Para subirlo a GitHub:

```bash
git remote add origin https://github.com/TU_USUARIO/calculadora-areas.git
git push -u origin main
```

Flujo de trabajo para seguir mejorándolo:

```bash
git status                       # ver qué cambió
git add .                        # preparar los cambios
git commit -m "feat: descripción del cambio"
git push                         # subir a GitHub
```

Para que los próximos commits salgan con tu nombre:

```bash
git config user.name "Tu Nombre"
git config user.email "tu_correo@ejemplo.com"
```
