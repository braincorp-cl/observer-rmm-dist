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
    // d8 (fc50d47): la regla pasó de «Mono salvo texto libre» a «Mono solo
    // para la lista cerrada»; un texto libre sigue en Archivo.
    const s = fuente("components/agents/AssetCustodyTimeline.vue");
    expect(s).toContain("export function valorDetalleEnMono(clave, valor)");
    expect(s).toMatch(/<span :class="\{ mono: par\.mono \}">/);
  });
});

describe("V2-G06: Registro remoto a 1024", () => {
  const s = fuente("components/agents/remotebg/RegistryManager.vue");
  it("el divisor ocupa el alto que queda, sin calc(100vh - 80px)", () => {
    expect(s).not.toMatch(/:style="\{ height: 'calc\(100vh - 80px\)' \}"/);
    expect(s).toMatch(/<q-splitter v-model="splitter" class="col" style="min-height: 0">/);
  });
  it("la columna Datos baja su mínimo a 240 px", () => {
    expect(s).toMatch(/"min-width: 240px; max-width: 300px; white-space: normal; overflow-wrap: anywhere;"/);
  });
});

// Lotes AP y AQ sobre 7cd15f3 (2026-12-18).
describe("V2-G05 (lote AP): el color no sigue a lo configurado", () => {
  it("el chip de monitoreo del equipo va neutro", () => {
    const s = fuente("components/agents/ActividadTab.vue");
    expect(s).not.toMatch(/:color="estado\.active \? 'positive' : 'grey-7'"/);
    expect(s).toMatch(/color="grey"\s*class="obs-chip-neutral"\s*:icon="estado\.active/);
  });
  it("encender o apagar una alerta da el mismo aviso de éxito", () => {
    expect(fuente("components/AgentTable.vue")).toMatch(/const alertColor = this\.dash_positive_color;/);
    expect(fuente("components/automation/PolicyChecksTab.vue")).toMatch(/const color = this\.dash_positive_color;/);
  });
});

describe("V2-G01 (lote AQ): valores en filas clave-valor", () => {
  it("clase 8: «Vence:» lleva la marca en Mono", () => {
    const s = fuente("components/agents/RecoveryWindowDialog.vue");
    expect(s).toMatch(/<i18n-t keypath="erase\.recovery\.deadline"[\s\S]*?<span class="mono">\{\{ formatDate\(order\.recovery_deadline\) \}\}<\/span>/);
    expect(s).not.toMatch(/\$t\("erase\.recovery\.deadline", \{ when/);
  });
  it("clase 15: hora, día y reintentos de la política de parches en Mono", () => {
    const s = fuente("components/modals/agents/EditAgent.vue");
    expect(s.match(/<span class="mono">\{\{\s*agent\.effective_patch_policy\.run_time_hour\s*\}\}<\/span>/g)).toHaveLength(2);
    expect(s).toMatch(/<span class="mono">\{\{\s*agent\.effective_patch_policy\.run_time_day\s*\}\}<\/span>/);
    expect(s).toMatch(/class="mono"\s*>\{\{\s*agent\.effective_patch_policy\s*\.reprocess_failed_times\s*\}\}<\/span/);
  });
  it("«código de país» y «número de teléfono» son texto de interfaz", () => {
    for (const f of ["i18n/es.json", "i18n/en.json"]) {
      expect(fuente(f)).not.toMatch(/<span class='mono'>(código de país|número de teléfono|country code|phone number)<\/span>/);
    }
  });
});

describe("V2-G05 (decisión del usuario 2026-12-18): mantenimiento y política activa van neutros", () => {
  it("el ícono de mantenimiento de la flota y la insignia del Resumen no van en verde", () => {
    const t = fuente("components/AgentTable.vue");
    expect(t).toMatch(/name="construction"\s*size="1\.2em"\s*class="obs-icon-neutral"/);
    expect(t).not.toMatch(/name="construction"\s*size="1\.2em"\s*:color="dash_positive_color"/);
    const r = fuente("components/agents/SummaryTab.vue");
    expect(r).toMatch(/<q-badge\s*color="grey"\s*class="obs-chip-neutral"\s*v-dato-tip=/);
  });
  it("Activa/Inactiva de las políticas va neutra en la lista y en el detalle", () => {
    const s = fuente("components/automation/AutomationManager.vue");
    expect(s).not.toMatch(/active \? 'positive' : 'grey'/);
    expect(s.match(/<q-badge\s*color="grey"\s*class="obs-chip-neutral"/g).length).toBeGreaterThanOrEqual(2);
  });
});

describe("V2-G01 (enmienda 2026-12-18 b): el conteo de una fila clave-valor va en Mono", () => {
  it("menú de servidores y estaciones: «Total:» y «Sin conexión:»", () => {
    const s = fuente("layouts/MainLayout.vue");
    for (const v of ["serverCount", "serverOfflineCount", "workstationCount", "workstationOfflineCount"]) {
      expect(s).toMatch(new RegExp(`<span class="mono">\\{\\{ ${v} \\}\\}</span>`));
    }
    expect(s).not.toMatch(/\$t\("layout\.(total|offline)", \{ count/);
  });
  it("acciones pendientes, rutas resueltas, verificación por ruta y total de registros", () => {
    expect(fuente("components/AgentTable.vue")).toMatch(/<span class="mono">\{\{\s*props\.row\.pending_actions_count\s*\}\}<\/span>/);
    expect(fuente("components/agents/WipeOrderDialog.vue")).toMatch(/<span class="mono">\{\{ resolvedPaths\.length \}\}<\/span>/);
    expect(fuente("components/agents/EraseCertificateDetailDialog.vue")).toMatch(/<span class="mono">\{\{ pathRows\.length \}\}<\/span>/);
    expect(fuente("components/agents/remotebg/EventLogManager.vue")).toMatch(/<span class="mono">\{\{ events\.length \}\}<\/span>/);
  });
});

// Sondas 267c636: el rótulo de ConfirmYes y de la orden de borrado había desaparecido.
describe("Quasar: un campo con la ranura #label lleva label-slot", () => {
  it("todo q-input, q-select o q-field con <template #label> declara label-slot", () => {
    const { readdirSync, statSync } = require("fs");
    const vues = [];
    const recorre = (d) => {
      for (const n of readdirSync(d)) {
        const p = resolve(d, n);
        if (statSync(p).isDirectory()) recorre(p);
        else if (p.endsWith(".vue")) vues.push(p);
      }
    };
    recorre(SRC);
    const faltan = [];
    for (const p of vues) {
      const s = readFileSync(p, "utf8");
      // Etiqueta de apertura (los `=>` y `>=` de :rules no la cierran); se saltan las autocerradas.
      const re = /<q-(input|select|field)\b((?:=>|>=|[^>])*)>/g;
      let m;
      while ((m = re.exec(s))) {
        if (m[2].trimEnd().endsWith("/")) continue;
        const fin = s.indexOf(`</q-${m[1]}>`, re.lastIndex);
        const cuerpo = s.slice(re.lastIndex, fin < 0 ? undefined : fin);
        if (/<template (#label|v-slot:label)>/.test(cuerpo) && !/\blabel-slot\b/.test(m[2])) faltan.push(p.slice(SRC.length));
      }
    }
    expect(faltan).toEqual([]);
  });
});
