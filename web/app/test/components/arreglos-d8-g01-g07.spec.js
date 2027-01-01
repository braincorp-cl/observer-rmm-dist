// 050 (tanda dirigida d8 sobre 1256953): defectos de producto de G01 y G07.
//
// 1. V2-G01: en la cadena de custodia, un valor del detalle solo va en Mono si
//    es de la lista cerrada (identificador generado, marca ISO, hash o UUID).
//    Un enumerado («method: overwrite_3pass»), un nombre o un texto libre van
//    en Archivo.
// 2. V2-G07: en la descripción de /scripts, un token con una raya pegada a la
//    palabra («—si») va entero; el navegador ya no deja la raya al final de
//    una línea y la palabra al comienzo de la otra.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { valorDetalleEnMono } from "@/components/agents/AssetCustodyTimeline.vue";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(AQUI, "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");

describe("V2-G01 (d8): detalle de custodia en Mono solo con valores de la lista cerrada", () => {
  it("un enumerado, un nombre o un texto libre van en Archivo", () => {
    expect(valorDetalleEnMono("method", "overwrite_3pass")).toBe(false);
    expect(valorDetalleEnMono("gestor", "Recicladora Sur")).toBe(false);
    expect(valorDetalleEnMono("reason", "traslado a bodega")).toBe(false);
  });

  it("un identificador generado, una marca ISO, un hash o un UUID van en Mono", () => {
    expect(valorDetalleEnMono("process_id", "PRC-2026-0042")).toBe(true);
    expect(valorDetalleEnMono("serial", "8CN5110GLS")).toBe(true);
    expect(valorDetalleEnMono("guia", "123456")).toBe(true);
    expect(valorDetalleEnMono("orden", "990991")).toBe(true);
    expect(valorDetalleEnMono("order", "OE-WO-0042")).toBe(true);
    expect(valorDetalleEnMono("passes", 3)).toBe(true);
    expect(valorDetalleEnMono("at", "2026-12-30T14:05:00Z")).toBe(true);
    expect(valorDetalleEnMono("sello", "9f2c4b7a1e0d3c5b8a6f")).toBe(true);
    expect(
      valorDetalleEnMono("ref", "0f581e71-6b3a-4c2d-9e8f-1a2b3c4d5e6f"),
    ).toBe(true);
  });

  it("la plantilla usa la regla nueva y ya no la de «Mono salvo texto libre»", () => {
    const s = fuente("components/agents/AssetCustodyTimeline.vue");
    expect(s).toContain(':class="{ mono: par.mono }"');
    expect(s).not.toContain("!par.libre");
    // Lote BC: vuelve una clave de texto libre, pero como EXCEPCIÓN de la lista
    // cerrada (CLAVE_TEXTO_LIBRE ⇒ Archivo), no como «Mono salvo texto libre».
    expect(s).not.toMatch(/\bTEXTO_LIBRE\.test/);
    expect(s).toContain("if (CLAVE_TEXTO_LIBRE.test(clave)) return false;");
  });
});

describe("V2-G07 (d8): la raya pegada a una palabra no se separa de ella", () => {
  it("trozosTexto de ScriptManager marca entero un token con raya pegada", () => {
    const s = fuente("components/scripts/ScriptManager.vue");
    const m = s.match(/function trozosTexto\(txt\) \{([\s\S]*?)\n {4}\}/);
    expect(m).not.toBeNull();
    // Se evalúa la misma función que sirve la página.
    const trozosTexto = new Function("txt", m[1]);
    const nw = (txt) =>
      trozosTexto(txt)
        .filter((x) => x.nw)
        .map((x) => x.s);
    expect(nw("estado y —si es por volumen— contra qué KMS")).toEqual([
      "—si",
      "volumen—",
    ]);
    expect(nw("SERIAL=<valor> y nada más")).toEqual(["SERIAL=<valor>"]);
    expect(nw("una raya — suelta no cuenta")).toEqual([]);
  });
});
