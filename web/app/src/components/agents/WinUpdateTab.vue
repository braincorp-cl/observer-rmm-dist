<template>
  <div v-if="!selectedAgent" class="q-pa-sm">
    {{ $t("agentTabs.noAgentSelected") }}
  </div>
  <div v-else-if="agentPlatform.toLowerCase() !== 'windows'" class="q-pa-sm">
    {{ $t("agentTabs.common.windowsOnly") }}
  </div>
  <div v-else>
    <!-- 050 (V2-G15, lote T sobre 6077156): PATRÓN DE REJILLA
         (composables/rejillaTabla.js). El botón de política y el enlace de la
         descripción eran una parada de TAB por fila, también en las filas que
         el desplazamiento virtual sobre-renderiza fuera del contenedor, donde
         el anillo no se ve. La tabla pasa a ser UNA parada (el host del
         nombre): flechas arriba/abajo mueven la fila con `scrollTo` por
         índice, izquierda/derecha llegan al botón de política y al enlace,
         Enter/Espacio abren el detalle y la tecla Menú abre el menú contextual
         de la fila. Los oyentes de la raíz atajan el foco que el reciclaje
         sube al scroller. -->
    <div @focusin="alEntrarFoco" @keydown="alTeclaRejilla">
      <q-table
        ref="tablaRejilla"
        @virtual-scroll="alDesplazarVirtual"
        :virtual-scroll-item-size="33"
        :virtual-scroll-sticky-size-start="28"
        dense
        :table-class="{
          'table-bgcolor': !$q.dark.isActive,
          'table-bgcolor-dark': $q.dark.isActive,
        }"
        class="tabs-tbl-sticky"
        :style="{ 'max-height': tabHeight }"
        :rows="updates"
        :columns="columns"
        v-model:pagination="pagination"
        :filter="filter"
        row-key="id"
        binary-state-sort
        virtual-scroll
        :loading="loading"
        :rows-per-page-options="[0]"
        :no-data-label="$t('agentTabs.patches.noUpdates')"
      >
        <template v-slot:top>
          <q-btn
            dense
            flat
            push
            @click="getUpdates"
            icon="refresh"
            class="q-mr-sm"
          />
          <q-btn
            :label="$t('agentTabs.patches.runUpdateScan')"
            dense
            flat
            push
            no-caps
            @click="updateScan"
            class="q-mr-sm"
          />
          <q-btn
            :label="$t('agentTabs.patches.installApproved')"
            dense
            flat
            push
            no-caps
            @click="installUpdates"
            class="q-mr-sm"
          />
          <q-space />

          <q-input
            v-model="filter"
            outlined
            :label="$t('agentTabs.common.search')"
            dense
            clearable
            class="q-pr-sm"
          >
            <template v-slot:prepend>
              <q-icon name="search" />
            </template>
          </q-input>
          <!-- 050 (lote BA, dudoso de WinUpdateTab:84): ExportTableBtn sí aplica
               el `format` de cada columna (utils/csv.js), pero las columnas de
               la tabla no lo tenían y se exportaban «approve», «true» y
               «Critical». La exportación lleva sus propias columnas con el
               mismo texto que la tabla; la tabla no cambia. -->
          <export-table-btn :data="updates" :columns="columnasExportacion" />
        </template>

        <template v-slot:loading>
          <q-inner-loading showing color="secondary" />
        </template>

        <template v-slot:body="props">
          <q-tr :props="props">
            <q-menu context-menu>
              <q-list dense style="min-width: 100px">
                <q-item
                  v-if="!props.row.installed"
                  clickable
                  v-close-popup
                  @click="editWinUpdate(props.row.id, 'inherit')"
                >
                  <q-item-section>{{
                    $t("agentTabs.patches.inherit")
                  }}</q-item-section>
                </q-item>
                <q-item
                  v-if="!props.row.installed"
                  clickable
                  v-close-popup
                  @click="editWinUpdate(props.row.id, 'approve')"
                >
                  <q-item-section>{{
                    $t("agentTabs.patches.approve")
                  }}</q-item-section>
                </q-item>
                <q-item
                  v-if="!props.row.installed"
                  clickable
                  v-close-popup
                  @click="editWinUpdate(props.row.id, 'ignore')"
                >
                  <q-item-section>{{
                    $t("agentTabs.patches.ignore")
                  }}</q-item-section>
                </q-item>
                <q-item
                  v-if="!props.row.installed"
                  clickable
                  v-close-popup
                  @click="editWinUpdate(props.row.id, 'nothing')"
                >
                  <q-item-section>{{
                    $t("agentTabs.patches.doNothing")
                  }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
            <!-- policy -->
            <!-- 🔴 050 V2-G06/V2-G08 (enmienda 2026-12-09, lote AG sobre 6ef1f7d): la
                 política de la actualización (un valor configurado) y su estado solo
                 vivían en el tooltip del ícono. Cada ícono es ancla v-dato-tip
                 (tabindex -1 en la rejilla, las flechas llegan; tooltip al foco). -->
            <q-td>
              <q-icon
                v-if="props.row.action === 'nothing'"
                v-dato-tip="$t('agentTabs.patches.doNothing')"
                name="fiber_manual_record"
              >
                <q-tooltip>{{ $t("agentTabs.patches.doNothing") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.row.action === 'approve'"
                v-dato-tip="$t('agentTabs.patches.approve')"
                name="fas fa-check"
                class="obs-icon-neutral"
              >
                <!-- 🔴 V2-G05 (lote AU sobre 3352c85): «Aprobar» también es una
                     política configurada, como «Ignorar». -->
                <q-tooltip>{{ $t("agentTabs.patches.approve") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.row.action === 'ignore'"
                v-dato-tip="$t('agentTabs.patches.ignore')"
                name="fas fa-ban"
                class="obs-icon-neutral"
              >
                <!-- 🔴 V2-G05 (decisión del usuario 2026-12-17, lote AN sobre 6fd658b): «Ignorar» es una política
                     configurada, no un estado: sin el rojo de v1; el glifo y el
                     dato ya dicen el valor. -->
                <q-tooltip>{{ $t("agentTabs.patches.ignore") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.row.action === 'inherit'"
                v-dato-tip="$t('agentTabs.patches.inherit')"
                name="fas fa-sitemap"
                class="obs-icon-neutral"
              >
                <q-tooltip>{{ $t("agentTabs.patches.inherit") }}</q-tooltip>
              </q-icon>
              <!-- V2-G15: vía de teclado al mismo menú de política del clic derecho -->
              <q-btn
                v-if="!props.row.installed"
                flat
                dense
                round
                size="sm"
                tabindex="-1"
                icon="more_vert"
                :aria-label="$t('agentTabs.patches.changePolicy')"
              >
                <q-menu>
                  <q-list dense style="min-width: 100px">
                    <q-item
                      v-for="op in [
                        ['inherit', 'inherit'],
                        ['approve', 'approve'],
                        ['ignore', 'ignore'],
                        ['nothing', 'doNothing'],
                      ]"
                      :key="op[0]"
                      clickable
                      v-close-popup
                      @click="editWinUpdate(props.row.id, op[0])"
                    >
                      <q-item-section>{{
                        $t("agentTabs.patches." + op[1])
                      }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </q-btn>
            </q-td>
            <q-td>
              <q-icon
                v-if="props.row.installed"
                v-dato-tip="$t('agentTabs.patches.installed')"
                name="fas fa-check"
                :color="dash_positive_color"
              >
                <q-tooltip>{{ $t("agentTabs.patches.installed") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.row.action == 'approve'"
                v-dato-tip="$t('agentTabs.patches.pending')"
                name="fas fa-tasks"
                color="info"
              >
                <q-tooltip>{{ $t("agentTabs.patches.pending") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.row.action == 'ignore'"
                v-dato-tip="$t('agentTabs.patches.ignored')"
                name="fas fa-ban"
                class="obs-icon-neutral"
              >
                <!-- V2-G05: mismo dato que la política «Ignorar» (action ===
                     'ignore'); no es un error, va neutro como ella. -->
                <q-tooltip>{{ $t("agentTabs.patches.ignored") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else
                v-dato-tip="$t('agentTabs.patches.missing')"
                name="fas fa-exclamation"
                :color="dash_warning_color"
              >
                <q-tooltip>{{ $t("agentTabs.patches.missing") }}</q-tooltip>
              </q-icon>
            </q-td>
            <!-- 050 (V2-G09, lote BA): severidad MSRC, conjunto cerrado. -->
            <q-td>{{ etiquetaSeveridad(props.row.severity) }}</q-td>
            <!-- 046 (UI-I03): el texto recortado se lee completo en el tooltip,
               como en Tareas y Chequeos. -->
            <!-- 050 (V2-G06, tanda wf_cac6ae22-99a sobre b6ed113): el título y la
                 descripción se cortan EN CÓDIGO a 50 con «...» y el KB y la versión
                 solo quedaban en el tooltip del ratón. Con v-dato-tip:padre el foco
                 (TAB al host, flechas al enlace) abre ese mismo tooltip y el nombre
                 accesible lleva el texto entero; Enter abre el detalle completo. -->
            <!-- Host enfocable de la fila: la ÚNICA parada de tabulador de la
               tabla. -->
            <q-td
              ><span
                class="obs-rej__host"
                :data-fila="props.rowIndex"
                :tabindex="props.rowIndex === filaFoco ? 0 : -1"
                @focus="filaFoco = props.rowIndex"
                @keydown.enter.prevent="showUpdateDetails(props.row)"
                @keydown.space.prevent="showUpdateDetails(props.row)"
                v-dato-tip:padre.opcional="largo(props.row.title)"
                >{{ truncateText(props.row.title, 50) }}</span
              >
              <q-tooltip v-if="(props.row.title || '').length > 50">{{
                props.row.title
              }}</q-tooltip>
            </q-td>
            <q-td>
              <a
                href="#"
                class="obs-mgr__link"
                tabindex="-1"
                @click.prevent="showUpdateDetails(props.row)"
                v-dato-tip:padre.opcional="largo(props.row.description)"
                >{{ truncateText(props.row.description, 50) }}</a
              >
              <q-tooltip v-if="(props.row.description || '').length > 50">{{
                props.row.description
              }}</q-tooltip>
            </q-td>
            <q-td class="mono">{{ formatDate(props.row.date_installed) }}</q-td>
          </q-tr>
        </template>
      </q-table>
    </div>
  </div>
</template>

<script>
// composition imports
import { ref, computed, watch, inject, onMounted } from "vue";
import { useStore } from "vuex";
import { useQuasar } from "quasar";
import { useI18n } from "vue-i18n";
import {
  fetchAgentUpdates,
  editAgentUpdate,
  runAgentUpdateScan,
  runAgentUpdateInstall,
} from "@/api/winupdates";
import { notifySuccess } from "@/utils/notify";
import { truncateText } from "@/utils/format";
import {
  etiquetaDe,
  CLAVES_ACCION_PARCHE,
  CLAVES_SEVERIDAD_PARCHE,
} from "@/utils/etiquetas";
import { usarRejillaTabla } from "@/composables/rejillaTabla";

// ui imports
import ExportTableBtn from "@/components/ui/ExportTableBtn.vue";
import WinUpdateDialog from "@/components/ui/WinUpdateDialog.vue";

export default {
  name: "WindowsUpdates",
  components: { ExportTableBtn },
  setup() {
    const { t } = useI18n();

    // table columns (computed so labels follow the active locale)
    const columns = computed(() => [
      {
        name: "action",
        field: "action",
        align: "left",
      },
      {
        name: "installed",
        field: "installed",
        align: "left",
      },
      {
        name: "severity",
        label: t("agentTabs.patches.colSeverity"),
        field: "severity",
        align: "left",
        sortable: true,
      },
      {
        name: "title",
        label: t("agentTabs.patches.colName"),
        field: "title",
        align: "left",
        sortable: true,
      },
      {
        name: "description",
        label: t("agentTabs.patches.colMoreInfo"),
        field: "description",
        align: "left",
        sortable: true,
      },
      {
        name: "date_installed",
        label: t("agentTabs.patches.colInstalledOn"),
        field: "date_installed",
        align: "left",
        sortable: true,
      },
    ]);

    // Severidad MSRC («Critical», «Important»…); sin severidad, «Otra».
    function etiquetaSeveridad(val) {
      return val
        ? etiquetaDe(t, CLAVES_SEVERIDAD_PARCHE, val)
        : t("agentTabs.patches.other");
    }

    // El estado que pintan los íconos de la segunda columna, en texto.
    function estadoDe(row) {
      if (row.installed) return t("agentTabs.patches.installed");
      if (row.action === "approve") return t("agentTabs.patches.pending");
      if (row.action === "ignore") return t("agentTabs.patches.ignored");
      return t("agentTabs.patches.missing");
    }

    // Las columnas de política y estado de la tabla son íconos sin rótulo: la
    // exportación lleva su texto (el del tooltip) y una cabecera.
    const columnasExportacion = computed(() =>
      columns.value.map((c) => {
        if (c.name === "action")
          return {
            ...c,
            label: t("agentTabs.patches.colPolicy"),
            format: (v) => etiquetaDe(t, CLAVES_ACCION_PARCHE, v),
          };
        if (c.name === "installed")
          return {
            ...c,
            label: t("agentTabs.patches.colStatus"),
            field: (row) => estadoDe(row),
          };
        if (c.name === "severity") return { ...c, format: etiquetaSeveridad };
        return c;
      }),
    );

    // setup vuex
    const store = useStore();
    const selectedAgent = computed(() => store.state.selectedRow);
    const tabHeight = computed(() => store.state.tabHeight);
    const agentPlatform = computed(() => store.state.agentPlatform);
    const formatDate = computed(() => store.getters.formatDate);
    const dash_positive_color = computed(() => store.state.dash_positive_color);
    const dash_negative_color = computed(() => store.state.dash_negative_color);
    const dash_warning_color = computed(() => store.state.dash_warning_color);

    // setup quasar
    const $q = useQuasar();

    // inject function to refresh dashboard
    const refreshDashboard = inject("refreshDashboard");

    // setup win update tab component
    const updates = ref([]);
    const filter = ref("");
    const pagination = ref({
      rowsPerPage: 0,
      sortBy: "installed",
      descending: false,
    });
    const loading = ref(false);

    // 050 (V2-G15, lote T sobre 6077156): rejilla de teclado sobre la tabla
    // virtual.
    const tablaRejilla = ref(null);
    const { filaFoco, alEntrarFoco, alTeclaRejilla, alDesplazarVirtual } =
      usarRejillaTabla({
        refTabla: tablaRejilla,
        filas: () => updates.value,
      });

    async function getUpdates() {
      loading.value = true;
      updates.value = await fetchAgentUpdates(selectedAgent.value);
      loading.value = false;
    }

    async function editWinUpdate(pk, action) {
      loading.value = true;
      try {
        const result = await editAgentUpdate(pk, { action: action });
        await getUpdates(selectedAgent.value);
        notifySuccess(result);
        refreshDashboard();
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    async function updateScan() {
      loading.value = true;
      try {
        const result = await runAgentUpdateScan(selectedAgent.value);
        notifySuccess(result);
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    async function installUpdates() {
      loading.value = true;
      try {
        const result = await runAgentUpdateInstall(selectedAgent.value);
        notifySuccess(result);
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    // El texto entero solo cuando la celda lo corta (truncateText a 50).
    const largo = (txt) => ((txt || "").length > 50 ? txt : "");

    function showUpdateDetails(update) {
      $q.dialog({
        component: WinUpdateDialog,
        componentProps: {
          title: update.title,
          dialogStyle: { width: "80vw", maxWidth: "85vw" },
          categories: update.categories,
          description: update.description,
          supportUrls: update.more_info_urls,
        },
      });
    }

    watch(selectedAgent, (newValue) => {
      if (newValue) {
        getUpdates();
      }
    });

    // vue lifecycle hooks
    onMounted(() => {
      if (selectedAgent.value) getUpdates();
    });

    return {
      // reactive data
      updates,
      filter,
      pagination,
      loading,
      selectedAgent,
      tabHeight,
      agentPlatform,
      dash_positive_color,
      dash_warning_color,
      dash_negative_color,

      // 050 (V2-G15): rejilla de teclado
      tablaRejilla,
      filaFoco,
      alEntrarFoco,
      alTeclaRejilla,
      alDesplazarVirtual,

      // non-reactive data
      columns,
      columnasExportacion,
      etiquetaSeveridad,

      // methods
      getUpdates,
      editWinUpdate,
      updateScan,
      installUpdates,
      showUpdateDetails,
      notifySuccess,
      truncateText,
      largo,
      formatDate,
    };
  },
};
</script>
