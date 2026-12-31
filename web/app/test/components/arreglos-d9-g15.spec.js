// 050 (sondas d9 sobre 05488a2, V2-G15, fork D): los tres posibles defectos.
// 1. Tras la rueda, la parada de TAB de la rejilla iba al primer índice
//    RENDERIZADO (`from`, con el margen sobre la vista): fila 38, 0 % visible.
// 2. Un th ordenable a medias fuera del scroller horizontal recibía el foco sin
//    desplazarse y el anillo salía recortado (5x28 px, 21 px).
// 3. Los glifos de estado con `v-dato-tip` eran enfocables y aria-hidden.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { crearRejilla } from "@/composables/rejillaTabla";
import { datoTip } from "@/directives/datoTip";

function rect(top, bottom, left = 0, right = 800) {
  return { top, bottom, left, right, width: right - left, height: bottom - top };
}

// Scroller de 100..500 con cabecera pegajosa hasta 128; filas de 30 px. La 126
// queda a medias bajo la cabecera y la 127 es la primera ENTERA.
function montarScroller(desde, hasta) {
  document.body.innerHTML = "";
  const raiz = document.createElement("div");
  const sc = document.createElement("div");
  sc.className = "q-table__middle";
  sc.getBoundingClientRect = () => rect(100, 500);
  const tabla = document.createElement("table");
  const thead = document.createElement("thead");
  thead.getBoundingClientRect = () => rect(100, 128);
  const tbody = document.createElement("tbody");
  tbody.className = "q-virtual-scroll__content";
  tbody.tabIndex = -1;
  for (let i = desde; i <= hasta; i++) {
    const tr = document.createElement("tr");
    const top = 114 + (i - 126) * 30;
    tr.getBoundingClientRect = () => rect(top, top + 30);
    const td = document.createElement("td");
    const host = document.createElement("div");
    host.className = "obs-rej__host";
    host.setAttribute("data-fila", String(i));
    host.tabIndex = -1;
    td.appendChild(host);
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
  tabla.append(thead, tbody);
  sc.appendChild(tabla);
  raiz.appendChild(sc);
  document.body.appendChild(raiz);
  return raiz;
}

function contexto(raiz) {
  const estado = { foco: 0, moviendo: false };
  const rejilla = crearRejilla({
    filas: () => new Array(300).fill(0),
    tabla: () => ({ $el: raiz, scrollTo: () => {} }),
    claseHost: () => "obs-rej__host",
    leerFoco: () => estado.foco,
    fijarFoco: (n) => {
      estado.foco = n;
    },
    leerMoviendo: () => estado.moviendo,
    fijarMoviendo: (b) => {
      estado.moviendo = b;
    },
    alSiguienteCuadro: (fn) => fn(),
  });
  return { estado, rejilla };
}

describe("V2-G15 d9: la parada de TAB tras la rueda", () => {
  let alto;
  beforeEach(() => {
    alto = window.innerHeight;
    window.innerHeight = 900;
  });
  afterEach(() => {
    window.innerHeight = alto;
  });

  it("va al índice del borde superior (`index`), no al primero renderizado", () => {
    document.body.innerHTML = "";
    const { estado, rejilla } = contexto(document.body);
    rejilla.alDesplazarVirtual({ from: 38, to: 80, index: 53 });
    expect(estado.foco).toBe(53);
  });

  it("con el DOM puesto, afina a la primera fila ENTERA bajo la cabecera", () => {
    const raiz = montarScroller(110, 150);
    document.body.focus();
    const { estado, rejilla } = contexto(raiz);
    rejilla.alDesplazarVirtual({ from: 110, to: 150, index: 126 });
    expect(estado.foco).toBe(127);
  });

  it("si la fila del tabulador sigue ENTERA a la vista, no la mueve", () => {
    const raiz = montarScroller(110, 150);
    const { estado, rejilla } = contexto(raiz);
    estado.foco = 130;
    rejilla.alDesplazarVirtual({ from: 110, to: 150, index: 126 });
    expect(estado.foco).toBe(130);
  });

  it("dibujada pero fuera de la vista (margen), la trae a la primera entera", () => {
    const raiz = montarScroller(110, 150);
    const { estado, rejilla } = contexto(raiz);
    estado.foco = 112;
    rejilla.alDesplazarVirtual({ from: 110, to: 150, index: 126 });
    expect(estado.foco).toBe(127);
  });

  it("con el foco DENTRO de la tabla no afina: ahí manda el teclado", () => {
    const raiz = montarScroller(110, 150);
    const host = raiz.querySelector('[data-fila="112"]');
    host.focus();
    expect(document.activeElement).toBe(host);
    const { estado, rejilla } = contexto(raiz);
    estado.foco = 112;
    rejilla.alDesplazarVirtual({ from: 110, to: 150, index: 126 });
    expect(estado.foco).toBe(112);
  });
});

describe("V2-G15 d9: el th ordenable a medias fuera del scroller", () => {
  let sc;
  let th;
  let izq;
  // 🪤 El boot registra oyentes en `document`: arrancarlo en cada prueba los
  // apilaría y el th se asomaría dos veces. Una sola vez por archivo.
  beforeAll(async () => {
    vi.useFakeTimers();
    const boot = (await import("@/boot/anillo-foco")).default;
    boot();
  });
  afterAll(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });
  beforeEach(() => {
    document.body.innerHTML = "";
    sc = document.createElement("div");
    sc.className = "q-table__middle";
    izq = 0;
    Object.defineProperty(sc, "scrollLeft", {
      configurable: true,
      get: () => izq,
      set: (v) => {
        izq = v;
      },
    });
    sc.getBoundingClientRect = () => rect(100, 500, 0, 1000);
    const tabla = document.createElement("table");
    const tr = document.createElement("tr");
    th = document.createElement("th");
    th.tabIndex = 0;
    th.textContent = "Emitido";
    tr.appendChild(th);
    tabla.appendChild(tr);
    sc.appendChild(tabla);
    document.body.appendChild(sc);
  });

  it("asoma el th que asoma por la derecha (3 % visible) con sitio para el anillo", () => {
    th.getBoundingClientRect = () => rect(100, 128, 995, 1145);
    th.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(izq).toBe(1145 - 1000 + 4);
  });

  it("asoma el th cortado por la izquierda", () => {
    izq = 300;
    th.getBoundingClientRect = () => rect(100, 128, -20, 130);
    th.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(izq).toBe(300 - 24);
  });

  it("no toca el scroller si el th ya se ve entero con su margen", () => {
    th.getBoundingClientRect = () => rect(100, 128, 200, 350);
    th.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(izq).toBe(0);
  });

  it("un th sin tabindex (no ordenable) no mueve nada", () => {
    th.removeAttribute("tabindex");
    th.getBoundingClientRect = () => rect(100, 128, 995, 1145);
    th.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(izq).toBe(0);
  });
});

describe("V2-G15 d9: el glifo con dato no queda oculto al lector", () => {
  function glifo() {
    const i = document.createElement("i");
    i.setAttribute("aria-hidden", "true");
    i.setAttribute("role", "presentation");
    return i;
  }

  it("enfocable, con nombre, sin aria-hidden y con rol de imagen", () => {
    const el = glifo();
    datoTip.mounted(el, { value: "Con alertas", modifiers: {} });
    expect(el.getAttribute("tabindex")).toBe("0");
    expect(el.getAttribute("aria-label")).toBe("Con alertas");
    expect(el.hasAttribute("aria-hidden")).toBe(false);
    expect(el.getAttribute("role")).toBe("img");
    datoTip.unmounted(el);
  });

  it("un rol propio del ancla (no decorativo) se respeta", () => {
    const el = glifo();
    el.setAttribute("role", "button");
    datoTip.mounted(el, { value: "Abrir", modifiers: {} });
    expect(el.hasAttribute("aria-hidden")).toBe(false);
    expect(el.getAttribute("role")).toBe("button");
    datoTip.unmounted(el);
  });

  it(".opcional con texto vacío queda inerte y no toca el aria-hidden", () => {
    const el = glifo();
    datoTip.mounted(el, { value: "", modifiers: { opcional: true } });
    expect(el.getAttribute("aria-hidden")).toBe("true");
    datoTip.unmounted(el);
  });
});
