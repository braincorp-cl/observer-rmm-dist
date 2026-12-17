// 050 · arreglos de los lotes AM, AN y AO sobre 6fd658b (2026-12-17).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");

describe("V2-G05: un atributo configurado no lleva color de estado (decisión 2026-12-17)", () => {
  it("la política y el estado «Ignorar» de Parches van neutros", () => {
    const s = fuente("components/agents/WinUpdateTab.vue");
    const fa = [...s.matchAll(/name="fas fa-ban"\s*\n\s*([^\n]+)/g)].map((m) => m[1].trim());
    expect(fa).toHaveLength(2);
    expect(fa.every((x) => x === 'class="obs-icon-neutral"')).toBe(true);
  });

  it("simulacro o real va en insignia neutra en Órdenes y en su confirmación", () => {
    for (const f of ["views/WipeOrdersView.vue", "components/agents/ConfirmWipeOrderDialog.vue"]) {
      const s = fuente(f);
      expect(s).not.toMatch(/dry_run \? 'grey' : 'negative'/);
      expect(s).toMatch(/<q-badge[^>]*color="grey"[^>]*class="obs-chip-neutral"/s);
    }
  });

  it("«A destrucción física» va en insignia neutra", () => {
    const s = fuente("views/EraseCertificatesView.vue");
    const m = s.match(/v-if="props\.row\.routes_to_physical_destruction"([^>]*)>/s);
    expect(m && m[1]).toMatch(/color="grey"/);
    expect(m[1]).toMatch(/obs-chip-neutral/);
  });
});

describe("V2-G06/V2-G08: el aviso de bloque no encontrado tiene vía por teclado", () => {
  it("el ícono de VariablesSelector es ancla v-dato-tip", () => {
    const s = fuente("ee/reporting/components/VariablesSelector.vue");
    expect(s).toMatch(/<q-icon\s+name="warning"[^>]*v-dato-tip="\$t\('reporting\.variablesSelector\.blockNotFound'\)"/s);
  });
});

describe("CheckGraph: el resultado del agente va escapado en el HTML del tooltip", () => {
  it("ninguna rama concatena results sin escapeHtml", () => {
    const s = fuente("components/graphs/CheckGraph.vue");
    expect(s).not.toMatch(/formatted \+= this\.results\[dataPointIndex\]\.results;/);
  });
});
