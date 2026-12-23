import { boot } from "quasar/wrappers";

// 050 (ola 6, G01): un select cuyo valor va en Mono (obs-mono-values) abre su menú
// teletransportado fuera del campo, así que la regla del campo no alcanza a sus
// opciones. QSelect liga el control con su listbox por aria-controls; se marca ese
// listbox para que sus opciones hereden Mono.
// V2-G01 (tanda sobre d1e5880, 2026-12-08): el select de filas por página de una
// tabla ya NO es Mono (ni su valor ni su menú): va en Archivo como el resto del pie.
const SELECTOR = ".obs-mono-values [aria-controls]";
const CLASE = "obs-mono-options";

// Lotes 5809d7e (G01): una opción escrita con palabras («Todas») no es un conteo y va
// en Archivo (aclaración 2026-10-27); la marca obs-ui-text la saca de la regla Mono.
const esPalabra = (el) => !/^\s*\d/.test(el.textContent || "");

function palabras(raiz, selector) {
  raiz.querySelectorAll(selector).forEach((el) => {
    const p = esPalabra(el);
    if (el.classList.contains("obs-ui-text") !== p) el.classList.toggle("obs-ui-text", p);
  });
}

function marcar(control) {
  const id = control.getAttribute("aria-controls");
  if (!id) return;
  const lista = document.getElementById(id);
  if (lista && !lista.classList.contains(CLASE)) lista.classList.add(CLASE);
  // V2-G01 (tanda 9e327c5): en un select cuyas opciones SON el valor (método HTTP
  // del webhook: GET, POST…, clase 15; y, tanda 03a22d2, la zona horaria IANA, clase 14) la regla «palabra = Archivo» no aplica: el
  // menú salía en Archivo y el valor elegido en Mono. Se marca el campo con
  // obs-opciones-valor y su menú queda entero en Mono.
  if (lista && control.closest(".obs-opciones-valor")) {
    lista.querySelectorAll(".q-item__label.obs-ui-text").forEach((el) => el.classList.remove("obs-ui-text"));
  } else if (lista) palabras(lista, ".q-item__label");
}

export default boot(() => {
  if (typeof window === "undefined" || !window.MutationObserver) return;
  let pendiente = false;
  const barrer = () => {
    pendiente = false;
    document.querySelectorAll(SELECTOR).forEach(marcar);
  };
  // V2-G01 (tanda wf_cac6ae22-99a sobre b6ed113): al cambiar el tema con un menú
  // abierto, Vue reescribe el `class` del q-menu entero (le suma o le quita
  // q-menu--dark) y borra la marca puesta a mano. Como ese cambio es de
  // atributo y no de hijos, nadie volvía a barrer y el menú quedaba en Archivo
  // hasta cerrarlo. También se vigila el `class` de un q-menu que perdió la marca.
  const necesita = (r) =>
    r.type === "childList" ||
    (r.target.classList && r.target.classList.contains("q-menu") && !r.target.classList.contains(CLASE));
  new MutationObserver((registros) => {
    if (pendiente || !registros.some(necesita)) return;
    pendiente = true;
    window.requestAnimationFrame(barrer);
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
});
