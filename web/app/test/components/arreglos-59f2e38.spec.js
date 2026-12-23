// 050: arreglos sobre 59f2e38 (V2-G05).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");

describe("V2-G05: los íconos de las secciones del fondo remoto llevan color solo por estado", () => {
  const fuente = lee("views/RemoteBackground.vue");
  const bloque = fuente.slice(fuente.indexOf("const ICONS = {"), fuente.indexOf("};", fuente.indexOf("const ICONS = {")));
  it("ninguna sección usa una imagen con color propio", () => {
    expect(bloque).not.toMatch(/img:/);
    expect(fuente).not.toMatch(/windows-registry\.png/);
  });
  it("las seis secciones usan íconos de fuente", () => {
    const iconos = [...bloque.matchAll(/^\s+(\w+): "(fa[rs] fa-[\w-]+)",$/gm)].map((m) => m[1]);
    expect(iconos).toEqual(["terminal", "filebrowser", "services", "processes", "eventlog", "registry"]);
  });
});

describe("V2-G06 (lote AY): un token largo no se sale de su columna", () => {
  it("la descripción de un script pone los tokens con =, < o > en .obs-token-entero", () => {
    const f = lee("components/scripts/ScriptManager.vue");
    expect(f.match(/class="obs-nowrap obs-token-entero"/g)).toHaveLength(2);
    expect(f).not.toMatch(/class="obs-nowrap">/);
  });
  it("el valor de un campo personalizado del Resumen va con «entero»", () => {
    expect(lee("components/agents/SummaryTab.vue")).toMatch(/<ValorCampo :tipo="field.tipo" :valor="field.value" entero \/>/);
    // El contenedor del i18n-t lleva el tope: sin él, `.column` (flex-wrap) lo ensancha al token.
    expect(lee("components/agents/SummaryTab.vue")).toMatch(/keypath="agentTabs.summary.customField"\s+tag="span"\s+class="obs-cf-valor"/);
    expect(lee("css/app.sass")).toMatch(/\.obs-cf-valor\n  max-width: 100%/);
  });
});
