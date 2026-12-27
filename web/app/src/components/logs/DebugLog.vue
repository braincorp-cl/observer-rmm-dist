<template>
  <q-card>
    <q-bar v-if="modal">
      <q-btn
        @click="getDebugLog"
        class="q-mr-sm"
        dense
        flat
        push
        icon="refresh"
      />{{ $t("debugLog.title") }}
      <q-space />
      <q-btn dense flat icon="close" v-close-popup>
        <q-tooltip>{{ $t("debugLog.close") }}</q-tooltip>
      </q-btn>
    </q-bar>
    <!-- V2-G06 (lote AZ sobre 60f931d): como diálogo (modal) la barra mide 56 px
           (app.sass, `.q-dialog .q-card > .q-bar`), no 33: con 27 filas la tarjeta
           medía 780 en 757 y la paginación quedaba bajo el borde. -->
      <q-table
      :table-class="{
        'table-bgcolor': !$q.dark.isActive,
        'table-bgcolor-dark': $q.dark.isActive,
      }"
      class="tabs-tbl-sticky"
      :style="{
        'max-height': tabHeight
          ? tabHeight
          : `${$q.screen.height - (modal ? 56 : 33)}px`,
      }"
      :rows="debugLog"
      :columns="columns"
      :title="modal ? $t('debugLog.tableTitle') : ''"
      :pagination="{ sortBy: 'entry_time', descending: true, rowsPerPage: 0 }"
      :loading="loading"
      :filter="filter"
      virtual-scroll
      dense
      binary-state-sort
      :rows-per-page-options="[0]"
    >
      <template v-slot:top>
        <q-btn
          v-if="agent"
          class="q-pr-sm"
          dense
          flat
          push
          @click="getDebugLog"
          icon="refresh"
        />
        <observer-dropdown
          v-if="!agent"
          class="q-pr-sm"
          style="width: 250px"
          v-model="agentFilter"
          :label="$t('debugLog.agentsFilter')"
          :options="agentOptions"
          mapOptions
          outlined
          clearable
          filterable
        />
        <observer-dropdown
          class="q-pr-sm"
          style="width: 250px"
          v-model="logTypeFilter"
          :label="$t('debugLog.logTypeFilter')"
          :options="logTypeOptions"
          mapOptions
          outlined
          clearable
        />
        <!-- 046 (UI-D05): el radio encendido es un control ⇒ teal (enmienda 2026-10-06). -->
        <q-radio
          v-model="logLevelFilter"
          color="primary"
          val="info"
          :label="$t('debugLog.levelInfo')"
        />
        <q-radio
          v-model="logLevelFilter"
          color="primary"
          val="critical"
          :label="$t('debugLog.levelCritical')"
        />
        <q-radio
          v-model="logLevelFilter"
          color="primary"
          val="error"
          :label="$t('debugLog.levelError')"
        />
        <q-radio
          v-model="logLevelFilter"
          color="primary"
          val="warning"
          :label="$t('debugLog.levelWarning')"
        />
        <q-space />
        <q-input
          v-model="filter"
          outlined
          :label="$t('debugLog.search')"
          dense
          clearable
          class="q-pr-sm"
        >
          <template v-slot:prepend>
            <q-icon name="search" />
          </template>
        </q-input>
        <export-table-btn :data="debugLog" :columns="columns" />
      </template>

      <template v-slot:top-row>
        <q-tr v-if="Array.isArray(debugLog) && debugLog.length === 1000">
          <q-td colspan="100%">
            <q-icon name="warning" :color="dash_warning_color" />
            {{ $t("debugLog.limitWarning") }}
          </q-td>
        </q-tr>
      </template>

      <template v-slot:body-cell-entry_time="props">
        <q-td :props="props" class="mono">
          {{ formatDate(props.value) }}
        </q-td>
      </template>
      <!-- 🔴 V2-G01 (tanda wf_f8895506-9ae sobre 3fc50c0): el mensaje del registro
           de depuración es salida cruda del servidor en su propia celda (clase 16,
           enmienda 2026-12-19 b): excepciones y respuestas de SMTP incluidas. Va
           en Mono toda la columna: decide la ranura, no el texto de cada fila. -->
      <template v-slot:body-cell-message="props">
        <q-td :props="props" class="mono">{{ props.value }}</q-td>
      </template>
    </q-table>
  </q-card>
</template>

<script>
// composition api
import { ref, toRef, watch, computed, onMounted } from "vue";
import { useStore } from "vuex";
import { useI18n } from "vue-i18n";
import { useAgentDropdown } from "@/composables/agents";
import { fetchDebugLog } from "@/api/logs";
import { formatTableColumnText } from "@/utils/format";
import { etiquetaDe, CLAVES_NIVEL_DEPURACION } from "@/utils/etiquetas";

// ui components
import ObserverDropdown from "@/components/ui/ObserverDropdown.vue";
import ExportTableBtn from "@/components/ui/ExportTableBtn.vue";

export default {
  name: "LogModal",
  components: {
    ObserverDropdown,
    ExportTableBtn,
  },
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
    const dash_info_color = computed(() => store.state.dash_info_color);
    const dash_positive_color = computed(() => store.state.dash_positive_color);
    const dash_negative_color = computed(() => store.state.dash_negative_color);
    const dash_warning_color = computed(() => store.state.dash_warning_color);

    // setup dropdowns
    const { agentOptions, getAgentOptions } = useAgentDropdown();

    // i18n-aware columns/options (computed for language reactivity)
    const logTypeOptions = computed(() => [
      { label: t("debugLog.typeAgentUpdate"), value: "agent_update" },
      { label: t("debugLog.typeAgentIssues"), value: "agent_issues" },
      // 🔴 050 (sondas d3 de G08 sobre e72d46c): el backend guarda y filtra por
      // igualdad `win_updates` (DebugLogType, constants.py). Con
      // `windows_updates` el filtro «Actualizaciones de Windows» no devolvía
      // ninguna fila y la celda caía al respaldo en inglés («Win Updates»).
      { label: t("debugLog.typeWindowsUpdates"), value: "win_updates" },
      { label: t("debugLog.typeSystemIssues"), value: "system_issues" },
      { label: t("debugLog.typeScripting"), value: "scripting" },
    ]);

    const columns = computed(() => [
      {
        name: "entry_time",
        label: t("debugLog.colTime"),
        field: "entry_time",
        align: "left",
        sortable: true,
      },
      {
        name: "log_level",
        label: t("debugLog.colLogLevel"),
        field: "log_level",
        align: "left",
        sortable: true,
        // 050 (V2-G09, lote BA sobre 11c7bae): el nivel se pintaba crudo
        // («warning») aunque los radios del filtro ya lo traducían.
        format: (val) => etiquetaDe(t, CLAVES_NIVEL_DEPURACION, val),
      },
      {
        name: "agent",
        label: t("debugLog.colAgent"),
        field: "agent",
        align: "left",
        sortable: true,
      },
      {
        name: "log_type",
        label: t("debugLog.colLogType"),
        field: "log_type",
        align: "left",
        sortable: true,
        // 050 (V2-G09, d2 25-dic): misma etiqueta que el filtro de tipo; antes
        // salía el valor crudo («Agent Update») también en español.
        format: (val) => {
          const o = logTypeOptions.value.find((x) => x.value === val);
          return o ? o.label : formatTableColumnText(val);
        },
      },
      {
        name: "message",
        label: t("debugLog.colMessage"),
        field: "message",
        align: "left",
        sortable: true,
      },
    ]);

    // set main debug log functionality
    const debugLog = ref([]);
    const agentFilter = props.agent ? toRef(props, "agent") : ref(null);
    const logLevelFilter = ref("info");
    const logTypeFilter = ref(null);
    const loading = ref(false);
    const filter = ref("");

    async function getDebugLog() {
      loading.value = true;
      try {
        const data = {
          logLevelFilter: logLevelFilter.value,
        };
        if (agentFilter.value) data["agentFilter"] = agentFilter.value;
        if (logTypeFilter.value) data["logTypeFilter"] = logTypeFilter.value;

        debugLog.value = await fetchDebugLog(data);
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    if (props.agent) {
      watch(
        () => props.agent,
        (newValue) => {
          if (newValue) {
            agentFilter.value = props.agent;
            getDebugLog();
          }
        },
      );
    }

    // watchers
    watch([logLevelFilter, agentFilter, logTypeFilter], getDebugLog);

    // vue component hooks
    onMounted(() => {
      if (!props.agent) getAgentOptions();
      getDebugLog();
    });

    return {
      // data
      debugLog,
      logLevelFilter,
      logTypeFilter,
      agentFilter,
      agentOptions,
      loading,
      filter,
      dash_info_color,
      dash_positive_color,
      dash_warning_color,
      dash_negative_color,

      // i18n-aware columns/options
      columns,
      logTypeOptions,

      // methods
      getDebugLog,
      formatDate,
    };
  },
};
</script>
