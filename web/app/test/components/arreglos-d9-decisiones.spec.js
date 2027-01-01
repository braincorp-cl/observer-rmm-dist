// 050 (tanda d9 `wf_e65cc3ec-d2c` sobre 05488a2): las tres decisiones del usuario
// del 2027-01-01.
// 1. G01: la casilla predeterminada EN SU CELDA de la tabla de campos es clase 15
//    (Mono); en el aviso del campo sigue en Archivo (enmienda 2026-12-20).
// 2. G01: en el detalle de custodia un decimal solo («weight_kg: 12,5») no es de la
//    lista cerrada; un peso o una medida física va en Archivo.
// 3. P11 (UI-E06): la cabecera sondea cada 2,5 s con hasta 2 GET en vuelo, y una
//    respuesta vieja no pisa a una más nueva.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { valorDetalleEnMono } from "@/components/agents/AssetCustodyTimeline.vue";
import { valorEnMono } from "@/utils/campo-personalizado";

const AQUI = dirname(fileURLToPath(import.meta.url));
const fuente = (r) => readFileSync(resolve(AQUI, "../../src", r), "utf8");

describe("d9 · casilla predeterminada", () => {
  it("en su celda de la tabla va en Mono", () => {
    const s = fuente("components/modals/coresettings/CustomFieldsTable.vue");
    expect(s).toContain("<q-td v-if=\"props.row.type === 'checkbox'\" class=\"mono\">");
  });
  it("en el aviso del campo sigue en Archivo", () => {
    expect(valorEnMono("checkbox", true)).toBe(false);
  });
});

describe("d9 · decimales del detalle de custodia", () => {
  it("un peso o una medida física va en Archivo, decimal o entero", () => {
    expect(valorDetalleEnMono("weight_kg", "12,5")).toBe(false);
    expect(valorDetalleEnMono("weight_kg", 12.5)).toBe(false);
    expect(valorDetalleEnMono("peso", "3")).toBe(false);
    expect(valorDetalleEnMono("largo_cm", "40")).toBe(false);
  });
  it("un decimal sin clave de tamaño o duración va en Archivo", () => {
    expect(valorDetalleEnMono("ratio", "0.5")).toBe(false);
  });
  it("un decimal de tamaño de datos o duración va en Mono", () => {
    expect(valorDetalleEnMono("size_gb", "256.5")).toBe(true);
    expect(valorDetalleEnMono("duration", "1,5")).toBe(true);
  });
  it("un entero solo sigue en Mono (conteo o id) y la clave de id manda", () => {
    expect(valorDetalleEnMono("passes", 3)).toBe(true);
    expect(valorDetalleEnMono("orden", "990991")).toBe(true);
    expect(valorDetalleEnMono("method", "overwrite_3pass")).toBe(false);
  });
});

describe("d9 · sondeo de la cabecera (UI-E06)", () => {
  const s = fuente("views/AgentWorkspace.vue");
  it("cada 2,5 s y con hasta 2 GET en vuelo", () => {
    expect(s).toContain("const SONDEO_MS = 2500;");
    expect(s).toContain("const EN_VUELO_MAX = 2;");
    expect(s).toMatch(/if \(enVuelo >= EN_VUELO_MAX\) return;/);
    expect(s).toMatch(/\}, SONDEO_MS\);/);
    expect(s).not.toMatch(/\}, 5000\);/);
  });
  it("una respuesta vieja que llega tarde no pisa a una más nueva", () => {
    expect(s).toMatch(/n > ultimoAplicado[\s\S]*?ultimoAplicado = n;[\s\S]*?agent\.value\.last_seen = data\.last_seen;/);
    expect(s).toMatch(/finally \{\s*enVuelo--;/);
  });
});
