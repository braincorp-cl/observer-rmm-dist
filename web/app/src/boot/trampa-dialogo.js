import { boot } from "quasar/wrappers";

// 050 (V2-G15, instrumento de la orquesta sobre 00d253b): en un diálogo de
// confirmación («¿Estás seguro? Reiniciar … ahora», Cancelar / OK), un TAB
// desde OK dejaba el foco en <body> con el diálogo abierto; recién el segundo
// TAB lo devolvía a Cancelar. Y Shift+TAB desde Cancelar no daba la vuelta a
// OK: se quedaba en Cancelar.
//
// Por qué: la trampa de foco de QDialog escucha `focusin` en <body> y, si el
// foco cae FUERA del diálogo, lo manda al PRIMER `[tabindex]` del diálogo.
// (1) El portal del diálogo es lo último del <body>, así que su último control
//     es lo último tabulable del documento: el TAB siguiente sale del DOCUMENTO
//     (a la interfaz del navegador), nadie recibe el foco, no hay `focusin` y
//     la trampa no se entera. El activeElement queda en <body>.
// (2) Shift+TAB desde el primer control cae en la página de atrás; la trampa
//     lo ve, pero lo devuelve al primero, no al último.
//
// Arreglo, sólo para el TAB que SALE del diálogo de arriba (no se predice nada
// antes de la tecla, así que no se toca Monaco —TAB indenta—, ni los TAB que
// se mueven dentro del diálogo):
// - `focusin` en captura sobre document, antes que la trampa de Quasar: si un
//   TAB recién pulsado llevó el foco fuera del diálogo de arriba, se corta el
//   evento y el foco va al primer control (TAB) o al último (Shift+TAB).
// - Si el foco salió del documento (caso 1), en la tarea siguiente se lleva al
//   primer control (o al último con Shift+TAB).
// 🔴 V2-G15 (tanda 03a22d2, juez de dos tonos con 4 rotas): esos dos caminos
// llevaban el foco con `.focus()` DESPUÉS de que salió del documento (o en un
// focusin ajeno). Con la página sin el foco del sistema, el control queda como
// activeElement pero NO casa `:focus-visible`, y boot/anillo-foco.js oculta la
// capa: un control enfocado SIN anillo (botón cerrar del pie de Monaco tras TAB
// desde Guardar, input de «Nueva carpeta», Cancelar/No de las confirmaciones).
// Por eso el caso de los BORDES se resuelve en el propio `keydown`: si el foco
// está en el último control del diálogo de arriba (o en el primero, con
// Shift+TAB), se cancela el TAB y el foco va al otro extremo dentro del mismo
// evento de teclado; nunca sale del documento y Chrome le da `:focus-visible`
// (la última interacción fue una tecla). Dentro de Monaco o de xterm el TAB es
// del editor/terminal y no se toca. Los dos caminos de abajo quedan de red para
// lo que la lista de controles no prevea.
//
// La lista de controles incluye las regiones desplazables que Chrome pone en el
// orden de tabulación sin `tabindex` (las que no tienen controles adentro):
// ver la lección de boot/anillo-foco.js.
const TABULABLES =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), ' +
  'textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

let tabPendiente = null;

function visible(el) {
  if (!el.getClientRects().length) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none";
}

function dialogoDeArriba() {
  const inners = [...document.querySelectorAll(".q-dialog .q-dialog__inner")].filter(visible);
  return inners.length ? inners[inners.length - 1] : null;
}

function desplazable(el) {
  const cs = getComputedStyle(el);
  const y = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
  const x = /(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
  return (x || y) && !el.querySelector(TABULABLES);
}

function controles(dlg) {
  return [...dlg.querySelectorAll("*")].filter(
    (e) => (e.matches(TABULABLES) ? e.tabIndex >= 0 : e.getAttribute("tabindex") === null && desplazable(e)) && visible(e),
  );
}

// Editores y terminales donde TAB es contenido (indenta, es un carácter).
const TAB_PROPIO = ".monaco-editor, .xterm";

function enfocar(el) {
  // `focusVisible` lo pide explícito donde el navegador lo admite; donde no, se ignora.
  el.focus({ focusVisible: true });
}

function llevar(dlg, atras) {
  const cs = controles(dlg);
  const destino = atras ? cs[cs.length - 1] : cs[0];
  if (destino) enfocar(destino);
  return !!destino;
}

// TAB desde el último control (o Shift+TAB desde el primero) del diálogo de
// arriba: se da la vuelta acá, sin dejar que el foco salga.
function vueltaEnElBorde(ev) {
  const dlg = dialogoDeArriba();
  const act = document.activeElement;
  if (!dlg || !act || act === dlg || !dlg.contains(act) || act.closest(TAB_PROPIO)) return false;
  const cs = controles(dlg);
  if (cs.length < 1) return false;
  const borde = ev.shiftKey ? cs[0] : cs[cs.length - 1];
  if (act !== borde && !borde.contains(act)) return false;
  ev.preventDefault();
  enfocar(ev.shiftKey ? cs[cs.length - 1] : cs[0]);
  return true;
}

export default boot(() => {
  if (typeof document === "undefined") return;
  document.addEventListener(
    "keydown",
    (ev) => {
      if (ev.key !== "Tab" || ev.altKey || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return;
      if (vueltaEnElBorde(ev)) return;
      const marca = { atras: ev.shiftKey };
      tabPendiente = marca;
      // El navegador mueve el foco DESPUÉS del keydown; se mira en la tarea siguiente.
      setTimeout(() => {
        if (tabPendiente === marca) tabPendiente = null;
        if (document.activeElement && document.activeElement !== document.body) return;
        const dlg = dialogoDeArriba();
        if (dlg) llevar(dlg, marca.atras);
      }, 0);
    },
    true,
  );
  document.addEventListener(
    "focusin",
    (ev) => {
      if (!tabPendiente) return;
      const dlg = dialogoDeArriba();
      if (!dlg || dlg.contains(ev.target)) return;
      // 050 (V2-G15, orquesta sobre 2fae641): un menú (q-menu) abierto desde el
      // diálogo vive en su propio portal, fuera del diálogo, pero es parte de
      // él: el TAB dentro del menú no «sale» del diálogo (boot/menu-teclado.js).
      if (ev.target && ev.target.closest && ev.target.closest(".q-menu")) {
        tabPendiente = null;
        return;
      }
      const atras = tabPendiente.atras;
      tabPendiente = null;
      ev.stopImmediatePropagation();
      llevar(dlg, atras);
    },
    true,
  );
});
