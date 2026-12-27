<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="q-dialog-plugin" style="min-width: 80vw">
      <!-- V2-G06 (sondas f5df9ee, c178): el nombre del chequeo es dato libre
           (hasta 255 caracteres): el título pliega y la barra crece. -->
      <q-bar class="obs-bar-pliega">
        <div class="obs-bar-pliega__titulo">{{ evtLogData.readable_desc }}</div>
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("eventLogCheckOutput.close") }}</q-tooltip>
        </q-btn>
      </q-bar>
      <div v-if="evtLogData.check_result.extra_details !== null">
        <q-table
          dense
          style="height: 65vh"
          :table-class="{
            'table-bgcolor': !$q.dark.isActive,
            'table-bgcolor-dark': $q.dark.isActive,
          }"
          class="tabs-tbl-sticky"
          :filter="filter"
          :rows="evtLogData.check_result.extra_details.log"
          :columns="columns"
          v-model:pagination="pagination"
          row-key="uid"
          binary-state-sort
          virtual-scroll
          :rows-per-page-options="[0]"
          :no-data-label="$t('eventLogCheckOutput.noEventLogs')"
        >
          <!-- V2-G15: cabeceras ordenables alcanzables con TAB y activables con
               Enter/Espacio; aria-sort conserva la semántica de columnheader. -->
          <template v-slot:header-cell="props">
            <q-th
              :props="props"
              :tabindex="props.col.sortable ? 0 : undefined"
              :aria-sort="
                props.col.sortable
                  ? pagination.sortBy === props.col.name
                    ? pagination.descending
                      ? 'descending'
                      : 'ascending'
                    : 'none'
                  : undefined
              "
              @keydown.enter.space.prevent.stop="
                props.col.sortable && props.sort(props.col)
              "
              >{{ props.col.label }}</q-th
            >
          </template>
          <template v-slot:top>
            <q-space />
            <q-input
              v-model="filter"
              outlined
              :label="$t('eventLogCheckOutput.search')"
              dense
              clearable
              class="q-pr-sm"
            >
              <template v-slot:prepend>
                <q-icon name="search" />
              </template>
            </q-input>
            <export-table-btn
              :data="evtLogData.check_result.extra_details.log"
              :columns="columns"
            />
          </template>
        </q-table>
      </div>
      <div v-else>{{ $t("eventLogCheckOutput.notRunYet") }}</div>
    </q-card>
  </q-dialog>
</template>

<script>
// composition imports
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useDialogPluginComponent } from "quasar";
import { etiquetaDe, CLAVES_TIPO_EVENTO } from "@/utils/etiquetas";

//ui imports
import ExportTableBtn from "@/components/ui/ExportTableBtn.vue";

export default {
  name: "EventLogCheckOutput",
  components: { ExportTableBtn },
  emits: [...useDialogPluginComponent.emits],
  props: { evtLogData: !Object },
  setup() {
    // setup quasar
    const { dialogRef, onDialogHide } = useDialogPluginComponent();
    const { t } = useI18n();

    // static data
    const columns = computed(() => [
      {
        name: "eventType",
        label: t("eventLogCheckOutput.colType"),
        field: "eventType",
        align: "left",
        sortable: true,
        // 050 (V2-G09, lote BA sobre 11c7bae): tipo de evento de Windows,
        // conjunto cerrado (EvtLogTypes); la celda y la exportación lo pintaban
        // crudo («AUDIT_FAILURE»).
        format: (val) => etiquetaDe(t, CLAVES_TIPO_EVENTO, val),
      },
      {
        name: "source",
        label: t("eventLogCheckOutput.colSource"),
        field: "source",
        align: "left",
        sortable: true,
      },
      {
        name: "eventID",
        label: t("eventLogCheckOutput.colEventId"),
        field: "eventID",
        align: "left",
        sortable: true,
        classes: "mono",
      },
      {
        name: "time",
        label: t("eventLogCheckOutput.colTime"),
        field: "time",
        align: "left",
        sortable: true,
        classes: "mono",
      },
      {
        name: "message",
        label: t("eventLogCheckOutput.colMessage"),
        field: "message",
        align: "left",
        sortable: true,
        // 🟡 050 V2-G06 (lote AB sobre 9c50c59, F9/F10): el mensaje trae rutas y
        // URL sin espacios; la columna las parte (opt-in global desde 9c50c59).
        classes: "obs-break-anywhere",
      },
    ]);

    const filter = ref("");
    const pagination = ref({
      rowsPerPage: 0,
      sortBy: "time",
      descending: true,
    });

    return {
      // reactive data
      filter,
      pagination,

      // non-reactive data
      columns,

      // quasar dialog
      dialogRef,
      onDialogHide,
    };
  },
};
</script>
