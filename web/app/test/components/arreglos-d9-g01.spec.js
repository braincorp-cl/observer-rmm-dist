// 050 (tanda d9 `wf_e65cc3ec-d2c` sobre 05488a2, V2-G01): dos regresiones del lote BB.
// 1. CheckGraph «Ver datos»: «Events Found:N» del registro de eventos quedaba
//    entero en Archivo. Es un par «rótulo: valor» con un conteo (enmiendas
//    2026-12-18 b y 2026-12-19 c): rótulo en Archivo y número en Mono.
// 2. Certificado de esquema 1 del INGRESO (fabricante HP, modelo ProOne 400):
//    se tomaba el modelo por hostname, «Modelo: —» y el modelo (clase 7) en
//    Archivo bajo «Nombre de red del equipo».
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import CheckGraph from "@/components/graphs/CheckGraph.vue";

const AQUI = dirname(fileURLToPath(import.meta.url));
const fuente = (r) => readFileSync(resolve(AQUI, "../../src", r), "utf8");
const conteo = (tipo, v) =>
  CheckGraph.methods.conteoDeEventos.call({ check: { check_type: tipo } }, v);

describe("V2-G01 d9: «Events Found:N» en CheckGraph", () => {
  it("separa rótulo y conteo en el chequeo de eventos", () => {
    expect(conteo("eventlog", "Events Found:12")).toEqual({ rotulo: "Events Found:", n: "12" });
    expect(conteo("eventlog", "Events Found: 0")).toEqual({ rotulo: "Events Found: ", n: "0" });
  });
  it("otro texto u otro tipo de chequeo no se parte", () => {
    expect(conteo("eventlog", "Sin eventos")).toBeNull();
    expect(conteo("winsvc", "Events Found:3")).toBeNull();
    expect(conteo("eventlog", null)).toBeNull();
  });
  it("el número va en un span Mono dentro de la celda, el rótulo fuera", () => {
    const s = fuente("components/graphs/CheckGraph.vue");
    expect(s).toMatch(/#body-cell-resultado="props"[\s\S]*?conteoDeEventos\(props\.value\)\.rotulo[\s\S]*?<span class="mono">\{\{\s*conteoDeEventos\(props\.value\)\.n/);
    expect(s).toContain('classes: this.check.check_type === "ping" ? "mono" : "",');
  });
});

describe("V2-G01 d9: modelo del certificado de esquema 1", () => {
  // Misma regla que el componente, sobre los dos documentos reales del esquema 1.
  const regla = (eq, kind = "remote_destruction") => {
    const modeloEsHostname = kind !== "physical_destruction" && !eq.make && !eq.hostname;
    return {
      modelo: modeloEsHostname ? "—" : eq.model || eq.make_model || "—",
      hostname: eq.hostname || (modeloEsHostname ? eq.model : "") || "—",
    };
  };
  it("ingreso con fabricante: el modelo queda bajo «Modelo»", () => {
    expect(regla({ make: "HP", model: "ProOne 400", serial: "S9-VIEJA" })).toEqual({ modelo: "ProOne 400", hostname: "—" });
  });
  it("orden de wipe sin fabricante: el model guardaba el hostname", () => {
    expect(regla({ model: "DESKTOP-8I6R7NF" })).toEqual({ modelo: "—", hostname: "DESKTOP-8I6R7NF" });
  });
  it("una destrucción física con solo el modelo no lo toma por hostname (lote BC)", () => {
    expect(regla({ model: "ProOne 400" }, "physical_destruction")).toEqual({ modelo: "ProOne 400", hostname: "—" });
  });
  it("el componente usa esa misma condición", () => {
    const s = fuente("components/agents/EraseCertificateDetailDialog.vue");
    expect(s).toMatch(/d\.schema === "observer-erase-cert\/1" &&\s*c\.kind !== "physical_destruction" &&\s*!eq\.make &&\s*!eq\.hostname;/);
  });
});
