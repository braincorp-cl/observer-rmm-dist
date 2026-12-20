<template>
  <q-dialog ref="dialog" @hide="onHide">
    <q-card
      class="q-dialog-plugin obs-check-graph"
      :class="{ 'obs-check-graph--pct': isPercentCheck }"
      style="min-width: 80vw; min-height: 65vh; overflow-x: hidden"
    >
      <!-- V2-G06 (wf-grupos 609e44b, c210): «Historial de {desc}» lleva el
           nombre del script (hasta 255): el título pliega y la barra crece. -->
      <q-bar class="obs-bar-pliega">
        <q-btn
          @click="getChartData"
          class="q-mr-sm"
          dense
          flat
          push
          icon="refresh"
        />
        <div class="obs-bar-pliega__titulo">{{ title }}</div>
        <q-space />
        <!-- 050 (V2-G15): la barra propia de ApexCharts (div sin tabindex) se
             apaga; la descarga, que era su única acción sin otro control,
             pasa a un q-btn alcanzable con el tabulador. Abre los tres formatos
             que daba v1 (decisión del usuario 2026-12-17, lote AL). -->
        <q-btn
          v-if="showChart"
          dense
          flat
          icon="download"
          :aria-label="$t('checkGraph.download')"
          aria-haspopup="menu"
        >
          <q-tooltip>{{ $t("checkGraph.download") }}</q-tooltip>
          <q-menu auto-close>
            <q-list dense>
              <q-item clickable @click="descargar('svg')">
                <q-item-section>{{
                  $t("checkGraph.downloadSvg")
                }}</q-item-section>
              </q-item>
              <q-item clickable @click="descargar('png')">
                <q-item-section>{{
                  $t("checkGraph.downloadPng")
                }}</q-item-section>
              </q-item>
              <q-item clickable @click="descargar('csv')">
                <q-item-section>{{
                  $t("checkGraph.downloadCsv")
                }}</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("checkGraph.close") }}</q-tooltip>
        </q-btn>
      </q-bar>
      <div class="row">
        <span v-if="!showChart" class="q-pa-md">{{
          $t("checkGraph.noData")
        }}</span>
        <q-space />
        <q-select
          v-model="timeFilter"
          emit-value
          map-options
          style="width: 200px"
          :options="timeFilterOptions"
          outlined
          dense
          class="q-pr-md q-pt-md"
          @update:model-value="getChartData"
        />
        <!-- 050 (lote AD, decisión del usuario 2026-12-12): el dato de cada
             ejecución (retcode, salidas, duración) solo vivía en el tooltip de
             ApexCharts, que no tiene vía de teclado. «Ver datos» despliega bajo
             el gráfico una tabla con las mismas ejecuciones. -->
        <q-btn
          v-if="showChart"
          flat
          dense
          no-caps
          color="primary"
          class="q-mr-md q-mt-md"
          :aria-expanded="verDatos ? 'true' : 'false'"
          :label="verDatos ? $t('checkGraph.hideData') : $t('checkGraph.viewData')"
          @click="verDatos = !verDatos"
        />
      </div>
      <apexchart
        ref="chart"
        v-if="showChart"
        class="q-pt-md"
        type="line"
        height="70%"
        :options="chartOptions"
        :series="[{ name: seriesName, data: history }]"
      />
      <q-card-section v-if="showChart && verDatos" class="q-pt-none">
        <q-table
          class="obs-check-graph__datos"
          :rows="filasDatos"
          :columns="columnasDatos"
          row-key="i"
          dense
          flat
          :pagination="{ rowsPerPage: 25 }"
          :rows-per-page-options="[25, 50, 100]"
        >
          <template #body-cell="props">
            <q-td :props="props">
              <!-- V2-G08: la salida se corta a 60 con marca y su valor entero
                   se abre con clic, Enter o Espacio; además va en el title
                   (🔴 tanda wf_04a4bb5f-596: el diálogo no es su tooltip). -->
              <span
                v-if="SALIDAS.includes(props.col.name) && props.value && props.value.length > 60"
                role="button"
                tabindex="0"
                class="text-primary obs-check-graph__corte"
                style="cursor: pointer; text-decoration: underline"
                :title="props.value"
                @click="verValor(props.col.label, props.value)"
                @keydown.enter.prevent="verValor(props.col.label, props.value)"
                @keydown.space.prevent="verValor(props.col.label, props.value)"
                >{{ truncateText(props.value, 60) }}</span
              >
              <span v-else>{{ conMarcaDeCorte(props.col.name, props.value) }}</span>
            </q-td>
          </template>
        </q-table>
        <div v-if="hayCorteServidor" class="text-caption obs-text-muted q-mt-sm">
          {{ $t("checkGraph.serverCut", { n: LARGO_SERVIDOR }) }}
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
<script>
import VueApexCharts from "vue3-apexcharts";
import { getCssVar } from "quasar";
import { truncateText } from "@/utils/format";

// 046 (UI-D02): los colores del gráfico salen de los tokens del tema y no de
// hex literales (el azul previo al rebranding y el rojo/ámbar de Quasar no
// seguían al tema). Mismo patrón que AgentLocationDialog/LostCaseTimelineDialog.
function obsToken(name) {
  return getComputedStyle(document.body).getPropertyValue(name).trim();
}

// 050 (V2-G01): el formatter del tooltip concatena HTML; los valores crudos
// del agente se escapan antes de insertarlos.
function escapeHtml(v) {
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// V2-G01 (tanda 9e327c5): hora («16:00», «18:49:00») o porcentaje («80%»).
const DATO_EJE = /^(\d{1,2}:\d{2}(:\d{2})?|-?\d+(\.\d+)?\s?%)$/;
function marcarEjes(ctx) {
  const raiz = ctx && ctx.el;
  if (!raiz) return;
  // 🪤 el <text> de ApexCharts trae <tspan> con la marca y un <title> con la
  // misma marca: su textContent es «20:0020:00». Se lee sólo el tspan.
  raiz.querySelectorAll(".apexcharts-xaxis-label, .apexcharts-yaxis-label").forEach((t) => {
    const marca = [...t.querySelectorAll("tspan")].map((x) => x.textContent).join("") || t.textContent || "";
    t.classList.toggle("obs-eje-dato", DATO_EJE.test(marca.trim()));
  });
}

export default {
  name: "CheckGraph",
  emits: ["hide", "ok", "cancel"],
  components: {
    apexchart: VueApexCharts,
  },
  props: {
    check: !Object,
  },
  data() {
    return {
      history: [],
      results: [],
      verDatos: false,
      SALIDAS: ["stdout", "errout", "resultado"],
      // 🔴 V2-G08 (tanda wf_f8895506-9ae sobre 3fc50c0): el servidor guarda solo los
      // primeros 60 caracteres de cada salida (checks/models.py). Sin marca, una
      // salida cortada se leía como entera.
      LARGO_SERVIDOR: 60,
      timeFilter: 1,
      chartOptions: {
        tooltip: {
          x: {
            format: "dd MMM h:mm:sst",
          },
        },
        chart: {
          id: "chart2",
          type: "line",
          // 050 (V2-G01): sin esto ApexCharts escribe Helvetica/Arial en cada
          // texto; ejes y rótulos van en Archivo (la pila del body).
          fontFamily: getComputedStyle(document.body).fontFamily,
          // V2-G01 (tanda 9e327c5): las marcas de los ejes que son DATO van en
          // Mono: la hora del eje x (clase 15) y el porcentaje del eje y (clase
          // 11). Una fecha sola («30 Nov») y los rótulos Passing/Failing siguen en
          // Archivo. ApexCharts redibuja los ejes al cambiar tamaño o datos: se
          // marcan en cada montaje y actualización.
          events: {
            mounted: marcarEjes,
            updated: marcarEjes,
          },
          // 050 (V2-G15): sin barra ni zoom por arrastre (sólo ratón).
          toolbar: {
            show: false,
          },
          zoom: {
            enabled: false,
          },
          animations: {
            enabled: false,
          },
        },
        // 050 (V2-G05): la serie es un dato, no una acción: token neutro.
        colors: [obsToken("--obs-text-2")],
        stroke: {
          width: 3,
        },
        dataLabels: {
          enabled: false,
        },
        fill: {
          opacity: 1,
        },
        markers: {
          size: 1,
        },
        xaxis: {
          type: "datetime",
          labels: {
            datetimeUTC: false,
          },
        },
        noData: {
          text: "",
        },
        theme: {
          mode: this.$q.dark.isActive ? "dark" : "light",
        },
      },
    };
  },
  computed: {
    esScript() {
      return this.check && this.check.check_type === "script";
    },
    // 050 (lote AD): las MISMAS ejecuciones que pinta el gráfico (history y
    // results son la misma respuesta), en filas para la tabla «Ver datos».
    hayCorteServidor() {
      return this.filasDatos.some((f) =>
        this.SALIDAS.some((c) => this.llegaAlTope(f[c])),
      );
    },
    filasDatos() {
      return (this.results || []).map((r, i) => {
        const res = r && r.results !== undefined ? r.results : null;
        const fila = { i, x: r ? r.x : null, y: r ? r.y : null };
        if (this.esScript && res && typeof res === "object") {
          fila.retcode = res.retcode;
          fila.execution_time = res.execution_time;
          fila.stdout = res.stdout || "";
          // El servidor lo guarda como `stderr` (checks/models.py); `errout` no
          // llega nunca y la columna salía siempre vacía.
          fila.errout = res.stderr || res.errout || "";
        } else {
          fila.resultado =
            res === null || res === undefined
              ? ""
              : typeof res === "string"
                ? res
                : JSON.stringify(res);
        }
        return fila;
      });
    },
    // 🔴 V2-G01 (tanda wf_5fd58e73-9a6 sobre cb47239): la fecha y hora de cada
    // ejecución es una marca de tiempo compacta en su propia celda (clase 8,
    // enmienda 2026-11-11) ⇒ Mono, igual que retcode (clase 12), duración
    // (clase 15) y salidas (clase 16).
    columnasDatos() {
      const fecha = {
        name: "fecha",
        label: this.$t("checkGraph.colDate"),
        field: "x",
        align: "left",
        classes: "mono",
        format: (v) => (v ? this.$store.getters.formatDate(v) : "—"),
      };
      if (this.esScript) {
        return [
          fecha,
          { name: "retcode", label: this.$t("checkGraph.colReturnCode"), field: "retcode", align: "right", classes: "mono" },
          {
            name: "execution_time",
            label: this.$t("checkGraph.colExecutionTime"),
            field: "execution_time",
            align: "right",
            classes: "mono",
            format: (v) => (v === null || v === undefined ? "—" : this.$t("scriptOutput.secondsValue", { n: v })),
          },
          { name: "stdout", label: this.$t("checkGraph.colStdOut"), field: "stdout", align: "left", classes: "mono" },
          { name: "errout", label: this.$t("checkGraph.colErrOut"), field: "errout", align: "left", classes: "mono" },
        ];
      }
      return [
        fecha,
        { name: "valor", label: this.$t("checkGraph.colValue"), field: "y", align: "right", classes: "mono" },
        { name: "resultado", label: this.$t("checkGraph.colResult"), field: "resultado", align: "left", classes: "mono" },
      ];
    },
    title() {
      return this.$t("checkGraph.title", { desc: this.check.readable_desc });
    },
    timeFilterOptions() {
      return [
        { value: 1, label: this.$t("checkGraph.last24Hours") },
        { value: 7, label: this.$t("checkGraph.last7Days") },
        { value: 30, label: this.$t("checkGraph.last30Days") },
        { value: 0, label: this.$t("checkGraph.everything") },
      ];
    },
    isPercentCheck() {
      return ["cpuload", "memory", "diskspace"].includes(
        this.check.check_type,
      );
    },
    showChart() {
      return !this.$q.loading.isActive && this.history.length > 0;
    },
    seriesName() {
      if (this.check.check_type === "cpuload")
        return this.$t("checkGraph.seriesCpuLoad");
      else if (this.check.check_type === "memory")
        return this.$t("checkGraph.seriesMemory");
      else if (this.check.check_type === "diskspace")
        return this.$t("checkGraph.seriesDiskSpace");
      else if (this.check.check_type === "script")
        return this.$t("checkGraph.seriesScript");
      else if (this.check.check_type === "eventlog")
        return this.$t("checkGraph.seriesStatus");
      else if (this.check.check_type === "winsvc")
        return this.$t("checkGraph.seriesStatus");
      else if (this.check.check_type === "ping")
        return this.$t("checkGraph.seriesStatus");
      else return "";
    },
  },
  methods: {
    truncateText,
    // 050 (lote AD): valor entero de una salida, en un diálogo con <pre> Mono
    // (clase 16). Se escapa: es salida cruda del agente.
    llegaAlTope(valor) {
      return typeof valor === "string" && valor.length === this.LARGO_SERVIDOR;
    },
    conMarcaDeCorte(columna, valor) {
      return this.SALIDAS.includes(columna) && this.llegaAlTope(valor)
        ? `${valor}…`
        : valor;
    },
    verValor(titulo, valor) {
      this.$q.dialog({
        title: titulo,
        message: `<pre class="mono q-ma-none obs-pliega" style="white-space: pre-wrap">${escapeHtml(valor)}</pre>`,
        html: true,
        style: "min-width: 50vw; max-width: 90vw",
      });
    },
    getChartData() {
      this.$q.loading.show();

      this.$axios
        .patch(`/checks/${this.check.check_result.id}/history/`, {
          timeFilter: this.timeFilter,
        })
        .then((r) => {
          this.history = Object.freeze(r.data);

          // save copy of data to reference results in chart tooltip
          if (
            this.check.check_type !== "cpuload" ||
            this.check.check_type !== "memory" ||
            this.check.check_type !== "diskspace"
          ) {
            this.results = Object.freeze(r.data);
          }

          this.$q.loading.hide();
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    // Los mismos exportadores que usaba la barra de ApexCharts en v1; cambia el
    // nombre del archivo, que lleva el título del historial y no «chart2».
    async descargar(formato) {
      const chart = this.$refs.chart?.chart;
      if (!chart) return;
      if (formato === "csv") {
        chart.exportToCSV({ fileName: this.title });
        return;
      }
      const href =
        formato === "svg"
          ? await chart.exports.svgUrl()
          : (await chart.dataURI()).imgURI;
      const a = document.createElement("a");
      a.href = href;
      a.download = `${this.title}.${formato}`;
      a.click();
      if (formato === "svg") setTimeout(() => URL.revokeObjectURL(href), 1000);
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
    this.chartOptions.noData.text = this.$t("checkGraph.noData");

    // create warning and error annotation on chart for certain check types
    if (
      this.check.check_type === "cpuload" ||
      this.check.check_type === "memory" ||
      this.check.check_type === "diskspace"
    ) {
      this.chartOptions["annotations"] = {
        position: "front",
        yaxis: [],
      };

      const cNegative = getCssVar("negative");
      const cWarning = getCssVar("warning");
      const cOnBrand = obsToken("--obs-on-brand");

      // add error threshold line if exists
      if (this.check.error_threshold) {
        this.chartOptions["annotations"]["yaxis"].push({
          y: this.check.error_threshold,
          strokeDashArray: 0,
          borderColor: cNegative,
          label: {
            position: "left",
            offsetX: 100,
            borderColor: cNegative,
            style: {
              color: cOnBrand,
              background: cNegative,
            },
            text: this.$t("checkGraph.errorThreshold"),
          },
        });
      }

      // add warning threshold line depending on check type
      if (this.check.warning_threshold) {
        this.chartOptions["annotations"]["yaxis"].push({
          y: this.check.warning_threshold,
          strokeDashArray: 0,
          borderColor: cWarning,
          label: {
            position: "left",
            offsetX: 100,
            borderColor: cWarning,
            style: {
              color: cOnBrand,
              background: cWarning,
            },
            text: this.$t("checkGraph.warningThreshold"),
          },
        });
      }

      // Set yaxis options
      this.chartOptions["yaxis"] = {
        min: 0,
        max: 100,
        labels: {
          formatter: (val) => {
            return val + "%";
          },
        },
      };

      if (this.check.check_type === "diskspace") {
        this.chartOptions["yaxis"]["reversed"] = true;
      }
    } else {
      // Set the y-axis labels to Failing and Passing
      this.chartOptions["yaxis"] = {
        min: -1,
        max: 2,
        tickAmount: 0,
        reversed: true,
        forceNiceScale: true,
        labels: {
          minWidth: 50,
          formatter: (val) => {
            if (val === 0) return this.$t("checkGraph.passing");
            else if (val === 1) return this.$t("checkGraph.failing");
            else return "";
          },
        },
      };

      // customize the yaxis tooltip to include more information
      this.chartOptions["tooltip"]["y"] = {
        title: {
          formatter: () => {
            return "";
          },
        },
        formatter: (value, { dataPointIndex }) => {
          let formatted = "";
          if (this.check.check_type === "script") {
            // 050 (V2-G01): retcode (clase 12) y stdout/stderr (clase 16) en
            // Mono, fuera del rótulo, que queda en Archivo.
            formatted +=
              this.$t("checkGraph.returnCode") +
              '<span class="mono">' +
              escapeHtml(this.results[dataPointIndex].results.retcode) +
              "</span><br/>";
            formatted +=
              this.$t("checkGraph.stdOut") +
              '<pre class="mono q-ma-none">' +
              escapeHtml(this.results[dataPointIndex].results.stdout) +
              "</pre>";
            formatted +=
              this.$t("checkGraph.errOut") +
              '<pre class="mono q-ma-none">' +
              escapeHtml(
                this.results[dataPointIndex].results.stderr ||
                  this.results[dataPointIndex].results.errout ||
                  "",
              ) +
              "</pre>";
            // V2-G01 (tanda 9e327c5): la duración va en Mono (clase 15), igual
            // que en «Salida del script».
            formatted +=
              this.$t("checkGraph.executionTime") +
              '<span class="mono">' +
              escapeHtml(this.results[dataPointIndex].results.execution_time) +
              "</span><br/>";
          } else if (this.check.check_type === "ping") {
            // 050 (V2-G01): la salida del ping es salida cruda (clase 16).
            formatted +=
              '<pre class="mono q-ma-none">' +
              escapeHtml(this.results[dataPointIndex].results) +
              "</pre>";
          } else {
            // Dato del agente dentro del HTML del tooltip: escapado como las
            // otras ramas (lote AO sobre 6fd658b).
            formatted += escapeHtml(this.results[dataPointIndex].results);
          }

          return formatted;
        },
      };
    }

    this.getChartData();
  },
};
</script>
