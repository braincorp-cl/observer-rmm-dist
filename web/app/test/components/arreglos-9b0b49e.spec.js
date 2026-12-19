// 050 · arreglos de la tanda wf_da771421-dff sobre 9b0b49e (2026-12-17).
//
// Cada defecto se buscó en toda la UI, no solo donde lo vieron los críticos, y
// estos censos cuidan que la clase no vuelva a entrar por otro archivo.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve, join, relative } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");
const vues = (d = SRC) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? vues(p) : p.endsWith(".vue") ? [p] : [];
  });
const ATRIBUTOS = String.raw`((?:"[^"]*"|'[^']*'|[^>"'])*)`;
const linea = (s, i) => s.slice(0, i).split("\n").length;

describe("V2-G06/V2-G08: un dato de la fila no vive solo en el tooltip del ratón", () => {
  it("todo q-icon condicional a props.row con q-tooltip es ancla v-dato-tip", () => {
    const re = new RegExp(`<q-icon\\b${ATRIBUTOS}>\\s*(?:<!--(?:(?!-->)[\\s\\S])*-->\\s*)?<q-tooltip`, "g");
    const sin = [];
    let vistos = 0;
    for (const p of vues()) {
      const s = readFileSync(p, "utf8");
      for (const m of s.matchAll(re)) {
        if (m[1].endsWith("/")) continue; // se cierra sola: el tooltip no es suyo
        // v-if sobre la fila, o rama de una cadena v-if/v-else que sale de ella.
        const celda = s.slice(s.lastIndexOf("<q-td", m.index), m.index + m[0].length);
        if (!/\bv-(if|else-if|else)\b/.test(celda) || !/props\.row\./.test(celda)) continue;
        vistos++;
        if (!/v-dato-tip/.test(m[1])) sin.push(`${relative(SRC, p)}:${linea(s, m.index)}`);
      }
    }
    expect(vistos).toBeGreaterThan(35);
    expect(sin).toEqual([]);
  });

  it("ningún span, ícono o div con @click se queda sin vía por teclado", () => {
    const re = new RegExp(`<(q-icon|span|div)\\b${ATRIBUTOS}>`, "g");
    const sin = [];
    for (const p of vues()) {
      const s = readFileSync(p, "utf8");
      for (const m of s.matchAll(re)) {
        if (!/@click(\.\w+)*=/.test(m[2]) || /role=|:?tabindex=/.test(m[2])) continue;
        sin.push(`${relative(SRC, p)}:${/@click[^=]*="([^"]*)/.exec(m[2])[1]}`);
      }
    }
    // El velo del cajón de contexto: cerrar con Escape ya es su vía por teclado.
    expect(sin).toEqual(["views/AgentWorkspace.vue:cerrarCtx(false)"]);
  });
});

describe("V2-G01: la salida cruda en una celda va en Mono (clase 16)", () => {
  const s = fuente("components/agents/ChecksTab.vue");
  it("ping y script llevan mono solo cuando hay salida", () => {
    expect(s).toContain(':class="{ mono: !!lineaPing(props.row.check_result.more_info) }"');
    expect(s).toContain(':class="{ mono: !!salidaDe(props.row.check_result) }"');
  });
  it("lineaPing devuelve el resumen, o vacío si no está", () => {
    const i = s.indexOf("    const LINEA_PING");
    const cuerpo = s.slice(i, s.indexOf("\n    }\n", s.indexOf("function lineaPing")) + 7);
    // eslint-disable-next-line no-new-func
    const lineaPing = new Function("console", `${cuerpo}; return lineaPing;`)({ error() {} });
    const r = "3 packets transmitted, 0 packets received, 100% packet loss";
    expect(lineaPing(`PING x\n${r}\n`)).toBe(r);
    expect(lineaPing("sin resumen")).toBe("");
    expect(lineaPing(null)).toBe("");
  });
});

describe("V2-G05: rojo, ámbar y verde solo para estados", () => {
  it("las teclas de Actividad dejan el ámbar y las carpetas no llevan color", () => {
    const sass = fuente("css/quasar.variables.sass");
    expect(sass).toMatch(/\$obs-act-keys\s*: #C0509F/);
    expect(fuente("composables/filebrowser.ts")).not.toMatch(/^\s*color = "/m);
    expect(fuente("ee/reporting/components/ReportAssets.vue")).toContain(
      'createFolderNode(t("reporting.assets.root"), "/", "storage")',
    );
  });
});

describe("V2-S05: el «!» en las confirmaciones cuyo botón era rojo en v1", () => {
  it.each([
    ["components/accounts/UserSessionsTable.vue", "userSessions.confirmDisconnect\""],
    ["components/accounts/UserSessionsTable.vue", "userSessions.confirmDisconnectAll"],
    ["components/agents/ChecksTab.vue", "agentTabs.checks.resetAllMessage"],
    ["components/modals/agents/BulkAction.vue", "endpointResponse.bulkAlarmConfirmTitle"],
    ["components/modals/agents/InstallAgent.vue", "installAgent.warningTitle"],
    ["core/settings/components/ScheduleTable.vue", "scheduleTable.deleteConfirm"],
  ])("%s · %s", (rel, clave) => {
    const s = fuente(rel);
    const i = s.indexOf(clave);
    expect(i).toBeGreaterThan(0);
    const desde = Math.max(s.lastIndexOf("$q.dialog({", i), s.lastIndexOf(".dialog({", i));
    expect(s.slice(desde, i)).toContain('class: "obs-dialog-danger"');
  });
  it("sin título, el «!» va junto al mensaje", () => {
    expect(fuente("css/app.sass")).toContain(".obs-dialog-danger .q-dialog__message:first-child,");
  });
});

describe("V2-G15: anillo al volver a entrar a un iframe desde el navegador", () => {
  let marco;
  let activo;
  let encima;
  let quitar;
  const capa = () => document.getElementById("obs-anillo-foco");
  const visible = () => !!capa() && capa().style.display === "block";

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    document.body.innerHTML = "";
    activo = document.body;
    encima = false;
    const matches = window.Element.prototype.matches;
    const raf = window.requestAnimationFrame;
    const caf = window.cancelAnimationFrame;
    window.Element.prototype.matches = function (sel) {
      if (sel === ":focus-visible") return false; // un iframe nunca lo casa
      if (sel === ":hover") return encima;
      return matches.call(this, sel);
    };
    window.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 16);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
    Object.defineProperty(document, "activeElement", { configurable: true, get: () => activo });
    document.hasFocus = () => true;
    marco = document.createElement("iframe");
    document.body.appendChild(marco);
    marco.getBoundingClientRect = () => ({ left: 0, top: 0, right: 900, bottom: 700, width: 900, height: 700 });
    quitar = () => {
      window.Element.prototype.matches = matches;
      window.requestAnimationFrame = raf;
      window.cancelAnimationFrame = caf;
      delete document.activeElement;
      delete document.hasFocus;
    };
    const boot = (await import("@/boot/anillo-foco")).default;
    boot();
    vi.advanceTimersByTime(400);
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    quitar();
  });

  it("sin ningún evento en la página, el foco en el iframe pinta la capa, también la segunda vez", () => {
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      activo = marco;
      vi.advanceTimersByTime(400);
      expect(visible()).toBe(true);
      activo = document.body;
      vi.advanceTimersByTime(400);
      expect(visible()).toBe(false);
    }
  });

  it("un clic dentro del reporte (mismo origen) no pinta nada", () => {
    marco.contentDocument.dispatchEvent(new window.Event("pointerdown"));
    activo = marco;
    vi.advanceTimersByTime(400);
    expect(visible()).toBe(false);
  });

  it("en un iframe de otro origen decide si el puntero está encima", () => {
    Object.defineProperty(marco, "contentDocument", { configurable: true, get: () => null });
    encima = true;
    activo = marco;
    vi.advanceTimersByTime(400);
    expect(visible()).toBe(false);
    activo = document.body;
    vi.advanceTimersByTime(400);
    encima = false;
    activo = marco;
    vi.advanceTimersByTime(400);
    expect(visible()).toBe(true);
  });

  it("el clic que entra con la ventana enfocada ya lo juzgó el blur", () => {
    // 7cd15f3: un clic deja su pointerdown en el documento de adentro antes del blur.
    marco.contentDocument.dispatchEvent(new window.Event("pointerdown"));
    activo = marco;
    window.dispatchEvent(new window.Event("blur"));
    vi.advanceTimersByTime(400);
    expect(visible()).toBe(false);
  });

  it("un blur con el iframe activo y sin clic (TAB desde la barra al primer enfocable) pinta la capa", () => {
    // 🔴 tanda wf_9eedcc25-00b sobre 7cd15f3: /webvnc, 12 de 12 paradas sin anillo.
    Object.defineProperty(marco, "contentDocument", { configurable: true, get: () => null });
    encima = false;
    activo = marco;
    window.dispatchEvent(new window.Event("blur"));
    vi.advanceTimersByTime(400);
    expect(visible()).toBe(true);
  });

  it("el mismo blur con el puntero encima de un iframe de otro origen no pinta", () => {
    Object.defineProperty(marco, "contentDocument", { configurable: true, get: () => null });
    encima = true;
    activo = marco;
    window.dispatchEvent(new window.Event("blur"));
    vi.advanceTimersByTime(400);
    expect(visible()).toBe(false);
  });
});
