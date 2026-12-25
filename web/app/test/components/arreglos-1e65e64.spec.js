// 050: violaciones de la tanda wf_2adccb51-c98 sobre 1e65e64 (V2-G01, V2-G05 y V2-G06).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { mount } from "@vue/test-utils";
import ValorCampo from "@/components/ui/ValorCampo.vue";
import {
  esDedicado,
  trozosTexto,
  valorEnMono,
} from "@/utils/campo-personalizado";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");
const monos = (w) => w.findAll(".mono").map((x) => x.text());

describe("V2-G01: en un campo de texto decide el valor, igual en las cuatro ranuras", () => {
  it.each([
    "10.31.0.11",
    "192.168.1.0/24",
    "fe80::1",
    "2001:db8:0:0:0:0:0:1",
    "00:1A:2B:3C:4D:5E",
    "https://wiki.example.invalid/ficha",
    "2.9.1",
    "10.0.19045",
    "v1.4.44-g6032801",
    // 🔴 tanda dirigida sobre 7803e8b: la versión del agente no es una fecha d.m.aa.
    "1.4.44",
    "2.10.0",
    "C:\\ProgramData\\Observer\\agent.log",
    "/etc/observer/agent.conf",
    "C:\\Program Files\\App\\a.exe",
  ])("%s es de la lista cerrada", (v) => {
    expect(esDedicado(v)).toBe(true);
    expect(valorEnMono("text", v)).toBe(true);
  });
  it.each([
    "Santiago Centro",
    "val-06",
    "12:00",
    "12:00:00",
    "20.12.2026",
    "1.4.2026",
    "24.12.26",
    "2026-11-30",
    "y/o",
    "Bodega 1/2",
    "",
    "C:\\planillas\\inventario.xlsx es la ficha",
  ])("%s no lo es entero", (v) => {
    expect(valorEnMono("text", v)).toBe(false);
  });
  // Tanda wf_e5c0f4b6-f20 sobre 30a4e2e: una frase va entera en Archivo aunque
  // traiga una IP o una ruta (vara de V2-G01: «frases con números» en Archivo).
  it("una frase va entera en Archivo aunque traiga valores de la lista", () => {
    const t = trozosTexto(
      "Servidor 10.0.0.5, ruta C:\\planillas\\inventario.xlsx es la ficha.",
    );
    expect(t.filter((x) => x.mono)).toEqual([]);
    expect(t.map((x) => x.s).join("")).toBe(
      "Servidor 10.0.0.5, ruta C:\\planillas\\inventario.xlsx es la ficha.",
    );
  });
  it("ValorCampo: lo mismo en la celda, el Resumen y el aviso", () => {
    expect(
      monos(
        mount(ValorCampo, { props: { tipo: "text", valor: "10.31.0.11" } }),
      ),
    ).toEqual(["10.31.0.11"]);
    expect(
      monos(
        mount(ValorCampo, {
          props: { tipo: "text", valor: "Santiago Centro" },
        }),
      ),
    ).toEqual([]);
    const f = mount(ValorCampo, {
      props: {
        tipo: "text",
        valor: "C:\\planillas\\inventario.xlsx es la ficha",
      },
    });
    expect(monos(f)).toEqual([]);
    expect(f.text()).toBe("C:\\planillas\\inventario.xlsx es la ficha");
    const a = mount(ValorCampo, {
      props: {
        tipo: "text",
        valor: "C:\\planillas\\inventario.xlsx es la ficha",
        entero: true,
      },
    });
    expect(monos(a)).toEqual([]);
    expect(a.findAll(".obs-token-entero").length).toBe(4);
    expect(
      monos(mount(ValorCampo, { props: { tipo: "number", valor: "42" } })),
    ).toEqual(["42"]);
    expect(
      monos(mount(ValorCampo, { props: { tipo: "single", valor: "C:\\x" } })),
    ).toEqual([]);
  });
  it("las cuatro ranuras usan la misma regla", () => {
    expect(lee("components/agents/SummaryTab.vue")).toContain("<ValorCampo");
    expect(
      lee("components/modals/coresettings/CustomFieldsTable.vue"),
    ).toContain("<ValorCampo");
    expect(lee("components/ui/CustomField.vue")).toContain("<ValorCampo");
    expect(lee("components/ui/CustomField.vue")).toContain(
      ":input-class=\"valorEnMono(field.type, modelValue) ? 'mono' : ''\"",
    );
    expect(lee("components/modals/coresettings/CustomFieldsForm.vue")).toMatch(
      /valorEnMono\(localField\.type, localField\.default_value_string\)\s*\?\s*'obs-mono-values'/,
    );
  });
});

describe("V2-G05: el tipo de un valor del Registro no usa rojo", () => {
  it("los íconos de tipo van en gris", () => {
    expect(lee("components/agents/remotebg/RegistryManager.vue")).toMatch(
      /\.registry-icon \{[^}]*filter: grayscale\(1\);/,
    );
  });
});

describe("V2-G06: un título de diálogo con un dato largo no ensancha la tarjeta", () => {
  it("todo .text-h6 de diálogo se encoge y parte el token que no cabe", () => {
    expect(lee("css/app.sass")).toMatch(
      /\.q-dialog \.q-card \.text-h6\n(?: {2}.*\n)*? {2}min-width: 0\n {2}overflow-wrap: anywhere/,
    );
  });
  it("«Restablecer contraseña» deja el título en la misma línea que la X", () => {
    expect(lee("components/modals/admin/UserResetPasswordForm.vue")).toContain(
      '<div class="text-h6 col">',
    );
  });
});
