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

describe("V2-G15 (tanda d3): el puntero que entra a un marco de otro origen apaga el anillo puesto por TAB", () => {
  const f = lee("boot/anillo-foco.js");
  it("oyente de pointerover sobre el iframe objetivo, solo si no se puede escuchar su documento", () => {
    const i = f.indexOf('"pointerover"');
    expect(i).toBeGreaterThan(0);
    const cuerpo = f.slice(i, i + 400);
    expect(cuerpo).toContain("if (!esMarco(el) || el !== objetivo) return;");
    expect(cuerpo).toContain("if (escucharMarco(el)) return;");
    expect(cuerpo).toContain("teclado = false;");
    expect(cuerpo).toContain("ocultar();");
  });
});
