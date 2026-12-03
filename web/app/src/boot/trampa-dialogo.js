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

function llevar(dlg, atras) {
  const cs = controles(dlg);
  const destino = atras ? cs[cs.length - 1] : cs[0];
  if (destino) destino.focus();
  return !!destino;
}

export default boot(() => {
  if (typeof document === "undefined") return;
  document.addEventListener(
    "keydown",
    (ev) => {
      if (ev.key !== "Tab" || ev.altKey || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return;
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
      const atras = tabPendiente.atras;
      tabPendiente = null;
      ev.stopImmediatePropagation();
      llevar(dlg, atras);
    },
    true,
  );
});
