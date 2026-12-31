// 050 (V2-G15): el anillo de foco se dibuja en una CAPA, no en el control.
//
// 🔑 Por qué existe este archivo y no son tres reglas de CSS. Un anillo dibujado
// por el propio control NO se puede garantizar en esta consola: se probaron
// cinco geometrías en una noche y cada una murió por un mecanismo distinto,
// todos medidos en píxeles sobre lo servido, no razonados:
//
//   · un ANCESTRO que recorta — `outline` 2px por fuera y `overflow:hidden` con
//     holgura 0: `.obs-ctx__list`, luego `.obs-fleet__tree`, luego
//     `div.row.no-wrap.items-center` del ActionBar del agente (292 de 349 lados
//     sin banda). Enumerarlos falló TRES veces y un sexto no se descarta leyendo;
//   · un DESCENDIENTE que tapa — con el anillo hacia adentro, la banda interna
//     la borran `.q-focus-helper` (#414A57 donde iba #16202E) y el texto de la
//     propia celda (#555F6E);
//   · un HERMANO POSTERIOR que pinta encima, sin ningún overflow de por medio:
//     el ítem siguiente del riel de ajustes borra la banda de abajo;
//   · y una INSIGNIA flotante, que es `position:absolute` y gana al outline.
//
// Los tres primeros son propiedades del ÁRBOL, no del control, así que ninguna
// regla sobre el control los puede evitar. La capa sí: vive en `<body>`, encima
// de todo, y no tiene ancestro que la recorte, descendiente que la tape ni
// hermano que la pise. Las dos bandas están siempre completas en los cuatro
// lados, y la forma es la misma en toda la consola POR CONSTRUCCIÓN — no hay un
// sexto contenedor que encontrar.
//
// Lo que NO cambia: el color sale de los mismos tokens `--obs-focus` y
// `--obs-focus-alt`, el disparador sigue siendo `:focus-visible` (se ve al
// tabular, no al hacer clic) y el orden de tonos es el de siempre: 2px de
// --obs-focus afuera, 2px de --obs-focus-alt adentro, contrastando 13,90:1
// entre sí, que es lo que mide la enmienda A del criterio.
//
// 🪤 El anillo puede solaparse 4px con el borde de un contenedor apretado, y es
// A PROPÓSITO: entre «se ve el foco pisando 4px de la cromática vecina» y «no se
// ve el foco», el criterio pide lo primero. Es lo que hace que la primera fila
// de una lista con scroll tenga anillo.

const ID = "obs-anillo-foco";

// Cuánto se mete el anillo hacia adentro cuando no cabe por un lado. El porqué
// del SEIS está en `dentroDeLaVentana`.
const CLAMP_B = 6;

let capa = null;
let objetivo = null;
let raf = 0;
// 🪤 Modalidad de la última interacción. Hace falta por un caso MEDIDO: en un
// `<input type="datetime-local">` el TAB recorre los segmentos internos
// (año, mes, día, hora, minuto) y en el ÚLTIMO de ellos Chrome deja de casar
// `:focus-visible` aunque el input siga siendo `document.activeElement` —su
// `outline` computado pasa de `3px none` a `0px none`—. Con la regla a secas el
// anillo desaparecía durante una pulsación de TAB y volvía en la siguiente, ya
// sobre «Cancelar»: una tecla sin foco visible en ningún lado. Medido en
// «Reiniciar más tarde», parada 8 de 11, en los dos temas.
let teclado = false;
// 🪤 ¿Este objetivo casó `:focus-visible` alguna vez? La excepción de modalidad
// de arriba vale SOLO para un elemento que ya tuvo el anillo y lo perdió sin
// perder el foco —el caso del `datetime-local`—. Sin esta bandera, y desde que
// la capa relee `document.activeElement` en cada cuadro, la excepción cubriría
// CUALQUIER foco programático posterior a una tecla: abrir un diálogo con Enter
// enfoca su contenedor (`tabindex=-1`, que nunca casa `:focus-visible`) y
// aparecería un anillo alrededor del diálogo entero, que es justo el halo que
// la enmienda b del criterio prohíbe.
let vistoVisible = false;

// 🔴 V2-G15 (tanda 6077156): el IFRAME de las ventanas remotas (tomar control,
// administración en segundo plano, VNC web) es una parada de TAB y quedaba SIN
// anillo, por dos razones medidas:
// (1) un iframe nunca casa `:focus-visible` en el documento de arriba —el foco
//     vive dentro de su propio documento—, así que `alEnfocar` lo descartaba;
// (2) su rect es casi la ventana, y `noSenalaNingunLugar` lo ocultaba.
// La modalidad se decide por la tecla: si el iframe recibió el foco con un TAB
// recién pulsado, se marca. Un clic dentro del iframe no llega a este
// documento (sin `pointerdown`), así que sin la ventana de tiempo un clic
// posterior a una tecla vieja pintaría un anillo espurio.
// El anillo va HACIA ADENTRO del lienzo (rect recortado `CLAMP_B` por lado),
// por la misma razón que un control a ras del borde: un lienzo a pantalla
// completa no tiene dónde ponerlo por fuera.
const VENTANA_TAB_MS = 1000;
let ultimoTab = -Infinity;
// Momento en que la ventana recuperó el foco (ver el oyente de `focus`).
let entradaDesdeFuera = -Infinity;
function esMarco(el) {
  return !!el && el.tagName === "IFRAME";
}
function marcoPorTeclado(el) {
  return (
    esMarco(el) && teclado && performance.now() - ultimoTab < VENTANA_TAB_MS
  );
}

// 🔴 V2-G15 (tanda wf_da771421-dff sobre 9b0b49e, 2026-12-17): la REENTRADA al
// iframe. Medido con ventana y teclas reales: el primer TAB da `blur` en esta
// ventana, pero al volver desde la barra del navegador (TAB 7 y 13) el foco cae
// directo en el iframe y acá no llega NINGÚN evento: ni `keydown`, ni `focusin`,
// ni `blur` (la ventana ya no tenía el foco). Lo único visible es que
// `activeElement` pasó a ser el iframe. Por eso se mira cada `VIGIA_MS`.
//
// Un clic dentro del iframe con el foco fuera de la página se ve igual, así que
// hay que distinguirlos: si el documento de adentro es del mismo origen (los
// reportes) se escucha su `pointerdown`; si no (las remotas, el visor de PDF),
// un clic exige el puntero encima y `:hover` lo dice.
const VIGIA_MS = 150;
let marcoPrevio = null;
let ultimoPunteroEnMarco = -Infinity;
const documentosEscuchados = new WeakSet();
function escucharMarco(marco) {
  let doc = null;
  try {
    doc = marco.contentDocument;
  } catch (e) {
    /* otro origen */
  }
  // 🔴 V2-G15 (tanda wf_167e1de3-173 sobre 934c67c): antes un documento con un `embed` o un
  // iframe anidado no se escuchaba y la decisión pasaba al `:hover` del MARCO
  // entero; con el puntero quieto encima de un reporte a pantalla completa, una
  // reentrada por teclado se tomaba por clic y quedaba sin anillo (medido en
  // /reports/history/61: 1 de 3 vueltas sin capa). Ahora se escucha siempre, y
  // el `:hover` solo decide sobre el elemento anidado (ver `entroConPuntero`).
  if (!doc) return false;
  if (!documentosEscuchados.has(doc)) {
    documentosEscuchados.add(doc);
    doc.addEventListener(
      "pointerdown",
      () => {
        ultimoPunteroEnMarco = performance.now();
        teclado = false;
        ocultar();
      },
      true,
    );
    // 🔴 V2-G15 (tanda d2 sobre 3bb95de): un TAB pulsado DENTRO del documento
    // del reporte no llega al `keydown` de este documento, así que `ultimoTab`
    // quedaba viejo y la vuelta del foco al iframe no contaba como teclado.
    doc.addEventListener(
      "keydown",
      (ev) => {
        teclado = true;
        if (ev.key !== "Tab") return;
        ultimoTab = performance.now();
        mirarCuadroACuadro();
      },
      true,
    );
  }
  return true;
}
function entroConPuntero(marco, seEscuchaba) {
  if (marcoPorTeclado(marco)) return false;
  if (!seEscuchaba) return marco.matches(":hover");
  if (performance.now() - ultimoPunteroEnMarco < VENTANA_TAB_MS) return true;
  // Un clic sobre un `embed` o un iframe anidado no llega al documento de
  // adentro: ahí sí decide el `:hover`, pero el de ESE elemento.
  try {
    const doc = marco.contentDocument;
    // 🔴 V2-G15 (sondas d6 sobre 925fae1): el visor de PDF es un documento que
    // no es HTML y no expone su `embed` ni su `:hover`, así que un clic con el
    // ratón solo se tomaba por teclado y encendía el anillo (y el escudo):
    // 186-191 cuadros con capa tras el clic, 4 de 4 bloques. Ahí decide el
    // `:hover` del MARCO, como en un marco de otro origen. Los reportes HTML con
    // un `embed` adentro siguen con la regla de arriba.
    if (doc.contentType && !/html|xml/i.test(doc.contentType)) {
      return marco.matches(":hover");
    }
    return !!doc.querySelector("embed:hover, object:hover, iframe:hover");
  } catch (e) {
    return marco.matches(":hover");
  }
}
// El vigía mira cada `VIGIA_MS`. Durante los cuadros que siguen a un TAB (de
// esta página o del documento de un reporte) se mira en CADA cuadro, para que
// la entrada al iframe, la salida al `body` y la vuelta se juzguen en el cuadro
// en que pasan y no hasta 150 ms después. Medido en 11c7bae: la entrada por TAB
// desde la página dejaba de 3 a 6 cuadros sin capa.
let cuadrosPorMirar = 0;
function mirarCuadroACuadro() {
  const enCurso = cuadrosPorMirar > 0;
  cuadrosPorMirar = 30;
  if (enCurso) return;
  const mirar = () => {
    vigilarMarco();
    if (--cuadrosPorMirar > 0) requestAnimationFrame(mirar);
  };
  requestAnimationFrame(mirar);
}
function vigilarMarco() {
  const act = document.activeElement;
  if (!esMarco(act)) {
    marcoPrevio = null;
    // Se escucha ANTES de que entre el foco: el clic que entra es el primero.
    for (const m of document.querySelectorAll("iframe")) escucharMarco(m);
    return;
  }
  // Con la ventana sin foco (el foco está en la barra del navegador) se olvida
  // el marco juzgado: la próxima vez que vuelva hay que juzgarlo de nuevo.
  // Antes quedaba recordado y la reentrada no se volvía a mirar.
  if (!document.hasFocus()) {
    marcoPrevio = null;
    return;
  }
  if (act === marcoPrevio) return;
  marcoPrevio = act;
  if (act === objetivo || entroConPuntero(act, escucharMarco(act))) return;
  teclado = true;
  objetivo = act;
  vistoVisible = true;
  pintar();
}

const Z_NORMAL = "9400";
// Por encima del velo de `$q.loading` (9998).
const Z_SOBRE_VELO = "9999";

function veloDeCargaVisible() {
  for (const v of document.querySelectorAll(".q-loading")) {
    if (v.getClientRects().length) return true;
  }
  return false;
}

// 🔴 V2-G15 (tanda d4 sobre 8067ac0): el ESCUDO de los marcos que esta página
// no puede observar. En una remota (otro origen) y en el visor de PDF (el
// complemento se come los eventos aunque el blob sea del mismo origen), un clic
// dentro del marco NO llega a este documento: ni `pointerdown`, ni cambio de
// foco si el marco ya lo tenía. Pasar el puntero por encima y hacer clic se
// ven IGUAL desde acá, y el criterio pide cosas distintas para cada uno: con el
// puntero encima el anillo se queda (enmienda h: sin `pointerdown` no se apaga
// la bandera) y tras el clic se va (enmienda j). Medido en la d4, con la regla
// anterior (apagar al entrar el puntero): L5 sin anillo con el foco puesto, y
// L3 (puntero ya adentro, clic sin moverlo) con anillo 140 de 140 cuadros.
// Mientras el marco tiene el anillo puesto por teclado, una capa transparente
// lo cubre: el puntero que pasa lo ve el escudo y no apaga nada; el primer clic
// cae en el escudo, en ESTE documento, y lo apaga como cualquier `pointerdown`.
// Decisión del usuario (26-dic): ese primer clic no llega al marco —es el que
// cambia de teclado a ratón—. Con el ratón solo nunca hay anillo, así que
// nunca hay escudo.
// 🔴 V2-G15 (tanda d5 sobre f2efc4d): el escudo retenía el foco en el marco
// (`mousedown` sin acción por defecto) y el TAB siguiente se iba DENTRO del
// documento de otro origen, donde esta página no lo ve: 0 de 97 cuadros con
// anillo y ningún foco visible en ningún lado. Ahora el clic en el escudo hace
// lo que hace un clic en cualquier zona no enfocable: el foco sale del marco y
// el punto de partida de la navegación queda EN el escudo, que vive justo
// ANTES del iframe en el árbol. El TAB siguiente cae en el iframe —con anillo,
// porque esa tecla sí la ve esta página— y Shift+TAB en el control anterior.
// Por eso el escudo no se quita hasta después del `mousedown`: el navegador
// fija el punto de partida en el nodo que recibió el clic. La rueda ya no
// apaga nada (enmienda h: solo un `pointerdown` apaga la bandera).
const ID_ESCUDO = "obs-anillo-escudo";
let escudo = null;
function marcoInobservable(m) {
  let doc = null;
  try {
    doc = m.contentDocument;
  } catch (e) {
    return true;
  }
  if (!doc) return true;
  try {
    if (doc.contentType && !/html|xml/i.test(doc.contentType)) return true;
    return !!doc.querySelector("embed, object");
  } catch (e) {
    return true;
  }
}
function crearEscudo() {
  if (escudo) return escudo;
  escudo = document.createElement("div");
  escudo.id = ID_ESCUDO;
  escudo.setAttribute("aria-hidden", "true");
  Object.assign(escudo.style, {
    position: "fixed",
    top: "0",
    left: "0",
    display: "none",
    background: "transparent",
    zIndex: Z_NORMAL,
  });
  // El `pointerdown` lo atienden los oyentes del documento (apagan la bandera
  // y la capa, y con ella el escudo); acá solo se evita el menú del navegador.
  escudo.addEventListener("contextmenu", (ev) => ev.preventDefault());
  document.body.appendChild(escudo);
  return escudo;
}
// Mientras dura la pulsación sobre el escudo, no se quita (ver arriba).
let escudoPulsado = false;
function quitarEscudo() {
  if (!escudo || escudoPulsado) return;
  escudo.style.display = "none";
}
function apagarCapa() {
  if (capa) capa.style.display = "none";
  quitarEscudo();
}
function ponerEscudo(marco) {
  if (!marcoInobservable(marco)) return quitarEscudo();
  const rf = marco.getBoundingClientRect();
  const x1 = Math.max(0, rf.left);
  const y1 = Math.max(0, rf.top);
  const x2 = Math.min(window.innerWidth, rf.right);
  const y2 = Math.min(window.innerHeight, rf.bottom);
  if (x2 - x1 < 1 || y2 - y1 < 1) return quitarEscudo();
  const e = crearEscudo();
  // Justo antes del iframe en el árbol: es el punto de partida del TAB que
  // sigue a un clic sobre el escudo.
  if (e.nextSibling !== marco && marco.parentNode) {
    marco.parentNode.insertBefore(e, marco);
  }
  e.style.display = "block";
  e.style.transform = `translate(${Math.round(x1)}px, ${Math.round(y1)}px)`;
  e.style.width = `${Math.round(x2 - x1)}px`;
  e.style.height = `${Math.round(y2 - y1)}px`;
}

function crear() {
  if (capa) return capa;
  capa = document.createElement("div");
  capa.id = ID;
  capa.setAttribute("aria-hidden", "true");
  Object.assign(capa.style, {
    position: "fixed",
    top: "0",
    left: "0",
    display: "none",
    pointerEvents: "none",
    // Encima de los diálogos y menús de Quasar (6000-7000) y por debajo de sus
    // notificaciones (9500): el foco tiene que verse DENTRO de un diálogo.
    zIndex: Z_NORMAL,
    // Las dos bandas, hacia afuera. La primera sombra se pinta encima, así que
    // --obs-focus-alt ocupa [0,2] y --obs-focus [2,4].
    boxShadow: "0 0 0 2px var(--obs-focus-alt), 0 0 0 4px var(--obs-focus)",
  });
  document.body.appendChild(capa);
  return capa;
}

// 🪤 El elemento que recibe el foco no siempre es el que hay que marcar. En un
// campo de Quasar el foco va al `<input>` y el borde visible es el de
// `.q-field__control`; en una casilla, al input oculto. Y un botón con insignia
// flotante es, para el ojo, el botón MÁS su insignia: marcar sólo la caja del
// botón dejaba la insignia fuera del anillo.
// 🔑 V2-G15 (2026-11-14): un AYUDANTE fuera de pantalla con sustituto visible.
// Hay widgets que reciben las teclas en un `<textarea>` que a propósito no se
// ve, y dibujan ellos mismos lo que el usuario cree que está enfocado. Medido
// en el CSS servido: `.xterm .xterm-helper-textarea` es
// `position:absolute; left:-9999em; width:0; height:0`. El foco va ahí de
// verdad —es el único enfocable de `/webterm`, `tabindex=0` y `:focus-visible`
// verdadero— pero su rect no señala ningún lugar de la pantalla.
//
// Marcar el ayudante es imposible y no marcar nada es la violación que el ítem
// persigue, así que el anillo va al widget que SÍ se ve. Es el mismo criterio
// que ya aplica `cajaDe` con el `<input>` de un campo de Quasar: el elemento
// que recibe el foco no siempre es el que hay que marcar.
const SUSTITUTOS_DE_AYUDANTE = ".xterm";
// 🔴 V2-G15 (tanda sobre 3e2c666, 2026-11-23): Monaco SÍ necesita sustituto, y
// la nota que había acá («su textarea es artefacto del instrumento») era falsa
// en píxeles. Su `textarea.inputarea` mide 1×1 y está EN pantalla, así que
// `rectInservible` no lo ve, y el anillo se dibujaba como un cuadradito de
// ~9 px junto al cursor, con la banda interna rellenándolo: otra forma y otro
// grosor que en el resto de la consola. Lo que el usuario cree enfocado es el
// EDITOR, así que la caja es `.monaco-editor`, elegida por identidad (como el
// `.q-field__control` de un campo) y no por tamaño.
const SUSTITUTO_EDITOR = ".monaco-editor";

// ¿El rect no sirve para dibujar? Misma prueba que usaba `pintar` en línea.
function rectInservible(r) {
  return (
    r.width < 1 ||
    r.height < 1 ||
    r.left > window.innerWidth ||
    r.top > window.innerHeight ||
    r.left + r.width < 0 ||
    r.top + r.height < 0
  );
}

function cajaDe(el) {
  if (el.tagName === "TEXTAREA") {
    const editor = el.closest(SUSTITUTO_EDITOR);
    if (editor) return editor;
    // 🔴 V2-G15 (webterm con sesión viva, fbd57fb, 2026-12-14): con sesión
    // abierta xterm mueve su `.xterm-helper-textarea` AL CURSOR y le da
    // 9×20 px en pantalla. Ya no es «inservible», así que el respaldo por
    // `rectInservible` no se activaba y el anillo rodeaba el cursor (12/12
    // NO_CONFORME). Lo que el usuario cree enfocado es el TERMINAL: se elige
    // por identidad, como el editor de Monaco, sin mirar tamaño ni posición.
    if (el.classList.contains("xterm-helper-textarea")) {
      const term = el.closest(SUSTITUTOS_DE_AYUDANTE);
      if (term) return term;
    }
  }
  // 050 (G15, 2026-11-26): un botón del adorno del campo (ojo de contraseña,
  // quitar, deshacer) es su propia parada de TAB: el anillo marca el botón y no
  // el campo entero, que es lo que pasaba al resolver primero .q-field__control.
  // Lote T (6077156): el ícono de borrar de un campo `clearable` es un
  // `i.q-field__focusable-action` (no un q-btn) y también es su propia parada.
  const adorno = el.closest(
    ".q-field__marginal .q-btn, .q-field__focusable-action",
  );
  if (adorno) return adorno;
  const campo = el.closest(".q-field__control");
  if (campo) return campo;
  const marca = el.closest(".q-checkbox, .q-radio, .q-toggle");
  if (marca) {
    return (
      marca.querySelector(
        ".q-checkbox__inner, .q-radio__inner, .q-toggle__track",
      ) || marca
    );
  }
  const ctrl = el.closest(".q-btn, .q-item, .q-tab, .q-chip") || el;
  return ctrl;
}

function rectUnion(el) {
  const r = el.getBoundingClientRect();
  let x1 = r.left,
    y1 = r.top,
    x2 = r.right,
    y2 = r.bottom;
  const insignias = el.querySelectorAll(".q-badge--floating");
  for (const b of insignias) {
    const rb = b.getBoundingClientRect();
    if (!rb.width || !rb.height) continue;
    x1 = Math.min(x1, rb.left);
    y1 = Math.min(y1, rb.top);
    x2 = Math.max(x2, rb.right);
    y2 = Math.max(y2, rb.bottom);
  }
  return { left: x1, top: y1, width: x2 - x1, height: y2 - y1 };
}

// 🪤 Un control a RAS del borde de la ventana se queda SIN anillo en ese lado.
// Las bandas van por FUERA del rect, así que en un elemento de ancho completo
// —`.q-table__middle.q-virtual-scroll` del gestor de informes mide 1280x636 en
// x=0— caen en x=-4 y x=vw+3, y el navegador no dibuja nada fuera de la
// ventana. Medido a 1280, 1440, 1600 y 1920 y en los dos temas: cero píxeles de
// token en izq y der, con la serie hacia adentro en fondo puro. El criterio es
// explícito —una banda ausente, tapada o RECORTADA anula el indicador entero—,
// así que en el lado donde el anillo no cabe se mete HACIA ADENTRO: se recorta
// el rect 4px por ese lado y las dos bandas quedan completas, pisando 4px del
// propio control. Es la misma decisión que el solape con un contenedor
// apretado: antes pisar 4px de cromática que no verse.
function dentroDeLaVentana(r) {
  // 🪤 SEIS y no cuatro. Cuatro es el grosor de las dos bandas, y con eso el
  // anillo cabe pero queda AL RAS del borde: la banda externa no tiene nada al
  // lado. La técnica de dos tonos se apoya en que las dos bandas sean un
  // ANILLO —un borde entre dos tonos, con el mundo a continuación—, así que se
  // dejan 2px del fondo del propio control por fuera. Medido: con 4 las bandas
  // ya salen en los píxeles (x=0 y x=vw-1) pero no queda ningún píxel de
  // referencia a su lado, y un lado que no se puede contrastar no se puede
  // declarar conforme.
  const B = CLAMP_B;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let x1 = r.left;
  let y1 = r.top;
  let x2 = r.left + r.width;
  let y2 = r.top + r.height;
  if (x1 < B) x1 = B;
  if (y1 < B) y1 = B;
  if (x2 > vw - B) x2 = vw - B;
  if (y2 > vh - B) y2 = vh - B;
  return { left: x1, top: y1, width: x2 - x1, height: y2 - y1 };
}

// 🪤 Un anillo que cubre la VENTANA ENTERA no señala ningún lugar, así que no
// se dibuja. Hace falta por un caso medido: abrir un diálogo con ENTER enfoca
// `.q-dialog__inner`, que es el VELO a pantalla completa (1440x757 en 0,0), y
// Chrome le concede `:focus-visible` VERDADERO al foco programático cuando la
// última interacción fue una tecla —así que la regla de `:focus-visible` no lo
// filtra—. El resultado era un marco de 4px alrededor de toda la pantalla hasta
// la siguiente pulsación de TAB. Nadie lo había visto porque los recorridos de
// diálogos los abren con un CLIC, que apaga la bandera de modalidad.
//
// 🪤 Y el descarte NO va por `tabindex` negativo, que es lo primero que probé y
// MIDIÓ MAL: la pestaña «GENERAL» del diálogo de editar agente es un
// `div.q-tab` con `tabindex="-1"` y el TAB aterriza ahí igual, así que la regla
// por tabindex le quitaba el anillo a un control de verdad (1 parada rota en
// cada tema, que antes estaba conforme).
//
// 🪤 Y TAMPOCO va por el tamaño del rect ANTES del recorte, que es el segundo
// intento y también midió mal. El velo de un diálogo ANIDADO entra con una
// transición de escala, y el `.q-dialog__inner` recibe el foco mientras la
// transición corre: medido cuadro a cuadro con una sonda de
// `requestAnimationFrame` dentro de la página, pasa por 1425.7x749.5 y
// 1438.5x756.2 antes de asentarse en 1440x757. Con la comparación «>= vw-1 y
// >= vh-1» esos cuadros ESCAPAN, y entonces el recorte de `dentroDeLaVentana`
// los estira hasta los cuatro bordes: un marco de dos tonos alrededor de toda
// la pantalla, fotografiado en `rep-recursos-subir` (tercer nivel: Gestor de
// reportes → Recursos → Subir), parada 8, tema claro.
//
// 🪤 Y el TERCER intento, atar la pregunta al rect ya RECORTADO —«¿el anillo
// toca los cuatro bordes?»— también midió mal, y por poco: la transición pasa
// por cuadros en que el velo queda a SIETE píxeles del borde, con el recorte
// de 6px sin actuar y la pregunta dando false por un píxel. Medido después de
// desplegar ese intento: la capa seguía pintando (7, 6, 1426, 745) en 2
// cuadros por tema. Una guarda que depende del recorte hereda su número.
//
// Así que la pregunta se le hace al rect CRUDO y es la del criterio: ¿abarca
// este rect la ventana en LOS DOS EJES? Eso pide un umbral, y el umbral sale
// de un control, no de la intuición: sobre las 3.785 paradas medidas de la
// corrida 8, NINGUNA tiene los dos ejes a menos de 60px de la ventana, y el
// control más cercano está a 170px en su eje menor. Con 60px de holgura, el
// primer control real queda 110px por debajo del corte.
//
// Un control de ancho completo —`.q-table__middle` del gestor, 1440x636— falla
// la condición del alto y conserva su anillo; y un control pequeño con
// `tabindex="-1"`, como la pestaña «GENERAL», no se ve afectado.
// 🪤 CUARTA versión de esta guarda, y la primera que NO es un número. Las tres
// anteriores fallaron cada una por un puñado de píxeles, y la medición las
// cazó siempre:
//   · `w >= vw-1 && h >= vh-1` sobre el rect crudo: el velo A MITAD DE LA
//     TRANSICIÓN mide MENOS que la ventana, escapaba, y el recorte lo estiraba
//     a los cuatro bordes;
//   · la misma pregunta sobre el rect YA RECORTADO: heredó el número del
//     recorte y falló por UN píxel (el velo pasa a 7 px del borde);
//   · `60` px de holgura sobre el rect crudo, justificada con un barrido de
//     3785 paradas en el que ninguna tenía los dos ejes a menos de 60 px. Ese
//     barrido NO INCLUÍA DIÁLOGOS MAXIMIZADOS, cuyo velo en transición mide
//     0,9533 × la ventana = 1373 de 1440: falló por 7 px otra vez. 🔑 Un
//     control cuya población no cubre el caso justifica un número equivocado.
//     Y el detector con que lo validé usaba `>= vw-14`, MÁS FLOJO que la
//     guarda: no podía ver nada entre 14 y 60 px, así que declaró 0 eventos
//     mientras el producto pintaba a 67. Un detector más flojo que la guarda no
//     valida la guarda.
//
// La pregunta correcta no es CUÁNTO MIDE el rect: es QUÉ ES el elemento. El
// `.q-dialog__inner` es el envoltorio del diálogo y recibe el foco sólo como
// ancla de la trampa de foco de Quasar, siempre con `tabindex="-1"`: no es un
// control, nunca lo es, y su tamaño no viene al caso. Así no queda ningún
// número que equivocar.
//
// 🪤 La lista lleva SÓLO el velo del diálogo, a propósito. El contenedor
// `.q-menu` también recibe el foco con `tabindex="-1"` al abrirse el menú,
// pero ahí el anillo rodea un panel de 278×423 que SÍ dice dónde está el foco,
// y esa parada está medida y declarada aparte (sección 23 de la vara) para que
// la juzgue el criterio. Meterla acá cambiaría un comportamiento que decidí no
// tocar. Y `.q-menu__container` no existe en el DOM servido —la clase es
// `q-menu`—, así que ponerlo habría sido código que nadie llama.
const ANCLAS_DE_TRAMPA = ".q-dialog__inner";

function esAnclaYNoControl(el) {
  return el.getAttribute("tabindex") === "-1" && el.matches(ANCLAS_DE_TRAMPA);
}

// 🔴 ACÁ VIVÍA UNA GUARDA MÍA QUE SE RETIRÓ POR REGRESIÓN MEDIDA, y queda
// escrita porque la lección es más valiosa que el código.
//
// El séptimo veredicto fotografió un anillo ausente sobre
// `div.q-checkbox__inner`, un hijo con `tabindex: null` que recibe el foco como
// efecto colateral mientras se abre un tercer diálogo encima. Lo «arreglé» con
// una regla general: si el elemento no declara `tabindex`, no es enfocable por
// naturaleza y no es editable, entonces no es un control y no lleva anillo.
//
// 🔑 La regla era FALSA, y la advertencia estaba escrita por mí en la enmienda j
// de este mismo criterio: **el `tabindex` NO es proxy de «alcanzable con el
// tabulador»**. Chrome pone las REGIONES DESPLAZABLES en el orden de tabulación
// aunque no declaren `tabindex`, y `div.q-table__middle.q-virtual-scroll` es una
// de ellas. El octavo veredicto lo midió: `focus_visible: true`,
// `tabindex_atributo: null`, `es_nativo_enfocable: false`, TAB real llegando en
// 9 pulsaciones, rect 1280×636 — y mi guarda apagándole el anillo. Catorce casos
// medidos sin anillo (3 superficies × 2 temas más los 8 anchos del gestor),
// contra los 24 de 24 conformes que la enmienda i había medido en ese mismo
// elemento: **regresión contra el estado anterior del propio ítem**.
//
// 🔑 Y la proporción es la lección: arreglé un transitorio de UNA ocurrencia con
// una regla general y rompí CATORCE casos estables. Un transitorio se declara
// como hueco abierto; no se tapa con una regla que cambia el comportamiento de
// todo lo demás.
//
// El velo sigue guardado por IDENTIDAD, que es lo que está medido y no depende
// de ninguna premisa sobre el `tabindex`. El `q-checkbox__inner` vuelve a ser un
// hueco declarado.

// Segunda red: un rect que abarca la ventana en LOS DOS EJES no señala ningún
// lugar. La holgura ya no tiene que ser precisa —la identidad del velo hace el
// trabajo—, así que se pone amplia a propósito.
//
// 🔴 ESTE BLOQUE SE BORRÓ POR ACCIDENTE y se restaura. Al retirar la guarda
// `noEsUnControl` corté el texto entre el comentario que la introducía y
// `function ocultar()`, y en ese tramo vivían TAMBIÉN `HOLGURA_VENTANA` y esta
// función, que `pintar()` llama. Resultado: `ReferenceError` en cada cuadro y la
// capa del anillo NUNCA SE CREABA — `crear()` sólo se llama desde `pintar()`—,
// o sea el anillo apagado en TODA la consola.
//
// 🔑 Y ninguna de mis comprobaciones lo vio: `node --check` pasa (la sintaxis es
// válida), el build pasa, y los 81 tests pasan porque no cubren el boot. Lo cazó
// el CONTROL POSITIVO de `medir_g15_por_que_no_hay_capa.py`: un TAB real en la
// flota con `focus-visible` en true y `capas_en_el_dom: 0`. Un corte por
// marcadores de texto necesita un control que pregunte si lo que quedó sigue
// funcionando, no sólo si compila.
const HOLGURA_VENTANA = 100;

// 🔴 V2-G15 (tanda wf_167e1de3-173 sobre 934c67c): el anillo se dibujaba sobre el rect del
// control aunque ese rect quedara FUERA de su contenedor con scroll. Medido en la
// flota: un Espacio sobre un glifo desplazó la rejilla 312 px, el glifo quedó
// 270 px por encima del borde visible de `q-table__middle` y la capa, recortada
// solo a la ventana, pintaba el anillo encima de «Acciones masivas». Y en
// Usuarios a 1280 el anillo de una cabecera parcialmente desplazada salía 80 px
// fuera de la tarjeta. Ahora el rect se recorta por cada ancestro que recorta
// su contenido: si no queda nada visible no hay anillo (el control no está a la
// vista) y si queda una parte, el anillo rodea esa parte.
function recortePorAncestros(el, r) {
  let x1 = r.left;
  let y1 = r.top;
  let x2 = r.left + r.width;
  let y2 = r.top + r.height;
  if (getComputedStyle(el).position === "fixed") return r;
  for (
    let a = el.parentElement;
    a && a !== document.body && a !== document.documentElement;
    a = a.parentElement
  ) {
    const cs = getComputedStyle(a);
    const ox = cs.overflowX !== "visible";
    const oy = cs.overflowY !== "visible";
    if (ox || oy) {
      if (a.clientWidth === 0 && a.clientHeight === 0) continue;
      const ra = a.getBoundingClientRect();
      const l = ra.left + a.clientLeft;
      const t = ra.top + a.clientTop;
      if (ox) {
        x1 = Math.max(x1, l);
        x2 = Math.min(x2, l + a.clientWidth);
      }
      if (oy) {
        y1 = Math.max(y1, t);
        y2 = Math.min(y2, t + a.clientHeight);
      }
      if (x2 - x1 < 1 || y2 - y1 < 1) return null;
    }
    if (cs.position === "fixed") break;
  }
  return { left: x1, top: y1, width: x2 - x1, height: y2 - y1 };
}

function noSenalaNingunLugar(r) {
  return (
    r.width >= window.innerWidth - HOLGURA_VENTANA &&
    r.height >= window.innerHeight - HOLGURA_VENTANA
  );
}

// 🔴 050 (sondas d9 sobre 05488a2, V2-G15, fork D): un th ordenable (parada de
// TAB) que quedaba a medias fuera del scroller horizontal de su tabla recibía
// el foco SIN desplazarse: Chrome solo desplaza al enfocar cuando el control
// está entero fuera de la vista. Medido en /erase-intake: a 1440x900 «Emitido»
// en el TAB 28 con el 3,3 % visible, scrollLeft 0 y el anillo en 5x28 px; a
// 1280x800 el de «Verificación» recortado a 21 px. Diez tablas tienen th
// enfocables, así que se atiende una vez acá. Solo el `scrollLeft` del
// scroller de la tabla, nunca el `scrollTop`: el vertical es del scroller
// virtual y moverlo recicla filas. El margen deja sitio a las dos bandas.
const MARGEN_TH = 4;
function asomarThEnHorizontal(ev) {
  const el = ev && ev.target;
  if (!el || !el.matches || !el.matches("th[tabindex]")) return;
  const sc = el.closest(".q-table__middle");
  if (!sc) return;
  const r = el.getBoundingClientRect();
  const rs = sc.getBoundingClientRect();
  if (r.left < rs.left + MARGEN_TH || r.width + 2 * MARGEN_TH > rs.width) {
    sc.scrollLeft -= rs.left + MARGEN_TH - r.left;
  } else if (r.right > rs.right - MARGEN_TH) {
    sc.scrollLeft += r.right - rs.right + MARGEN_TH;
  }
}

function ocultar() {
  objetivo = null;
  vistoVisible = false;
  if (raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  apagarCapa();
}

function pintar() {
  raf = 0;
  // 🪤 El objetivo se RELEE del documento en cada cuadro y no se confía en el
  // `focusin`. Motivo medido: cuando el scroller virtual recicla el nodo que
  // tiene el foco, Chrome sube el foco al ancestro enfocable (el `tbody` con
  // `tabindex=-1`) y la tabla lo devuelve a la fila; en ese ida y vuelta el par
  // focusout/focusin se perdía y la capa quedaba en `display:none` con el foco
  // puesto y `:focus-visible` verdadero — un control enfocado SIN anillo, que
  // es exactamente la violación que el ítem persigue. Siguiendo al
  // `activeElement` la capa se recupera sola en el cuadro siguiente, venga el
  // cambio de foco de donde venga.
  // 🪤 SIN TECLA PREVIA NO SE PINTA, y esto es más estricto que
  // `:focus-visible` a secas, no menos. Medido: al hacer clic sobre el control
  // que YA tenía el foco, Chrome deja `:focus-visible` VERDADERO en el
  // `span.q-focus-helper` que recibe el foco, así que la regla del navegador
  // por sí sola dibujaba anillo en un clic de ratón —y en la corrida anterior
  // eso lo tapaba, por casualidad, la regla del `tabindex` negativo que hubo
  // que retirar—. El criterio dice que el disparador es `:focus-visible` y NO
  // el clic, así que la modalidad decide primero: un `pointerdown` apaga la
  // bandera y hasta la tecla siguiente no hay anillo. El recorrido con TAB no
  // se ve afectado, porque tabular ES una tecla.
  if (!teclado) return ocultar();
  const act = document.activeElement;
  if (!act || act === document.body) {
    // 🔴 V2-G15 (tanda d2 sobre 3bb95de): el marco juzgado se OLVIDA cuando el
    // foco sale de él. Medido en /reports/history/146, en los dos temas: un TAB
    // pulsado DENTRO del reporte saca el foco al `body` menos de un cuadro y lo
    // devuelve al iframe. El vigía mira cada `VIGIA_MS`, no vio la salida, y como
    // `marcoPrevio` seguía siendo ese iframe no lo volvió a juzgar: 181 cuadros
    // con el iframe enfocado y la capa en `display:none`.
    marcoPrevio = null;
    return ocultar();
  }
  if (act !== objetivo) {
    objetivo = act;
    vistoVisible = false;
  }
  if (!objetivo || !objetivo.isConnected) return ocultar();
  // 🪤 Si el elemento perdió :focus-visible sin disparar focusout (pasa cuando
  // el usuario cambia a ratón sobre el mismo control), el anillo se tiene que
  // ir: se vuelve a preguntar en cada cuadro, no sólo al enfocar.
  try {
    if (objetivo.matches(":focus-visible")) vistoVisible = true;
    if (
      !vistoVisible ||
      (!objetivo.matches(":focus-visible") &&
        // ... salvo que el foco siga PUESTO en el mismo elemento y la última
        // interacción haya sido una tecla. Esto NO afloja el control del ratón:
        // un `pointerdown` apaga la bandera (y además oculta el anillo), así que
        // el clic sigue sin dibujar nada.
        !(teclado && document.activeElement === objetivo))
    ) {
      return ocultar();
    }
  } catch (e) {
    /* navegador sin :focus-visible: se deja el anillo, que es el lado seguro */
  }
  if (esAnclaYNoControl(objetivo)) return ocultar();
  let caja = cajaDe(objetivo);
  let r = rectUnion(caja);
  // Un editor elegido como caja es un sustituto: no pasa por
  // `noSenalaNingunLugar` (un editor maximizado llena casi la ventana).
  let sustituido =
    caja !== objetivo &&
    caja.matches(`${SUSTITUTO_EDITOR}, ${SUSTITUTOS_DE_AYUDANTE}`);
  // El lienzo de una remota tampoco: es el elemento que ELEGIMOS marcar, y el
  // anillo va por dentro de su borde.
  if (esMarco(objetivo)) {
    const B = CLAMP_B;
    r = {
      left: r.left + B,
      top: r.top + B,
      width: r.width - 2 * B,
      height: r.height - 2 * B,
    };
    sustituido = true;
  }
  // Si el propio enfocado no se puede dibujar, se busca su sustituto visible
  // ANTES de rendirse. Se consulta sólo en ese caso, para no cambiarle la caja
  // a nada que ya funcione.
  if (rectInservible(r)) {
    const sus = objetivo.closest(SUSTITUTOS_DE_AYUDANTE);
    if (sus && sus !== caja) {
      const rs = rectUnion(sus);
      if (!rectInservible(rs)) {
        caja = sus;
        r = rs;
        sustituido = true;
      }
    }
  }
  // 🪤 V2-G15 (2026-11-14, medido): un sustituto NO pasa por
  // `noSenalaNingunLugar`. Esa guarda existe para descartar un contenedor que
  // resultó del tamaño de la ventana por accidente y por eso no señala ningún
  // lugar; un sustituto es lo contrario: es el elemento que ELEGIMOS marcar
  // porque el enfocado real no se puede dibujar. Sin esta excepción el anillo
  // de `/webterm` moría acá: medido a 1280x900, `innerHeight` es 757 -no 900,
  // que es el alto de VENTANA- y el `.xterm` mide 1280x702, asi que
  // 1280 >= 1280-100 y 702 >= 757-100 daban las dos verdaderas y la capa se
  // ocultaba. Un terminal a pantalla completa es indistinguible de un
  // contenedor que llena la ventana, y la diferencia no está en la geometría
  // sino en POR QUÉ llegamos a ese elemento.
  if (!sustituido && noSenalaNingunLugar(r)) return ocultar();
  // 🪤 V2-G15 (2026-11-14): estas dos ramas hacían `capa.style.display` SIN
  // guarda, y `crear()` recién se llama más abajo. O sea: en una página cuyo
  // PRIMER enfocable tiene rect inservible, el primer TAB entraba acá con
  // `capa === null` y lanzaba TypeError. La excepción se come el `seguir()`,
  // así que el bucle de rAF no volvía a arrancar y la página quedaba sin anillo
  // para siempre — no es un anillo faltante en un control, es el anillo MUERTO
  // en toda la vista. Medido en `/webterm`, cuyo único enfocable es el ayudante
  // de xterm: `capas_en_dom=0` y `capas_tras_8_TAB=0`, en los dos temas.
  if (rectInservible(r)) {
    apagarCapa();
    return seguir();
  }
  if (!sustituido) {
    const rc = recortePorAncestros(caja, r);
    if (!rc) {
      apagarCapa();
      return seguir();
    }
    r = rc;
  }
  const rv = dentroDeLaVentana(r);
  if (rv.width < 1 || rv.height < 1) {
    apagarCapa();
    return seguir();
  }
  const cs = getComputedStyle(caja);
  const c = crear();
  // 🔴 V2-G15 (tanda sobre d1e5880, 2026-12-08): el velo de carga global de
  // Quasar (`$q.loading`, z 9998) tapaba el anillo de un control que YA tenía
  // el foco por teclado: medido en «Actualizar agentes», paradas 1 a 4 sobre la
  // X del diálogo, con cero píxeles del token. Lo usan 37 componentes, así que
  // se arregla acá: mientras hay un velo visible, la capa sube por encima de él.
  // 🔴 V2-G15 (tanda wf_f8895506-9ae sobre 3fc50c0): un aviso (z 9500) tapaba la capa
  // cuando el enfocado era su propia X: 8 de 8 sin un píxel del anillo. Con el foco
  // DENTRO del aviso la capa sube; con el foco en la página sigue por debajo.
  const enAviso = !!(caja.closest && caja.closest(".q-notifications"));
  c.style.zIndex =
    enAviso || veloDeCargaVisible() ? Z_SOBRE_VELO : Z_NORMAL;
  c.style.display = "block";
  c.style.transform = `translate(${Math.round(rv.left)}px, ${Math.round(rv.top)}px)`;
  c.style.width = `${Math.round(rv.width)}px`;
  c.style.height = `${Math.round(rv.height)}px`;
  // El anillo sigue la forma del control. Las bandas van por fuera, así que el
  // radio se agranda con ellas para que el arco no se achate.
  c.style.borderRadius = cs.borderRadius === "0px" ? "0px" : cs.borderRadius;
  if (esMarco(objetivo)) ponerEscudo(objetivo);
  else quitarEscudo();
  seguir();
}

// Mientras hay anillo se sigue el rect cuadro a cuadro: el control se mueve con
// el scroll, con una lista virtual que recicla filas, con un diálogo que entra
// con animación y con cualquier relayout. Un listener de `scroll` no cubre los
// dos últimos.
function seguir() {
  if (objetivo && !raf) raf = requestAnimationFrame(pintar);
}

function alEnfocar(ev) {
  const el = ev.target;
  if (!el || el === document.body || !el.matches) return ocultar();
  if (marcoPorTeclado(el)) {
    objetivo = el;
    vistoVisible = true;
    return pintar();
  }
  if (esMarco(el)) return ocultar();
  try {
    if (!el.matches(":focus-visible")) return ocultar();
  } catch (e) {
    /* sin soporte: se marca igual */
  }
  // 🔴 V2-G15 (tanda wf_0ab8bc58-4ca sobre 0c97dcd): el control puede recibir el
  // foco DESPUÉS del cuadro que sigue al `focus` de la ventana. Ver el oyente.
  if (performance.now() - entradaDesdeFuera < VENTANA_TAB_MS) {
    entradaDesdeFuera = -Infinity;
    teclado = true;
  }
  objetivo = el;
  vistoVisible = true;
  pintar();
}

// 🔴 V2-G15 (2026-11-15): la capa solo se dibujaba en `focusin`, y hay teclas
// que ENCIENDEN la modalidad de teclado sin mover el foco. El caso medido es
// `/webterm`: xterm consume el TAB -para un terminal es un caracter-, asi que
// tras un clic real el foco se queda en su `textarea` ayudante y ninguna tecla
// disparaba `focusin`. Resultado: `:focus-visible` verdadero, `teclado` ya en
// true y la capa en `display:none` — un control enfocado SIN anillo, con el PNG
// del paso enfocado byte a byte igual al del paso sin foco. La enmienda `j`
// promete que «hasta la tecla siguiente no hay anillo»: la tecla llegaba, el
// redibujo no. Esto reevalua el elemento que YA tiene el foco cuando la bandera
// pasa de false a true, en el cuadro siguiente para que una tecla que SI mueve
// el foco no pinte un anillo espurio en el control viejo.
function reevaluarPorTeclado() {
  requestAnimationFrame(() => {
    const el = document.activeElement;
    if (!el || el === document.body || !el.matches) return;
    try {
      if (!el.matches(":focus-visible")) return;
    } catch (e) {
      /* sin soporte: se marca igual */
    }
    objetivo = el;
    vistoVisible = true;
    pintar();
  });
}

export default () => {
  if (typeof document === "undefined") return;
  // Primero que todos: si la pulsación cae en el escudo, se queda puesto hasta
  // que el navegador termine el `mousedown` (fija ahí el punto de partida).
  document.addEventListener(
    "pointerdown",
    (ev) => {
      if (!escudo || ev.target !== escudo) return;
      escudoPulsado = true;
      setTimeout(() => {
        escudoPulsado = false;
        quitarEscudo();
      }, 0);
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (ev) => {
      if (ev.key === "Tab") {
        ultimoTab = performance.now();
        mirarCuadroACuadro();
      }
      const antes = teclado;
      teclado = true;
      if (!antes) reevaluarPorTeclado();
    },
    true,
  );
  document.addEventListener(
    "pointerdown",
    () => {
      teclado = false;
    },
    true,
  );
  // Va ANTES de `alEnfocar`: primero se asoma el th y después se pinta.
  document.addEventListener("focusin", asomarThEnHorizontal, true);
  document.addEventListener("focusin", alEnfocar, true);
  // 🔴 V2-G15 (tanda wf_167e1de3-173 sobre 934c67c): al volver con TAB desde la barra del
  // navegador a un control de la página (no a un iframe), el TAB se pulsa
  // FUERA del documento: aquí no llega ningún `keydown` y, si lo último fue un
  // clic, `teclado` sigue en false y `pintar` oculta el anillo. Medido en
  // /takecontrol: «Reiniciar conexión» con `:focus-visible` verdadero y sin
  // capa, en 3 de 3 corridas. Chrome solo concede `:focus-visible` a un foco que
  // entra con teclado, así que al recuperar la ventana se le pregunta al
  // enfocado; un clic de entrada dispara `pointerdown` y anula la revisión.
  //
  // 🔴 (tanda wf_0ab8bc58-4ca sobre 0c97dcd): la revisión era UNA sola, en el
  // cuadro siguiente. Medido en «Reiniciar conexión» y en «Terminal»: `focus` con
  // el `body` activo, `focusin` del control 2 ms después y ninguna capa (1 de 16 y
  // 1 de 8). Si el cuadro cae entre los dos, la revisión ve el `body` y se pierde,
  // y `alEnfocar` oculta porque `teclado` sigue en false. Ahora la entrada queda
  // anotada con su hora y `alEnfocar` la consume; un `pointerdown` la anula.
  window.addEventListener("focus", () => {
    entradaDesdeFuera = performance.now();
    requestAnimationFrame(() => {
      if (performance.now() - entradaDesdeFuera >= VENTANA_TAB_MS) return;
      const el = document.activeElement;
      if (!el || el === document.body || !el.matches || esMarco(el)) return;
      try {
        if (!el.matches(":focus-visible")) return;
      } catch (e) {
        return;
      }
      entradaDesdeFuera = -Infinity;
      teclado = true;
      objetivo = el;
      vistoVisible = true;
      pintar();
    });
  });
  document.addEventListener(
    "pointerdown",
    () => {
      entradaDesdeFuera = -Infinity;
    },
    true,
  );
  // 🪤 Medido en a61aabc: un TAB que entra a un IFRAME NO dispara `focusin` en
  // este documento (el foco pasa al documento de adentro); lo único que llega
  // es el `blur` de la ventana, con el iframe ya como `activeElement`.
  // 🔴 V2-G15 (tanda wf_9eedcc25-00b sobre 7cd15f3): en /webvnc el iframe es el
  // PRIMER enfocable, así que el TAB desde la barra del navegador entra directo
  // a él. Medido con ventana y teclas reales: en ese caso esta ventana recibe un
  // `blur` con el iframe ya activo y sin ninguna tecla previa. Antes eso quedaba
  // marcado como juzgado sin pintar y el vigía ya no lo miraba: 12 de 12 paradas
  // sin anillo. Ahora la entrada se juzga acá mismo: un clic deja su
  // `pointerdown` (mismo origen) o el puntero encima (otro origen); si no hay
  // ninguno de los dos, entró con el teclado.
  window.addEventListener("blur", () => {
    const el = document.activeElement;
    if (!esMarco(el)) return;
    // Esta entrada ya queda juzgada acá: el vigía no la vuelve a mirar.
    marcoPrevio = el;
    if (entroConPuntero(el, escucharMarco(el))) return;
    teclado = true;
    objetivo = el;
    vistoVisible = true;
    pintar();
  });
  // 🪤 Un `focusout` NO apaga la capa por sí solo: puede ser el primer tramo
  // de un cambio de foco interno (nodo reciclado) y el cuadro siguiente ya
  // dice quién lo tiene de verdad. Si el foco se fue al `body`, `pintar` la
  // apaga allí mismo.
  document.addEventListener("focusout", seguir, true);
  // 🔴 V2-G15 (tandas d3 y d4): el clic dentro de un marco que esta página no
  // puede observar lo resuelve el ESCUDO (ver `ponerEscudo`), no la entrada del
  // puntero: apagar al entrar dejaba sin anillo un marco enfocado por teclado
  // con solo pasar el puntero (L5), y no veía el clic sin mover el puntero (L3).
  // Un clic de ratón quita :focus-visible en el cuadro siguiente; el bucle de
  // `pintar` lo detecta, pero esto lo hace inmediato y sin un cuadro de anillo
  // espurio.
  document.addEventListener("pointerdown", ocultar, true);
  window.addEventListener("resize", seguir, { passive: true });
  window.setInterval(vigilarMarco, VIGIA_MS);
};
