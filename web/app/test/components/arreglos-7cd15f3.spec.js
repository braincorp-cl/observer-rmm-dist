// 050 · arreglos de la tanda wf_9eedcc25-00b sobre 7cd15f3 (2026-12-18).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");
const json = (rel) => JSON.parse(fuente(rel));

describe("V2-G15: el iframe que es el primer enfocable lleva anillo al entrar desde la barra", () => {
  const a = fuente("boot/anillo-foco.js");
  it("el blur de la ventana con el iframe activo juzga la entrada en el acto", () => {
    expect(a).toMatch(
      /window\.addEventListener\("blur", \(\) => \{\s*const el = document\.activeElement;\s*if \(!esMarco\(el\)\) return;[\s\S]*?marcoPrevio = el;\s*if \(entroConPuntero\(el, escucharMarco\(el\)\)\) return;\s*teclado = true;/,
    );
  });
  it("ya no marca el marco como juzgado sin pintarlo", () => {
    expect(a).not.toMatch(/if \(esMarco\(el\)\) marcoPrevio = el;\s*if \(!marcoPorTeclado\(el\)\) return;/);
  });
});

describe("V2-G05: lo configurado va neutro (enmienda 2026-12-17 b)", () => {
  it("MeshCentral: token y sincronización sin positive ni warning", () => {
    const s = fuente("components/modals/coresettings/EditCoreSettings.vue");
    expect(s).not.toMatch(/settings\.mesh_token_set \? 'positive' : 'warning'/);
    expect(s).not.toMatch(/settings\.sync_mesh_with_ormm \? 'positive' : 'warning'/);
  });
  it("el chip de cifrado del caso de pérdida va neutro", () => {
    const s = fuente("components/agents/LostCaseTimelineDialog.vue");
    expect(s).not.toMatch(/encrypted \? 'positive' : 'warning'/);
    expect(s).toMatch(/class="text-caption obs-chip-neutral"/);
  });
  it("el chip de equipos monitoreados y su aviso no dependen del interruptor para el color", () => {
    const s = fuente("components/modals/coresettings/ActivityScopeTable.vue");
    expect(s).not.toMatch(/globalEnabled \? 'positive'/);
    expect(s).not.toMatch(/v-if="!globalEnabled" class="text-caption text-warning"/);
  });
});

describe("V2-G01: valores dentro de textos", () => {
  it("clase 13: el «yes» del rótulo va en su propio span Mono", () => {
    for (const f of ["components/agents/ConfirmYesDialog.vue", "components/agents/ConfirmWipeOrderDialog.vue"]) {
      const s = fuente(f);
      expect(s).not.toMatch(/:label="\$t\('confirmDialog\.typeYes'\)"/);
      expect(s).toMatch(/<i18n-t keypath="confirmDialog\.typeYes" tag="span">[\s\S]*?<span class="mono">\{\{ yesWord \}\}<\/span>/);
    }
    expect(json("i18n/es.json").confirmDialog.typeYes).toBe("Escribe {yes} para confirmar");
    expect(json("i18n/en.json").confirmDialog.typeYes).toBe("Type {yes} to confirm");
  });
  it("clase 8: «Desde:» del tooltip de mantenimiento lleva la marca en Mono", () => {
    expect(fuente("components/AgentTable.vue")).toMatch(
      /<i18n-t keypath="agentTable\.maintenanceSince" tag="span">[\s\S]*?:class="\{ mono: !!props\.row\.maintenance_mode_since \}"/,
    );
    for (const [f, o] of [["components/agents/SummaryTab.vue", "summary"], ["components/agents/workspace/AgentHeader.vue", "agent"]]) {
      expect(fuente(f)).toMatch(
        new RegExp(`<i18n-t keypath="agentTable\\.maintenanceSince" tag="span">[\\s\\S]*?<span v-if="${o}\\.maintenance_mode_since" class="mono">`),
      );
    }
  });
  it("clase 16: el valor de una clave de texto libre del detalle de custodia va en Archivo", () => {
    const s = fuente("components/agents/AssetCustodyTimeline.vue");
    expect(s).toMatch(/const TEXTO_LIBRE = \/\^\(reason\|motivo\|note/);
    expect(s).toMatch(/<span :class="\{ mono: !par\.libre \}">/);
  });
});

describe("V2-G06: Registro remoto a 1024", () => {
  const s = fuente("components/agents/remotebg/RegistryManager.vue");
  it("el divisor ocupa el alto que queda, sin calc(100vh - 80px)", () => {
    expect(s).not.toMatch(/:style="\{ height: 'calc\(100vh - 80px\)' \}"/);
    expect(s).toMatch(/<q-splitter v-model="splitter" class="col" style="min-height: 0">/);
  });
  it("la columna Datos baja su mínimo a 240 px", () => {
    expect(s).toMatch(/"min-width: 240px; max-width: 300px; white-space: normal; overflow-wrap: break-word;"/);
  });
});
