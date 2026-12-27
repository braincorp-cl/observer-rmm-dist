<template>
  <q-card>
    <q-bar v-if="modal">
      <q-btn @click="search" class="q-mr-sm" dense flat push icon="refresh" />
      <q-space />{{ $t("auditManager.title") }}
      <q-space />
      <q-btn dense flat icon="close" v-close-popup>
        <q-tooltip>{{ $t("auditManager.close") }}</q-tooltip>
      </q-btn>
    </q-bar>
    <!-- 050 (V2-G15): patrón de rejilla (composables/rejillaTabla.js). La fila
         abría el detalle sólo con clic; ahora la celda de hora es el host
         enfocable (una parada de TAB, flechas entre filas, Enter/Espacio abre
         el detalle). Los oyentes de la raíz atajan el foco que el reciclaje
         del desplazamiento virtual sube al scroller. -->
    <div @focusin="alEntrarFoco" @keydown="alTeclaRejilla">
    <!-- V2-G06 (lote AZ sobre 60f931d): como diálogo (modal) la barra mide 56 px
           (app.sass, `.q-dialog .q-card > .q-bar`), no 33: con 27 filas la tarjeta
           medía 780 en 757 y la paginación quedaba bajo el borde. -->
      <q-table
      ref="tablaRejilla"
      @virtual-scroll="alDesplazarVirtual"
      :virtual-scroll-item-size="33"
      :virtual-scroll-sticky-size-start="28"
      @request="onRequest"
      :title="modal ? $t('auditManager.tableTitle') : ''"
      :rows="auditLogs"
      :columns="columns"
      :visible-columns="visibleColumns"
      class="tabs-tbl-sticky"
      :table-class="{
        'table-bgcolor': !$q.dark.isActive,
        'table-bgcolor-dark': $q.dark.isActive,
      }"
      :style="{
        'max-height': tabHeight
          ? tabHeight
          : `${$q.screen.height - (modal ? 56 : 33)}px`,
      }"
      row-key="id"
      dense
      binary-state-sort
      v-model:pagination="pagination"
      :rows-per-page-options="[25, 50, 100, 500, 1000]"
      :no-data-label="tableNoDataText"
      @row-click="openAuditDetail"
      virtual-scroll
      :loading="loading"
    >
      <template v-slot:top>
        <q-btn
          v-if="agent"
          class="q-pr-sm"
          dense
          flat
          push
          @click="search"
          icon="refresh"
        />
        <q-option-group
          v-if="!agent"
          class="q-pr-sm"
          v-model="filterType"
          :options="filterTypeOptions"
          color="primary"
        />
        <observer-dropdown
          v-if="filterType === 'agents' && !agent"
          class="q-pr-sm"
          style="width: 200px"
          v-model="agentFilter"
          :options="agentOptions"
          :label="$t('auditManager.filterAgent')"
          clearable
          mapOptions
          multiple
          filled
          filterable
        />
        <observer-dropdown
          v-if="filterType === 'clients' && !agent"
          class="q-pr-sm"
          style="width: 200px"
          v-model="clientFilter"
          :options="clientOptions"
          :label="$t('auditManager.filterClients')"
          clearable
          multiple
          filled
          mapOptions
          filterable
        />
        <observer-dropdown
          class="q-pr-sm"
          style="width: 200px"
          v-model="userFilter"
          :options="userOptions"
          :label="$t('auditManager.filterUsers')"
          clearable
          filled
          multiple
        />
        <observer-dropdown
          class="q-pr-sm"
          style="width: 200px"
          v-model="actionFilter"
          :options="actionOptions"
          :label="$t('auditManager.filterAction')"
          clearable
          filled
          multiple
          mapOptions
        />
        <observer-dropdown
          class="q-pr-sm"
          style="width: 200px"
          v-if="!agent"
          v-model="objectFilter"
          :options="objectOptions"
          :label="$t('auditManager.filterObject')"
          clearable
          filled
          multiple
          mapOptions
        />
        <observer-dropdown
          class="q-pr-sm"
          style="width: 200px"
          v-model="timeFilter"
          :options="timeOptions"
          :label="$t('auditManager.filterTime')"
          filled
          mapOptions
        />
        <q-btn
          v-if="!agent"
          color="primary"
          :label="$t('auditManager.search')"
          @click="search"
        />

        <q-space />
        <export-table-btn :data="auditLogs" :columns="columns" />
      </template>
      <!-- 050 (V2-G15): el th ordenable de Quasar sólo ordenaba con clic; se
           le da parada de TAB y Enter/Espacio llaman al mismo props.sort. -->
      <template v-slot:header-cell="props">
        <q-th
          :props="props"
          :tabindex="props.col.sortable ? 0 : undefined"
          :role="props.col.sortable ? 'button' : undefined"
          :aria-sort="
            props.col.sortable && pagination.sortBy === props.col.name
              ? pagination.descending
                ? 'descending'
                : 'ascending'
              : undefined
          "
          @keydown.enter.prevent="props.col.sortable && props.sort(props.col)"
          @keydown.space.prevent="props.col.sortable && props.sort(props.col)"
          >{{ props.col.label }}</q-th
        >
      </template>
      <template v-slot:body-cell-action="props">
        <q-td :props="props">
          <div>
            <q-badge
              :color="formatActionColor(props.value)"
              :label="props.value"
            />
          </div>
        </q-td>
      </template>
      <template v-slot:body-cell-client="props">
        <q-td :props="props">
          <span v-if="props.value">{{ props.value.client_name }}</span>
        </q-td>
      </template>
      <template v-slot:body-cell-site="props">
        <q-td :props="props">
          <span v-if="props.value">{{ props.value.name }}</span>
        </q-td>
      </template>

      <template v-slot:body-cell-entry_time="props">
        <q-td :props="props">
          <!-- 🟡 050 V2-G15 (lote W sobre 2e0db1a, Wv0): con paginación de
               servidor `rowIndex` = (página-1)·filas + pageIndex, y el núcleo de
               la rejilla trabaja con el índice EN LA PÁGINA. Desde la página 2
               ningún host coincidía con filaFoco y la tabla quedaba sin parada
               de TAB. Va `pageIndex`, como en AlertsOverview. -->
          <span
            class="obs-rej__host"
            :data-fila="props.pageIndex"
            :tabindex="props.pageIndex === filaFoco ? 0 : -1"
            role="button"
            :aria-label="$t('auditManager.detail')"
            @focus="filaFoco = props.pageIndex"
            @keydown.enter.prevent="openAuditDetail($event, props.row)"
            @keydown.space.prevent="openAuditDetail($event, props.row)"
          >
          <!-- fecha y hora en líneas propias, sin partir la fecha en sus guiones.
               V2-G01 (enmienda 2026-11-11): la marca de tiempo es un VALOR y
               va ENTERA en mono, no sólo su hora: así las horas quedan
               alineadas columna contra columna. El corte en trozos se queda,
               pero por el salto de línea, no por la tipografía. -->
          <span
            v-for="(parte, i) in formatDate(props.value).split(' ')"
            :key="i"
            class="obs-nowrap-inline mono"
            >{{ parte }}
          </span>
          </span>
        </q-td>
      </template>
    </q-table>
    </div>
  </q-card>
</template>

<script>
// composition imports
import { ref, computed, watch, onMounted } from "vue";
import { useStore } from "vuex";
import { useI18n } from "vue-i18n";
import { useClientDropdown } from "@/composables/clients";
import { useAgentDropdown } from "@/composables/agents";
import { useUserDropdown } from "@/composables/accounts";
import { useQuasar } from "quasar";
import { fetchAuditLog } from "@/api/logs";
import { formatTableColumnText } from "@/utils/format";
import { usarRejillaTabla } from "@/composables/rejillaTabla";

// ui imported
import AuditLogDetailModal from "@/components/logs/AuditLogDetailModal.vue";
import ExportTableBtn from "@/components/ui/ExportTableBtn.vue";
import ObserverDropdown from "@/components/ui/ObserverDropdown.vue";

export default {
  name: "AuditManager",
  components: { ObserverDropdown, ExportTableBtn },
  props: {
    agent: String,
    tabHeight: String,
    modal: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    // setup vuex
    const store = useStore();
    const { t } = useI18n();
    const formatDate = computed(() => store.getters.formatDate);

    // setup dropdowns
    const { clientOptions, getClientOptions } = useClientDropdown();
    const { agentOptions, getAgentOptions } = useAgentDropdown();
    const { userOptions, getUserOptions } = useUserDropdown();

    // i18n-aware columns/options (computed for language reactivity)
    const columns = computed(() => [
      {
        name: "entry_time",
        label: t("auditManager.colTime"),
        field: "entry_time",
        classes: "obs-wrap-words",
        align: "left",
        sortable: true,
      },
      {
        name: "username",
        label: t("auditManager.colUsername"),
        field: "username",
        classes: "obs-nowrap",
        align: "left",
        sortable: true,
      },
      {
        name: "agent",
        label: t("auditManager.colAgent"),
        field: "agent",
        align: "left",
        sortable: true,
      },
      {
        name: "client",
        label: t("auditManager.colClient"),
        field: "site",
        align: "left",
        sortable: true,
      },
      {
        name: "site",
        label: t("auditManager.colSite"),
        field: "site",
        align: "left",
        sortable: true,
      },
      {
        name: "action",
        label: t("auditManager.colAction"),
        field: "action",
        classes: "obs-nowrap",
        align: "left",
        sortable: true,
        format: (val) => etiquetaDe(todasLasAcciones.value, val),
      },
      {
        name: "object_type",
        label: t("auditManager.colObject"),
        field: "object_type",
        classes: "obs-nowrap",
        align: "left",
        sortable: true,
        format: (val) => etiquetaDe(objectOptions.value, val),
      },
      {
        name: "message",
        label: t("auditManager.colMessage"),
        field: "message",
        classes: "obs-wrap-words",
        style: "min-width: 200px",
        align: "left",
        sortable: true,
      },
      {
        name: "client_ip",
        label: t("auditManager.colClientIp"),
        field: "ip_address",
        classes: "mono obs-nowrap",
        align: "left",
        sortable: true,
      },
      {
        // Feature 045: cliente de origen (p. ej. "mcp/0.1.0 tool=add_note").
        // Vacío para las acciones hechas desde la consola.
        name: "origin",
        label: t("auditManager.colOrigin"),
        field: (row) => (row.debug_info && row.debug_info.client) || "",
        align: "left",
        sortable: true,
      },
    ]);

    // En la auditoría de un equipo, Agente, Cliente y Sitio valen lo mismo en
    // todas las filas (ya están en la cabecera): se ocultan para dar ancho a
    // Mensaje. La exportación conserva todas las columnas.
    const visibleColumns = computed(() =>
      columns.value
        .map((c) => c.name)
        .filter((n) => !props.agent || !["agent", "client", "site"].includes(n))
        // Origen (feature 045) solo existe para acciones hechas por MCP.
        .filter(
          (n) =>
            n !== "origin" ||
            auditLogs.value.some((r) => r.debug_info && r.debug_info.client),
        ),
    );

    const agentActionOptions = computed(() => [
      { value: "add", label: t("auditManager.actAdd") },
      { value: "modify", label: t("auditManager.actModify") },
      { value: "execute_command", label: t("auditManager.actExecuteCommand") },
      { value: "execute_script", label: t("auditManager.actExecuteScript") },
      { value: "remote_session", label: t("auditManager.actRemoteSession") },
      {
        // feature 028: lock / alert / alarm. Es su propia categoría para poder
        // responder "¿quién me bloqueó la sesión?" sin filtrar entre comandos.
        value: "endpoint_response",
        label: t("auditManager.actEndpointResponse"),
      },
      { value: "url_action", label: t("auditManager.actUrlAction") },
      // 050 (sondas d3 de G08 sobre e72d46c): acciones de AuditActionType
      // (constants.py) que el filtro no tenía; su fila salía en inglés por el
      // respaldo («View»). Se registran contra un equipo; `check_run` lo
      // declara el backend aunque hoy no lo escriba ninguna vista.
      { value: "view", label: t("auditManager.actView") },
      { value: "check_run", label: t("auditManager.actCheckRun") },
      { value: "lost_mode", label: t("auditManager.actLostMode") },
      { value: "agent_uninstall", label: t("auditManager.actAgentUninstall") },
    ]);

    const extraActionOptions = computed(() => [
      { value: "agent_install", label: t("auditManager.actAgentInstall") },
      { value: "bulk_action", label: t("auditManager.actBulkAction") },
      { value: "delete", label: t("auditManager.actDelete") },
      { value: "failed_login", label: t("auditManager.actFailedLogin") },
      { value: "login", label: t("auditManager.actLogin") },
      { value: "modify", label: t("auditManager.actModify") },
      { value: "task_run", label: t("auditManager.actTaskRun") },
      {
        value: "delegation_denied",
        label: t("auditManager.actDelegationDenied"),
      },
    ]);

    const actionOptions = computed(() =>
      props.agent
        ? [...agentActionOptions.value]
        : [...agentActionOptions.value, ...extraActionOptions.value],
    );

    const objectOptions = computed(() => [
      { value: "agent", label: t("auditManager.objAgent") },
      { value: "automatedtask", label: t("auditManager.objAutomatedTask") },
      { value: "bulk", label: t("auditManager.objBulk") },
      { value: "coresettings", label: t("auditManager.objCoreSettings") },
      { value: "check", label: t("auditManager.objCheck") },
      { value: "client", label: t("auditManager.objClient") },
      { value: "policy", label: t("auditManager.objPolicy") },
      { value: "site", label: t("auditManager.objSite") },
      { value: "script", label: t("auditManager.objScript") },
      { value: "user", label: t("auditManager.objUser") },
      { value: "winupdatepolicy", label: t("auditManager.objPatchPolicy") },
      { value: "alerttemplate", label: t("auditManager.objAlertTemplate") },
      { value: "role", label: t("auditManager.objRole") },
      { value: "urlaction", label: t("auditManager.objUrlAction") },
      // 🔴 050 (lote BA, dudoso de AuditManager:424): el almacén de claves se
      // audita como `globalkvstore` (BaseAuditModel usa el nombre del modelo,
      // GlobalKVStore) y no como `keystore`, que nadie escribe: el filtro con
      // `keystore` no devolvía filas. `keystore` queda solo como etiqueta.
      { value: "globalkvstore", label: t("auditManager.objKeyStore") },
      { value: "customfield", label: t("auditManager.objCustomField") },
      { value: "schedule", label: t("auditManager.objSchedule") },
      { value: "reportschedule", label: t("auditManager.objReportSchedule") },
      // Los demás modelos con BaseAuditModel (lote BA): su nombre en minúsculas.
      { value: "apikey", label: t("auditManager.objApiKey") },
      { value: "reporttemplate", label: t("auditManager.objReportTemplate") },
      {
        value: "reporthtmltemplate",
        label: t("auditManager.objReportHtmlTemplate"),
      },
      { value: "reportdataquery", label: t("auditManager.objReportDataQuery") },
      { value: "reporthistory", label: t("auditManager.objReportHistory") },
    ]);
    // Etiquetas de la celda que no son opción del filtro: valores que el
    // backend declara (AuditObjType.KEYSTORE) pero hoy no escribe.
    const soloEtiqueta = computed(() => [
      { value: "keystore", label: t("auditManager.objKeyStore") },
    ]);

    // 050 (V2-G09, d2 25-dic): la tabla pasaba el valor crudo de la API por
    // formatTableColumnText y en español mostraba «Remote Session» o «Agent»,
    // mientras el filtro del mismo componente ya decía «Sesión remota». La
    // celda usa ahora la MISMA etiqueta que el filtro. Desde el lote BA las
    // opciones cubren todo AuditActionType y todos los modelos auditados; el
    // respaldo legible queda solo para un valor nuevo del backend.
    const todasLasAcciones = computed(() => [
      ...agentActionOptions.value,
      ...extraActionOptions.value,
    ]);
    const etiquetaDe = (opciones, val) => {
      const o =
        opciones.find((x) => x.value === val) ??
        soloEtiqueta.value.find((x) => x.value === val);
      if (o) return o.label;
      return val ? formatTableColumnText(val) : "";
    };

    const timeOptions = computed(() => [
      { value: 1, label: t("auditManager.time1Day") },
      { value: 7, label: t("auditManager.time1Week") },
      { value: 30, label: t("auditManager.time30Days") },
      { value: 90, label: t("auditManager.time3Months") },
      { value: 180, label: t("auditManager.time6Months") },
      { value: 365, label: t("auditManager.time1Year") },
      { value: 0, label: t("auditManager.timeEverything") },
    ]);

    const filterTypeOptions = computed(() => [
      { label: t("auditManager.optClients"), value: "clients" },
      { label: t("auditManager.optAgents"), value: "agents" },
    ]);

    // setup main audit log functionality
    const auditLogs = ref([]);

    // 050 (V2-G15): rejilla de teclado sobre la tabla virtual.
    const tablaRejilla = ref(null);
    const {
      filaFoco,
      alEntrarFoco,
      alTeclaRejilla,
      alDesplazarVirtual,
    } = usarRejillaTabla({
      refTabla: tablaRejilla,
      filas: () => auditLogs.value,
    });
    const agentFilter = ref(null);
    const userFilter = ref(null);
    const actionFilter = ref(null);
    const clientFilter = ref(null);
    const objectFilter = ref(null);
    const timeFilter = ref(7);
    const filterType = ref("clients");
    const loading = ref(false);
    const searched = ref(false);

    const pagination = ref({
      rowsPerPage: 25,
      rowsNumber: null,
      sortBy: "entry_time",
      descending: true,
      page: 1,
    });

    async function search() {
      loading.value = true;
      searched.value = true;

      const data = {
        pagination: pagination.value,
      };

      if (agentFilter.value && agentFilter.value.length > 0)
        data["agentFilter"] = agentFilter.value;
      else if (clientFilter.value && clientFilter.value.length > 0)
        data["clientFilter"] = clientFilter.value;
      if (userFilter.value && userFilter.value.length > 0)
        data["userFilter"] = userFilter.value;
      if (timeFilter.value) data["timeFilter"] = timeFilter.value;
      if (actionFilter.value && actionFilter.value.length > 0)
        data["actionFilter"] = actionFilter.value;
      if (objectFilter.value && objectFilter.value.length > 0)
        data["objectFilter"] = objectFilter.value;
      try {
        const { audit_logs, total } = await fetchAuditLog(data);
        auditLogs.value = audit_logs;
        pagination.value.rowsNumber = total;
      } catch (e) {}

      loading.value = false;
    }

    function onRequest(data) {
      const { page, rowsPerPage, sortBy, descending } = data.pagination;

      pagination.value.page = page;
      pagination.value.rowsPerPage = rowsPerPage;
      pagination.value.sortBy = sortBy;
      pagination.value.descending = descending;

      search();
    }

    // audit detail modal
    const { dialog } = useQuasar();
    function openAuditDetail(evt, log) {
      dialog({
        component: AuditLogDetailModal,
        componentProps: {
          log,
        },
      });
    }

    // 046 (UI-D05, corrida 2026-10-07): el tipo de una acción registrada (modify,
    // add, delete…) es una categoría, no un estado del equipo: todas neutras. El
    // rojo/ámbar/verde queda solo para estado; el teal, para acción/navegación.
    function formatActionColor() {
      return "secondary";
    }

    // watchers
    watch(filterType, () => {
      agentFilter.value = null;
      clientFilter.value = null;
    });

    if (props.agent) {
      agentFilter.value = [props.agent];
      watch([userFilter, actionFilter, timeFilter], search);
      watch(
        () => props.agent,
        (newValue) => {
          if (newValue) {
            agentFilter.value = [props.agent];
            search();
          }
        },
      );
    }

    // vue component hooks
    onMounted(() => {
      if (!props.agent) {
        getClientOptions();
        getAgentOptions();
      } else {
        search();
      }

      getUserOptions(true);
    });

    return {
      // 050 (V2-G15): rejilla de teclado
      tablaRejilla,
      filaFoco,
      alEntrarFoco,
      alTeclaRejilla,
      alDesplazarVirtual,

      // data
      auditLogs,
      agentFilter,
      userFilter,
      actionFilter,
      clientFilter,
      objectFilter,
      timeFilter,
      filterType,
      loading,
      searched,
      pagination,
      userOptions,

      // dropdowns
      clientOptions,
      agentOptions,

      // i18n-aware columns/options
      columns,
      visibleColumns,
      actionOptions,
      objectOptions,
      timeOptions,
      filterTypeOptions,

      //computed
      tableNoDataText: computed(() =>
        searched.value
          ? t("auditManager.noDataSearched")
          : t("auditManager.noDataInitial"),
      ),

      // methods
      search,
      onRequest,
      openAuditDetail,
      formatActionColor,
      formatDate,
    };
  },
};
</script>
