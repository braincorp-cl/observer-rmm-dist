/**
 * 050 (V2-G06/V2-G08, enmienda 2026-12-09; lote AD sobre c0f01e7): un DATO que
 * solo existe en un `q-tooltip` necesita una vía por teclado. El `q-tooltip` de
 * Quasar 2 solo abre con el ratón (mouseenter) o con un toque, y su ancla
 * (un `q-icon`, una `q-badge`, una casilla deshabilitada) no recibe foco: el
 * dato quedaba fuera del alcance del teclado y de un lector de pantalla.
 *
 * `v-dato-tip="texto"` sobre el ELEMENTO que contiene el `q-tooltip`:
 *   - lo vuelve enfocable: `tabindex=0`, o `-1` si vive en una fila con patrón de
 *     rejilla (`composables/rejillaTabla.js`), donde la tabla es UNA sola parada
 *     de TAB y las flechas llegan a él por `[data-obs-dato-tip]`;
 *   - le pone `aria-label` con el dato (el texto del tooltip);
 *   - al recibir foco abre el tooltip, y lo cierra al perderlo o con Escape.
 *
 * Variantes:
 *   - `v-dato-tip:padre="texto"`: el `q-tooltip` cuelga del PADRE (un `q-td`) y
 *     el elemento ya es enfocable por su cuenta (el host de la fila). No toca el
 *     `tabindex`, que lo maneja la rejilla; abre y cierra el tooltip del padre.
 *
 *   - `v-dato-tip.opcional="texto"`: si el texto viene vacío la directiva queda
 *     INERTE (sin `data-obs-dato-tip`, sin `aria-label` y sin tocar `tabindex`);
 *     para controles que ya son enfocables y solo a veces traen un dato que no
 *     se ve (ítems de ObsSectionNav con nombre completo distinto del rótulo).
 *
 *   - `v-dato-tip.rodante="texto"`: el componente maneja el `tabindex` con un
 *     índice rodante (una sola parada de TAB para una serie de anclas, flechas
 *     entre ellas, como los 144 tramos de la barra de actividad). Tampoco toca
 *     el `tabindex`.
 *
 *   - `v-dato-tip.enfocable="texto"`: el elemento YA es enfocable por su cuenta
 *     (una tarjeta con `tabindex=0` y rol de botón) y el tooltip es suyo. No toca
 *     el `tabindex`; pone el `aria-label` y abre el tooltip al foco (lote AG
 *     sobre 6ef1f7d: título de la ventana en las capturas de ActividadTab).
 *
 * Cómo abre: despacha `mouseenter`/`mouseleave` sobre el ancla, que son los dos
 * eventos que `QTooltip` escucha en su ancla. Así no hay un segundo tooltip ni un
 * `v-model` por sitio, y el que ve el ratón es el mismo que ve el teclado.
 *
 * El anillo de foco lo dibuja la capa de `boot/anillo-foco.js`, que rodea a
 * cualquier elemento con `:focus-visible`: no hace falta nada más acá.
 */

const ESTADO = "__obsDatoTip";

function enRejilla(el) {
  const tr = el.closest && el.closest("tr");
  return !!(tr && tr.querySelector("[data-fila]"));
}

function ancla(el, binding) {
  return binding.arg === "padre" ? el.parentElement || el : el;
}

function aplicar(el, binding) {
  const texto =
    binding.value === null || binding.value === undefined
      ? ""
      : String(binding.value).trim();
  if (!texto && binding.modifiers.opcional) {
    if (el.hasAttribute("data-obs-dato-tip")) {
      el.removeAttribute("data-obs-dato-tip");
      el.removeAttribute("aria-label");
    }
    return;
  }
  if (texto) el.setAttribute("aria-label", texto);
  else el.removeAttribute("aria-label");
  el.setAttribute("data-obs-dato-tip", "");
  // 🔴 050 (sondas d9 sobre 05488a2, V2-G15, fork D): el ancla típica es un
  // `q-icon`, que Quasar pinta con aria-hidden="true". Enfocable y oculto es un
  // control que el teclado alcanza y el lector de pantalla calla (medido: los
  // 4 glifos de estado del árbol de la flota, tabindex=0 y aria-hidden). Con
  // dato, el ancla deja de estar oculta y pasa a ser una imagen con nombre.
  if (texto && el.getAttribute("aria-hidden") === "true") {
    el.removeAttribute("aria-hidden");
    const rol = el.getAttribute("role");
    if (!rol || rol === "presentation" || rol === "none")
      el.setAttribute("role", "img");
  }
  if (
    binding.arg !== "padre" &&
    !binding.modifiers.rodante &&
    !binding.modifiers.enfocable
  ) {
    const ti = enRejilla(el) ? "-1" : "0";
    if (el.getAttribute("tabindex") !== ti) el.setAttribute("tabindex", ti);
  }
}

function emitir(el, tipo) {
  el.dispatchEvent(new MouseEvent(tipo, { bubbles: false, cancelable: false }));
}

export const datoTip = {
  mounted(el, binding) {
    aplicar(el, binding);
    const st = { abierto: false, binding };
    st.alFoco = () => {
      if (!el.hasAttribute("data-obs-dato-tip")) return;
      st.abierto = true;
      emitir(ancla(el, st.binding), "mouseenter");
    };
    st.alSalir = () => {
      if (!st.abierto) return;
      st.abierto = false;
      emitir(ancla(el, st.binding), "mouseleave");
    };
    st.alTecla = (ev) => {
      // 🔴 V2-G15 (tanda wf_167e1de3-173 sobre 934c67c): el Espacio sobre un ancla sin acción
      // desplazaba su contenedor (312 px en la flota) y dejaba el foco fuera
      // de la vista. Un ancla de dato no tiene nada que activar: el Espacio
      // no hace nada. Sigue burbujeando, por si la rejilla lo usa.
      if (
        ev.key === " " &&
        ev.target === el &&
        st.binding.arg !== "padre" &&
        !st.binding.modifiers.enfocable &&
        el.hasAttribute("data-obs-dato-tip")
      ) {
        ev.preventDefault();
        return;
      }
      if (ev.key !== "Escape" || !st.abierto) return;
      // Solo se come el Escape que cerró el tooltip; con el tooltip cerrado el
      // Escape sigue su camino (p. ej. cierra el diálogo).
      ev.stopPropagation();
      st.alSalir();
    };
    el.addEventListener("focus", st.alFoco);
    el.addEventListener("blur", st.alSalir);
    el.addEventListener("keydown", st.alTecla);
    el[ESTADO] = st;
  },
  // Vue vuelve a parchar `tabindex` cuando cambia la prop del componente (la
  // casilla deshabilitada de Quasar lo fija en -1): se reaplica en cada pasada.
  updated(el, binding) {
    aplicar(el, binding);
    if (el[ESTADO]) el[ESTADO].binding = binding;
  },
  unmounted(el) {
    const st = el[ESTADO];
    if (!st) return;
    el.removeEventListener("focus", st.alFoco);
    el.removeEventListener("blur", st.alSalir);
    el.removeEventListener("keydown", st.alTecla);
    delete el[ESTADO];
  },
};

export default datoTip;
