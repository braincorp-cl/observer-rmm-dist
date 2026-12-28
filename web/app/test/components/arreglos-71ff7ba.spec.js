// 050: violaciones de la tanda wf_f8e61594-a7f sobre 71ff7ba (V2-G05 y V2-G08).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");
// Las aserciones sobre load_curated_reports.py salieron de release/v2 junto con el backend
// (G10, commit 15e8782): ese cambio viaja en el parche para main, con sus pruebas.

describe("V2-G05: la fila resaltada de la flota es el agente activo y lo declara", () => {
  it("la fila del agente activo lleva aria-current", () => {
    expect(lee("components/AgentTable.vue")).toContain(
      ":aria-current=\"props.row.agent_id === selectedRow ? 'true' : undefined\"",
    );
  });
});
