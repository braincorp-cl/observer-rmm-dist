// 050: hallazgos de los lotes AW (V2-G01) y AX (V2-S05) sobre afb9e8c.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { createStore } from "vuex";
import messages from "@/i18n";
import { valorEnMono } from "@/utils/campo-personalizado";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import WmiDetail from "@/components/agents/WmiDetail.vue";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");
const i18n = () =>
  createI18n({ legacy: false, globalInjection: true, locale: "es", messages });
window.scrollTo = () => {};

describe("V2-S05: la acción principal va rellena y la salida no", () => {
  const botones = async (type) => {
    const w = mount(ConfirmDialog, {
      attachTo: document.body,
      props: { modelValue: true, title: "T", message: "M", type },
      global: { plugins: [i18n()] },
    });
    await w.vm.$nextTick();
    const bs = [...document.querySelectorAll(".q-dialog .q-btn")].map((b) => [
      b.textContent.trim(),
      b.classList.contains("bg-primary"),
    ]);
    w.unmount();
    document.body.innerHTML = "";
    return bs;
  };
  it("ConfirmDialog: Sí relleno, No sin relleno, en el orden de v1", async () => {
    expect(await botones("confirm")).toEqual([
      ["Sí", true],
      ["No", false],
    ]);
  });
  it("ConfirmDialog de aviso: el único OK va relleno", async () => {
    expect((await botones("warning")).map((b) => b[1])).toEqual([true]);
  });
  it("detalle de un certificado (solo lectura): Cerrar no entra en la regla del último botón", () => {
    expect(lee("components/agents/EraseCertificateDetailDialog.vue")).toMatch(
      /class="obs-btn-secundario"\s*:label="\$t\('erase\.detail\.close'\)"/,
    );
  });
});

describe("V2-G01: el mismo valor, la misma familia", () => {
  it("el comando va en Mono en la celda y en el título de su salida", () => {
    expect(lee("components/agents/HistoryTab.vue")).toContain(
      "titleMono: true",
    );
    expect(lee("components/ui/PreDialog.vue")).toContain(
      'class="text-h6" :class="{ mono: titleMono }"',
    );
  });
  it("el árbol de recursos usa la familia de la tabla", () => {
    expect(lee("components/FileBrowser.vue")).toContain(
      'class="obs-arbol-archivos"',
    );
    expect(lee("css/app.sass")).toMatch(
      /\.obs-arbol-archivos \.q-tree__children .*> div\n\s+font-family: \$obs-font-mono/,
    );
  });
  it("una ruta va en Mono aunque el campo sea de texto; el resto del texto, en Archivo", () => {
    for (const r of [
      "C:\\ProgramData\\a b\\f.xlsx",
      "D:/datos",
      "\\\\srv\\compartido",
      "/opt/observer",
      "~/notas/x",
      "Files\\app.exe",
    ])
      expect(valorEnMono("text", r), r).toBe(true);
    for (const t of [
      "val-06",
      "Bodega 1/2",
      "y/o",
      "/",
      "Santiago Centro",
      "C:\\a\\f.xlsx es la ficha",
      "/opt/x es la carpeta",
      "C: principal",
      "",
    ])
      expect(valorEnMono("text", t), t).toBe(false);
    expect(valorEnMono("single", "C:\\x")).toBe(false);
    expect(lee("components/ui/CustomField.vue")).toContain(
      ':class="{ mono: esRuta(t.s) }"',
    );
  });
  it("BankLabel y Tag salen en Archivo con cualquier valor", () => {
    const w = mount(WmiDetail, {
      props: {
        info: [
          [{ BankLabel: "BANK 0", Tag: "Physical Memory 0" }],
          [{ BankLabel: "P0 CHANNEL A", Tag: "RAM-01 X" }],
        ],
        seccion: "mem",
      },
      global: {
        plugins: [
          i18n(),
          createStore({ state: () => ({ tabHeight: "300px" }) }),
        ],
      },
    });
    for (const v of ["BANK 0", "P0 CHANNEL A", "RAM-01 X"]) {
      const n = [...w.element.querySelectorAll("*")].find(
        (e) => !e.children.length && e.textContent.trim() === v,
      );
      expect(n, v).toBeTruthy();
      expect(n.closest(".mono"), v).toBeNull();
    }
  });
});
