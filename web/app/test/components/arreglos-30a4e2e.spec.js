// 050: violaciones de la tanda wf_e5c0f4b6-f20 sobre 30a4e2e (V2-G05, V2-G06, V2-G08 y V2-S05).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import es from "@/i18n/es.json";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");

describe("V2-G05: la marca de un script integrado va en gris también en el desplegable", () => {
  it("el img de ObserverDropdown lleva .obs-brand-mark", () => {
    expect(lee("components/ui/ObserverDropdown.vue")).toMatch(/<img\s+v-if="scope\.opt\.img_right"\s+class="obs-brand-mark"/);
  });
});

describe("V2-G06: el pie de «Nuevo fragmento» queda dentro de la ventana", () => {
  const f = lee("components/scripts/ScriptSnippetFormModal.vue");
  it("la tarjeta es una columna y el editor toma el alto que sobra", () => {
    expect(f).toContain('<q-card class="q-dialog-plugin column no-wrap">');
    expect(f).toContain('<div ref="snippetEditor" class="col" style="min-height: 0"></div>');
    expect(f).not.toMatch(/screen\.height\s*-\s*editorOffset/);
    expect(f).toMatch(/automaticLayout: true/);
  });
});

describe("V2-G08: el tooltip del gráfico declara el resumen guardado en ping y winsvc", () => {
  const f = lee("components/graphs/CheckGraph.vue");
  it("ping y la rama genérica con resumen anteponen el rótulo de primeros N caracteres", () => {
    const i = f.indexOf('} else if (this.check.check_type === "ping") {');
    const ping = f.slice(i, f.indexOf("} else {", i));
    expect(ping).toMatch(/rotuloDeSalida\(this\.\$t\("checkGraph\.colResult"\)\)/);
    expect(f).toMatch(/if \(this\.guardaResumen\)\s+formatted \+= this\.rotuloDeSalida/);
  });
});

describe("V2-S05: las confirmaciones del Registro conservan el texto de v1 en tuteo", () => {
  it("clave y valor: «¿Estás seguro de que deseas eliminar permanentemente…»", () => {
    const r = JSON.stringify(es);
    expect(r).toContain("¿Estás seguro de que deseas eliminar permanentemente esta clave y todas sus subclaves?");
    expect(r).toContain("inestabilidad del sistema. ¿Estás seguro de que deseas eliminar permanentemente este valor?");
    expect(r).not.toMatch(/¿Seguro que quieres eliminar permanentemente/);
  });
});
