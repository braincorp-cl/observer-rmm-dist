// 050 · arreglos de la tanda wf_04a4bb5f-596 sobre 8c25212 (2026-12-17).
//
// 1. G08: una salida cortada a 60 caracteres lleva su valor entero en el title
//    (tabla «Ver datos» de CheckGraph y celda «Más información» de ChecksTab). El
//    diálogo que abre la celda no cuenta como title ni como tooltip.
// 2. G01: los rangos de «Pausas» de Actividad son horas dentro de una frase: van
//    en Archivo, como la jornada.
// 3. S05 (lote AL, decisión del usuario): la descarga de CheckGraph vuelve a dar
//    SVG, PNG y CSV, como la barra de ApexCharts en v1.
import { describe, it, expect, vi, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import messages from "@/i18n";
import CheckGraph from "@/components/graphs/CheckGraph.vue";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");
const LARGA = "y".repeat(80);

window.scrollTo = () => {};

let w;
afterEach(() => {
  if (w) w.unmount();
  w = null;
  document.body.innerHTML = "";
});

describe("V2-G08: title con la salida entera", () => {
  it("CheckGraph: la salida cortada trae el valor completo en su title", async () => {
    w = mount(CheckGraph, {
      attachTo: document.body,
      props: { check: { check_type: "script", readable_desc: "Script", check_result: { id: 7 } } },
      global: {
        plugins: [createI18n({ legacy: false, globalInjection: true, locale: "es", messages })],
        stubs: { apexchart: { template: "<div />" } },
        mocks: {
          $axios: {
            patch: vi.fn().mockResolvedValue({
              data: [
                { x: "2026-12-10T10:00:00Z", y: 0, results: { retcode: 0, stdout: "corta", errout: LARGA, execution_time: 1 } },
              ],
            }),
          },
          $store: { getters: { formatDate: (v) => v } },
        },
      },
    });
    w.vm.show();
    await flushPromises();
    [...document.querySelectorAll("button")].find((b) => /Ver datos/.test(b.textContent)).click();
    await flushPromises();
    const cortes = document.querySelectorAll(".obs-check-graph__corte");
    expect(cortes.length).toBe(1);
    expect(cortes[0].textContent.trim()).toBe("y".repeat(60) + "...");
    expect(cortes[0].getAttribute("title")).toBe(LARGA);
  });

  it("ChecksTab: salidaCortada devuelve el valor entero solo si hubo corte", () => {
    const s = fuente("components/agents/ChecksTab.vue");
    expect(s).toMatch(/:title="salidaCortada\(props\.row\.check_result\)"/);
    const desde = s.indexOf("    // stdout, o stderr si");
    const cuerpo = s.slice(desde, s.indexOf("\n    }\n", s.indexOf("function salidaCortada")) + 7);
    // eslint-disable-next-line no-new-func
    const salidaCortada = new Function("LARGO_SALIDA", `${cuerpo}; return salidaCortada;`)(60);
    expect(salidaCortada({ stdout: LARGA, stderr: "" })).toBe(LARGA);
    expect(salidaCortada({ stdout: "  ", stderr: LARGA })).toBe(LARGA);
    expect(salidaCortada({ stdout: "z".repeat(60) })).toBeUndefined();
    expect(salidaCortada({ stdout: null, stderr: null })).toBeUndefined();
    expect(salidaCortada(undefined)).toBeUndefined();
  });
});

describe("CheckGraph: descarga en los tres formatos de v1", () => {
  it("el botón abre SVG, PNG y CSV, y cada uno llama a su exportador", async () => {
    const chart = {
      exportToCSV: vi.fn(),
      dataURI: vi.fn().mockResolvedValue({ imgURI: "data:image/png;base64,AA" }),
      exports: { svgUrl: vi.fn().mockResolvedValue("blob:svg") },
    };
    const bajados = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
      bajados.push([this.getAttribute("href"), this.download]);
    });
    URL.revokeObjectURL = vi.fn();
    w = mount(CheckGraph, {
      attachTo: document.body,
      props: { check: { check_type: "ping", readable_desc: "Ping", check_result: { id: 7 } } },
      global: {
        plugins: [createI18n({ legacy: false, globalInjection: true, locale: "es", messages })],
        stubs: { apexchart: { template: "<div />", setup: () => ({ chart }) } },
        mocks: {
          $axios: { patch: vi.fn().mockResolvedValue({ data: [{ x: "2026-12-10T10:00:00Z", y: 0, results: null }] }) },
          $store: { getters: { formatDate: (v) => v } },
        },
      },
    });
    w.vm.show();
    await flushPromises();
    const boton = document.querySelector('[aria-label="Descargar gráfico"]');
    const rotulos = [];
    for (const i of [0, 1, 2]) {
      boton.click();
      await flushPromises();
      const items = [...document.querySelectorAll(".q-menu .q-item")];
      expect(items.length).toBe(3);
      rotulos.push(items[i].textContent.trim());
      items[i].click();
      await vi.waitFor(() => expect(document.querySelector(".q-menu")).toBeNull());
    }
    expect(rotulos).toEqual(["Descargar SVG", "Descargar PNG", "Descargar CSV"]);
    expect(bajados).toEqual([
      ["blob:svg", "Historial de Ping.svg"],
      ["data:image/png;base64,AA", "Historial de Ping.png"],
    ]);
    expect(chart.exportToCSV).toHaveBeenCalledWith({ fileName: "Historial de Ping" });
  });
});

// Reemplazado a propósito (tanda wf_f8895506-9ae sobre 3fc50c0): «Pausas: 12:00–12:45» es un
// rótulo con su valor, no una frase (enmienda 2026-12-18): rótulo en Archivo, rangos en Mono.
describe("V2-G01: las pausas de Actividad", () => {
  it("el rótulo va en Archivo y solo los rangos en Mono", () => {
    const s = fuente("components/agents/ActividadTab.vue");
    const i = s.indexOf('v-if="(u.pausas || []).length"');
    expect(i).toBeGreaterThan(0);
    const bloque = s.slice(i, s.indexOf("</div>", i));
    expect(bloque).toContain("agentActivity.breaks");
    expect(bloque).toContain("u.pausas.map(");
    expect(bloque).toMatch(/class="text-caption text-grey q-mt-xs">/);
    expect(bloque).toMatch(/breaks"\)\}: ` \}\}<span class="mono">\{\{ u\.pausas\.map\(/);
  });
});
