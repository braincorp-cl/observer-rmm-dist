<template>
  <div v-if="agentPlatform.toLowerCase() !== 'windows'" class="q-pa-sm">
    {{ $t("servicesManager.onlyWindows") }}
  </div>
  <q-table
    v-else
    dense
    :table-class="{
      'table-bgcolor': !$q.dark.isActive,
      'table-bgcolor-dark': $q.dark.isActive,
    }"
    class="remote-bg-tbl-sticky"
    :style="{ 'max-height': `${$q.screen.height - 36}px` }"
    :rows="services"
    :columns="columns"
    :pagination="{ rowsPerPage: 0, sortBy: 'display_name', descending: false }"
    :filter="filter"
    row-key="display_name"
    binary-state-sort
    :rows-per-page-options="[0]"
    :loading="loading"
  >
    <template v-slot:top>
      <q-btn dense flat push @click="getServices" icon="refresh" />
      <q-space />
      <q-input
        v-model="filter"
        outlined
        :label="$t('servicesManager.search')"
        dense
        clearable
      >
        <template v-slot:prepend>
          <q-icon name="search" />
        </template>
      </q-input>
      <!-- file download doesn't work so disabling -->
      <export-table-btn
        v-show="false"
        class="q-ml-sm"
        :columns="columns"
        :data="services"
      />
    </template>
    <!-- 050 (V2-G15): el th ordenable de Quasar sólo ordenaba con clic; se
         le da parada de TAB y Enter/Espacio llaman al mismo props.sort. -->
    <template v-slot:header-cell="props">
      <q-th
        :props="props"
        :tabindex="props.col.sortable ? 0 : undefined"
        :role="props.col.sortable ? 'button' : undefined"
        @keydown.enter.prevent="props.col.sortable && props.sort(props.col)"
        @keydown.space.prevent="props.col.sortable && props.sort(props.col)"
        >{{ props.col.label }}</q-th
      >
    </template>
    <template v-slot:body="props">
      <q-tr
        :props="props"
        class="cursor-pointer"
        @dblclick="showServiceDetail(props.row)"
      >
        <q-menu context-menu auto-close>
          <q-list dense style="min-width: 200px">
            <q-item clickable @click="sendServiceAction(props.row, 'start')">
              <q-item-section>{{ $t("servicesCommon.start") }}</q-item-section>
            </q-item>
            <q-item clickable @click="sendServiceAction(props.row, 'stop')">
              <q-item-section>{{ $t("servicesCommon.stop") }}</q-item-section>
            </q-item>
            <q-item clickable @click="sendServiceAction(props.row, 'restart')">
              <q-item-section>{{
                $t("servicesCommon.restart")
              }}</q-item-section>
            </q-item>
            <q-separator />
            <q-item clickable @click="showServiceDetail(props.row)">
              <q-item-section>{{
                $t("servicesManager.serviceDetails")
              }}</q-item-section>
            </q-item>
            <q-separator />
            <q-item clickable>
              <q-item-section>{{ $t("servicesCommon.close") }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
        <!-- 🟡 050 V2-G06 (lote X sobre 2e0db1a, F4): el nombre se cortaba en JS
             a 30 y su único canal era el title; va entero y pliega. -->
        <q-td key="display_name" :props="props">
          <q-icon name="fas fa-cogs" />
          &nbsp;&nbsp;&nbsp;<span class="obs-pliega">{{ props.row.display_name }}</span>
          <!-- 050 (V2-G15): vía de teclado al menú de la fila (Iniciar,
               Detener, Reiniciar, Detalles). El context-menu y el doble clic
               de la fila quedan como atajos de ratón. -->
          <q-btn
            flat
            dense
            round
            size="sm"
            icon="more_vert"
            :aria-label="
              $t('servicesManager.actionsAria', {
                name: props.row.display_name,
              })
            "
            @click.stop
            @dblclick.stop
          >
            <q-menu auto-close>
              <q-list dense style="min-width: 200px">
                <q-item
                  clickable
                  @click="sendServiceAction(props.row, 'start')"
                >
                  <q-item-section>{{
                    $t("servicesCommon.start")
                  }}</q-item-section>
                </q-item>
                <q-item
                  clickable
                  @click="sendServiceAction(props.row, 'stop')"
                >
                  <q-item-section>{{
                    $t("servicesCommon.stop")
                  }}</q-item-section>
                </q-item>
                <q-item
                  clickable
                  @click="sendServiceAction(props.row, 'restart')"
                >
                  <q-item-section>{{
                    $t("servicesCommon.restart")
                  }}</q-item-section>
                </q-item>
                <q-separator />
                <q-item clickable @click="showServiceDetail(props.row)">
                  <q-item-section>{{
                    $t("servicesManager.serviceDetails")
                  }}</q-item-section>
                </q-item>
                <q-separator />
                <q-item clickable>
                  <q-item-section>{{
                    $t("servicesCommon.close")
                  }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </q-td>
        <q-td key="name" :props="props" class="mono">{{ props.row.name }}</q-td>
        <!-- 050 (V2-G09, lote BA sobre 11c7bae): inicio y estado son
             conjuntos cerrados del agente (serviceStartType y
             serviceStatusText); se pintaban crudos («Automatic», «running»). -->
        <q-td key="start_type" :props="props">{{
          props.row.start_type.toLowerCase() === "automatic" &&
          props.row.autodelay
            ? $t("servicesManager.startTypeDelayed", {
                type: etiquetaInicio(props.row.start_type),
              })
            : etiquetaInicio(props.row.start_type)
        }}</q-td>
        <q-td key="pid" :props="props" class="mono">{{
          props.row.pid === 0 ? "" : props.row.pid
        }}</q-td>
        <q-td key="status" :props="props">{{
          etiquetaEstado(props.row.status)
        }}</q-td>
        <q-td key="username" :props="props">{{
          props.row.username
            ? props.row.username
            : $t("servicesManager.localSystem")
        }}</q-td>
      </q-tr>
    </template>
  </q-table>
</template>

<script>
// composition imports
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useQuasar } from "quasar";
import { getAgentServices, sendAgentServiceAction } from "@/api/services";
import { notifySuccess } from "@/utils/notify";
import {
  etiquetaDe,
  CLAVES_INICIO_SERVICIO,
  CLAVES_ESTADO_SERVICIO,
} from "@/utils/etiquetas";

// ui imports
import ServiceDetail from "@/components/agents/remotebg/ServiceDetail.vue";
import ExportTableBtn from "@/components/ui/ExportTableBtn.vue";

export default {
  name: "ServicesManager",
  components: {
    ExportTableBtn,
  },
  props: {
    agent_id: !String,
    agentPlatform: !String,
  },
  setup(props) {
    // quasar setup
    const $q = useQuasar();
    const { t } = useI18n();

    // static data (computed para reactividad de idioma en caliente)
    const columns = computed(() => [
      {
        name: "display_name",
        label: t("servicesManager.colDisplayName"),
        field: "display_name",
        align: "left",
        sortable: true,
      },
      {
        name: "name",
        label: t("servicesManager.colName"),
        field: "name",
        align: "left",
        sortable: true,
      },
      {
        name: "start_type",
        label: t("servicesManager.colStartup"),
        field: "start_type",
        align: "left",
        sortable: true,
        // También para la búsqueda y la exportación: el texto de la celda.
        format: (val) => etiquetaInicio(val),
      },
      {
        name: "pid",
        label: t("servicesManager.colPid"),
        field: "pid",
        align: "left",
        sortable: true,
      },
      {
        name: "status",
        label: t("servicesManager.colStatus"),
        field: "status",
        align: "left",
        sortable: true,
        format: (val) => etiquetaEstado(val),
      },
      {
        name: "username",
        label: t("servicesManager.colLogOnAs"),
        field: "username",
        align: "left",
        sortable: true,
      },
    ]);

    const startupOptions = computed(() => [
      {
        label: t("servicesCommon.startupAutodelay"),
        value: "autodelay",
      },
      {
        label: t("servicesCommon.startupAutomatic"),
        value: "automatic",
      },
      {
        label: t("servicesCommon.startupManual"),
        value: "manual",
      },
      {
        label: t("servicesCommon.startupDisabled"),
        value: "disabled",
      },
    ]);

    const etiquetaInicio = (val) => etiquetaDe(t, CLAVES_INICIO_SERVICIO, val);
    const etiquetaEstado = (val) => etiquetaDe(t, CLAVES_ESTADO_SERVICIO, val);

    // services manager setup
    const services = ref([]);
    const filter = ref("");
    const loading = ref(false);

    function showServiceDetail(service) {
      $q.dialog({
        component: ServiceDetail,
        componentProps: {
          service: service,
          agent_id: props.agent_id,
        },
      }).onOk(getServices);
    }

    async function getServices() {
      loading.value = true;
      services.value = await getAgentServices(props.agent_id);
      loading.value = false;
    }

    async function sendServiceAction(service, action) {
      loading.value = true;

      try {
        const result = await sendAgentServiceAction(
          props.agent_id,
          service.name,
          { sv_action: action },
        );
        notifySuccess(result);
        await getServices();
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    // vue lifecycle hooks
    onMounted(() => {
      if (props.agentPlatform === "windows") getServices();
    });
    return {
      // reactive data
      services,
      filter,
      loading,

      // dialogs
      showServiceDetail,

      // non-reactive data
      columns,
      startupOptions,

      // methods
      getServices,
      sendServiceAction,
      etiquetaInicio,
      etiquetaEstado,
    };
  },
};
</script>
