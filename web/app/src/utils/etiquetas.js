// 050 (V2-G09, lote BA sobre 11c7bae): etiquetas traducidas para los valores de
// CONJUNTOS CERRADOS que llegan de la API (severidad, tipo, estado, acción…).
//
// Regla: un valor de un conjunto cerrado se muestra con su etiqueta en el idioma
// de la consola; un dato libre (un nombre, un hostname, un mensaje del agente)
// se deja tal cual. Antes, varias tablas pasaban el valor crudo por
// `capitalize` o `formatTableColumnText` y con la consola en español se leía
// «Warning», «Automatic» o «Darwin».
//
// Cada función recibe el `t` de vue-i18n (mismo criterio que
// utils/diskEncryption.js): sirve en Composition API, en Options API
// (`this.$t`) y en las pruebas, sin acoplarse a una instancia.
//
// Los mapas llevan la clave i18n COMPLETA y literal, nunca armada con
// plantillas, para que la búsqueda de claves sin uso las encuentre.

const propio = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);

/**
 * Respaldo legible para un valor que el mapa no conoce: `snake_case` pasa a
 * «Snake Case». Nunca devuelve una cadena vacía si el valor no lo es: un valor
 * nuevo del backend se ve (en crudo), no desaparece.
 */
export function respaldoLegible(val) {
  if (val === null || val === undefined) return "";
  const s = String(val).trim();
  if (!s) return "";
  const palabras = s.split("_").filter(Boolean);
  if (!palabras.length) return s;
  return palabras.map((p) => p[0].toUpperCase() + p.slice(1)).join(" ");
}

/** El valor tal cual: para identificadores técnicos (REG_SZ) que ya se leen bien crudos. */
export function respaldoCrudo(val) {
  return val === null || val === undefined ? "" : String(val);
}

/**
 * Etiqueta traducida de `val` según `claves` (valor → clave i18n). Busca el
 * valor exacto y, si no está, en minúsculas y en mayúsculas: el agente manda
 * a veces «Automatic» y a veces «automatic». Un valor vacío devuelve "".
 */
export function etiquetaDe(t, claves, val, respaldo = respaldoLegible) {
  if (val === null || val === undefined || val === "") return "";
  const s = String(val);
  for (const k of [s, s.toLowerCase(), s.toUpperCase()]) {
    if (propio(claves, k)) return t(claves[k]);
  }
  return respaldo(val);
}

// --- Equipos ---------------------------------------------------------------

/** `AgentMonType` (agents): servidor o estación de trabajo. */
export const CLAVES_TIPO_MONITOREO = {
  server: "agentTable.typeServer",
  workstation: "agentTable.typeWorkstation",
};

/**
 * `AgentPlat` y el `os_scope` de las plantillas de borrado. Son nombres de
 * marca y se escriben igual en los dos idiomas, pero «darwin» se lee macOS.
 */
export const CLAVES_PLATAFORMA = {
  windows: "automatedTask.platWindows",
  linux: "automatedTask.platLinux",
  darwin: "automatedTask.platMacos",
  macos: "automatedTask.platMacos",
};

/** Claves de `applied_policies` (Agent.get_agent_policies). */
export const CLAVES_AMBITO_POLITICA = {
  agent_policy: "editAgent.policyAgent",
  site_policy: "editAgent.policySite",
  client_policy: "editAgent.policyClient",
  default_policy: "editAgent.policyDefault",
};

// --- Parches -----------------------------------------------------------------

/** `AUTO_APPROVAL_CHOICES` (winupdate) sin «inherit», que se muestra aparte. */
export const CLAVES_APROBACION_PARCHE = {
  manual: "patchPolicy.sevManual",
  approve: "patchPolicy.sevApprove",
  ignore: "patchPolicy.sevIgnore",
};

/** `PATCH_ACTION_CHOICES` (winupdate): política de una actualización puntual. */
export const CLAVES_ACCION_PARCHE = {
  inherit: "agentTabs.patches.inherit",
  approve: "agentTabs.patches.approve",
  ignore: "agentTabs.patches.ignore",
  nothing: "agentTabs.patches.doNothing",
};

/** `SCHEDULE_FREQUENCY_CHOICES` (winupdate). */
export const CLAVES_FRECUENCIA_PARCHE = {
  daily: "patchPolicy.freqDailyWeekly",
  monthly: "patchPolicy.freqMonthly",
  inherit: "patchPolicy.inherit",
};

/** `REBOOT_AFTER_INSTALL_CHOICES` (winupdate) sin «inherit». */
export const CLAVES_REINICIO_PARCHE = {
  never: "patchPolicy.rebootNever",
  required: "patchPolicy.rebootRequired",
  always: "patchPolicy.rebootAlways",
};

/** `MsrcSeverity` de Windows Update («Critical», «Important»…), que el agente reenvía tal cual. */
export const CLAVES_SEVERIDAD_PARCHE = {
  critical: "agentTabs.patches.sevCritical",
  important: "agentTabs.patches.sevImportant",
  moderate: "agentTabs.patches.sevModerate",
  low: "agentTabs.patches.sevLow",
};

// --- Alertas -------------------------------------------------------------------

/** `AlertSeverity` (constants.py). */
export const CLAVES_SEVERIDAD_ALERTA = {
  info: "alertsOverview.sevInfo",
  warning: "alertsOverview.sevWarning",
  error: "alertsOverview.sevError",
};

/** `AlertType` (constants.py). */
export const CLAVES_TIPO_ALERTA = {
  availability: "alertsOverview.typeAvailability",
  check: "alertsOverview.typeCheck",
  task: "alertsOverview.typeTask",
  custom: "alertsOverview.typeCustom",
  geofence: "alertsOverview.typeGeofence",
  agent_uninstall: "alertsOverview.typeAgentUninstall",
};

// --- Registros ---------------------------------------------------------------

/** `DebugLogLevel` (constants.py): los mismos rótulos que los radios del filtro. */
export const CLAVES_NIVEL_DEPURACION = {
  info: "debugLog.levelInfo",
  warning: "debugLog.levelWarning",
  error: "debugLog.levelError",
  critical: "debugLog.levelCritical",
};

/** Vencimiento de una acción pendiente: frases fijas de `PendingAction.due`. */
export const CLAVES_VENCIMIENTO_PENDIENTE = {
  ASAP: "pendingActions.dueAsap",
  "On next checkin": "pendingActions.dueNextCheckin",
  "Next update cycle": "pendingActions.dueNextUpdateCycle",
};

// --- Windows: servicios, registro de eventos y registro ------------------------

/** Tipo de inicio de un servicio (`serviceStartType` del agente) y el del filtro. */
export const CLAVES_INICIO_SERVICIO = {
  autodelay: "servicesCommon.startupAutodelay",
  automatic: "servicesCommon.startupAutomatic",
  manual: "servicesCommon.startupManual",
  disabled: "servicesCommon.startupDisabled",
  boot: "servicesCommon.startupBoot",
  system: "servicesCommon.startupSystem",
  unknown: "servicesCommon.startupUnknown",
};

/** Estado de un servicio (`serviceStatusText` del agente). */
export const CLAVES_ESTADO_SERVICIO = {
  running: "servicesCommon.statusRunning",
  stopped: "servicesCommon.statusStopped",
  start_pending: "servicesCommon.statusStartPending",
  stop_pending: "servicesCommon.statusStopPending",
  continue_pending: "servicesCommon.statusContinuePending",
  pause_pending: "servicesCommon.statusPausePending",
  paused: "servicesCommon.statusPaused",
  unknown: "servicesCommon.statusUnknown",
};

/** `EvtLogNames` (constants.py): Application, System, Security. */
export const CLAVES_REGISTRO_EVENTOS = {
  Application: "eventLogManager.logApplication",
  System: "eventLogManager.logSystem",
  Security: "eventLogManager.logSecurity",
};

/** Tipo de evento (`getEventType` del agente; `EvtLogTypes` + SUCCESS y Unknown). */
export const CLAVES_TIPO_EVENTO = {
  INFO: "eventLogCheck.typeInfo",
  WARNING: "eventLogCheck.typeWarning",
  ERROR: "eventLogCheck.typeError",
  SUCCESS: "eventLogCheck.typeSuccess",
  AUDIT_SUCCESS: "eventLogCheck.typeAuditSuccess",
  AUDIT_FAILURE: "eventLogCheck.typeAuditFailure",
  UNKNOWN: "eventLogCheck.typeUnknown",
};

// --- Configuración y scripts ---------------------------------------------------

/** `CustomFieldType` (constants.py): los mismos rótulos que el formulario. */
/** Tipo de chequeo (`CheckType`): las etiquetas del menú «Nuevo» de PolicyChecksTab. */
export const CLAVES_TIPO_CHEQUEO = {
  diskspace: "policyChecksTab.diskSpaceCheck",
  ping: "policyChecksTab.pingCheck",
  cpuload: "policyChecksTab.cpuLoadCheck",
  memory: "policyChecksTab.memoryCheck",
  winsvc: "policyChecksTab.windowsServiceCheck",
  script: "policyChecksTab.scriptCheck",
  eventlog: "policyChecksTab.eventLogCheck",
};

export const CLAVES_TIPO_CAMPO = {
  text: "customFieldsForm.typeText",
  number: "customFieldsForm.typeNumber",
  single: "customFieldsForm.typeSingle",
  multiple: "customFieldsForm.typeMultiple",
  datetime: "customFieldsForm.typeDateTime",
  checkbox: "customFieldsForm.typeCheckbox",
};

/** `ScriptShell` (constants.py): los mismos rótulos que los íconos de la tabla. */
export const CLAVES_SHELL = {
  powershell: "scriptsCommon.shellPowershell",
  cmd: "scriptsCommon.shellBatch",
  python: "scriptsCommon.shellPython",
  shell: "scriptsCommon.shellShell",
  nushell: "scriptsCommon.shellNushell",
  deno: "scriptsCommon.shellDeno",
};

/** Tipo de una entrada del explorador de archivos del agente. */
export const CLAVES_TIPO_ARCHIVO = {
  folder: "fileBrowser.typeFolder",
  file: "fileBrowser.typeFile",
};

// --- Reportes ------------------------------------------------------------------

/** `ReportFormatType` y `ReportRunFormat` (reporting/models.py). */
export const CLAVES_FORMATO_REPORTE = {
  markdown: "reporting.common.formatMarkdown",
  html: "reporting.common.formatHtml",
  plaintext: "reporting.common.formatPlaintext",
  pdf: "reporting.common.formatPdf",
};

/**
 * Dependencias que ReportDependencyPrompt reconoce y para las que pinta un
 * control propio (cliente, sitio, equipo, fechas…). Cualquier otra la inventa
 * quien escribe la plantilla: es un nombre libre y se muestra tal cual.
 */
export const CLAVES_DEPENDENCIA_REPORTE = {
  client: "reporting.dependencyPrompt.fields.client",
  site: "reporting.dependencyPrompt.fields.site",
  agent: "reporting.dependencyPrompt.fields.agent",
  equipo: "reporting.dependencyPrompt.fields.device",
  usuario: "reporting.dependencyPrompt.fields.user",
  fecha: "reporting.dependencyPrompt.fields.date",
  date: "reporting.dependencyPrompt.fields.date",
  desde: "reporting.dependencyPrompt.fields.from",
  from: "reporting.dependencyPrompt.fields.from",
  hasta: "reporting.dependencyPrompt.fields.to",
  to: "reporting.dependencyPrompt.fields.to",
};

/**
 * Rótulo de una dependencia de plantilla. Un «_» inicial la marca opcional
 * (convención de ReportDependencyPrompt) y se dice con palabras. Un nombre
 * libre solo se capitaliza, como hacía el diálogo.
 */
export function etiquetaDependencia(t, dep) {
  const s = String(dep ?? "");
  const opcional = s.startsWith("_");
  const base = (opcional ? s.slice(1) : s).toLowerCase();
  const texto = etiquetaDe(t, CLAVES_DEPENDENCIA_REPORTE, base, (v) =>
    v ? v[0].toUpperCase() + v.slice(1) : "",
  );
  return opcional
    ? `${texto} (${t("reporting.dependencyPrompt.optional")})`
    : texto;
}
