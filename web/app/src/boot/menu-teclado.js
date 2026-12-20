import { boot } from "quasar/wrappers";

// 050 (V2-G15, instrumento de la orquesta sobre 2fae641): menús de fila
// operables con el teclado.
//
// El defecto medido: en ClientsManager (y en todo gestor que vive dentro de un
// q-dialog: SitesTable, el gestor de scripts, alertas, automatización…) la tecla
// Menú o Shift+F10 abre el menú de la fila y Quasar deja el foco en el propio
// `div.q-menu` (tabindex -1). Desde ahí:
//   - TAB iba al primer q-item, pero el menú vive en su propio portal, FUERA del
//     `.q-dialog__inner`, y la trampa de foco de boot/trampa-dialogo.js lo veía
//     como «el foco salió del diálogo» y lo devolvía al diálogo: «Eliminar» era
//     inalcanzable;
//   - las flechas no hacían nada: ningún menú las manejaba.
// En AgentTable (sin diálogo) el TAB sí llegaba, por eso no saltaba ahí.
//
// Arreglo, para TODOS los menús (q-menu) de la consola y no menú por menú:
//   1. si el menú se abrió con el teclado y el foco cae en el `div.q-menu`, pasa
//      al primer control enfocable (2026-12-20, sondas de 2b8573a: en la campana el
//      primer q-item enfocable es «Ver todas», el último; los enlaces y botones de
//      cada alerta quedaban detrás y solo se llegaba con Shift+TAB);
//   2. dentro de un menú, Flecha abajo/arriba recorren los ítems (con vuelta),
//      e Inicio y Fin van al primero y al último;
//   3. boot/trampa-dialogo.js no tira el foco de vuelta cuando cae en un menú.
// Los menús de un q-select no se tocan: ahí el foco sigue en el input del campo
// y QSelect maneja sus flechas.

export const ITEMS_DE_MENU =
  '.q-item[tabindex]:not([tabindex="-1"]):not(.disabled):not([aria-disabled="true"])';

// Todo lo que el TAB alcanza dentro del menú, ítem o no.
export const CONTROLES_DE_MENU =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"]):not(.disabled):not([aria-disabled="true"])';

function visible(el) {
  return !!(el.offsetParent !== null || (el.getClientRects && el.getClientRects().length));
}

export function itemsDe(menu) {
  return [...menu.querySelectorAll(ITEMS_DE_MENU)].filter(
    (el) => el.closest(".q-menu") === menu && visible(el),
  );
}

export function primerControlDe(menu) {
  return [...menu.querySelectorAll(CONTROLES_DE_MENU)].find(
    (el) =>
      el.closest(".q-menu") === menu &&
      el.getAttribute("tabindex") !== "-1" &&
      visible(el),
  );
}

let ultimaFueTecla = false;

export function alEntrarFoco(ev) {
  const t = ev.target;
  if (!ultimaFueTecla || !t || !t.classList || !t.classList.contains("q-menu")) return;
  const primero = primerControlDe(t);
  if (primero) primero.focus({ focusVisible: true });
}

export function alTecla(ev) {
  ultimaFueTecla = true;
  if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  const act = document.activeElement;
  const menu = act && act.closest && act.closest(".q-menu");
  if (!menu) return;
  const pasos = { ArrowDown: 1, ArrowUp: -1, Home: "ini", End: "fin" };
  if (!(ev.key in pasos)) return;
  const items = itemsDe(menu);
  if (!items.length) return;
  ev.preventDefault();
  const i = items.indexOf(act);
  const paso = pasos[ev.key];
  let j;
  if (paso === "ini") j = 0;
  else if (paso === "fin") j = items.length - 1;
  else if (i < 0) j = paso > 0 ? 0 : items.length - 1;
  else j = (i + paso + items.length) % items.length;
  items[j].focus({ focusVisible: true });
}

function alPuntero() {
  ultimaFueTecla = false;
}

export function instalar(doc) {
  doc.addEventListener("keydown", alTecla, true);
  doc.addEventListener("pointerdown", alPuntero, true);
  doc.addEventListener("focusin", alEntrarFoco);
}

export default boot(() => {
  if (typeof document === "undefined") return;
  instalar(document);
});
