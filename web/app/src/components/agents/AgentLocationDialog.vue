<template>
  <q-dialog v-model="show" @hide="cleanup">
    <q-card style="width: 720px; max-width: 90vw">
      <q-bar>
        <q-icon name="place" />
        <div class="text-weight-bold">
          {{ $t("agentTabs.location.title", { hostname: hostname }) }}
        </div>
        <q-space />
        <!-- Feature 051: ubicación a demanda (solo con la geo encendida). El
             tooltip va en el contenedor: un botón deshabilitado no recibe el
             hover. -->
        <div v-if="location && location.enabled" class="inline-block">
          <q-btn
            dense
            flat
            no-caps
            icon="my_location"
            :label="$t('agentTabs.location.refresh')"
            :loading="refreshing"
            :disable="!canRefresh"
            @click="refresh"
          />
          <q-tooltip v-if="!online">
            {{ $t("agentTabs.location.refreshOffline") }}
          </q-tooltip>
        </div>
        <q-btn v-close-popup dense flat icon="close">
          <q-tooltip>{{ $t("agentTabs.location.close") }}</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section
        v-if="loading"
        class="flex flex-center"
        style="height: 420px"
      >
        <q-circular-progress indeterminate size="50px" color="secondary" />
      </q-card-section>

      <!-- interruptor global apagado -->
      <q-card-section
        v-else-if="location && !location.enabled"
        style="height: 420px"
      >
        <q-banner class="obs-notice">
          <template #avatar><q-icon name="location_off" /></template>
          {{ $t("agentTabs.location.disabled") }}
        </q-banner>
      </q-card-section>

      <!-- habilitado pero sin ubicación registrada -->
      <q-card-section
        v-else-if="location && location.lat == null"
        style="height: 420px"
      >
        <q-banner class="obs-notice">
          <template #avatar><q-icon name="help_outline" /></template>
          {{ $t("agentTabs.location.noFix") }}
        </q-banner>
      </q-card-section>

      <!-- mapa -->
      <template v-else-if="location">
        <q-card-section class="q-pb-none">
          <div class="row items-center justify-between no-wrap">
            <div class="text-caption text-grey-7 obs-pliega">
              {{
                $t("agentTabs.location.meta", {
                  source: sourceLabel ? $t(sourceLabel) : "?",
                  accuracy: location.accuracy_m ?? "?",
                  when: store.getters.formatDate(location.captured_at),
                })
              }}
            </div>
            <q-btn
              v-if="historyPoints.length"
              dense
              flat
              no-caps
              size="sm"
              color="primary"
              :icon="showHistory ? 'timeline' : 'history'"
              v-dato-tip="
                `${
                  showHistory
                    ? $t('agentTabs.location.hideHistory')
                    : $t('agentTabs.location.showHistory')
                } · ${$t('agentTabs.location.historyCount', {
                  count: historyPoints.length,
                })}`
              "
              :label="
                showHistory
                  ? $t('agentTabs.location.hideHistory')
                  : $t('agentTabs.location.showHistory')
              "
              @click="toggleHistory"
            >
              <q-tooltip>
                {{
                  $t("agentTabs.location.historyCount", {
                    count: historyPoints.length,
                  })
                }}
              </q-tooltip>
            </q-btn>
          </div>
        </q-card-section>
        <q-card-section>
          <div
            ref="mapEl"
            style="height: 380px; width: 100%; border-radius: 4px"
          ></div>
        </q-card-section>
      </template>
    </q-card>
  </q-dialog>
</template>

<script>
// Feature 023: diálogo de ubicación del agente. Usa Leaflet (MIT) + tiles OSM
// (self-hostable). La posición actual y la trayectoria vienen del backend, que
// las deriva de CheckHistory. Se usan circleMarker/polyline en vez de iconos de
// imagen para no depender de assets externos y evitar el clásico problema de
// rutas de iconos de Leaflet con bundlers.
import { ref, computed, watch, nextTick } from "vue";
import { useStore } from "vuex";
import L from "leaflet";
import { destruirMapa } from "@/utils/mapa";
import "leaflet/dist/leaflet.css";
import {
  fetchAgentLocation,
  fetchAgentLocationHistory,
  refreshAgentLocation,
} from "@/api/agents";
import { notifyInfo, notifyWarning } from "@/utils/notify";
import { useI18n } from "vue-i18n";

// Feature 051: tras pedir la ubicación, el botón queda deshabilitado este tiempo
// (Q4) y se consulta /location/ cada POLL_MS hasta ver un punto nuevo.
const REFRESH_COOLDOWN_MS = 60000;
const POLL_MS = 5000;

export default {
  name: "AgentLocationDialog",
  props: {
    modelValue: { type: Boolean, default: false },
    agentId: { type: String, required: true },
    hostname: { type: String, default: "" },
    // Estado del equipo (online/offline/overdue) para habilitar el pedido a
    // demanda; sin él se asume en línea y decide el backend.
    status: { type: String, default: "online" },
  },
  emits: ["update:modelValue"],
  setup(props, { emit }) {
    const store = useStore();
    const { t } = useI18n();
    const show = computed({
      get: () => props.modelValue,
      set: (v) => emit("update:modelValue", v),
    });

    const loading = ref(false);
    const location = ref(null);
    const points = ref([]);
    const showHistory = ref(false);
    const mapEl = ref(null);
    let map = null;
    let historyLayer = null; // capa Leaflet con trayectoria + puntos anteriores

    // Feature 051 · ubicación a demanda.
    const refreshing = ref(false);
    const coolingDown = ref(false);
    // El backend dijo «fuera de línea» aunque la consola lo veía en línea.
    const offlineDetected = ref(false);
    let cooldownTimer = null;
    let pollTimer = null;
    const online = computed(
      () => props.status === "online" && !offlineDetected.value,
    );
    const canRefresh = computed(
      () => online.value && !refreshing.value && !coolingDown.value,
    );

    const sourceLabel = computed(() => {
      const src = location.value?.source;
      const key = `agentTabs.location.source_${src}`;
      // fallback al código crudo si no hay traducción
      return src ? key : "";
    });

    // puntos del histórico distintos de la ubicación actual (T023). Se comparan
    // las coordenadas con tolerancia para no listar como "anterior" el mismo fix
    // que ya se muestra como posición actual.
    const historyPoints = computed(() => {
      if (!location.value || location.value.lat == null) return [];
      const cur = location.value;
      return points.value.filter(
        (p) =>
          Math.abs(p.lat - cur.lat) > 1e-6 ||
          Math.abs(p.long - cur.long) > 1e-6,
      );
    });

    async function fetchAll() {
      location.value = await fetchAgentLocation(props.agentId);
      if (location.value?.enabled && location.value.lat != null) {
        const hist = await fetchAgentLocationHistory(props.agentId, {
          limit: 500,
        });
        points.value = (hist?.points || []).filter(
          (p) => p.lat != null && p.long != null,
        );
      }
    }

    async function load() {
      loading.value = true;
      location.value = null;
      points.value = [];
      showHistory.value = false;
      try {
        await fetchAll();
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
      if (location.value?.enabled && location.value.lat != null) {
        await nextTick();
        renderMap();
      }
    }

    // 046 (UI-D02): colores del mapa desde los tokens del tema, no hex literales.
    // V2-G05 (2026-11-26): el recorrido no es acción ni navegación: va neutro
    // (--obs-text-2), no teal. Las clases obs-mapa-* siguen al tema vivo (app.sass);
    // el atributo queda de respaldo.
    function coloresMapa() {
      const css = getComputedStyle(document.body);
      return {
        primario: css.getPropertyValue("--obs-text-2").trim(),
        relleno: css.getPropertyValue("--obs-on-dark").trim(),
      };
    }

    function stopRefreshTimers() {
      clearTimeout(cooldownTimer);
      clearTimeout(pollTimer);
      cooldownTimer = pollTimer = null;
      refreshing.value = false;
      coolingDown.value = false;
    }

    // Pide la captura y espera el punto nuevo sin recargar el diálogo: se
    // consulta /location/ hasta que cambie `captured_at` o pase el minuto.
    async function refresh() {
      if (!canRefresh.value) return;
      refreshing.value = true;
      const before = location.value?.captured_at ?? null;
      try {
        await refreshAgentLocation(props.agentId);
      } catch (e) {
        // El interceptor ya mostró el motivo traducido; acá solo se refleja
        // en el botón (Q5: fuera de línea ⇒ deshabilitado, sin reintentos).
        if (String(e?.response?.data ?? "").endsWith("agent_offline")) {
          offlineDetected.value = true;
        }
        refreshing.value = false;
        return;
      }
      notifyInfo(t("agentTabs.location.refreshRequested"), 4000);
      coolingDown.value = true;
      cooldownTimer = setTimeout(() => {
        coolingDown.value = false;
      }, REFRESH_COOLDOWN_MS);

      const deadline = Date.now() + REFRESH_COOLDOWN_MS;
      const poll = async () => {
        try {
          const latest = await fetchAgentLocation(props.agentId);
          if (latest?.captured_at && latest.captured_at !== before) {
            await fetchAll();
            refreshing.value = false;
            await nextTick();
            renderMap();
            return;
          }
        } catch (e) {
          console.error(e);
        }
        if (Date.now() >= deadline) {
          refreshing.value = false;
          notifyWarning(t("agentTabs.location.refreshNoNewFix"), 4000);
          return;
        }
        pollTimer = setTimeout(poll, POLL_MS);
      };
      pollTimer = setTimeout(poll, POLL_MS);
    }

    function renderMap() {
      cleanup();
      if (!mapEl.value || !location.value || location.value.lat == null) return;

      const lat = location.value.lat;
      const long = location.value.long;
      map = L.map(mapEl.value).setView([lat, long], 14);
      const { primario: cPrimario } = coloresMapa();
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      // círculo de precisión de la posición actual
      if (location.value.accuracy_m) {
        L.circle([lat, long], {
          radius: location.value.accuracy_m,
          color: cPrimario,
          fillOpacity: 0.1,
          className: "obs-mapa-precision",
        }).addTo(map);
      }

      // posición actual (último fix). Siempre visible por sí sola.
      L.circleMarker([lat, long], {
        radius: 8,
        color: cPrimario,
        fillColor: cPrimario,
        fillOpacity: 0.9,
        className: "obs-mapa-punto obs-mapa-punto--ultimo",
      }).addTo(map);

      // el histórico se dibuja solo cuando el usuario lo pide
      if (showHistory.value) drawHistory();

      // el diálogo anima su tamaño; recalcular el mapa cuando termina
      setTimeout(() => map && map.invalidateSize(), 300);
    }

    // Dibuja trayectoria + marcadores de los puntos anteriores y ajusta el
    // encuadre para abarcarlos. No toca la posición actual (ya renderizada).
    function drawHistory() {
      const { primario: cPrimario, relleno: cRelleno } = coloresMapa();
      if (!map || location.value?.lat == null) return;
      clearHistory();
      if (!historyPoints.value.length) return;

      historyLayer = L.layerGroup().addTo(map);

      // trayectoria completa por orden temporal (incluye el punto actual para
      // que la línea conecte con él)
      if (points.value.length > 1) {
        const latlngs = points.value.map((p) => [p.lat, p.long]);
        L.polyline(latlngs, {
          color: cPrimario,
          weight: 3,
          opacity: 0.6,
          dashArray: "4 6",
          className: "obs-mapa-traza",
        }).addTo(historyLayer);
      }

      // marcadores de puntos anteriores, más pequeños y tenues que el actual
      for (const p of historyPoints.value) {
        L.circleMarker([p.lat, p.long], {
          radius: 5,
          color: cPrimario,
          fillColor: cRelleno,
          fillOpacity: 0.9,
          weight: 2,
          className: "obs-mapa-punto",
        }).addTo(historyLayer);
      }

      // encuadrar todo: actual + anteriores
      const bounds = L.latLngBounds([
        [location.value.lat, location.value.long],
        ...historyPoints.value.map((p) => [p.lat, p.long]),
      ]);
      map.fitBounds(bounds, { padding: [40, 40] });
    }

    function clearHistory() {
      if (historyLayer) {
        historyLayer.remove();
        historyLayer = null;
      }
    }

    function toggleHistory() {
      showHistory.value = !showHistory.value;
      if (!map || location.value?.lat == null) return;
      if (showHistory.value) {
        drawHistory();
      } else {
        // volver a centrar en la posición actual
        clearHistory();
        map.setView([location.value.lat, location.value.long], 14);
      }
    }

    function cleanup() {
      clearHistory();
      if (map) {
        destruirMapa(map);
        map = null;
      }
    }

    watch(show, (v) => {
      if (v) {
        offlineDetected.value = false;
        load();
      } else {
        stopRefreshTimers();
        cleanup();
      }
    });

    return {
      store,
      show,
      loading,
      location,
      sourceLabel,
      historyPoints,
      showHistory,
      toggleHistory,
      mapEl,
      cleanup,
      online,
      canRefresh,
      refreshing,
      refresh,
    };
  },
};
</script>
