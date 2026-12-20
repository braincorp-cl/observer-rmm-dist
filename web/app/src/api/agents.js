import axios from "axios";
import { openURL } from "quasar";
import { router } from "@/router";
import { getCenteredWindowOptions } from "@/utils/helpers";

const baseUrl = "/agents";

export function runTakeControl(agent_id) {
  const url = router.resolve(`/takecontrol/${agent_id}`).href;
  openURL(url, null, {
    ...getCenteredWindowOptions(1600, 900),
  });
}

export function runWebVNC(agent_id, port) {
  const url = router.resolve(`/webvnc/${agent_id}/${port}`).href;
  openURL(url, null, {
    ...getCenteredWindowOptions(1600, 900),
  });
}

export function openAgentWindow(agent_id) {
  const url = router.resolve(`/agents/${agent_id}`).href;
  openURL(url, null, {
    ...getCenteredWindowOptions(1600, 900),
  });
}

export function runRemoteBackground(agent_id, agentPlatform) {
  const url = router.resolve(
    `/remotebackground/${agent_id}?agentPlatform=${agentPlatform}`,
  ).href;
  openURL(url, null, {
    ...getCenteredWindowOptions(1280, 900),
  });
}

export async function fetchAgents(params = {}) {
  try {
    const { data } = await axios.get(`${baseUrl}/`, { params: params });
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): invariante — una lectora nunca devuelve undefined.
    // Este endpoint rinde una COLECCION, asi que el vacio es [].
    return [];
  }
}

export async function fetchAgent(agent_id, params = {}) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/`, {
      params: params,
    });
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): aca el vacio es un OBJETO, no una lista. SummaryTab
    // hace `summary.value = await fetchAgent(...)` y en la linea siguiente lee
    // `summary.value.plat`: con undefined reventaba ahi mismo, antes de que la
    // plantilla llegara a recorrer summary.physical_disks.
    return {};
  }
}

export async function editAgent(agent_id, payload) {
  const { data } = await axios.put(`${baseUrl}/${agent_id}/`, payload);
  return data;
}

// Feature 023: geolocalización. La última ubicación se deriva de CheckHistory en
// el backend; el histórico devuelve la secuencia de puntos (trayectoria).
export async function fetchAgentLocation(agent_id) {
  const { data } = await axios.get(`${baseUrl}/${agent_id}/location/`);
  return data;
}

// Feature 051: pide una captura de ubicación ahora (202). Fuera de línea o con
// la geo apagada responde 400 con un código `endpoint_response:` que el
// interceptor de axios traduce.
export async function refreshAgentLocation(agent_id) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/location/refresh/`);
  return data;
}

export async function fetchAgentLocationHistory(agent_id, params = {}) {
  const { data } = await axios.get(`${baseUrl}/${agent_id}/location/history/`, {
    params: params,
  });
  return data;
}

export async function removeAgent(agent_id) {
  const { data } = await axios.delete(`${baseUrl}/${agent_id}/`);
  return data;
}

// Trae el historial por paginas en vez de pedir la tabla entera de una vez.
// El endpoint sin paginar serializa todas las filas en una sola respuesta y en
// equipos con mucho historial eso se come la memoria del servidor.
const HISTORY_PAGE_SIZE = 1000;
const HISTORY_MAX_PAGES = 50;

export async function fetchAgentHistory(agent_id, params = {}) {
  try {
    const rows = [];
    let page = 1;
    while (page <= HISTORY_MAX_PAGES) {
      const { data } = await axios.get(`${baseUrl}/v2/${agent_id}/history/`, {
        params: { ...params, page, page_size: HISTORY_PAGE_SIZE },
      });
      rows.push(...data.results);
      if (!data.next) break;
      page++;
    }
    return rows;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): sin este return la funcion devuelve undefined y el
    // llamador lo asigna a las filas de una q-table, que lee rows.length y
    // revienta. Un fallo de red tiene que dar tabla vacia, no excepcion.
    return [];
  }
}

export async function fetchAgentChecks(agent_id, params = {}) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/checks/`, {
      params: params,
    });
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): sin este return la funcion devuelve undefined y el
    // llamador lo asigna a las filas de una q-table, que lee rows.length y
    // revienta. Un fallo de red tiene que dar tabla vacia, no excepcion.
    return [];
  }
}

export async function fetchAgentTasks(agent_id, params = {}) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/tasks/`, {
      params: params,
    });
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): invariante — una lectora nunca devuelve undefined.
    // Este endpoint rinde una COLECCION, asi que el vacio es [].
    return [];
  }
}

export async function sendAgentRecovery(agent_id, payload) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/recover/`, payload);
  return data;
}

export async function sendAgentCommand(agent_id, payload) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/cmd/`, payload);
  return data;
}

export async function refreshAgentWMI(agent_id) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/wmi/`);
  return data;
}

export async function runScript(agent_id, payload) {
  const { data } = await axios.post(
    `${baseUrl}/${agent_id}/runscript/`,
    payload,
  );
  return data;
}

export async function runBulkAction(payload) {
  const { data } = await axios.post(`${baseUrl}/actions/bulk/`, payload);
  return data;
}

// `siFalla`: lo que se devuelve si la petición no llega (por defecto, tabla vacía).
export async function fetchAgentProcesses(agent_id, params = {}, siFalla = []) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/processes/`, {
      params: params,
    });
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): sin este return la funcion devuelve undefined y el
    // llamador lo asigna a las filas de una q-table, que lee rows.length y
    // revienta. Un fallo de red tiene que dar tabla vacia, no excepcion.
    return siFalla;
  }
}

export async function killAgentProcess(agent_id, pid, params = {}) {
  const { data } = await axios.delete(
    `${baseUrl}/${agent_id}/processes/${pid}/`,
    { params: params },
  );
  return data;
}

export async function fetchAgentEventLog(agent_id, logType, days, params = {}) {
  try {
    const { data } = await axios.get(
      `${baseUrl}/${agent_id}/eventlog/${logType}/${days}/`,
      { params: params },
    );
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): sin este return la funcion devuelve undefined y el
    // llamador lo asigna a las filas de una q-table, que lee rows.length y
    // revienta. Un fallo de red tiene que dar tabla vacia, no excepcion.
    return [];
  }
}

export async function fetchAgentMeshCentralURLs(agent_id, params = {}) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/meshcentral/`, {
      params: params,
    });
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): invariante — una lectora nunca devuelve undefined.
    // Este endpoint rinde UN recurso, asi que el vacio es {} y no [].
    return {};
  }
}

export async function fetchAgentWebVNCUrl(agent_id, port) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/${port}/webvnc/`);
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): invariante — una lectora nunca devuelve undefined.
    // Este endpoint rinde UN recurso, asi que el vacio es {} y no [].
    return {};
  }
}

export async function scheduleAgentReboot(agent_id, payload) {
  const { data } = await axios.patch(`${baseUrl}/${agent_id}/reboot/`, payload);
  return data;
}

export async function agentRebootNow(agent_id) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/reboot/`);
  return data;
}

export async function agentShutdown(agent_id) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/shutdown/`);
  return data;
}

// Feature 028 · respuesta rápida de endpoint (lock / alert / alarm).
//
// El backend responde 400 con `endpoint_response:<código>` cuando el equipo
// contestó que no pudo. El interceptor de axios (src/boot/axios.js) traduce ese
// código, así que acá no hay nada que manejar más allá de propagar el error.

export async function agentLockScreen(agent_id) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/lock/`);
  return data;
}

export async function agentSendAlert(agent_id, payload) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/alert/`, payload);
  return data;
}

export async function agentSoundAlarm(agent_id, payload) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/alarm/`, payload);
  return data;
}

export async function agentStopAlarm(agent_id) {
  const { data } = await axios.delete(`${baseUrl}/${agent_id}/alarm/`);
  return data;
}

export async function sendAgentRecoverMesh(agent_id, params = {}) {
  const { data } = await axios.post(
    `${baseUrl}/${agent_id}/meshcentral/recover/`,
    { params: params },
  );
  return data;
}

export async function sendAgentPing(agent_id, params = {}) {
  const { data } = await axios.get(`${baseUrl}/${agent_id}/ping/`, {
    params: params,
  });
  return data;
}

// agent notes
export async function fetchAgentNotes(agent_id, params = {}) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/notes/`, {
      params: params,
    });
    return data;
  } catch (e) {
    console.error(e);
    // V2-G11 (2026-11-11): sin este return la funcion devuelve undefined y el
    // llamador lo asigna a las filas de una q-table, que lee rows.length y
    // revienta. Un fallo de red tiene que dar tabla vacia, no excepcion.
    return [];
  }
}

export async function saveAgentNote(payload) {
  const { data } = await axios.post(`${baseUrl}/notes/`, payload);
  return data;
}

export async function editAgentNote(pk, payload) {
  const { data } = await axios.put(`${baseUrl}/notes/${pk}/`, payload);
  return data;
}

export async function removeAgentNote(pk) {
  const { data } = await axios.delete(`${baseUrl}/notes/${pk}/`);
  return data;
}

export async function wakeUpWOL(agent_id) {
  const { data } = await axios.post(`${baseUrl}/${agent_id}/wol/`);
  return data;
}

export async function fetchAgentRegistry(
  agent_id,
  path,
  page = 1,
  hiveSearch = false,
) {
  try {
    const { data } = await axios.get(`${baseUrl}/${agent_id}/registry/`, {
      params: { path: `${path}`, page, page_size: hiveSearch ? 100000 : 400 },
    });
    return data;
  } catch (e) {
    console.error(e);
    throw e;
  }
}

export async function deleteRegistryKey(agent_id, path) {
  try {
    const { data } = await axios.delete(
      `${baseUrl}/${agent_id}/registry/delete-key/`,
      {
        params: { path: `${path}` },
      },
    );
    return data;
  } catch (e) {
    console.error(e);
  }
}

export async function createRegistryKey(agent_id, path) {
  try {
    const { data } = await axios.post(
      `${baseUrl}/${agent_id}/registry/create-key/`,
      { path },
    );
    return data;
  } catch (e) {
    console.error(e);
    throw e;
  }
}

export async function renameRegistryKey(agent_id, old_path, new_path) {
  try {
    const { data } = await axios.post(
      `${baseUrl}/${agent_id}/registry/rename-key/`,
      { old_path, new_path },
    );
    return data;
  } catch (e) {
    console.error(e);
    throw e;
  }
}

export async function deleteRegistryValue(agent_id, path, name) {
  try {
    const { data } = await axios.delete(
      `${baseUrl}/${agent_id}/registry/delete-value/`,
      {
        params: { path, name },
      },
    );
    return data;
  } catch (e) {
    console.error("Failed to delete value:", e);
    throw e;
  }
}

export async function renameRegistryValue(agentId, path, oldName, newName) {
  try {
    const { data } = await axios.post(
      `${baseUrl}/${agentId}/registry/rename-value/`,
      {
        path,
        old_name: oldName,
        new_name: newName,
      },
    );
    return data;
  } catch (e) {
    console.error("Failed to rename value:", e);
    throw e;
  }
}

export async function modifyRegistryValue(
  agentId,
  path,
  name,
  type,
  dataValue,
) {
  try {
    const { data } = await axios.post(
      `${baseUrl}/${agentId}/registry/modify-value/`,
      {
        path,
        name,
        type,
        data: dataValue,
      },
    );
    return data;
  } catch (e) {
    console.error("Failed to modify registry value:", e);
    throw e;
  }
}

export async function createRegistryValue(agentId, path, name, type, data) {
  const formData = new FormData();
  formData.append("path", path);
  formData.append("name", name);
  formData.append("type", type);
  formData.append("data", data);
  try {
    const { data } = await axios.post(
      `${baseUrl}/${agentId}/registry/create-value/`,
      formData,
    );
    return data;
  } catch (e) {
    console.error("Failed to create registry value:", e);
    throw e;
  }
}

export async function fetchAgentActivity(agent_id) {
  const { data } = await axios.get(`${baseUrl}/${agent_id}/activity/`);
  return data;
}

// Feature 049-B2: estado efectivo del monitoreo de un equipo y de dónde sale.
export async function fetchActivityMonitoringState(agent_id) {
  const { data } = await axios.get(
    `${baseUrl}/${agent_id}/activity/monitoring/`,
  );
  return data;
}

export async function fetchActivityMonitoring(level, id) {
  const { data } = await axios.get(`${baseUrl}/activity-monitoring/`, {
    params: { level, id },
  });
  return data;
}

// Feature 049-C: capturas del monitoreo (metadatos por día + imagen por id).
export async function fetchActivityScreenshots(agent_id, date) {
  const { data } = await axios.get(
    `${baseUrl}/${agent_id}/activity/screenshots/`,
    { params: { date } },
  );
  return data;
}

export async function fetchActivityScreenshotBlob(agent_id, pk) {
  const { data } = await axios.get(
    `${baseUrl}/${agent_id}/activity/screenshots/${pk}/file/`,
    { responseType: "blob" },
  );
  return data;
}

export async function saveActivityMonitoring(level, id, value) {
  const { data } = await axios.put(`${baseUrl}/activity-monitoring/`, {
    level,
    id,
    value,
  });
  return data;
}

// Feature 049-E: monitoreo en vivo (captura forzada) y exportación XLSX.
export async function forceActivityScreenshot(agent_id) {
  const { data } = await axios.post(
    `${baseUrl}/${agent_id}/activity/screenshots/now/`,
  );
  return data;
}

export async function fetchActivityLive(params) {
  const { data } = await axios.get(`${baseUrl}/activity/live/`, { params });
  return data;
}

export async function downloadActivityExport(params) {
  const { data } = await axios.get(`${baseUrl}/activity/export/`, {
    params,
    responseType: "blob",
  });
  return data;
}
