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
