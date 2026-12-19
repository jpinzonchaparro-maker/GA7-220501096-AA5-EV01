/**
 * panel.js
 * Lógica del panel principal (panel.html):
 *  - Comprueba con el servicio web que la sesión sea válida; si no, vuelve al login.
 *  - Muestra el mensaje "Hola de nuevo" cuando se acaba de iniciar sesión.
 *  - Calcula el área de varias figuras geométricas y dibuja la figura elegida.
 */

// ---- Referencias a los elementos de la página ----
const panel = document.getElementById('panel');
const nombreUsuario = document.getElementById('nombre-usuario');
const saludo = document.getElementById('saludo');
const textoSaludo = document.getElementById('texto-saludo');
const selectorFigura = document.getElementById('figura');
const textoFormula = document.getElementById('formula');
const contenedorMedidas = document.getElementById('medidas');
const formArea = document.getElementById('form-area');
const cajaMensaje = document.getElementById('mensaje');
const resultado = document.getElementById('resultado');
const dibujo = document.getElementById('dibujo');

// ---------------------------------------------------------------------------
// Catálogo de figuras.
// Cada figura define: nombre, fórmula, medidas que pide, cómo se calcula
// su área y cómo se dibuja (la función t(id) devuelve el texto de cada medida).
// ---------------------------------------------------------------------------
const FIGURAS = {
  cuadrado: {
    nombre: 'Cuadrado',
    formula: 'A = lado × lado',
    campos: [{ id: 'lado', etiqueta: 'Lado' }],
    calcular: (m) => m.lado * m.lado,
    dibujar: (t) => `
      <rect class="forma" x="90" y="30" width="120" height="120"/>
      <text x="150" y="176" text-anchor="middle">${t('lado')}</text>`,
  },
  rectangulo: {
    nombre: 'Rectángulo',
    formula: 'A = base × altura',
    campos: [
      { id: 'base', etiqueta: 'Base' },
      { id: 'altura', etiqueta: 'Altura' },
    ],
    calcular: (m) => m.base * m.altura,
    dibujar: (t) => `
      <rect class="forma" x="50" y="40" width="200" height="110"/>
      <text x="150" y="176" text-anchor="middle">${t('base')}</text>
      <text transform="translate(36 95) rotate(-90)" text-anchor="middle">${t('altura')}</text>`,
  },
  triangulo: {
    nombre: 'Triángulo',
    formula: 'A = (base × altura) ÷ 2',
    campos: [
      { id: 'base', etiqueta: 'Base' },
      { id: 'altura', etiqueta: 'Altura' },
    ],
    calcular: (m) => (m.base * m.altura) / 2,
    dibujar: (t) => `
      <polygon class="forma" points="50,160 250,160 150,35"/>
      <line class="guia" x1="150" y1="35" x2="150" y2="160"/>
      <text x="150" y="186" text-anchor="middle">${t('base')}</text>
      <text transform="translate(142 100) rotate(-90)" text-anchor="middle">${t('altura')}</text>`,
  },
  circulo: {
    nombre: 'Círculo',
    formula: 'A = π × radio²',
    campos: [{ id: 'radio', etiqueta: 'Radio' }],
    calcular: (m) => Math.PI * m.radio * m.radio,
    dibujar: (t) => `
      <circle class="forma" cx="150" cy="100" r="75"/>
      <line class="guia" x1="150" y1="100" x2="225" y2="100"/>
      <text x="187" y="90" text-anchor="middle">${t('radio')}</text>`,
  },
  trapecio: {
    nombre: 'Trapecio',
    formula: 'A = ((base mayor + base menor) ÷ 2) × altura',
    campos: [
      { id: 'baseMayor', etiqueta: 'Base mayor' },
      { id: 'baseMenor', etiqueta: 'Base menor' },
      { id: 'altura', etiqueta: 'Altura' },
    ],
    calcular: (m) => ((m.baseMayor + m.baseMenor) / 2) * m.altura,
    dibujar: (t) => `
      <polygon class="forma" points="30,160 270,160 215,45 85,45"/>
      <line class="guia" x1="215" y1="45" x2="215" y2="160"/>
      <text x="150" y="186" text-anchor="middle">${t('baseMayor')}</text>
      <text x="150" y="33" text-anchor="middle">${t('baseMenor')}</text>
      <text transform="translate(207 105) rotate(-90)" text-anchor="middle">${t('altura')}</text>`,
  },
};

// ---------------------------------------------------------------------------
// Funciones auxiliares
// ---------------------------------------------------------------------------

/** Muestra un aviso en rojo (errores de validación). */
function mostrarError(texto) {
  cajaMensaje.textContent = texto;
  cajaMensaje.className = 'mensaje error';
  cajaMensaje.hidden = false;
}

function ocultarMensaje() {
  cajaMensaje.hidden = true;
}

/** Evita que un texto se interprete como HTML al insertarlo en el dibujo. */
function escapar(texto) {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Borra la sesión del navegador y regresa a la pantalla de login. */
function irAlLogin() {
  sessionStorage.clear();
  window.location.replace('index.html');
}

/** Devuelve la figura seleccionada y los <input> de sus medidas. */
function figuraActual() {
  const figura = FIGURAS[selectorFigura.value];
  const entradas = figura.campos.map((c) => document.getElementById('medida-' + c.id));
  return { figura, entradas };
}

/** Dibuja la figura; si ya hay un número escrito, lo muestra junto a la medida. */
function dibujarFigura() {
  const { figura, entradas } = figuraActual();
  const t = (id) => {
    const indice = figura.campos.findIndex((c) => c.id === id);
    const valor = entradas[indice].value.trim();
    const etiqueta = figura.campos[indice].etiqueta;
    return valor ? `${etiqueta} = ${escapar(valor)}` : etiqueta;
  };
  dibujo.innerHTML = figura.dibujar(t);
}

/** Crea los campos de medidas según la figura elegida. */
function crearCampos() {
  const figura = FIGURAS[selectorFigura.value];
  contenedorMedidas.innerHTML = '';

  figura.campos.forEach((campo) => {
    const grupo = document.createElement('div');
    grupo.className = 'campo';

    const etiqueta = document.createElement('label');
    etiqueta.htmlFor = 'medida-' + campo.id;
    etiqueta.textContent = campo.etiqueta;

    const entrada = document.createElement('input');
    entrada.id = 'medida-' + campo.id;
    entrada.type = 'number';
    entrada.step = 'any';
    entrada.min = '0';
    entrada.inputMode = 'decimal';
    entrada.addEventListener('input', dibujarFigura); // el dibujo se actualiza al escribir

    grupo.append(etiqueta, entrada);
    contenedorMedidas.appendChild(grupo);
  });

  textoFormula.textContent = figura.formula;
  resultado.textContent = '';
  ocultarMensaje();
  dibujarFigura();
}

// ---------------------------------------------------------------------------
// Inicio: verificar la sesión con el servicio web antes de mostrar el panel
// ---------------------------------------------------------------------------
(async function iniciar() {
  const token = sessionStorage.getItem('token');
  if (!token) return irAlLogin(); // nunca inició sesión

  let usuario;
  try {
    const respuesta = await fetch('/api/perfil', { headers: { Authorization: 'Bearer ' + token } });
    if (!respuesta.ok) throw new Error('Sesión no válida');
    usuario = (await respuesta.json()).usuario;
  } catch (error) {
    return irAlLogin(); // token vencido o servidor apagado
  }

  // Sesión válida: mostramos el panel
  nombreUsuario.textContent = usuario;
  panel.hidden = false;

  // Mensaje "Hola de nuevo": solo aparece justo después de iniciar sesión
  if (sessionStorage.getItem('bienvenida') === '1') {
    textoSaludo.textContent = `¡Hola de nuevo, ${usuario}!`;
    saludo.hidden = false;
    sessionStorage.removeItem('bienvenida'); // para que no reaparezca al recargar la página
  }
  document.getElementById('cerrar-saludo').addEventListener('click', () => { saludo.hidden = true; });

  // Llenar el selector con las figuras disponibles
  Object.entries(FIGURAS).forEach(([clave, figura]) => {
    selectorFigura.add(new Option(figura.nombre, clave));
  });
  selectorFigura.addEventListener('change', crearCampos);
  crearCampos();

  // Cerrar sesión: avisa al servidor y vuelve al login
  document.getElementById('btn-salir').addEventListener('click', async () => {
    try {
      await fetch('/api/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
    } catch (error) { /* si falla la red, igual cerramos la sesión local */ }
    irAlLogin();
  });
})();

// ---------------------------------------------------------------------------
// Cálculo del área
// ---------------------------------------------------------------------------
formArea.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const { figura, entradas } = figuraActual();

  // 1) Todos los campos deben estar llenos
  let primerVacio = null;
  entradas.forEach((entrada) => {
    const vacio = entrada.value.trim() === '';
    entrada.setAttribute('aria-invalid', String(vacio));
    if (vacio && !primerVacio) primerVacio = entrada;
  });
  if (primerVacio) {
    resultado.textContent = '';
    mostrarError('Debe llenar todos los campos.');
    primerVacio.focus();
    return;
  }

  // 2) Las medidas deben ser números mayores que cero
  const medidas = {};
  let primerInvalido = null;
  figura.campos.forEach((campo, i) => {
    medidas[campo.id] = Number(entradas[i].value);
    const invalido = !(medidas[campo.id] > 0);
    entradas[i].setAttribute('aria-invalid', String(invalido));
    if (invalido && !primerInvalido) primerInvalido = entradas[i];
  });
  if (primerInvalido) {
    resultado.textContent = '';
    mostrarError('Las medidas deben ser números mayores que cero.');
    primerInvalido.focus();
    return;
  }

  // 3) Calcular y mostrar el resultado
  ocultarMensaje();
  const area = figura.calcular(medidas);
  const texto = area.toLocaleString('es-CO', { maximumFractionDigits: 4 });
  resultado.innerHTML = `Área = ${texto} <small>unidades cuadradas</small>`;
});
