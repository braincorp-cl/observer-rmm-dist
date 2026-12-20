// 050 / V2-G06 y V2-G08 (lote AD sobre c0f01e7, decisión del usuario
// 2026-12-12): el dato de cada ejecución de un chequeo (retcode, salidas,
// duración) solo vivía en el tooltip de ApexCharts, sin vía de teclado.
// «Ver datos» despliega una tabla con las mismas ejecuciones. Tipografía según G01: fecha
// (marca de tiempo compacta en su celda, clase 8; 🔴 de la tanda
// wf_5fd58e73-9a6 sobre cb47239), retcode, duración y salidas en Mono.
import { describe, it, expect, vi, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import messages from "@/i18n";
import CheckGraph from "@/components/graphs/CheckGraph.vue";

const GUARDADA = "x".repeat(60);
const HISTORIA = [
  { x: "2026-12-10T10:00:00Z", y: 0, results: { retcode: 0, stdout: "ok", errout: "", execution_time: 1.25 } },
  { x: "2026-12-10T11:00:00Z", y: 1, results: { retcode: 2, stdout: GUARDADA, errout: "fallo", execution_time: 3.5 } },
];

// jsdom no implementa scrollTo, que el diálogo de Quasar llama al abrir.
window.scrollTo = () => {};

let w;
afterEach(() => {
  if (w) w.unmount();
  w = null;
  document.body.innerHTML = "";
});

async function montar() {
  const dialog = vi.fn();
  w = mount(CheckGraph, {
    attachTo: document.body,
    props: { check: { check_type: "script", readable_desc: "Script", check_result: { id: 7 } } },
    global: {
      plugins: [createI18n({ legacy: false, globalInjection: true, locale: "es", messages })],
      stubs: { apexchart: { template: "<div class='stub-chart' />" } },
      mocks: {
        $axios: { patch: vi.fn().mockResolvedValue({ data: HISTORIA }) },
        $store: { getters: { formatDate: (v) => `F(${v})` } },
      },
    },
  });
  w.vm.$q.dialog = dialog;
  w.vm.show();
  await flushPromises();
  return dialog;
}

describe("CheckGraph: tabla «Ver datos»", () => {
  it("el botón despliega una fila por ejecución con fecha, retcode, tiempo y salidas", async () => {
    await montar();
    const boton = [...document.querySelectorAll("button")].find((b) => /Ver datos|View data|viewData/.test(b.textContent));
    expect(boton).toBeTruthy();
    boton.click();
    await flushPromises();
    const filas = document.querySelectorAll(".obs-check-graph__datos tbody tr");
    expect(filas.length).toBe(2);
    const celdas = [...filas[1].querySelectorAll("td")];
    expect(celdas[0].textContent).toContain("F(2026-12-10T11:00:00Z)");
    expect(celdas[0].classList.contains("mono")).toBe(true);
    expect(celdas[1].textContent.trim()).toBe("2");
    for (const i of [0, 1, 2, 3, 4]) expect(celdas[i].classList.contains("mono")).toBe(true);
    expect(celdas[4].textContent.trim()).toBe("fallo");
  });

  // Enmienda 2026-12-20 de V2-G08: el historial guarda un resumen de 60 caracteres.
  it("la columna declara el resumen y la celda muestra entero lo guardado, sin marca", async () => {
    await montar();
    [...document.querySelectorAll("button")].find((b) => /Ver datos|View data|viewData/.test(b.textContent)).click();
    await flushPromises();
    const tabla = document.querySelector(".obs-check-graph__datos");
    const titulos = [...tabla.querySelectorAll("thead th")].map((t) => t.textContent);
    expect(titulos[3]).toContain("Salida estándar (primeros 60 caracteres)");
    expect(titulos[4]).toContain("Salida de error (primeros 60 caracteres)");
    expect(tabla.querySelectorAll("tbody tr")[1].querySelectorAll("td")[3].textContent.trim()).toBe(GUARDADA);
    expect(tabla.querySelector("[role=button]")).toBeNull();
    expect(document.body.textContent).toContain("«Más información»");
  });
});
