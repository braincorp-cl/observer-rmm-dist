import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import CustomField from "@/components/ui/CustomField.vue";
import { valorEnMono } from "@/utils/campo-personalizado";

// Arreglos de la tanda wf_1cd2b637-25a sobre 518b384.
const lee = (r) => readFileSync(resolve(__dirname, "../../src", r), "utf8");
const i18nT = {
  props: ["keypath", "tag"],
  template:
    '<span class="aviso">Valor por defecto: <slot name="value" /></span>',
};
const campo = (type, valor) =>
  mount(CustomField, {
    props: {
      field: { type, name: "Umbral", default_value_string: valor },
      modelValue: "",
    },
    global: { stubs: { "i18n-t": i18nT } },
  });

describe("V2-G01: el valor por defecto va en Mono y su rótulo en Archivo", () => {
  it("la misma regla en la celda de Ajustes y en el aviso", () => {
    expect(valorEnMono("number", "42")).toBe(true);
    // Enmienda 2026-12-20: el texto lo escribe una persona ⇒ Archivo, como en el Resumen.
    expect(valorEnMono("text", "val-06")).toBe(false);
    expect(valorEnMono("datetime", "2025-03-14 10:00")).toBe(true);
    expect(valorEnMono("text", "2026-11-30")).toBe(false);
    expect(valorEnMono("single", "Opción A")).toBe(false);
    expect(
      lee("components/modals/coresettings/CustomFieldsTable.vue"),
    ).toContain("<ValorCampo");
  });
  it.each([
    ["number", "42"],
    ["datetime", "2025-03-14 10:00"],
  ])("aviso de un campo %s", (tipo, valor) => {
    const aviso = campo(tipo, valor).find(".aviso");
    expect(aviso.text()).toContain("Valor por defecto:");
    expect(aviso.find(".mono").text()).toBe(valor);
    expect(aviso.classes()).not.toContain("mono");
  });
  it("un texto y una fecha sola siguen en Archivo", () => {
    expect(campo("text", "val-06").find(".aviso .mono").exists()).toBe(false);
    expect(campo("text", "2026-11-30").find(".aviso .mono").exists()).toBe(
      false,
    );
  });
});

describe("V2-G01: otros pares «rótulo: valor»", () => {
  it("campo personalizado del Resumen: dato en Mono, texto libre en Archivo", () => {
    expect(valorEnMono("number", "42")).toBe(true);
    expect(valorEnMono("text", "Santiago Centro")).toBe(false);
    expect(valorEnMono("multiple", ["A", "B"])).toBe(false);
    const s = lee("components/agents/SummaryTab.vue");
    expect(s).toContain(
      // Desde el lote AY sobre 59f2e38 lleva además «entero» (V2-G06).
      '<ValorCampo :tipo="field.tipo" :valor="field.value" entero />',
    );
  });
  it("retención heredada del servidor: el plazo con su unidad en Mono", () => {
    const s = lee("components/clients/ClientsForm.vue");
    expect(s).toContain('<span class="mono">{{ retentionInherited }}</span>');
    for (const l of ["es", "en"]) {
      const r = JSON.parse(lee(`i18n/${l}.json`)).erase.retention;
      expect(r.inherited).toMatch(/: \{value\}$/);
      expect(r.inheritedDays).toContain("{days}");
    }
  });
});

describe("V2-G01: mensaje de un evento de Windows y cadena de custodia", () => {
  it("el diálogo del mensaje va en Archivo; la salida cruda sigue en Mono", () => {
    const d = lee("components/ui/PreDialog.vue");
    expect(d).toContain("'obs-pre--texto': !mono");
    expect(d).toMatch(/mono: \{\n\s+type: Boolean,\n\s+default: true/);
    expect(d).toMatch(/pre\.obs-pre--texto \{\n\s+font-family: inherit/);
    expect(lee("components/agents/remotebg/EventLogManager.vue")).toMatch(
      /message: message,\n\s+mono: false/,
    );
  });
  it("las claves del detalle de custodia son rótulos", () => {
    const s = lee("components/agents/AssetCustodyTimeline.vue");
    expect(s).toContain("<span>{{ par.prefijo }}</span");
    // d8 (fc50d47): el valor va en Mono solo si es de la lista cerrada.
    expect(s).toContain(':class="{ mono: par.mono }"');
  });
});

describe("V2-S05: diálogos de guiones", () => {
  it("Cancelar es secundario aunque no haya Guardar (solo lectura)", () => {
    expect(lee("css/app.sass")).toContain(
      "> .q-btn--flat:last-child:not(:first-child):not(.obs-btn-secundario)",
    );
    expect(lee("components/scripts/ScriptFormModal.vue")).toMatch(
      /class="obs-btn-secundario"\n\s+:label="\$t\('scriptsCommon\.cancel'\)"/,
    );
  });
});
