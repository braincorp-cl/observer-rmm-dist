<template>
  <q-dialog
    ref="dialog"
    @hide="onHide"
    maximized
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card>
      <q-bar>
        <q-btn @click="search" class="q-mr-sm" dense flat push icon="refresh" />
        <q-space />
        {{ $t("alertsOverview.title") }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("alertsOverview.close") }}</q-tooltip>
        </q-btn>
      </q-bar>

      <div class="text-h6 q-pl-sm q-pt-sm">
        {{ $t("alertsOverview.filter") }}
      </div>
      <div class="row">
        <div class="q-pa-sm col-3">
          <q-select
            v-model="clientFilter"
            :options="clientsOptions"
            :label="$t('alertsOverview.clients')"
            multiple
            outlined
            dense
            use-chips
            map-options
            emit-value
          >
            <!-- V2-G08: el nombre del cliente pliega dentro del chip en vez de
                 cortarse con elipsis sin salida. -->
            <template v-slot:selected-item="scope">
              <q-chip
                dense
                removable
                :tabindex="scope.tabindex"
                style="height: auto; max-width: 100%"
                @remove="scope.removeAtIndex(scope.index)"
              >
                <span class="obs-pliega">{{
                  scope.opt.label
                }}</span>
              </q-chip>
            </template>
          </q-select>
        </div>
        <div class="q-pa-sm col-3">
          <q-select
            v-model="severityFilter"
            :options="severityOptions"
            :label="$t('alertsOverview.severity')"
            multiple
            outlined
            dense
            use-chips
            map-options
            emit-value
          />
        </div>
        <div class="q-pa-sm col-2">
          <q-select
            outlined
            dense
            v-model="timeFilter"
            :label="$t('alertsOverview.time')"
            emit-value
            map-options
            :options="timeOptions"
          />
        </div>
        <div class="q-pa-sm col-2">
          <q-checkbox
            outlined
            dense
            v-model="includeSnoozed"
            :label="$t('alertsOverview.includeSnoozed')"
          />
          <q-checkbox
            outlined
            dense
            v-model="includeResolved"
            :label="$t('alertsOverview.includeResolved')"
          />
        </div>
        <div class="q-pa-sm col-2">
          <q-btn
            color="primary"
            :label="$t('alertsOverview.search')"
            @click="search"
          />
        </div>
      </div>

      <q-separator />

      <q-card-section>
        <!-- 050 (V2-G15, lote T sobre 6077156): PATRÓN DE REJILLA
             (composables/rejillaTabla.js). La casilla de selección y los
             botones de resultados y de reactivar eran paradas de TAB por fila,
             también en las filas que el desplazamiento virtual sobre-renderiza
             fuera del contenedor, donde el anillo no se ve. La tabla pasa a ser
             UNA parada (el host de la hora): flechas arriba/abajo mueven la
             fila con `scrollTo` por índice, izquierda/derecha llegan a la
             casilla y a los botones de la fila, y Espacio sobre el host
             selecciona o deselecciona la fila. La casilla de «todas» del
             encabezado sigue siendo su propia parada: el encabezado es
             pegajoso y siempre está a la vista.
             🪤 Esta tabla PAGINA del lado del cliente (25..1000 por página):
             `data-fila` lleva el índice EN LA PÁGINA (`pageIndex`), que es el
             que entiende el `scrollTo` del scroller virtual, no `rowIndex`. -->
        <div @focusin="alEntrarFoco" @keydown="alTeclaRejilla">
          <q-table
            ref="tablaRejilla"
            @virtual-scroll="alDesplazarVirtual"
            :virtual-scroll-item-size="33"
            :virtual-scroll-sticky-size-start="28"
            :table-class="{
              'table-bgcolor': !$q.dark.isActive,
              'table-bgcolor-dark': $q.dark.isActive,
            }"
            class="audit-mgr-tbl-sticky"
            :rows="alerts"
            :columns="columns"
            :rows-per-page-options="[25, 50, 100, 500, 1000]"
            v-model:pagination="pagination"
            :no-data-label="noDataText"
            :visible-columns="visibleColumns"
            v-model:selected="selectedAlerts"
            selection="multiple"
            binary-state-sort
            row-key="id"
            dense
            virtual-scroll
          >
            <template v-slot:top>
              <div class="col-1 q-table__title">
                {{ $t("alertsOverview.alertsTitle") }}
              </div>

              <q-btn-dropdown
                flat
                :label="$t('alertsOverview.bulkActions')"
                :disable="selectedAlerts.length === 0 || includeResolved"
              >
                <q-list dense>
                  <q-item
                    clickable
                    v-close-popup
                    @click="snoozeAlertBulk(selectedAlerts)"
                  >
                    <q-item-section avatar>
                      <q-icon name="alarm_off" />
                    </q-item-section>
                    <q-item-section>
                      <q-item-label>{{
                        $t("alertsOverview.snoozeAlerts")
                      }}</q-item-label>
                    </q-item-section>
                  </q-item>
                  <q-item
                    clickable
                    v-close-popup
                    @click="resolveAlertBulk(selectedAlerts)"
                  >
                    <q-item-section avatar>
                      <q-icon name="flag" />
                    </q-item-section>
                    <q-item-section>
                      <q-item-label>{{
                        $t("alertsOverview.resolveAlerts")
                      }}</q-item-label>
                    </q-item-section>
                  </q-item>
                </q-list>
              </q-btn-dropdown>
            </template>

            <!-- La casilla de selección de la fila, la misma que dibuja Quasar
               por defecto pero fuera del orden de tabulación. -->
            <template v-slot:body-selection="scope">
              <q-checkbox
                v-model="scope.selected"
                tabindex="-1"
                :color="scope.color"
                :dark="scope.dark"
                :dense="scope.dense"
              />
            </template>

            <!-- Host enfocable de la fila: la ÚNICA parada de tabulador de la
               tabla. -->
            <template v-slot:body-cell-alert_time="props">
              <q-td :props="props">
                <span
                  class="obs-rej__host"
                  :data-fila="props.pageIndex"
                  :tabindex="props.pageIndex === filaFoco ? 0 : -1"
                  @focus="filaFoco = props.pageIndex"
                  @keydown.space.prevent="alternarSeleccion(props.row)"
                  >{{ props.value }}</span
                >
              </q-td>
            </template>

            <template v-slot:body-cell-actions="props">
              <q-td :props="props">
                <q-btn
                  v-if="props.row.action_run"
                  flat
                  round
                  dense
                  size="sm"
                  tabindex="-1"
                  icon="mdi-archive-alert"
                  :aria-label="$t('alertsOverview.showFailureResults')"
                  @click="showScriptOutput(props.row, true)"
                >
                  <q-tooltip>{{
                    $t("alertsOverview.showFailureResults")
                  }}</q-tooltip>
                </q-btn>
                <q-btn
                  v-if="props.row.resolved_action_run"
                  flat
                  round
                  dense
                  size="sm"
                  tabindex="-1"
                  icon="mdi-archive-check"
                  :aria-label="$t('alertsOverview.showResolvedResults')"
                  @click="showScriptOutput(props.row, false)"
                >
                  <q-tooltip>{{
                    $t("alertsOverview.showResolvedResults")
                  }}</q-tooltip>
                </q-btn>
                <!-- 🟡 050 V2-G15 (lote W sobre 2e0db1a, Wv1): posponer y resolver
                     eran q-icon con @click, sin tabindex ni role: fuera de TAB y
                     de las flechas de la rejilla. Pasan a q-btn con
                     tabindex="-1" y aria-label, como reactivar. -->
                <q-btn
                  v-if="!props.row.resolved && !props.row.snoozed"
                  flat
                  round
                  dense
                  size="sm"
                  tabindex="-1"
                  icon="snooze"
                  :aria-label="$t('alertsOverview.snoozeAlert')"
                  @click="snoozeAlert(props.row)"
                >
                  <q-tooltip>{{ $t("alertsOverview.snoozeAlert") }}</q-tooltip>
                </q-btn>
                <q-btn
                  v-else-if="!props.row.resolved && props.row.snoozed"
                  flat
                  round
                  dense
                  size="sm"
                  tabindex="-1"
                  icon="alarm_off"
                  :aria-label="$t('alertsOverview.unsnoozeAlert')"
                  @click="unsnoozeAlert(props.row)"
                >
                  <q-tooltip>{{
                    $t("alertsOverview.unsnoozeAlert")
                  }}</q-tooltip>
                </q-btn>
                <q-btn
                  v-if="!props.row.resolved"
                  flat
                  round
                  dense
                  size="sm"
                  tabindex="-1"
                  icon="flag"
                  :aria-label="$t('alertsOverview.resolveAlert')"
                  @click="resolveAlert(props.row)"
                >
                  <q-tooltip>{{ $t("alertsOverview.resolveAlert") }}</q-tooltip>
                </q-btn>
              </q-td>
            </template>

            <template v-slot:body-cell-severity="props">
              <q-td :props="props">
                <q-badge :color="alertColor(props.row.severity)">{{
                  etiquetaSeveridad(props.row.severity)
                }}</q-badge>
              </q-td>
            </template>
          </q-table>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script>
import mixins from "@/mixins/mixins";
import ScriptOutput from "@/components/checks/ScriptOutput.vue";
import { computed } from "vue";
import { useStore } from "vuex";
import { mixinRejillaTabla } from "@/composables/rejillaTabla";
import {
  etiquetaDe,
  CLAVES_SEVERIDAD_ALERTA,
  CLAVES_TIPO_ALERTA,
} from "@/utils/etiquetas";

export default {
  name: "AlertsOverview",
  emits: ["hide"],
  // 🪤 UNA sola clave `mixins`: una segunda PISA a la primera.
  mixins: [mixins, mixinRejillaTabla],
  setup() {
    // setup vuex store
    const store = useStore();
    const formatDate = computed(() => store.getters.formatDate);
    return {
      formatDate,
    };
  },
  data() {
    return {
      alerts: [],
      selectedAlerts: [],
      severityFilter: [],
      clientFilter: [],
      timeFilter: 30,
      includeResolved: false,
      includeSnoozed: false,
      searched: false,
      clientsOptions: [],
      pagination: {
        rowsPerPage: 50,
        sortBy: "alert_time",
        descending: true,
      },
    };
  },
  computed: {
    // 050 (V2-G15, lote T sobre 6077156): contrato del patrón de rejilla.
    rejillaFilas() {
      return this.alerts;
    },
    rejillaRef() {
      return "tablaRejilla";
    },
    severityOptions() {
      return [
        { label: this.$t("alertsOverview.sevInfo"), value: "info" },
        { label: this.$t("alertsOverview.sevWarning"), value: "warning" },
        { label: this.$t("alertsOverview.sevError"), value: "error" },
      ];
    },
    timeOptions() {
      return [
        { value: 1, label: this.$t("alertsOverview.time1Day") },
        { value: 7, label: this.$t("alertsOverview.time1Week") },
        { value: 30, label: this.$t("alertsOverview.time30Days") },
        { value: 90, label: this.$t("alertsOverview.time3Months") },
        { value: 180, label: this.$t("alertsOverview.time6Months") },
        { value: 365, label: this.$t("alertsOverview.time1Year") },
        { value: 0, label: this.$t("alertsOverview.timeEverything") },
      ];
    },
    columns() {
      return [
        {
          name: "alert_time",
          label: this.$t("alertsOverview.colTime"),
          field: "alert_time",
          align: "left",
          sortable: true,
          // V2-G01: marca de tiempo dedicada.
          classes: "mono",
          format: (a) => this.formatDate(a),
        },
        {
          name: "client",
          label: this.$t("alertsOverview.colClient"),
          field: "client",
          align: "left",
          sortable: true,
        },
        {
          name: "site",
          label: this.$t("alertsOverview.colSite"),
          field: "site",
          align: "left",
          sortable: true,
        },
        {
          name: "hostname",
          label: this.$t("alertsOverview.colAgent"),
          field: "hostname",
          align: "left",
          sortable: true,
          // V2-G07: token sin espacios que fijaría el ancho de la columna.
          classes: "obs-break-anywhere",
        },
        {
          name: "alert_type",
          label: this.$t("alertsOverview.colType"),
          field: "alert_type",
          align: "left",
          sortable: true,
          // 050 (V2-G09, lote BA sobre 11c7bae): antes solo se capitalizaba
          // y en español se leía «Availability» o «Check».
          format: (a) => this.etiquetaTipo(a),
        },
        {
          name: "severity",
          label: this.$t("alertsOverview.colSeverity"),
          field: "severity",
          align: "left",
          sort: (a, b) => {
            const severityRank = {
              error: 0,
              warning: 1,
              info: 2,
            };
            return (severityRank[a] ?? 3) - (severityRank[b] ?? 3);
          },
          sortable: true,
        },
        {
          name: "message",
          label: this.$t("alertsOverview.colMessage"),
          field: "message",
          align: "left",
          sortable: true,
        },
        {
          name: "resolved_on",
          label: this.$t("alertsOverview.colResolvedOn"),
          field: "resolved_on",
          align: "left",
          sortable: true,
          // V2-G01: marca de tiempo dedicada.
          classes: "mono",
          format: (a) => this.formatDate(a),
        },
        {
          name: "snoozed_until",
          label: this.$t("alertsOverview.colSnoozedUntil"),
          field: "snoozed_until",
          align: "left",
          sortable: true,
          // V2-G01: marca de tiempo dedicada.
          classes: "mono",
          format: (a) => this.formatDate(a),
        },
        {
          name: "actions",
          label: this.$t("alertsOverview.colActions"),
          align: "left",
        },
      ];
    },
    noDataText() {
      return this.searched
        ? this.$t("alertsOverview.noDataFound")
        : this.$t("alertsOverview.clickSearch");
    },
    visibleColumns() {
      return this.columns.map((column) => {
        if (column.name === "snoozed_until") {
          if (this.includeSnoozed) return column.name;
        } else if (column.name === "resolved_on") {
          if (this.includeResolved) return column.name;
        } else {
          return column.name;
        }
      });
    },
  },
  watch: {
    // 050 (V2-G15, lote T sobre 6077156): al cambiar de página, de orden o de
    // resultados, la fila con la parada de TAB puede no existir en la página
    // nueva y la tabla quedaría sin parada: vuelve a la primera.
    pagination: {
      deep: true,
      handler() {
        this.filaFoco = 0;
      },
    },
    alerts() {
      this.filaFoco = 0;
    },
  },
  methods: {
    // 050 (V2-G09, lote BA sobre 11c7bae): severidad y tipo son conjuntos
    // cerrados (AlertSeverity, AlertType): la celda usa la misma etiqueta que
    // el filtro de severidad, no el valor crudo capitalizado.
    etiquetaSeveridad(val) {
      return etiquetaDe(this.$t, CLAVES_SEVERIDAD_ALERTA, val);
    },
    etiquetaTipo(val) {
      return etiquetaDe(this.$t, CLAVES_TIPO_ALERTA, val);
    },
    // 050 (V2-G15, lote T sobre 6077156): Espacio sobre el host de la fila la
    // selecciona o la deselecciona, igual que la casilla.
    alternarSeleccion(row) {
      const ya = this.selectedAlerts.some((a) => a.id === row.id);
      this.selectedAlerts = ya
        ? this.selectedAlerts.filter((a) => a.id !== row.id)
        : this.selectedAlerts.concat([row]);
    },
    getClients() {
      this.$axios.get("/clients/").then((r) => {
        this.clientsOptions = Object.freeze(
          r.data.map((client) => ({ label: client.name, value: client.id })),
        );
      });
    },
    search() {
      this.$q.loading.show();

      this.selectedAlerts = [];
      this.searched = true;

      let data = {
        snoozedFilter: this.includeSnoozed,
        resolvedFilter: this.includeResolved,
      };

      if (this.clientFilter.length > 0)
        data["clientFilter"] = this.clientFilter;
      if (this.timeFilter) data["timeFilter"] = this.timeFilter;
      if (this.severityFilter.length > 0)
        data["severityFilter"] = this.severityFilter;

      this.$axios
        .patch("/alerts/", data)
        .then((r) => {
          this.$q.loading.hide();
          this.alerts = Object.freeze(r.data);
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    snoozeAlert(alert) {
      this.$q
        .dialog({
          title: this.$t("alertsOverview.snoozeTitle"),
          message: this.$t("alertsOverview.snoozeMessage"),
          prompt: {
            model: "",
            type: "number",
            isValid: (val) => !!val && val > 0 && val < 9999,
          },
          cancel: true,
        })
        .onOk((days) => {
          this.$q.loading.show();

          const data = {
            id: alert.id,
            type: "snooze",
            snooze_days: days,
          };

          this.$axios
            .put(`alerts/${alert.id}/`, data)
            .then(() => {
              this.search();
              this.$q.loading.hide();
              this.notifySuccess(
                this.$t("alertsOverview.snoozedForDays", { days }),
              );
            })
            .catch(() => {
              this.$q.loading.hide();
            });
        });
    },
    unsnoozeAlert(alert) {
      this.$q.loading.show();

      const data = {
        id: alert.id,
        type: "unsnooze",
      };

      this.$axios
        .put(`alerts/${alert.id}/`, data)
        .then(() => {
          this.search();
          this.$q.loading.hide();
          this.notifySuccess(this.$t("alertsOverview.unsnoozed"));
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    resolveAlert(alert) {
      this.$q.loading.show();

      const data = {
        id: alert.id,
        type: "resolve",
      };

      this.$axios
        .put(`alerts/${alert.id}/`, data)
        .then(() => {
          this.search();
          this.$q.loading.hide();
          this.notifySuccess(this.$t("alertsOverview.resolved"));
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    resolveAlertBulk(alerts) {
      this.$q.loading.show();

      const data = {
        alerts: alerts.map((alert) => alert.id),
        bulk_action: "resolve",
      };

      this.$axios
        .post("alerts/bulk/", data)
        .then(() => {
          this.search();
          this.$q.loading.hide();
          this.notifySuccess(this.$t("alertsOverview.bulkResolved"));
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    snoozeAlertBulk(alerts) {
      this.$q
        .dialog({
          title: this.$t("alertsOverview.snoozeTitle"),
          message: this.$t("alertsOverview.snoozeMessage"),
          prompt: {
            model: "",
            type: "number",
            isValid: (val) => !!val && val > 0 && val < 9999,
          },
          cancel: true,
        })
        .onOk((days) => {
          this.$q.loading.show();

          const data = {
            alerts: alerts.map((alert) => alert.id),
            bulk_action: "snooze",
            snooze_days: days,
          };

          this.$axios
            .post("alerts/bulk/", data)
            .then(() => {
              this.search();
              this.$q.loading.hide();
              this.notifySuccess(
                this.$t("alertsOverview.bulkSnoozedForDays", { days }),
              );
            })
            .catch(() => {
              this.$q.loading.hide();
            });
        });
    },
    showScriptOutput(alert, failure = false) {
      let results = {};
      if (failure) {
        results.readable_desc = this.$t("alertsOverview.failureActionResults", {
          type: this.etiquetaTipo(alert.alert_type),
        });
        results.execution_time = alert.action_execution_time;
        results.retcode = alert.action_retcode;
        results.stdout = alert.action_stdout;
        results.errout = alert.action_errout;
        results.last_run = alert.action_run;
      } else {
        results.readable_desc = this.$t(
          "alertsOverview.resolvedActionResults",
          { type: this.etiquetaTipo(alert.alert_type) },
        );
        results.execution_time = alert.resolved_action_execution_time;
        results.retcode = alert.resolved_action_retcode;
        results.stdout = alert.resolved_action_stdout;
        results.errout = alert.resolved_action_errout;
        results.last_run = alert.resolved_action_run;
      }

      this.$q.dialog({
        component: ScriptOutput,
        componentProps: {
          scriptInfo: results,
        },
      });
    },
    alertColor(severity) {
      if (severity === "error") {
        return "negative";
      }
      if (severity === "warning") {
        return "warning";
      }
      if (severity === "info") {
        return "info";
      }
    },
    show() {
      this.$refs.dialog.show();
    },
    hide() {
      this.$refs.dialog.hide();
    },
    onHide() {
      this.$emit("hide");
    },
  },
  mounted() {
    this.getClients();
  },
};
</script>
