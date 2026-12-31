// 050 pasada final (F2) sobre 05e9c93: tres ítems rojos del GAUNTLET.
//
// V2-G02 — todo color computado es un token:
//   (a) CheckGraph: ApexCharts con `theme.mode: "dark"` pintaba el <svg> con su
//       gris propio en los dos temas, y todo se leía una sola vez al abrir el
//       diálogo (cambiar de tema con el historial abierto dejaba el anterior).
//   (b) el sobrerrótulo de un q-item en claro (negro al 70 % de Quasar).
//   (c) el cromo de Monaco: widget de sugerencias, espacios, plegado, buscador.
//   (d) el borde de un q-field fuera de página/diálogo en claro y el canto de
//       un q-btn `push`.
//   (e) los literales de color en comentarios de .vue (el grep del criterio no
//       filtra comentarios).
// V2-G04 — axe-core color-contrast abortaba («ih[r] is not a function») en todo
//   subárbol con la atribución de Leaflet: `mix-blend-mode: plus-lighter` de los
//   mosaicos, que axe 4.10 no sabe componer.
// V2-P09 — las vistas de reportería pedían GET /core/dashinfo/ (para el tema) y
//   la v1 no lo pide.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { Dark } from "quasar";
import { createI18n } from "vue-i18n";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import messages from "@/i18n";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(AQUI, "../../src");
const leer = (p) => readFileSync(resolve(SRC, p), "utf8");

// Valores reales de quasar.variables.sass, publicados por tema como en app.sass.
const TOKENS = {
  dark: {
    "--obs-text": "#E6EDF5", "--obs-text-2": "#C3D2E3", "--obs-muted": "#8FA3BC",
    "--obs-faint": "#8497B0", "--obs-border": "#1E2D42", "--obs-surface": "#131F31",
    "--obs-raised": "#17253A", "--obs-selected": "#132A34", "--obs-deep": "#0A1220",
    "--obs-field": "#273447", "--obs-hover": "rgba(230, 237, 245, 0.06)",
    "--obs-shadow": "rgba(0, 0, 0, 0.35)", "--obs-on-brand": "#04222A",
    "--obs-focus": "#E6EDF5", "--q-negative": "#F25A5F", "--q-warning": "#FFC15E",
    // 050 (d8): el censo de Monaco usa también el primario (enlace, botón) y el
    // color de información (subrayado de diagnóstico).
    "--q-primary": "#14A5C0", "--q-info": "#6C8CFF",
  },
  light: {
    "--obs-text": "#16202E", "--obs-text-2": "#33445A", "--obs-muted": "#52647A",
    "--obs-faint": "#52647A", "--obs-border": "#D3DCE7", "--obs-surface": "#FFFFFF",
    "--obs-raised": "#F6F8FB", "--obs-selected": "#EEF8FA", "--obs-deep": "#DCE3EC",
    "--obs-field": "#F2F4F7", "--obs-hover": "rgba(10, 22, 40, 0.04)",
    "--obs-shadow": "rgba(0, 0, 0, 0.35)", "--obs-on-brand": "#FFFFFF",
    "--obs-focus": "#16202E", "--q-negative": "#C5282D", "--q-warning": "#8A5A00",
    "--q-primary": "#0A7186", "--q-info": "#3F5FD1",
  },
};

let hoja;
function publicarTokens() {
  hoja = document.createElement("style");
  hoja.textContent = ["dark", "light"]
    .map((t) => `body.body--${t} { ${Object.entries(TOKENS[t]).map(([k, v]) => `${k}: ${v};`).join(" ")} }`)
    .join("\n");
  document.head.appendChild(hoja);
}

// --------------------------------------------------------------------------
// V2-G02 (a): CheckGraph
// --------------------------------------------------------------------------
describe("V2-G02 (a): CheckGraph pinta con los tokens del tema vivo", () => {
  window.scrollTo = () => {};
  let w;
  beforeEach(() => publicarTokens());
  afterEach(() => {
    if (w) w.unmount();
    w = null;
    hoja.remove();
    document.body.innerHTML = "";
    Dark.set(false);
  });

  it("temaDelGrafico: fondo transparente y cada color del SVG sale del token del tema", async () => {
    const { temaDelGrafico } = await import("@/components/graphs/CheckGraph.vue");
    for (const oscuro of [true, false]) {
      Dark.set(oscuro);
      const t = TOKENS[oscuro ? "dark" : "light"];
      const o = temaDelGrafico(oscuro);
      expect(o.chart.background).toBe("transparent");
      expect(o.chart.foreColor).toBe(t["--obs-text-2"]);
      expect(o.colors).toEqual([t["--obs-text-2"]]);
      expect(o.grid.borderColor).toBe(t["--obs-border"]);
      expect(o.xaxis.axisBorder.color).toBe(t["--obs-border"]);
      expect(o.xaxis.axisTicks.color).toBe(t["--obs-border"]);
      expect(o.xaxis.crosshairs.stroke.color).toBe(t["--obs-muted"]);
      expect(o.xaxis.crosshairs.fill.color).toBe(t["--obs-muted"]);
      expect(o.yaxis.crosshairs.stroke.color).toBe(t["--obs-muted"]);
      expect(o.theme.mode).toBe(oscuro ? "dark" : "light");
      expect(o.tooltip.theme).toBe(oscuro ? "dark" : "light");
    }
  });

  // 🪤 Instalar Quasar en el montaje vuelve a fijar Dark en su default (claro):
  // el tema se pone DESPUÉS de montar y antes de abrir el diálogo.
  async function montar(check, oscuro) {
    const { default: CheckGraph } = await import("@/components/graphs/CheckGraph.vue");
    const vistos = [];
    w = mount(CheckGraph, {
      attachTo: document.body,
      props: { check },
      global: {
        plugins: [createI18n({ legacy: false, globalInjection: true, locale: "es", messages })],
        stubs: {
          apexchart: defineComponent({
            props: ["options", "series"],
            setup(p) {
              vistos.push(p.options);
              return () => h("div", { class: "stub-chart" });
            },
          }),
        },
        mocks: {
          $axios: { patch: vi.fn().mockResolvedValue({ data: [{ x: "2026-12-10T10:00:00Z", y: 0, results: "ok" }] }) },
          $store: { getters: { formatDate: (v) => v } },
        },
      },
    });
    Dark.set(oscuro);
    await flushPromises();
    w.vm.show();
    await flushPromises();
    return vistos;
  }

  it("cambiar de tema con el historial abierto relee los tokens y recrea el gráfico", async () => {
    const vistos = await montar({ check_type: "ping", readable_desc: "Ping", check_result: { id: 7 } }, true);
    expect(vistos.at(-1).colors).toEqual([TOKENS.dark["--obs-text-2"]]);
    expect(vistos.at(-1).chart.background).toBe("transparent");
    const clave = w.vm.claveTema;

    Dark.set(false);
    await flushPromises();
    expect(w.vm.claveTema).toBe(clave + 1);
    // El <apexchart> se volvió a crear (clave nueva) con las opciones del claro.
    const ultimo = vistos.at(-1);
    expect(ultimo.colors).toEqual([TOKENS.light["--obs-text-2"]]);
    expect(ultimo.chart.foreColor).toBe(TOKENS.light["--obs-text-2"]);
    expect(ultimo.theme.mode).toBe("light");
    // Lo que armó mounted() sigue ahí: eje Correcto/Fallido y tooltip propio.
    expect(ultimo.yaxis.reversed).toBe(true);
    expect(typeof ultimo.tooltip.y.formatter).toBe("function");
  });

  it("las líneas de umbral también se releen al cambiar de tema", async () => {
    const vistos = await montar({
      check_type: "cpuload", readable_desc: "CPU", check_result: { id: 8 },
      error_threshold: 90, warning_threshold: 70,
    }, false);
    const color = (o) => o.annotations.yaxis.map((a) => [a.borderColor, a.label.style.color]);
    expect(color(vistos.at(-1))).toEqual([
      [TOKENS.light["--q-negative"], TOKENS.light["--obs-on-brand"]],
      [TOKENS.light["--q-warning"], TOKENS.light["--obs-on-brand"]],
    ]);
    Dark.set(true);
    await flushPromises();
    expect(color(vistos.at(-1))).toEqual([
      [TOKENS.dark["--q-negative"], TOKENS.dark["--obs-on-brand"]],
      [TOKENS.dark["--q-warning"], TOKENS.dark["--obs-on-brand"]],
    ]);
  });
});

// --------------------------------------------------------------------------
// V2-G02 (a, b, d) y V2-G04: reglas de app.sass
// --------------------------------------------------------------------------
describe("V2-G02 y V2-G04: reglas de app.sass bajo «050 pasada final (F2)»", () => {
  const sass = leer("css/app.sass");
  const bloque = sass.slice(sass.indexOf("// 050 pasada final (F2)"));
  const regla = (sel) => {
    const i = bloque.indexOf(sel);
    expect(i, sel).toBeGreaterThan(-1);
    return bloque.slice(i, bloque.indexOf("\n//", i + sel.length) >>> 0);
  };

  it("el bloque existe una sola vez", () => {
    expect(sass.split("// 050 pasada final (F2)").length).toBe(2);
  });

  it("(a) tooltips, insignias de los ejes y sus flechas de ApexCharts van con tokens", () => {
    expect(bloque).toMatch(/body \.obs-check-graph\n/);
    for (const sel of [
      ".apexcharts-tooltip\n", ".apexcharts-tooltip .apexcharts-tooltip-title",
      ".apexcharts-xaxistooltip, .apexcharts-yaxistooltip",
      ".apexcharts-xaxistooltip-bottom:after", ".apexcharts-xaxistooltip-bottom:before",
      ".apexcharts-yaxistooltip-left:after", ".apexcharts-yaxistooltip-left:before",
    ]) {
      expect(bloque, sel).toContain(sel);
    }
    // Ningún color literal en el bloque: todo var(--obs-*) / none.
    const decl = bloque.split("\n").filter((l) => !l.trim().startsWith("//"));
    expect(decl.join("\n")).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });

  it("(b) el sobrerrótulo de un q-item lleva --obs-text-2 también en claro", () => {
    expect(regla(".q-item__label--overline, .q-item--dark .q-item__label--overline")).toMatch(
      /color: var\(--obs-text-2\)/,
    );
  });

  it("(d) el borde de un q-field fuera de página/diálogo y su hover van con tokens, sin pisar el oscuro", () => {
    const r = regla(".q-field--outlined:where(:not(.q-field--dark)) .q-field__control:before");
    expect(r).toMatch(/border-color: var\(--obs-border\)/);
    const hover = regla(".q-field--outlined:where(:not(.q-field--dark, .obs-ws *, .obs-page *, .q-dialog *)) .q-field__control:hover:before");
    expect(hover).toMatch(/border-color: var\(--obs-text\)/);
  });

  it("(d) el canto del q-btn push es el token de sombra", () => {
    expect(regla(".q-btn--push:before")).toMatch(/border-bottom-color: var\(--obs-shadow-2\)/);
  });

  it("(c) el campo deshabilitado del buscador de Monaco va con token", () => {
    expect(regla("body .monaco-editor .monaco-findInput.disabled")).toMatch(/background-color: var\(--obs-raised\)/);
  });

  it("V2-G04: los mosaicos de Leaflet sin plus-lighter (axe 4.10 no lo compone)", () => {
    expect(regla("body .leaflet-container img.leaflet-tile")).toMatch(/mix-blend-mode: normal/);
  });
});

// --------------------------------------------------------------------------
// V2-G02 (c): tema de Monaco
// --------------------------------------------------------------------------
vi.mock("monaco-editor", () => ({
  editor: { defineTheme: vi.fn(), setTheme: vi.fn() },
}));

describe("V2-G02 (c): el cromo de Monaco sale entero de los tokens", () => {
  beforeEach(() => publicarTokens());
  afterEach(() => {
    hoja.remove();
    Dark.set(false);
  });

  // Hex de 6 dígitos (y los de 8 con alfa) que el tema puede usar: los tokens.
  function aHex(v) {
    if (v.startsWith("#")) return v.toUpperCase();
    const p = v.match(/rgba?\(([^)]+)\)/)[1].split(/[\s,]+/).map(Number);
    const x = (n) => n.toString(16).padStart(2, "0");
    const a = p.length > 3 && p[3] < 1 ? x(Math.round(p[3] * 255)) : "";
    return ("#" + p.slice(0, 3).map(x).join("") + a).toUpperCase();
  }

  it("ningún color del tema queda fuera del set, en ninguno de los dos temas", async () => {
    const monaco = await import("monaco-editor");
    const { definirTemas } = await import("@/utils/monaco-tema");
    for (const oscuro of [true, false]) {
      Dark.set(oscuro);
      monaco.editor.defineTheme.mockClear();
      definirTemas();
      const nombre = oscuro ? "obs-oscuro" : "obs-claro";
      const llamada = monaco.editor.defineTheme.mock.calls.find((c) => c[0] === nombre);
      // Se define con los tokens del tema vivo (los dos temas leen el body actual).
      const colores = llamada[1].colors;
      const set = new Set(Object.values(TOKENS[oscuro ? "dark" : "light"]).map(aHex));
      const fuera = Object.entries(colores).filter(([, v]) => !set.has(String(v).toUpperCase()));
      expect(fuera, nombre).toEqual([]);
    }
  });

  it("cubre lo que midió la pasada final y lo que de ello deriva", async () => {
    const monaco = await import("monaco-editor");
    const { definirTemas } = await import("@/utils/monaco-tema");
    Dark.set(true);
    monaco.editor.defineTheme.mockClear();
    definirTemas();
    const c = monaco.editor.defineTheme.mock.calls.find((x) => x[0] === "obs-oscuro")[1].colors;
    for (const k of [
      "editorSuggestWidget.background", "editorSuggestWidget.selectedBackground",
      "editorSuggestWidget.highlightForeground", "editorSuggestWidget.focusHighlightForeground",
      "list.activeSelectionBackground", "list.highlightForeground", "list.focusHighlightForeground",
      "editorWhitespace.foreground", "editorGutter.foldingControlForeground", "icon.foreground",
      "disabledForeground", "editorBracketMatch.background", "editorBracketMatch.border",
      "symbolIcon.functionForeground", "symbolIcon.variableForeground", "symbolIcon.classForeground",
    ]) {
      expect(c[k], k).toBeTruthy();
    }
    expect(c["editorSuggestWidget.selectedBackground"]).toBe(TOKENS.dark["--obs-selected"]);
    expect(c["editorWhitespace.foreground"]).toBe(TOKENS.dark["--obs-border"]);
    expect(c["editorGutter.foldingControlForeground"]).toBe(TOKENS.dark["--obs-muted"]);
  });
});

// --------------------------------------------------------------------------
// V2-G02 (e): literales de color en los .vue que tenían hits en comentarios
// --------------------------------------------------------------------------
describe("V2-G02 (e): el grep del criterio da 0 en los .vue de sus 7 hits", () => {
  const RE = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;
  it.each([
    "components/agents/EraseCertificateDetailDialog.vue",
    "components/agents/workspace/ContextColumn.vue",
    "components/remote/RemoteWindowChrome.vue",
    "views/LoginView.vue",
    "views/WebTerminal.vue",
    "components/graphs/CheckGraph.vue",
  ])("%s, con comentarios incluidos", (p) => {
    const hits = leer(p).split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => RE.test(l));
    expect(hits).toEqual([]);
  });
});

// --------------------------------------------------------------------------
// V2-P09: tema recordado, sin GET /core/dashinfo/ en las vistas de reportería
// --------------------------------------------------------------------------
vi.mock("@/api/core", () => ({
  fetchDashboardInfo: vi.fn().mockResolvedValue({ dark_mode: true, loading_bar_color: "blue" }),
}));

describe("V2-P09: las vistas de reportería aplican el tema sin pedir dashinfo", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    localStorage.clear();
    Dark.set(false);
  });

  it("recordar y leer: guarda el último tema y conserva el color de la barra", async () => {
    const { leerTemaRecordado, recordarTemaDelUsuario } = await import("@/utils/tema-recordado");
    expect(leerTemaRecordado()).toBe(null);
    recordarTemaDelUsuario({ dark_mode: true, loading_bar_color: "red" });
    expect(leerTemaRecordado()).toEqual({ dark_mode: true, loading_bar_color: "red" });
    recordarTemaDelUsuario({ dark_mode: false });
    expect(leerTemaRecordado()).toEqual({ dark_mode: false, loading_bar_color: "red" });
    // Lo que no es un tema no se guarda.
    recordarTemaDelUsuario({ dark_mode: undefined });
    localStorage.setItem("obs-tema-usuario", "{malo");
    expect(leerTemaRecordado()).toBe(null);
  });

  it("useTemaRecordado aplica el tema recordado al preparar la vista y no hace ninguna petición", async () => {
    const { fetchDashboardInfo } = await import("@/api/core");
    fetchDashboardInfo.mockClear();
    const { recordarTemaDelUsuario } = await import("@/utils/tema-recordado");
    const { useTemaRecordado } = await import("@/composables/useTemaDelUsuario");
    recordarTemaDelUsuario({ dark_mode: true, loading_bar_color: "red" });
    let oscuroAlRender = null;
    const Vista = defineComponent({
      setup() {
        useTemaRecordado();
        return () => {
          oscuroAlRender = Dark.isActive;
          return h("div");
        };
      },
    });
    const setDefaults = vi.fn();
    const w = mount(Vista, {
      global: {
        // La app instala LoadingBar (quasar.config.js); el montaje de prueba no.
        plugins: [{ install: (app) => { app.config.globalProperties.$q.loadingBar = { setDefaults }; } }],
      },
    });
    await flushPromises();
    expect(setDefaults).toHaveBeenCalled();
    // Ya en el primer render (sin un cuadro en el tema equivocado).
    expect(oscuroAlRender).toBe(true);
    expect(fetchDashboardInfo).not.toHaveBeenCalled();
    w.unmount();
  });

  it("sin tema recordado queda el tema por defecto, como la v1, y tampoco pide", async () => {
    const { fetchDashboardInfo } = await import("@/api/core");
    fetchDashboardInfo.mockClear();
    const { aplicarTemaRecordado } = await import("@/composables/useTemaDelUsuario");
    const $q = { dark: { set: vi.fn() }, loadingBar: { setDefaults: vi.fn() } };
    expect(aplicarTemaRecordado($q)).toBe(false);
    expect($q.dark.set).not.toHaveBeenCalled();
    expect(fetchDashboardInfo).not.toHaveBeenCalled();
  });

  it("aplicarTemaDelUsuario (ventanas remotas) también deja el tema recordado", async () => {
    const { fetchDashboardInfo } = await import("@/api/core");
    // restoreMocks (vitest.config.mjs) limpia la respuesta de la fábrica entre pruebas.
    fetchDashboardInfo.mockResolvedValue({ dark_mode: true, loading_bar_color: "blue" });
    const { aplicarTemaDelUsuario } = await import("@/composables/useTemaDelUsuario");
    const { leerTemaRecordado } = await import("@/utils/tema-recordado");
    const $q = { dark: { set: vi.fn() }, loadingBar: { setDefaults: vi.fn() } };
    await aplicarTemaDelUsuario($q);
    expect(leerTemaRecordado()).toEqual({ dark_mode: true, loading_bar_color: "blue" });
  });

  it("getDashInfo (MainLayout) y el conmutador de la barra recuerdan el tema", () => {
    expect(leer("store/index.js")).toMatch(/Dark\.set\(data\.dark_mode\);[\s\S]{0,200}recordarTemaDelUsuario\(data\)/);
    expect(leer("composables/useConmutadorTema.js")).toMatch(
      /\$q\.dark\.set\(nuevo\);[\s\S]{0,200}recordarTemaDelUsuario\(\{ dark_mode: nuevo \}\)/,
    );
  });

  it("el conmutador guarda el tema nuevo en el acto", async () => {
    vi.doMock("axios", () => ({ default: { patch: vi.fn().mockResolvedValue({}) } }));
    const { useConmutadorTema } = await import("@/composables/useConmutadorTema");
    const { leerTemaRecordado } = await import("@/utils/tema-recordado");
    let api;
    const C = defineComponent({
      setup() {
        api = useConmutadorTema();
        return () => h("div");
      },
    });
    const w = mount(C);
    Dark.set(false);
    await api.alternarTema();
    expect(leerTemaRecordado()?.dark_mode).toBe(true);
    w.unmount();
    vi.doUnmock("axios");
  });
});
