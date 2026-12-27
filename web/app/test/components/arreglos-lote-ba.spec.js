// 050 (V2-G09, lote BA sobre 11c7bae): valores de conjuntos cerrados de la API
// que se mostraban sin traducir (severidad, tipo, estado, acción…), los dudosos
// del mismo lote, las acciones de auditoría que faltaban, el filtro roto de
// DebugLog, dos títulos que no coincidían con su menú y el aviso «Unable to
// contact the agent» en inglés.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { createI18n } from "vue-i18n";
import messages from "@/i18n";
import es from "@/i18n/es.json";
import en from "@/i18n/en.json";
import * as etiquetas from "@/utils/etiquetas";
import { describirProgramacion } from "@/utils/programacionTarea";
import { protectorTypeLabel } from "@/utils/diskEncryption";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(AQUI, "../../src");
const API = resolve(AQUI, "../../../../api/observerrmm");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");
const leeApi = (p) => readFileSync(resolve(API, p), "utf8");

const valorDe = (obj, ruta) =>
  ruta.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

const i18nDe = (locale) =>
  createI18n({ legacy: false, locale, fallbackLocale: "en", messages }).global;
const tEs = i18nDe("es").t;
const tEn = i18nDe("en").t;

// Valores de un TextChoices de Django: `NOMBRE = "valor", "Etiqueta"`.
function choices(fuente, clase) {
  const i = fuente.indexOf(`class ${clase}(models.TextChoices):`);
  expect(i, clase).toBeGreaterThan(-1);
  const cuerpo = fuente.slice(i).split("\n").slice(1);
  const fin = cuerpo.findIndex((l) => /^\S/.test(l));
  return [...cuerpo.slice(0, fin).join("\n").matchAll(/^\s+\w+ = "([^"]+)",/gm)].map((m) => m[1]);
}
const CONSTANTES = leeApi("observerrmm/constants.py");

describe("utils/etiquetas: los mapas apuntan a claves que existen en es y en", () => {
  const mapas = Object.entries(etiquetas).filter(([n]) => n.startsWith("CLAVES_"));
  it.each(mapas)("%s", (nombre, mapa) => {
    for (const clave of Object.values(mapa)) {
      expect(typeof valorDe(es, clave), `${nombre} → ${clave} (es)`).toBe("string");
      expect(typeof valorDe(en, clave), `${nombre} → ${clave} (en)`).toBe("string");
      expect(valorDe(es, clave).trim()).not.toBe("");
    }
  });
});

describe("utils/etiquetas: etiquetaDe y su respaldo", () => {
  const { etiquetaDe, respaldoLegible, CLAVES_SEVERIDAD_ALERTA, CLAVES_INICIO_SERVICIO } = etiquetas;
  it("un valor conocido sale traducido; mayúsculas y minúsculas dan igual", () => {
    expect(etiquetaDe(tEs, CLAVES_SEVERIDAD_ALERTA, "warning")).toBe("Advertencia");
    expect(etiquetaDe(tEs, CLAVES_INICIO_SERVICIO, "Automatic")).toBe("Automático");
    expect(etiquetaDe(tEn, CLAVES_INICIO_SERVICIO, "Automatic")).toBe("Automatic");
  });
  it("un valor desconocido cae al crudo legible, nunca a vacío", () => {
    expect(etiquetaDe(tEs, CLAVES_SEVERIDAD_ALERTA, "brand_new_level")).toBe("Brand New Level");
    expect(respaldoLegible("a__b")).toBe("A B");
    expect(respaldoLegible("___")).toBe("___");
    expect(etiquetaDe(tEs, CLAVES_SEVERIDAD_ALERTA, "toString")).toBe("ToString");
  });
  it("un valor vacío queda vacío", () => {
    expect(etiquetaDe(tEs, CLAVES_SEVERIDAD_ALERTA, null)).toBe("");
    expect(etiquetaDe(tEs, CLAVES_SEVERIDAD_ALERTA, "")).toBe("");
  });
  it("tipos de evento, estado de servicio y plataforma («darwin» es macOS)", () => {
    expect(etiquetaDe(tEs, etiquetas.CLAVES_TIPO_EVENTO, "AUDIT_FAILURE")).toBe("Auditoría fallida");
    expect(etiquetaDe(tEs, etiquetas.CLAVES_TIPO_EVENTO, "Unknown")).toBe("Desconocido");
    expect(etiquetaDe(tEs, etiquetas.CLAVES_ESTADO_SERVICIO, "running")).toBe("En ejecución");
    expect(etiquetaDe(tEs, etiquetas.CLAVES_PLATAFORMA, "darwin")).toBe("macOS");
    expect(etiquetaDe(tEs, etiquetas.CLAVES_SEVERIDAD_PARCHE, "Critical")).toBe("Crítica");
  });
});

describe("los mapas cubren los choices del backend (constants.py)", () => {
  const cubre = (clase, mapa) => {
    const faltan = choices(CONSTANTES, clase).filter(
      (v) => !Object.keys(mapa).some((k) => k.toLowerCase() === v.toLowerCase()),
    );
    expect(faltan, clase).toEqual([]);
  };
  it("AlertSeverity, AlertType, AgentMonType, CustomFieldType, ScriptShell", () => {
    cubre("AlertSeverity", etiquetas.CLAVES_SEVERIDAD_ALERTA);
    cubre("AlertType", etiquetas.CLAVES_TIPO_ALERTA);
    cubre("AgentMonType", etiquetas.CLAVES_TIPO_MONITOREO);
    cubre("CustomFieldType", etiquetas.CLAVES_TIPO_CAMPO);
    cubre("ScriptShell", etiquetas.CLAVES_SHELL);
    cubre("AgentPlat", etiquetas.CLAVES_PLATAFORMA);
  });
  it("DebugLogLevel, EvtLogNames, EvtLogTypes", () => {
    cubre("DebugLogLevel", etiquetas.CLAVES_NIVEL_DEPURACION);
    cubre("EvtLogNames", etiquetas.CLAVES_REGISTRO_EVENTOS);
    cubre("EvtLogTypes", etiquetas.CLAVES_TIPO_EVENTO);
  });
});

describe("AuditManager: las opciones cubren AuditActionType entero", () => {
  const f = lee("components/logs/AuditManager.vue");
  it.each(choices(CONSTANTES, "AuditActionType"))("acción %s", (v) => {
    expect(f).toContain(`value: "${v}"`);
  });
  it("las 5 que faltaban, con su clave en es y en", () => {
    for (const k of ["actView", "actCheckRun", "actLostMode", "actAgentUninstall", "actDelegationDenied"]) {
      expect(f).toContain(`t("auditManager.${k}")`);
      expect(es.auditManager[k]).toBeTruthy();
      expect(en.auditManager[k]).toBeTruthy();
    }
    expect(es.auditManager.actView).toBe("Ver objeto");
  });
  it("el almacén de claves se filtra por `globalkvstore`, el valor que se escribe", () => {
    expect(f).toContain('{ value: "globalkvstore", label: t("auditManager.objKeyStore") }');
    expect(f).toMatch(/soloEtiqueta = computed\(\(\) => \[\s*\{ value: "keystore"/);
  });
});

describe("DebugLog: filtro de Windows Update y columna Nivel", () => {
  const f = lee("components/logs/DebugLog.vue");
  it("el filtro envía el valor que el backend guarda y compara (win_updates)", () => {
    expect(choices(CONSTANTES, "DebugLogType")).toContain("win_updates");
    expect(f).toContain('{ label: t("debugLog.typeWindowsUpdates"), value: "win_updates" }');
    expect(f).not.toContain('value: "windows_updates"');
    for (const v of choices(CONSTANTES, "DebugLogType")) expect(f).toContain(`value: "${v}"`);
  });
  it("el nivel pasa por las mismas claves que los radios", () => {
    expect(f).toContain("format: (val) => etiquetaDe(t, CLAVES_NIVEL_DEPURACION, val),");
    expect(etiquetas.etiquetaDe(tEs, etiquetas.CLAVES_NIVEL_DEPURACION, "warning")).toBe("Advertencia");
  });
});

describe("programación de una tarea armada en el idioma de la consola", () => {
  const base = { run_time_date: "2026-12-27T14:05:00Z", schedule: "frase del servidor" };
  it("diaria y cada N días, con la hora de pared del agente", () => {
    expect(describirProgramacion(tEs, { ...base, task_type: "daily", daily_interval: 1 }, "es")).toBe("Diaria a las 14:05");
    expect(describirProgramacion(tEs, { ...base, task_type: "daily", daily_interval: 2 }, "es")).toBe("Cada 2 días a las 14:05");
    expect(describirProgramacion(tEn, { ...base, task_type: "daily", daily_interval: 1 }, "en")).toMatch(/^Daily at 0?2:05\sPM$/);
  });
  it("semanal: días de la máscara, «todos los días» y el intervalo", () => {
    const lunMie = 0x2 | 0x8;
    expect(describirProgramacion(tEs, { ...base, task_type: "weekly", weekly_interval: 1, run_time_bit_weekdays: lunMie }, "es")).toBe("Lunes, Miércoles a las 14:05");
    expect(describirProgramacion(tEs, { ...base, task_type: "weekly", weekly_interval: 3, run_time_bit_weekdays: 127 }, "es")).toBe("Todos los días a las 14:05, cada 3 semanas");
  });
  it("mensual con el bit de «último día» (31, sin signo) y por semana", () => {
    // Con `+`: el `|` de JS es de 32 bits con signo y daría un negativo; la
    // API manda el número positivo (MONTH_DAYS["Last Day"] = 0x80000000).
    const dias = 0x1 + 0x80000000;
    expect(describirProgramacion(tEs, { ...base, task_type: "monthly", monthly_months_of_year: 0x1 | 0x40, monthly_days_of_month: dias }, "es")).toBe("Enero, Julio; días 1, Último día; a las 14:05");
    expect(describirProgramacion(tEs, { ...base, task_type: "monthly", monthly_months_of_year: 4095, monthly_days_of_month: 0x80000000 }, "es")).toBe("Todos los meses; días Último día; a las 14:05");
    expect(describirProgramacion(tEs, { ...base, task_type: "monthlydow", monthly_months_of_year: 4095, monthly_weeks_of_month: 0x10, run_time_bit_weekdays: 0x20 }, "es")).toBe("Todos los meses; Última semana; Viernes; a las 14:05");
  });
  it("una vez, manual, al fallar un chequeo e incorporación", () => {
    expect(describirProgramacion(tEs, { ...base, task_type: "runonce" }, "es")).toBe("Una vez: 27/12/2026, 14:05");
    expect(describirProgramacion(tEs, { ...base, task_type: "manual" }, "es")).toBe("Manual");
    expect(describirProgramacion(tEs, { ...base, task_type: "checkfailure" }, "es")).toBe("Al fallar una verificación");
    expect(describirProgramacion(tEs, { ...base, task_type: "onboarding" }, "es")).toMatch(/^Incorporación/);
  });
  it("lo que no se reconoce cae a la frase del servidor", () => {
    expect(describirProgramacion(tEs, { ...base, task_type: "scheduled" }, "es")).toBe("frase del servidor");
    expect(describirProgramacion(tEs, { schedule: "x", task_type: "daily" }, "es")).toBe("x");
    expect(describirProgramacion(tEs, { ...base, task_type: "daily" }, "no-válido!!")).toBe("frase del servidor");
    expect(describirProgramacion(tEs, null, "es")).toBe("");
  });
  it("AutomatedTasksTab la usa en la celda", () => {
    const f = lee("components/agents/AutomatedTasksTab.vue");
    expect(f).toContain('<div class="obs-prosa-tokens">{{ programacion(props.row) }}</div>');
    expect(f).toContain("describirProgramacion(t, row, locale.value)");
  });
});

describe("dependencias de una plantilla de reporte", () => {
  const { etiquetaDependencia } = etiquetas;
  it("las reconocidas se traducen; las opcionales lo dicen; las libres se capitalizan", () => {
    expect(etiquetaDependencia(tEs, "client")).toBe("Cliente");
    expect(etiquetaDependencia(tEs, "desde")).toBe("Desde");
    expect(etiquetaDependencia(tEn, "desde")).toBe("From");
    expect(etiquetaDependencia(tEs, "_equipo")).toBe(`Equipo (${es.reporting.dependencyPrompt.optional})`);
    expect(etiquetaDependencia(tEs, "centro_costo")).toBe("Centro_costo");
  });
  it("ReportDependencyPrompt y ReportsManager usan la misma función", () => {
    expect(lee("ee/reporting/components/ReportDependencyPrompt.vue")).toContain("return etiquetaDependencia(t, label);");
    expect(lee("ee/reporting/components/ReportsManager.vue")).toContain(".map((d) => etiquetaDependencia(t, d))");
  });
});

describe("BitLocker: tipos de protector", () => {
  it("cada código pasa por su etiqueta y uno desconocido dice su número", () => {
    expect(protectorTypeLabel(tEs, 3)).toBe("Contraseña numérica");
    expect(protectorTypeLabel(tEn, 1)).toBe("TPM");
    expect(protectorTypeLabel(tEs, 99)).toBe("Código 99");
    expect(lee("components/agents/DiskEncryptionDetail.vue")).toContain("types.map((c) => protectorTypeLabel(t, c)).join(\", \")");
  });
});

describe("superficies que pintaban el valor crudo", () => {
  it.each([
    ["components/modals/alerts/AlertsOverview.vue", "capitalize(props.row.severity)"],
    ["components/modals/alerts/AlertsOverview.vue", "this.capitalize(a, true)"],
    ["components/agents/remotebg/ServicesManager.vue", '<q-td key="status" :props="props">{{ props.row.status }}</q-td>'],
    ["components/agents/remotebg/EventLogManager.vue", "<template #type>{{ logType }}</template>"],
    ["components/agents/remotebg/EventLogManager.vue", "<q-td>{{ props.row.eventType }}</q-td>"],
    ["components/agents/remotebg/RegistryManager.vue", '<q-td :props="props">{{ props.row.type }}</q-td>'],
    ["components/modals/agents/EditAgent.vue", 'monTypes: ["server", "workstation"]'],
    ["components/modals/agents/EditAgent.vue", "capitalize("],
    ["components/modals/coresettings/CustomFieldsTable.vue", "capitalize(props.row.type)"],
    ["components/scripts/ScriptManager.vue", "{{ props.row.shell }}"],
    ["components/scripts/ScriptManager.vue", "capitalize(plat)"],
    ["components/clients/DeploymentTable.vue", "{{ props.row.mon_type }}"],
    ["components/FileBrowser.vue", "<q-td>{{ slotProps.row.type }}</q-td>"],
    ["components/agents/WipeOrderDialog.vue", "(${tpl.os_scope})"],
    ["components/agents/EraseCertificatesTable.vue", 'return result || "—";'],
    ["components/modals/alerts/AlertTemplateAdd.vue", "capitalize(type)"],
    ["ee/reporting/components/ReportsManager.vue", "capitalize(props.row.type)"],
    ["ee/reporting/components/ReportHistoryTable.vue", "capitalize(val)"],
    ["ee/reporting/components/ReportScheduleTable.vue", "capitalize(val)"],
    ["ee/reporting/components/ReportDependencyPrompt.vue", "capitalize(field(label))"],
  ])("%s ya no tiene «%s»", (p, crudo) => {
    expect(lee(p)).not.toContain(crudo);
  });

  it("PendingActions: las frases fijas de `due` se traducen; otra queda tal cual", () => {
    const { etiquetaDe, respaldoCrudo, CLAVES_VENCIMIENTO_PENDIENTE: m } = etiquetas;
    expect(etiquetaDe(tEs, m, "ASAP", respaldoCrudo)).toBe("Lo antes posible");
    expect(etiquetaDe(tEs, m, "On next checkin", respaldoCrudo)).toBe("En el próximo reporte del agente");
    expect(etiquetaDe(tEs, m, "Otra frase", respaldoCrudo)).toBe("Otra frase");
  });

  it("WipeOrderDialog: el token del agente se traduce y el motivo de error va tal cual", () => {
    const f = lee("components/agents/WipeOrderDialog.vue");
    expect(f).toContain('const ESTADOS_RUTA = { "borrado+verificado": "erase.wipe.pathErasedVerified" };');
    expect(f).toContain('if (m) return t("erase.wipe.pathFailed", { detail: m[1] });');
    expect(tEs("erase.wipe.pathFailed", { detail: "acceso denegado" })).toBe("Falló: acceso denegado");
  });

  it("CheckGraph: en ping/winsvc/eventlog el 0/1 de la tabla usa los rótulos del gráfico", () => {
    const f = lee("components/graphs/CheckGraph.vue");
    expect(f).toMatch(/v === 0\s*\? this\.\$t\("checkGraph\.passing"\)\s*: v === 1\s*\? this\.\$t\("checkGraph\.failing"\)/);
  });

  it("CustomFieldsTable: el booleano por defecto dice Sí/No", () => {
    const f = lee("components/modals/coresettings/CustomFieldsTable.vue");
    expect(f).toContain('? $t("customFieldsTable.boolYes")');
    expect(f).not.toContain("{{ props.row.default_value_bool }}");
  });
});

describe("exportación: ExportTableBtn aplica el `format` de la columna", () => {
  let exportFile;
  beforeEach(() => {
    vi.resetModules();
    exportFile = vi.fn(() => true);
    vi.doMock("quasar", () => ({ exportFile, Notify: vi.fn() }));
    vi.doMock("@/boot/i18n", () => ({ i18n: { global: { t: (k) => k } } }));
  });
  afterEach(() => {
    vi.doUnmock("quasar");
    vi.doUnmock("@/boot/i18n");
  });
  it("el CSV lleva el texto formateado, no el valor crudo (HistoryTab queda conforme)", async () => {
    const { exportTableToCSV } = await import("@/utils/csv");
    exportTableToCSV([{ type: "script_run" }], [{ name: "type", label: "Acción", field: "type", format: (v) => `T(${v})` }]);
    expect(exportFile.mock.calls[0][1]).toContain('"T(script_run)"');
    expect(lee("components/agents/HistoryTab.vue")).toContain('script_run: "agentTabs.history.typeScriptRun"');
  });
  it("WinUpdateTab exporta con columnas propias: política, estado y severidad en texto", () => {
    const f = lee("components/agents/WinUpdateTab.vue");
    expect(f).toContain('<export-table-btn :data="updates" :columns="columnasExportacion" />');
    expect(f).toContain('label: t("agentTabs.patches.colPolicy")');
    expect(f).toContain("field: (row) => estadoDe(row)");
    expect(f).toContain('if (c.name === "severity") return { ...c, format: etiquetaSeveridad };');
  });
});

describe("títulos de diálogo = nombre del menú que los abre", () => {
  it.each([["es", es], ["en", en]])("%s", (_, d) => {
    expect(d.reporting.manager.title).toBe(d.nav.reportingManager);
    expect(d.reporting.assets.title).toBe(d.reporting.manager.reportAssets);
  });
  it("en español: «Gestor de reportes» y «Recursos de reportes»", () => {
    expect(es.reporting.manager.title).toBe("Gestor de reportes");
    expect(es.reporting.assets.title).toBe("Recursos de reportes");
  });
});

describe("aviso «Unable to contact the agent» (detail del backend)", () => {
  let rejected;
  let notify;
  beforeEach(async () => {
    vi.resetModules();
    notify = vi.fn();
    vi.doMock("quasar", () => ({ Notify: { create: notify } }));
    vi.doMock("@/stores/auth", () => ({ useAuthStore: () => ({ token: null }) }));
    vi.doMock("@/boot/i18n", () => ({ i18n: { global: { t: (k) => `t:${k}` } } }));
    const axios = (await import("axios")).default;
    axios.interceptors.response.clear();
    axios.interceptors.request.clear();
    const boot = (await import("@/boot/axios")).default;
    boot({ app: { config: { globalProperties: {} } }, router: { push: vi.fn() } });
    const hs = axios.interceptors.response.handlers.filter(Boolean);
    rejected = hs[hs.length - 1].rejected;
  });
  afterEach(() => {
    vi.doUnmock("quasar");
    vi.doUnmock("@/stores/auth");
    vi.doUnmock("@/boot/i18n");
  });
  const err400 = (data) => ({
    message: "Request failed",
    config: { method: "post" },
    response: { status: 400, statusText: "Bad Request", data },
  });
  it("el mensaje conocido sale con su clave i18n", async () => {
    await rejected(err400("Unable to contact the agent")).catch(() => {});
    expect(notify.mock.calls[0][0].message).toBe("t:endpointResponse.codes.agent_unreachable");
    expect(es.endpointResponse.codes.agent_unreachable).toMatch(/^No se pudo contactar al agente/);
  });
  it("cualquier otro texto del backend queda crudo (respaldo)", async () => {
    await rejected(err400("Some other backend error")).catch(() => {});
    expect(notify.mock.calls[0][0].message).toBe("Some other backend error");
  });
});

describe("lote BA en /automation (los dos casos que esperaban a la tabla virtual)", () => {
  it("PolicyChecksTab: el título de borrar usa la etiqueta del tipo, no el valor crudo", () => {
    const src = lee("components/automation/PolicyChecksTab.vue");
    expect(src).toMatch(/type:\s*etiquetaDe\(this\.\$t,\s*CLAVES_TIPO_CHEQUEO,\s*check\.check_type\)/);
    expect(src).not.toMatch(/type:\s*check\.check_type\s*,/);
    const tipos = leeApi("observerrmm/constants.py")
      .split("class CheckType")[1]
      .split("\nclass ")[0];
    const valores = [...tipos.matchAll(/=\s*"([a-z]+)",/g)].map((m) => m[1]);
    expect(valores.length).toBe(7);
    for (const v of valores) {
      expect(etiquetas.CLAVES_TIPO_CHEQUEO[v], v).toBeTruthy();
      expect(valorDe(es, etiquetas.CLAVES_TIPO_CHEQUEO[v])).toBeTruthy();
      expect(valorDe(en, etiquetas.CLAVES_TIPO_CHEQUEO[v])).toBeTruthy();
    }
    expect(
      tEs("policyChecksTab.deleteCheckTitle", {
        type: etiquetas.etiquetaDe(tEs, etiquetas.CLAVES_TIPO_CHEQUEO, "winsvc"),
      }),
    ).toBe("¿Eliminar «Chequeo de servicio de Windows»?");
    expect(etiquetas.etiquetaDe(tEs, etiquetas.CLAVES_TIPO_CHEQUEO, "nuevo_tipo")).not.toBe("");
  });
  it("PolicyAutomatedTasksTab: la programación se arma en el idioma de la consola", () => {
    const src = lee("components/automation/PolicyAutomatedTasksTab.vue");
    expect(src).toMatch(/<q-td>\{\{ programacion\(props\.row\) \}\}<\/q-td>/);
    expect(src).not.toMatch(/<q-td>\{\{ props\.row\.schedule \}\}<\/q-td>/);
    expect(src).toMatch(/describirProgramacion\(this\.\$t, row, i18n\.global\.locale\.value\)/);
    expect(describirProgramacion(tEs, { task_type: "manual", schedule: "Manual" }, "es")).toBe(
      tEs("automatedTask.typeManual"),
    );
  });
});

describe("regresión G06 sobre b016fbc: valor del Registro a 1024", () => {
  it("la columna Tipo pliega entre palabras en vez de ensanchar la tabla", () => {
    const src = lee("components/agents/remotebg/RegistryManager.vue");
    const col = src.split('name: "type",')[1].split("},")[0];
    expect(col).toMatch(/white-space: normal; overflow-wrap: normal;/);
    expect(col).not.toMatch(/white-space: nowrap/);
  });
});
