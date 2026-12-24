// 050: violaciones de la tanda wf_f8e61594-a7f sobre 71ff7ba (V2-G05 y V2-G08).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");
const CUR = readFileSync(
  resolve(SRC, "../../../api/observerrmm/ee/reporting/management/commands/load_curated_reports.py"),
  "utf8",
);

describe("V2-G05: la fila resaltada de la flota es el agente activo y lo declara", () => {
  it("la fila del agente activo lleva aria-current", () => {
    expect(lee("components/AgentTable.vue")).toContain(
      ":aria-current=\"props.row.agent_id === selectedRow ? 'true' : undefined\"",
    );
  });
});

describe("V2-G08: Panorama de Parches no arma una porción por cada severidad nula", () => {
  it("la torta va sobre la fuente con severidad declarada", () => {
    expect(CUR).toContain('"sev": _pie("data_sources.updates_sev", "severity", "Pendientes por severidad")');
    expect(CUR).toMatch(/"updates_sev": \{\s*"model": "winupdate",\s*"filter": \{"installed": False, "severity__gt": ""\}/);
  });
  it("los pendientes sin severidad se cuentan en una nota", () => {
    expect(CUR).toContain("{% set sin_sev = (up | length) - (data_sources.updates_sev | length) %}");
    expect(CUR).toContain("Sin severidad declarada: {{ sin_sev }} de {{ up | length }}");
  });
});

describe("V2-G08: los rótulos largos de los gráficos de las plantillas curadas entran enteros", () => {
  it("los histogramas con rótulo inclinado hacen crecer el margen", () => {
    expect(CUR).toContain('layout["xaxis"] = {"tickangle": tickangle, "automargin": True}');
  });
  it("«Por sistema operativo» va en barras horizontales a doble ancho", () => {
    expect(CUR).toMatch(/"so": _barras_h\(\s*"data_sources\.agents", "operating_system", "Por sistema operativo"\s*\)/);
    expect(CUR).toMatch(/def _barras_h\(df, y, title\):[\s\S]*?"width": 880,[\s\S]*?"yaxis": \{"automargin": True\}/);
  });
});
