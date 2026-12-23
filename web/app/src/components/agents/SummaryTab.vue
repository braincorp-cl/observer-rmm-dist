<template>
  <div v-if="!selectedAgent" class="q-pa-sm">
    {{ $t("agentTabs.noAgentSelected") }}
  </div>
  <div v-else-if="!summary && loading" class="q-pa-md flex flex-center">
    <q-circular-progress
      indeterminate
      size="50px"
      color="secondary"
      class="q-ma-md"
    />
  </div>
  <div v-else-if="summary" class="q-pa-sm">
    <!-- 046: en el espacio 1c esta barra vive en AgentHeader (prop embedded). -->
    <q-bar v-if="!embedded" dense style="background-color: transparent">
      <q-btn
        dense
        flat
        size="md"
        class="q-mr-sm"
        icon="refresh"
        @click="refreshSummary"
      />
      <!-- 050 V2-G06/V2-G08 (decisión del usuario 2026-12-15, lote AG sobre
           6ef1f7d): el estado «atrasado» solo vivía en el tooltip; ancla v-dato-tip
           como las ramas en línea y desconectado. -->
      <q-icon
        v-if="summary.status === 'overdue'"
        v-dato-tip="$t('agentTabs.summary.agentOverdue')"
        name="fas fa-signal"
        size="1.2em"
        :color="dash_negative_color"
        class="q-mr-sm"
      >
        <q-tooltip>{{ $t("agentTabs.summary.agentOverdue") }}</q-tooltip>
      </q-icon>
      <q-icon
        v-else-if="summary.status === 'offline'"
        v-dato-tip="store.getters.formatDate(summary.last_seen)"
        name="fas fa-signal"
        size="1.2em"
        :color="dash_warning_color"
        class="q-mr-sm"
      >
        <q-tooltip class="mono">{{
          store.getters.formatDate(summary.last_seen)
        }}</q-tooltip>
      </q-icon>
      <q-icon
        v-else
        v-dato-tip="store.getters.formatDate(summary.last_seen)"
        name="fas fa-signal"
        size="1.2em"
        :color="dash_positive_color"
        class="q-mr-sm"
      >
        <q-tooltip class="mono">{{
          store.getters.formatDate(summary.last_seen)
        }}</q-tooltip>
      </q-icon>
      <b>{{ summary.hostname }}</b>
      <span v-if="summary.maintenance_mode" class="q-mr-sm">
        <!--
          Feature 036: el badge deja de ser un dato mudo; el tooltip dice desde
          cuándo y quién lo activó. `since` nulo se muestra como "desconocido",
          nunca como una fecha inventada.
          🔴 050 V2-G05 (lote AP sobre 7cd15f3, decisión del usuario 2026-12-18):
          el modo mantenimiento es configuración; el badge va neutro.
        -->
        <q-badge
          color="grey"
          class="obs-chip-neutral"
          v-dato-tip="
            [
              $t('agentTabs.summary.maintenanceMode'),
              $t('agentTable.maintenanceSince', {
                since: summary.maintenance_mode_since
                  ? store.getters.formatDate(summary.maintenance_mode_since)
                  : $t('agentTable.maintenanceUnknown'),
              }),
              $t('agentTable.maintenanceBy', {
                by:
                  summary.maintenance_mode_by ||
                  $t('agentTable.maintenanceUnknown'),
              }),
            ].join(' · ')
          "
        >
          {{ $t("agentTabs.summary.maintenanceMode") }}
          <q-tooltip>
            <!-- 🔴 050 V2-G01 (tanda wf_9eedcc25-00b): la marca de tiempo de la fila
                 «Desde:» va en Mono (clase 8). -->
            <i18n-t keypath="agentTable.maintenanceSince" tag="span">
              <template #since>
                <span v-if="summary.maintenance_mode_since" class="mono">{{
                  store.getters.formatDate(summary.maintenance_mode_since)
                }}</span>
                <template v-else>{{
                  $t("agentTable.maintenanceUnknown")
                }}</template>
              </template> </i18n-t
            ><br />
            {{
              $t("agentTable.maintenanceBy", {
                by:
                  summary.maintenance_mode_by ||
                  $t("agentTable.maintenanceUnknown"),
              })
            }}
          </q-tooltip>
        </q-badge>
      </span>
      <span>{{
        $t("agentTabs.summary.systemLine", {
          os: summary.operating_system,
          version: summary.version,
        })
      }}</span>
      <q-space />
      <q-btn
        dense
        flat
        :label="$t('agentTabs.summary.popout')"
        icon="open_in_new"
        size="md"
        no-caps
        class="q-mr-sm"
        @click="openAgentWindow(selectedAgent)"
      />
      <q-btn
        dense
        flat
        :label="$t('agentTabs.summary.takeControl')"
        icon="computer"
        size="md"
        no-caps
        class="q-mr-sm"
        @click="runTakeControl(selectedAgent)"
      />
      <q-btn
        dense
        flat
        :label="$t('agentTabs.location.button')"
        icon="place"
        size="md"
        no-caps
        class="q-mr-sm"
        @click="showLocation = true"
      />
      <q-btn-dropdown
        dense
        flat
        size="md"
        no-caps
        :label="$t('agentTabs.summary.actions')"
      >
        <AgentActionMenu :agent="summary" />
      </q-btn-dropdown>
    </q-bar>
    <q-separator v-if="!embedded" class="q-mt-sm" />
    <!-- 046 (UI-F06): en el espacio 1c la sección tiene ~550 px menos que la
         pestaña v1; grilla de 3 columnas sin separadores y texto que parte línea. -->
    <div class="row" :class="{ 'obs-summary-grid': embedded }">
      <div class="col-4">
        <!-- left -->
        <span class="text-subtitle2 text-bold">{{
          $t("agentTabs.summary.hardwareDetails")
        }}</span>
        <!-- 046 (UI-D01): especificaciones de hardware = datos ⇒ mono -->
        <q-list dense class="mono">
          <q-item>
            <q-item-section avatar>
              <q-icon name="fas fa-desktop" />
            </q-item-section>
            <!-- V2-G01 (2026-11-21; enmienda 2026-11-29 C): la fila entera es
                 especificación (clase 7) ⇒ mono, aunque traiga solo el fabricante
                 («Dell Inc.»); solo la AUSENCIA («None», «No Enclosure N/A») va
                 en Archivo. -->
            <q-item-section
              :class="{ 'obs-ui-text': esAusente(summary.make_model) }"
              >{{ summary.make_model }}</q-item-section
            >
          </q-item>
          <q-item>
            <q-item-section avatar>
              <q-icon name="fas fa-microchip" />
            </q-item-section>
            <!-- V2-G01 (enmienda 2026-11-29 C): en esta lista de especificaciones
                 el CPU es modelo de hardware (clase 7) ⇒ hereda mono, como GPU,
                 disco y RAM. El Name/Caption del detalle WMI de Activos es otra
                 ranura (descripción del dispositivo) y sigue en Archivo. -->
            <q-item-section>{{ cpu }}</q-item-section>
          </q-item>
          <q-item>
            <q-item-section avatar>
              <q-icon name="fas fa-memory" />
            </q-item-section>
            <q-item-section class="mono">{{
              $t("agentTabs.summary.ram", { ram: summary.total_ram })
            }}</q-item-section>
          </q-item>

          <!-- physical disks -->
          <q-item v-for="(disk, i) in summary.physical_disks" :key="disk + i">
            <q-item-section avatar>
              <q-icon name="far fa-hdd" />
            </q-item-section>
            <!-- V2-G07: el modelo de disco es un token sin espacios que no
                 cabe en su caja; se deja entero y alcanzable por scroll. -->
            <q-item-section class="mono obs-token-entero" :title="disk">{{
              disk
            }}</q-item-section>
          </q-item>
          <!-- graphics -->
          <q-item>
            <q-item-section avatar>
              <q-icon name="fas fa-tv" />
            </q-item-section>
            <q-item-section
              :class="{ 'obs-ui-text': esAusente(summary.graphics) }"
              >{{ summary.graphics }}</q-item-section
            >
          </q-item>
          <!-- serial -->
          <q-item v-if="serial_number">
            <q-item-section avatar>
              <q-icon name="fa-solid fa-barcode" />
            </q-item-section>
            <!-- V2-G08 (2026-11-20): el serial de FAZOCAR mide 202 px en una caja
                 de 182 y se cortaba sin ningún canal. Mismo trato que el disco y
                 la IP LAN: entero, alcanzable por scroll, y con el valor en title. -->
            <!-- V2-G01 (enmienda 2026-11-29 C): «None» es marcador de ausencia ⇒ Archivo. -->
            <q-item-section
              class="obs-token-entero"
              :class="esAusente(serial_number) ? 'obs-ui-text' : 'mono'"
              :title="serial_number"
              >{{ serial_number }}</q-item-section
            >
          </q-item>
          <q-item>
            <q-item-section avatar>
              <q-icon name="fas fa-globe-americas" />
            </q-item-section>
            <q-item-section
              ><i18n-t
                keypath="agentTabs.summary.publicIp"
                class="obs-ui-text"
                tag="span"
                ><template #ip
                  ><span class="mono">{{ summary.public_ip }}</span></template
                ></i18n-t
              ></q-item-section
            >
          </q-item>
          <q-item>
            <q-item-section avatar>
              <q-icon name="fas fa-network-wired" />
            </q-item-section>
            <q-item-section :title="summary.local_ips"
              ><i18n-t
                keypath="agentTabs.summary.lanIp"
                class="obs-ui-text"
                tag="span"
                ><template #ips
                  ><!-- V2-G07: una IPv6 con prefijo mide 28 caracteres y el
                       contenedor 182 px, así que no cabe y se parte a media
                       palabra con el `overflow-wrap: anywhere` que los q-item
                       heredan. Mismo caso que el modelo de disco: se deja
                       entera y alcanzable por scroll. --><span
                    class="mono obs-token-entero"
                    >{{ summary.local_ips }}</span
                  ></template
                ></i18n-t
              ></q-item-section
            >
          </q-item>
        </q-list>
      </div>
      <div class="col-2">
        <span class="text-subtitle2 text-bold">{{
          $t("agentTabs.summary.checksStatus")
        }}</span>
        <br />
        <div v-if="summary.checks.total !== 0">
          <q-chip v-if="summary.checks.passing" square size="lg">
            <q-avatar
              size="lg"
              square
              icon="done"
              :color="dash_positive_color"
            />
            <small
              ><i18n-t keypath="agentTabs.summary.checksPassing" tag="span"
                ><template #n
                  ><span>{{ summary.checks.passing }}</span></template
                ></i18n-t
              ></small
            >
          </q-chip>
          <q-chip v-if="summary.checks.failing" square size="lg">
            <q-avatar
              size="lg"
              square
              icon="cancel"
              :color="dash_negative_color"
            />
            <small
              ><i18n-t keypath="agentTabs.summary.checksFailing" tag="span"
                ><template #n
                  ><span>{{ summary.checks.failing }}</span></template
                ></i18n-t
              ></small
            >
          </q-chip>
          <q-chip v-if="summary.checks.warning" square size="lg">
            <q-avatar
              size="lg"
              square
              icon="warning"
              :color="dash_warning_color"
            />
            <small
              ><i18n-t keypath="agentTabs.summary.checksWarning" tag="span"
                ><template #n
                  ><span>{{ summary.checks.warning }}</span></template
                ></i18n-t
              ></small
            >
          </q-chip>
          <q-chip v-if="summary.checks.info" square size="lg">
            <q-avatar size="lg" square icon="info" :color="dash_info_color" />
            <small
              ><i18n-t keypath="agentTabs.summary.checksInfo" tag="span"
                ><template #n
                  ><span>{{ summary.checks.info }}</span></template
                ></i18n-t
              ></small
            >
          </q-chip>
          <span
            v-if="
              summary.checks.total !== 0 &&
              summary.checks.passing === 0 &&
              summary.checks.failing === 0 &&
              summary.checks.warning === 0 &&
              summary.checks.info === 0
            "
            >{{
              $t("agentTabs.summary.checksAwaiting", {
                n: summary.checks.total,
              })
            }}</span
          >
        </div>
        <div v-else>{{ $t("agentTabs.summary.noChecks") }}</div>

        <span
          v-if="customFields.length > 0"
          class="text-subtitle2 text-bold block q-mt-xl"
          >{{ $t("agentTabs.summary.customFields") }}</span
        >
        <q-list dense>
          <q-item v-for="(field, i) in customFields" :key="field + i">
            <q-item-section thumbnail>
              <q-icon name="fas fa-user" size="xs" />
            </q-item-section>
            <!-- V2-G01 (enmienda 2026-12-19 c): rótulo en Archivo, valor en Mono.
                 V2-G06 (lote AY sobre 59f2e38): con «entero», una URL o ruta que no
                 cabe en la columna queda entera con scroll propio y no se sale. -->
            <q-item-section>
              <i18n-t
                keypath="agentTabs.summary.customField"
                tag="span"
                class="obs-cf-valor"
              >
                <template #name>{{ field.name }}</template>
                <template #value>
                  <ValorCampo :tipo="field.tipo" :valor="field.value" entero />
                </template>
              </i18n-t>
            </q-item-section>
          </q-item>
        </q-list>
      </div>
      <div class="col-1 obs-summary-spacer"></div>
      <!-- right -->
      <div class="col-3">
        <span class="text-subtitle2 text-bold">{{
          $t("agentTabs.summary.disks")
        }}</span>
        <div v-for="disk in disks" :key="disk.device">
          <!-- V2-G01 (wf-grupos 609e44b, c005): la unidad en Mono; el
               sistema de archivos es un valor enumerado y va en Archivo. -->
          <i18n-t
            keypath="agentTabs.summary.diskDevice"
            class="obs-ui-text"
            tag="span"
            ><template #device
              ><!-- 🟡 050 V2-G06 (lote AB sobre 9c50c59, F11): ruta del dispositivo
                   sin espacios; entera con scroll propio, como la IP LAN. --><span
                class="mono obs-token-entero"
                >{{ disk.device }}</span
              ></template
            ><template #fstype>{{ disk.fstype }}</template></i18n-t
          >
          <q-linear-progress
            rounded
            size="15px"
            :value="disk.percent / 100"
            :color="diskBarColor(disk.percent)"
            class="q-mt-sm"
          />
          <!-- V2-G01: la frase va en Archivo; solo los tamaños en Mono. -->
          <i18n-t
            keypath="agentTabs.summary.diskFree"
            class="obs-ui-text"
            tag="span"
            ><template #free
              ><span class="mono">{{ disk.free }}</span></template
            ><template #total
              ><span class="mono">{{ disk.total }}</span></template
            ></i18n-t
          >
          <q-separator />
        </div>
      </div>
      <div class="col-2 obs-summary-spacer"></div>
    </div>
    <q-inner-loading :showing="loading" color="secondary" />

    <AgentLocationDialog
      v-model="showLocation"
      :agent-id="selectedAgent"
      :hostname="summary.hostname"
      :status="summary.status"
    />
  </div>
</template>

<script>
// composition imports
import { ref, computed, watch, onMounted } from "vue";
import { useStore } from "vuex";
import {
  fetchAgent,
  refreshAgentWMI,
  runTakeControl,
  openAgentWindow,
} from "@/api/agents";
import { notifySuccess } from "@/utils/notify";
import { fetchCustomFields } from "@/api/core";
import { esAusente } from "@/utils/ausencia";
import ValorCampo from "@/components/ui/ValorCampo.vue";

// ui imports
import AgentActionMenu from "@/components/agents/AgentActionMenu.vue";
import AgentLocationDialog from "@/components/agents/AgentLocationDialog.vue";

export default {
  name: "SummaryTab",
  components: {
    AgentActionMenu,
    AgentLocationDialog,
    ValorCampo,
  },
  props: {
    // 046: true dentro de AgentWorkspace (la cabecera ya muestra estado y botones).
    embedded: { type: Boolean, default: false },
  },
  setup() {
    // vuex setup
    const store = useStore();
    const selectedAgent = computed(() => store.state.selectedRow);
    const refreshSummaryTab = computed(() => store.state.refreshSummaryTab);
    const dash_info_color = computed(() => store.state.dash_info_color);
    const dash_positive_color = computed(() => store.state.dash_positive_color);
    const dash_negative_color = computed(() => store.state.dash_negative_color);
    const dash_warning_color = computed(() => store.state.dash_warning_color);

    // summary tab logic
    const summary = ref(null);
    const customFieldsDefinitions = ref(null);
    const loading = ref(false);
    const showLocation = ref(false); // feature 023: diálogo de ubicación

    const serial_number = computed(() => {
      if (summary.value.plat === "windows") {
        return summary.value.wmi_detail.bios?.[0]?.[0]?.SerialNumber;
      } else {
        return summary.value.wmi_detail.serialnumber;
      }
    });

    const cpu = computed(() => {
      if (summary.value.cpu_model?.length > 1) {
        return `${summary.value.cpu_model.length}x ${summary.value.cpu_model[0]}`;
      }
      return summary.value.cpu_model[0];
    });

    function diskBarColor(percent) {
      if (percent < 80) {
        return dash_positive_color.value;
      } else if (percent >= 80 && percent < 95) {
        return dash_warning_color.value;
      } else {
        return dash_negative_color.value;
      }
    }

    const disks = computed(() => {
      if (!summary.value.disks) {
        return [];
      }

      const entries = Object.entries(summary.value.disks);
      const ret = [];
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for (let [k, v] of entries) {
        ret.push(v);
      }
      return ret;
    });

    const customFields = computed(() => {
      if (!summary.value.custom_fields) {
        return [];
      }
      if (!customFieldsDefinitions.value) {
        return [];
      }
      const ret = [];
      for (const customField of summary.value.custom_fields) {
        const definition = customFieldsDefinitions.value.find(
          (def) => def.id === customField.field,
        );
        if (
          definition &&
          !definition.hide_in_summary &&
          customField.value?.length > 0
        ) {
          ret.push({
            name: definition.name,
            value: customField.value,
            tipo: definition.type,
          });
        }
      }

      return ret;
    });

    async function getSummary() {
      loading.value = true;
      summary.value = await fetchAgent(selectedAgent.value);
      customFieldsDefinitions.value = await fetchCustomFields();
      store.commit("setRefreshSummaryTab", false);
      store.commit("setAgentPlatform", summary.value.plat);
      loading.value = false;
    }

    async function refreshSummary() {
      loading.value = true;
      summary.value = await fetchAgent(selectedAgent.value);
      try {
        const result = await refreshAgentWMI(selectedAgent.value);
        await getSummary();
        notifySuccess(result);
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    watch(selectedAgent, (newValue) => {
      if (newValue) {
        getSummary();
      }
    });

    watch(refreshSummaryTab, (newValue) => {
      if (newValue && selectedAgent.value) {
        getSummary();
      }

      store.commit("setRefreshSummaryTab", false);
    });

    onMounted(() => {
      if (selectedAgent.value) getSummary();
    });

    return {
      esAusente,
      // reactive data
      summary,
      customFields,
      loading,
      showLocation,
      selectedAgent,
      disks,
      dash_info_color,
      dash_positive_color,
      dash_warning_color,
      dash_negative_color,
      serial_number,
      cpu,
      store,

      // methods
      getSummary,
      refreshSummary,
      diskBarColor,
      runTakeControl,
      openAgentWindow,
    };
  },
};
</script>
