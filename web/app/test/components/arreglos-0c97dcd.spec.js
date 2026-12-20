// 050 · arreglos de la tanda wf_0ab8bc58-4ca sobre 0c97dcd (2026-12-19).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");
const json = (rel) => JSON.parse(fuente(rel));

describe("V2-G01", () => {
  it("clase 15: el teléfono que se teclea en «Agregar número» va en Mono", () => {
    for (const f of [
      "components/modals/coresettings/EditCoreSettings.vue",
      "components/modals/alerts/AlertTemplateForm.vue",
    ]) {
      expect(fuente(f)).toMatch(/addNumberMessage"\),\s*prompt: \{\s*model: "",[\s\S]{0,120}?inputClass: "mono",/);
    }
  });
  it("el ejemplo E.164 va entero en una sola fuente", () => {
    for (const f of ["i18n/es.json", "i18n/en.json"]) {
      for (const k of ["editCoreSettings", "alertTemplate"]) {
        expect(json(f)[k].addNumberMessage).toContain("<b class='mono'>+12131231234</b>");
      }
    }
  });
  it("clase 16: el error crudo de la consulta va en Mono en las tablas y en el detalle", () => {
    for (const f of ["views/StorageMediaView.vue", "views/DiskEncryptionView.vue"]) {
      expect(fuente(f)).toMatch(/class="text-caption obs-text-muted obs-pliega mono"\s*>\s*\{\{ props\.row\.query_error \}\}/);
    }
    expect(fuente("components/agents/StorageMediaDetail.vue")).toMatch(/class="[^"]*\bmono\b[^"]*">\{\{ queryError \}\}/);
    expect(fuente("components/agents/DiskEncryptionDetail.vue")).toMatch(/<i18n-t keypath="diskEncryption\.queryError"[\s\S]*?class="[^"]*\bmono\b[^"]*">\{\{ queryError \}\}/);
  });
});

describe("V2-G05: el aviso del interruptor global va neutro", () => {
  it("ActivityMonitoringDialog no usa el modificador ámbar", () => {
    expect(fuente("components/agents/ActivityMonitoringDialog.vue")).not.toMatch(/obs-notice--warning/);
  });
});

describe("V2-G06: un dato largo pliega en vez de desplazar la página o tapar un control", () => {
  it("Ajustes: destinatario de correo, sitio y usuario de MeshCentral", () => {
    const s = fuente("components/modals/coresettings/EditCoreSettings.vue");
    expect(s).toMatch(/<q-item-label class="obs-pliega">\{\{\s*email\s*\}\}/);
    expect(s).toMatch(/class="col-6 mono obs-pliega">\{\{ settings\.mesh_site \}\}/);
    expect(s).toMatch(/class="col-6 obs-pliega">\{\{ settings\.mesh_username \}\}/);
  });
  it("confirmaciones con el nombre del equipo", () => {
    expect(fuente("components/agents/ConfirmYesDialog.vue")).toMatch(/class="text-h5 obs-pliega">\{\{ hostname \}\}/);
    const s = fuente("components/agents/ConfirmWipeOrderDialog.vue");
    expect(s).toMatch(/<td class="obs-pliega">\{\{ order\.agent_hostname \|\| dash \}\}/);
    expect(s).toMatch(/class="text-h6 obs-pliega">\{\{ order\.agent_hostname \|\| dash \}\}/);
  });
});

describe("V2-G08: el chip de un select pliega entre palabras", () => {
  it("el texto del chip no queda en una sola línea recortada", () => {
    expect(fuente("css/app.sass")).toMatch(
      /\.q-select \.q-field__native > \.q-chip\n[\s\S]*?\.q-chip__content > span\.ellipsis\n\s+white-space: normal/,
    );
  });
});

describe("V2-S05 (enmienda 2026-12-18, punto 4): aviso del paso en la tarea automatizada", () => {
  const s = fuente("components/tasks/AutomatedTaskForm.vue");
  it("el paso que no valida muestra un banner con color de estado", () => {
    expect(s).toMatch(/<template v-if="pasoIncompleto" #message>[\s\S]*?name="warning" color="negative"[\s\S]*?automatedTask\.stepIncomplete/);
    expect(s).toMatch(/pasoIncompleto\.value = !result;/);
  });
  it("el rótulo existe en los dos idiomas", () => {
    for (const f of ["i18n/es.json", "i18n/en.json"]) expect(json(f).automatedTask.stepIncomplete).toBeTruthy();
  });
});

// Lotes AS, AT y AU sobre 3352c85 (2026-12-19).
describe("V2-G01 (lote AS)", () => {
  it("clase 15: puerto VNC y destinatario SMS en Mono", () => {
    expect(fuente("composables/useAgentActions.js")).toMatch(/model: "5900",[\s\S]{0,140}?inputClass: "mono",/);
    for (const f of [
      "components/modals/alerts/AlertTemplateForm.vue",
      "components/modals/coresettings/EditCoreSettings.vue",
    ]) {
      expect(fuente(f)).toMatch(/<q-item-label class="mono obs-pliega">\{\{\s*num\s*\}\}/);
    }
  });
  it("un filtro de la vista va en Archivo", () => {
    const e = fuente("components/agents/remotebg/EventLogManager.vue");
    expect(e).not.toMatch(/class="obs-mono-values"\s*v-model="days"/);
    expect(fuente("views/EraseCertificatesView.vue")).toMatch(/class="obs-page__field obs-ui-text"\s*type="number"\s*v-model\.number="recFilters\.stalled_days"/);
    expect(fuente("css/app.sass")).toMatch(/\.q-field\.obs-ui-text input\[type="number"\]\n\s+font-family: \$typography-font-family/);
  });
  it("«Último día» elegido va en Archivo en la programación", () => {
    expect(fuente("core/settings/components/ScheduleForm.vue")).toMatch(
      /days of month select input[\s\S]*?v-slot:selected-item="\{ opt \}"[\s\S]*?class="obs-sel-item"/,
    );
  });
  it("la clave de data source y el error crudo de un reporte van en Mono", () => {
    expect(fuente("ee/reporting/components/DataQuerySelect.vue")).toMatch(/'obs-mono-values obs-opciones-valor': !!dataSources/);
    expect(fuente("ee/reporting/components/ReportHistoryTable.vue")).toMatch(/message: msg,[\s\S]{0,160}?class: "obs-dialog-salida"/);
    expect(fuente("css/app.sass")).toMatch(/\.obs-dialog-salida \.q-dialog__message\n\s+font-family: \$obs-font-mono/);
  });
});

describe("V2-G06 y V2-G08 (lote AT)", () => {
  it("un token que no cabe se parte en toda la consola", () => {
    const bloque = fuente("css/app.sass").split("\nbody\n")[1].split(/\n\S/)[0];
    expect(bloque).toContain("\n  overflow-wrap: break-word");
  });
  it("los ítems flex con texto largo pliegan", () => {
    expect(fuente("components/agents/remotebg/ServiceDetail.vue")).toMatch(/<div class="obs-pliega">\{\{ service\.description \}\}<\/div>/);
    expect(fuente("components/modals/alerts/AlertsOverview.vue")).toMatch(/<span class="obs-pliega">\{\{\s*scope\.opt\.label/);
  });
  it("el rótulo de una dependencia del reporte se puede leer entero", () => {
    // Desde la tanda sobre 3fc50c0 va como texto encima del control (arreglos-3fc50c0.spec.js).
    expect(fuente("ee/reporting/components/ReportDependencyPrompt.vue")).toMatch(/class="obs-cf__rotulo"\s*>\s*\{\{ controlLabel\(label\) \}\}/);
  });
});

describe("V2-G05 (lote AU): una política configurada no lleva color de estado", () => {
  it("«Aprobar» de las actualizaciones y las políticas predeterminadas", () => {
    expect(fuente("components/agents/WinUpdateTab.vue")).not.toMatch(/name="fas fa-check"\s*color="info"/);
    expect(fuente("components/automation/modals/RelationsView.vue")).not.toMatch(/error_outline" color="info"/);
  });
});

describe("V2-G06 (sonda t11b sobre bfdf29b): un q-scroll-area no crece a lo ancho", () => {
  it("el contenido queda acotado al ancho visible", () => {
    const regla = fuente("css/app.sass").split("\n.q-scrollarea__content\n")[1];
    expect(regla?.split(/\n\S/)[0]).toMatch(/max-width: 100%/);
  });
});
