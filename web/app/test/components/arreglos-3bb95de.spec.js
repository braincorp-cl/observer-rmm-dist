// 050: hallazgo de las sondas d2 sobre 3bb95de (V2-G09): las tablas de Auditoría y
// Depuración mostraban en inglés la acción, el objeto y el tipo de registro.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import es from "@/i18n/es.json";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");

describe("V2-G09: la celda usa la misma etiqueta traducida que el filtro", () => {
  it("AuditManager: acción y objeto pasan por etiquetaDe", () => {
    const f = lee("components/logs/AuditManager.vue");
    expect(f).toContain("format: (val) => etiquetaDe(todasLasAcciones.value, val),");
    expect(f).toContain("format: (val) => etiquetaDe(objectOptions.value, val),");
    expect(f).not.toContain("format: (val) => formatTableColumnText(val),");
  });
  it("DebugLog: el tipo de registro sale de logTypeOptions", () => {
    const f = lee("components/logs/DebugLog.vue");
    expect(f).toContain("logTypeOptions.value.find((x) => x.value === val)");
    expect(f).not.toContain("format: (val) => formatTableColumnText(val),");
  });
  it("las etiquetas en español existen y no son el valor crudo", () => {
    expect(es.auditManager.actRemoteSession).toBe("Sesión remota");
    expect(es.auditManager.objAgent).toBe("Agente");
    expect(es.debugLog.typeAgentUpdate).not.toBe("Agent Update");
  });
});

describe("V2-G15 (tanda d2): el anillo vuelve al iframe del reporte tras un TAB pulsado dentro", () => {
  const f = lee("boot/anillo-foco.js");
  it("el foco en el body olvida el marco juzgado", () => {
    expect(f).toMatch(/if \(!act \|\| act === document\.body\) \{\s*(\/\/[^\n]*\n\s*)*marcoPrevio = null;\s*return ocultar\(\);/);
  });
  it("el documento del reporte también avisa el TAB y se vigila cuadro a cuadro", () => {
    const i = f.indexOf("function escucharMarco");
    const cuerpo = f.slice(i, f.indexOf("function entroConPuntero"));
    expect(cuerpo).toContain('"keydown"');
    expect(cuerpo).toContain("ultimoTab = performance.now();");
    expect(cuerpo).toContain("mirarCuadroACuadro();");
    expect(f).toMatch(/if \(ev\.key === "Tab"\) \{\s*ultimoTab = performance\.now\(\);\s*mirarCuadroACuadro\(\);/);
  });
});

describe("V2-G15 (tanda d4): escudo sobre los marcos que la página no puede observar", () => {
  const f = lee("boot/anillo-foco.js");
  it("ya no apaga el anillo cuando el puntero solo entra al marco", () => {
    expect(f).not.toContain('"pointerover"');
  });
  it("marco inobservable: otro origen, documento no HTML (PDF) o con embed/object", () => {
    expect(f).toContain("function marcoInobservable(m)");
    expect(f).toContain('doc.querySelector("embed, object")');
    expect(f).toMatch(/contentType && !\/html\|xml\/i\.test/);
  });
  it("(d5) el clic en el escudo saca el foco del marco y el escudo vive justo antes del iframe", () => {
    expect(f).not.toContain('escudo.addEventListener("mousedown"');
    expect(f).not.toContain('"wheel"');
    expect(f).toContain("marco.parentNode.insertBefore(e, marco);");
    expect(f).toContain('escudo.addEventListener("contextmenu", (ev) => ev.preventDefault());');
  });
  it("(d7) la barra de carga queda debajo de la capa del anillo (9400)", () => {
    const css = lee("css/app.sass");
    expect(css).toMatch(/body \.q-loading-bar\n  z-index: 9399\n/);
    expect(f).toContain('const Z_NORMAL = "9400";');
  });
  it("(d6) el clic con el ratón en el visor de PDF (documento no HTML) lo decide el :hover del marco", () => {
    expect(f).toMatch(/if \(doc\.contentType && !\/html\|xml\/i\.test\(doc\.contentType\)\) \{\s*return marco\.matches\(":hover"\);/);
    expect(f).toContain('return !!doc.querySelector("embed:hover, object:hover, iframe:hover");');
  });
  it("(d5) el escudo no se quita durante la pulsación: se quita tras el mousedown", () => {
    expect(f).toMatch(/if \(!escudo \|\| ev\.target !== escudo\) return;\s*escudoPulsado = true;\s*setTimeout\(/);
    expect(f).toContain("if (!escudo || escudoPulsado) return;");
  });
  it("todo apagado de la capa quita también el escudo, y pintar lo pone solo sobre un marco", () => {
    expect(f).not.toContain('if (capa) capa.style.display = "none";\n  }');
    expect(f.match(/apagarCapa\(\);/g).length).toBeGreaterThanOrEqual(4);
    expect(f).toContain("if (esMarco(objetivo)) ponerEscudo(objetivo);\n  else quitarEscudo();");
  });
});
