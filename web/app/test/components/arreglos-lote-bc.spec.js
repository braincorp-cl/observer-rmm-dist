// 050 (lote BC `msgbatch_01UuJvCT57MGLw4bsyBghVEJ` sobre 2f82ace, V2-G01): lo que
// encontró al re-juzgar en los dos sentidos los archivos que tocaron los arreglos.
// viola: el tooltip del punto de CheckGraph dejaba «Events Found:N» entero en
// Archivo; y un usuario de dominio («CORP\jperez») en un campo de texto salía como
// ruta en Mono. dudosos que se cierran: claves de identificador con sufijo _number
// o _no, texto libre con forma de número o de marca de tiempo, el acta de una
// destrucción física con solo el modelo, y un texto del agente en la celda Bytes.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { esRuta, valorEnMono } from "@/utils/campo-personalizado";
import { valorDetalleEnMono } from "@/components/agents/AssetCustodyTimeline.vue";

const AQUI = dirname(fileURLToPath(import.meta.url));
const fuente = (r) => readFileSync(resolve(AQUI, "../../src", r), "utf8");

describe("lote BC · CheckGraph: tooltip del punto", () => {
  it("parte «Events Found:N» con el conteo en un span Mono", () => {
    const s = fuente("components/graphs/CheckGraph.vue");
    expect(s).toMatch(/const par = this\.conteoDeEventos\(this\.results\[dataPointIndex\]\.results\);[\s\S]*?escapeHtml\(par\.rotulo\) \+ '<span class="mono">' \+ par\.n \+ "<\/span>"/);
  });
});

describe("lote BC · campo de texto: ruta o usuario de dominio", () => {
  it("un usuario de dominio no es una ruta", () => {
    expect(esRuta("CORP\\jperez")).toBe(false);
    expect(esRuta(".\\Administrador")).toBe(false);
    expect(valorEnMono("text", "CORP\\jperez")).toBe(false);
  });
  it("las rutas siguen siéndolo", () => {
    for (const r of [
      "Files\\app.exe",
      "C:\\ProgramData\\Observer\\agent.log",
      "C:\\Program Files\\App\\a.exe",
      "\\\\srv\\conta",
      "%ProgramData%\\Observer",
      "/opt/observer/agent",
      "~/x",
    ])
      expect(esRuta(r), r).toBe(true);
  });
});

describe("lote BC · detalle de custodia", () => {
  it("clave de identificador con sufijo _number/_no va en Mono", () => {
    expect(valorDetalleEnMono("tracking_number", "1Z999AA10123456784")).toBe(true);
    expect(valorDetalleEnMono("serial_no", "5CG1234XYZ")).toBe(true);
  });
  it("texto libre va en Archivo aunque sea solo dígitos o empiece con una marca", () => {
    expect(valorDetalleEnMono("nota", "4521")).toBe(false);
    expect(valorDetalleEnMono("reason", "2026-12-20T10:00 retirado por bodega")).toBe(false);
  });
  it("la marca ISO sola sigue en Mono; con texto detrás ya no", () => {
    expect(valorDetalleEnMono("at", "2026-12-30T14:05:00Z")).toBe(true);
    expect(valorDetalleEnMono("at", "2026-12-30T14:05:00.123+00:00")).toBe(true);
    expect(valorDetalleEnMono("x", "2026-12-20T10:00 retirado")).toBe(false);
  });
});

describe("lote BC · certificado y wipe", () => {
  it("la destrucción física nunca toma el modelo por hostname", () => {
    const s = fuente("components/agents/EraseCertificateDetailDialog.vue");
    expect(s).toMatch(/d\.schema === "observer-erase-cert\/1" &&\s*c\.kind !== "physical_destruction" &&\s*!eq\.make &&\s*!eq\.hostname;/);
  });
  it("la celda Bytes va en Mono solo con un tamaño", () => {
    const s = fuente("components/agents/WipeOrderDialog.vue");
    expect(s).toContain(':class="{ mono: esTamano(r.bytes) }"');
    const m = /function esTamano\(b\) \{\s*return (.*);\s*\}/.exec(s);
    const esTamano = new Function("b", "return " + m[1]);
    expect(esTamano("1048576")).toBe(true);
    expect(esTamano("1.048.576")).toBe(true);
    expect(esTamano("12 MB")).toBe(true);
    expect(esTamano("N/A")).toBe(false);
    expect(esTamano("error: acceso denegado")).toBe(false);
    expect(esTamano("—")).toBe(false);
  });
});
