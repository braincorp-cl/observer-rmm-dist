// 050 (d8) sobre 1256953: defectos de la tanda de críticos en Monaco y q-select.
//
// V2-G02 — todo color sale de un token, en los dos temas:
//   (a) el minimapa pintaba el resaltado de búsqueda de fábrica de Monaco; el
//       censo del registro de colores (`registerColor(` en monaco-editor/esm)
//       contra monaco-tema.ts encontró además ~60 claves visibles con su valor
//       de fábrica: regla de vista general, guías de sangría, diagnósticos,
//       vistazo de definición, enlaces y código de las fichas, validación del
//       buscador, paleta de comandos, cabecera fija y botón de línea larga.
//   (b) la selección de texto en el campo del buscador era la del navegador.
// V2-G04 — contraste AA en texto:
//   (a) el placeholder del buscador salía con el gris de Chromium: el editor
//       standalone no consume `input.placeholderForeground`.
//   (b) la opción elegida y enfocada de un q-select abierto, en claro.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Dark } from "quasar";
import { readFileSync, readdirSync, statSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve, join } from "path";

const AQUI = dirname(fileURLToPath(import.meta.url));
const APP = resolve(AQUI, "../..");
const SRC = resolve(APP, "src");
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

// Token a hex en mayúsculas, con alfa si lo tiene (como lo entrega monaco-tema).
function aHex(v) {
  if (v.startsWith("#")) return v.toUpperCase();
  const p = v.match(/rgba?\(([^)]+)\)/)[1].split(/[\s,]+/).map(Number);
  const x = (n) => n.toString(16).padStart(2, "0");
  const a = p.length > 3 && p[3] < 1 ? x(Math.round(p[3] * 255)) : "";
  return ("#" + p.slice(0, 3).map(x).join("") + a).toUpperCase();
}

vi.mock("monaco-editor", () => ({
  editor: { defineTheme: vi.fn(), setTheme: vi.fn() },
}));

async function coloresDelTema(oscuro) {
  const monaco = await import("monaco-editor");
  const { definirTemas } = await import("@/utils/monaco-tema");
  Dark.set(oscuro);
  monaco.editor.defineTheme.mockClear();
  definirTemas();
  const nombre = oscuro ? "obs-oscuro" : "obs-claro";
  return monaco.editor.defineTheme.mock.calls.find((c) => c[0] === nombre)[1].colors;
}

// Lo que agregó la tanda d8: clave de Monaco ⇒ token. `fondo` es el fondo del
// editor (--obs-deep en oscuro, --obs-field en claro), como editor.background.
const CENSO_D8 = {
  "minimap.findMatchHighlight": "--obs-muted",
  "minimap.selectionHighlight": "--obs-muted",
  "minimap.selectionOccurrenceHighlight": "--obs-border",
  "minimap.errorHighlight": "--q-negative",
  "editorOverviewRuler.border": "--obs-border",
  "editorOverviewRuler.findMatchForeground": "--obs-muted",
  "editorOverviewRuler.selectionHighlightForeground": "--obs-muted",
  "editorOverviewRuler.wordHighlightForeground": "--obs-muted",
  "editorOverviewRuler.wordHighlightStrongForeground": "--obs-text-2",
  "editorOverviewRuler.rangeHighlightForeground": "--obs-border",
  "editorOverviewRuler.bracketMatchForeground": "--obs-muted",
  "editorOverviewRuler.errorForeground": "--q-negative",
  "editor.findRangeHighlightBackground": "--obs-hover",
  "editor.hoverHighlightBackground": "--obs-hover",
  "editor.wordHighlightStrongBackground": "--obs-selected",
  "editor.foldBackground": "--obs-selected",
  "editorStickyScrollHover.background": "--obs-raised",
  "editorIndentGuide.background1": "--obs-border",
  "editorIndentGuide.activeBackground1": "--obs-muted",
  "editorError.foreground": "--q-negative",
  "editorWarning.foreground": "--q-warning",
  "editorInfo.foreground": "--q-info",
  "editorHint.foreground": "--obs-muted",
  "editorMarkerNavigationError.headerBackground": "--obs-raised",
  "editorMarkerNavigationWarning.headerBackground": "--obs-raised",
  "editorMarkerNavigationInfo.headerBackground": "--obs-raised",
  "editorLightBulb.foreground": "--obs-text-2",
  "editorLightBulbAutoFix.foreground": "--obs-text-2",
  "peekView.border": "--obs-border",
  "peekViewTitle.background": "--obs-raised",
  "peekViewTitleLabel.foreground": "--obs-text",
  "peekViewTitleDescription.foreground": "--obs-muted",
  "peekViewEditor.background": "fondo",
  "peekViewEditor.matchHighlightBackground": "--obs-selected",
  "peekViewResult.background": "--obs-surface",
  "peekViewResult.fileForeground": "--obs-text",
  "peekViewResult.lineForeground": "--obs-text-2",
  "peekViewResult.matchHighlightBackground": "--obs-selected",
  "peekViewResult.selectionBackground": "--obs-selected",
  "peekViewResult.selectionForeground": "--obs-text",
  "tree.indentGuidesStroke": "--obs-border",
  "tree.inactiveIndentGuidesStroke": "--obs-border",
  "textLink.foreground": "--q-primary",
  "textLink.activeForeground": "--q-primary",
  "textCodeBlock.background": "--obs-raised",
  "keybindingLabel.background": "--obs-raised",
  "keybindingLabel.foreground": "--obs-text-2",
  "keybindingLabel.border": "--obs-border",
  "keybindingLabel.bottomBorder": "--obs-border",
  "pickerGroup.foreground": "--obs-muted",
  "pickerGroup.border": "--obs-border",
  "inputValidation.infoBackground": "--obs-surface",
  "inputValidation.infoBorder": "--obs-muted",
  "inputValidation.infoForeground": "--obs-text",
  "inputValidation.warningBackground": "--obs-surface",
  "inputValidation.warningBorder": "--q-warning",
  "inputValidation.warningForeground": "--obs-text",
  "inputValidation.errorBackground": "--obs-surface",
  "inputValidation.errorBorder": "--q-negative",
  "inputValidation.errorForeground": "--obs-text",
  "button.background": "--q-primary",
  "button.foreground": "--obs-on-brand",
  "button.hoverBackground": "--q-primary",
};

// Ids que registra monaco-editor 0.50 (`registerColor('<id>', …)` en esm/).
function idsDelRegistro() {
  const raiz = resolve(APP, "node_modules/monaco-editor/esm");
  const ids = new Set();
  const pila = [raiz];
  while (pila.length) {
    const d = pila.pop();
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) pila.push(p);
      else if (n.endsWith(".js")) {
        const s = readFileSync(p, "utf8");
        if (!s.includes("registerColor(")) continue;
        for (const m of s.matchAll(/registerColor\(\s*['"]([^'"]+)['"]/g)) ids.add(m[1]);
      }
    }
  }
  return ids;
}

describe("V2-G02 (d8): censo del registro de colores de Monaco", () => {
  beforeEach(() => publicarTokens());
  afterEach(() => {
    hoja.remove();
    Dark.set(false);
  });

  it.each([true, false])("oscuro=%s: cada clave nueva sale de su token", async (oscuro) => {
    const c = await coloresDelTema(oscuro);
    const t = TOKENS[oscuro ? "dark" : "light"];
    for (const [clave, nombre] of Object.entries(CENSO_D8)) {
      const tok = nombre === "fondo" ? (oscuro ? "--obs-deep" : "--obs-field") : nombre;
      expect(String(c[clave]).toUpperCase(), clave).toBe(aHex(t[tok]));
    }
  });

  it("(a) el resaltado de búsqueda del minimapa y de la regla ya no es el de fábrica", async () => {
    for (const oscuro of [true, false]) {
      const c = await coloresDelTema(oscuro);
      const muted = TOKENS[oscuro ? "dark" : "light"]["--obs-muted"];
      expect(c["minimap.findMatchHighlight"]).toBe(muted);
      expect(c["editorOverviewRuler.findMatchForeground"]).toBe(muted);
    }
  });

  it("🪤 las guías de sangría van por la clave NUMERADA, que el tema base define directo", async () => {
    const c = await coloresDelTema(false);
    expect(c["editorIndentGuide.background1"]).toBe(TOKENS.light["--obs-border"]);
    expect(c["editorIndentGuide.activeBackground1"]).toBe(TOKENS.light["--obs-muted"]);
  });

  it("ningún color del tema queda fuera del set de tokens, en los dos temas", async () => {
    for (const oscuro of [true, false]) {
      const c = await coloresDelTema(oscuro);
      const set = new Set(Object.values(TOKENS[oscuro ? "dark" : "light"]).map(aHex));
      const fuera = Object.entries(c).filter(([, v]) => !set.has(String(v).toUpperCase()));
      expect(fuera, oscuro ? "oscuro" : "claro").toEqual([]);
    }
  });

  it("toda clave del tema existe en el registro de Monaco (una sin punto se descarta en silencio)", async () => {
    const ids = idsDelRegistro();
    expect(ids.size).toBeGreaterThan(300);
    const c = await coloresDelTema(true);
    const ajenas = Object.keys(c).filter((k) => !ids.has(k));
    expect(ajenas).toEqual([]);
  });
});

// --------------------------------------------------------------------------
// Reglas de app.sass y su contraste con los valores reales de los tokens
// --------------------------------------------------------------------------
const VARS = Object.fromEntries(
  [...leer("css/quasar.variables.sass").matchAll(/^\$([a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})/gm)].map(
    (m) => [m[1], m[2]],
  ),
);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function lum([r, g, b]) {
  const f = (x) => {
    x /= 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const sobre = (arriba, abajo, a) => arriba.map((c, i) => c * a + abajo[i] * (1 - a));

describe("V2-G02 y V2-G04 (d8): reglas de app.sass", () => {
  const sass = leer("css/app.sass");

  it("G04 (a): el placeholder del campo de Monaco va en --obs-muted, opaco", () => {
    expect(sass).toContain(
      "body .monaco-editor .monaco-inputbox .input::placeholder\n  color: var(--obs-muted)\n  opacity: 1",
    );
  });

  it("G02 (b): la selección dentro del campo de Monaco va con el par muted / on-brand", () => {
    expect(sass).toContain(
      "body .monaco-editor .monaco-inputbox .input::selection\n  background-color: var(--obs-muted)\n  color: var(--obs-on-brand)",
    );
  });

  it("G04 (b): la opción elegida y enfocada de un q-select usa la tinta del tema", () => {
    expect(sass).toContain(
      "body.desktop .q-menu .q-item--active.q-manual-focusable--focused\n  color: var(--obs-text) !important",
    );
  });

  it.each(["d", "l"])("tema %s: placeholder y selección pasan 4,5:1", (t) => {
    const campo = rgb(VARS[`obs-${t}-field`]);
    const muted = rgb(VARS[`obs-${t}-muted`]);
    const sobreMarca = rgb(VARS[`obs-${t}-on-brand`]);
    expect(ratio(muted, campo)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(sobreMarca, muted)).toBeGreaterThanOrEqual(4.5);
  });

  it("claro: el texto sobre el velo de foco compuesto pasa 4,5:1 (antes, con el primario, no)", () => {
    // `.q-focus-helper` enfocado: fondo currentColor y dos capas de --obs-text
    // (al 10 % y al 40 %) dentro del grupo, y el grupo al 22 % sobre el menú.
    const velo = (texto) => {
      const capa = sobre(rgb(VARS["obs-l-text"]), sobre(rgb(VARS["obs-l-text"]), texto, 0.1), 0.4);
      return sobre(capa, rgb(VARS["obs-l-surface"]), 0.22);
    };
    const tinta = rgb(VARS["obs-l-text"]);
    const primario = rgb(VARS["obs-l-primary"]);
    expect(ratio(tinta, velo(tinta))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(primario, velo(primario))).toBeLessThan(4.5);
  });
});
