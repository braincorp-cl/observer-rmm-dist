<template>
  <!-- `@show` (no `@before-show`) es lo que garantiza que el div del mapa exista:
       q-dialog monta su contenido en un portal y lo emite cuando la transición
       terminó. Leaflet sobre un contenedor que todavía no está en el DOM no
       falla, simplemente no dibuja nada — otra pantalla en blanco sin mensaje. -->
  <q-dialog v-model="show" @hide="cleanup" @show="renderMap" full-width>
    <q-card>
      <q-bar>
        <q-icon name="travel_explore" />
        <div class="text-weight-bold">
          {{ $t("lostEquipment.timeline.title", { hostname: hostname }) }}
        </div>
        <q-space />
        <!-- fileretrieval (042): recuperar archivos antes de borrar, desde el
             caso (RF-G06). El permiso lo gatea el servidor. -->
        <q-btn
          dense
          flat
          icon="download_for_offline"
          :aria-label="$t('erase.fileretrieval.open')"
          @click="showRetrieval = true"
        >
          <q-tooltip>{{ $t("erase.fileretrieval.open") }}</q-tooltip>
        </q-btn>
        <!-- wipe (043): borrado selectivo por rutas, desde el caso (RF-G06),
             después de recuperar (orden invariante RN-03). Gateado por el
             servidor con `can_wipe_device`. -->
        <q-btn
          dense
          flat
          icon="delete_sweep"
          :aria-label="$t('erase.wipe.open')"
          @click="showWipe = true"
        >
          <q-tooltip>{{ $t("erase.wipe.open") }}</q-tooltip>
        </q-btn>
        <q-btn v-close-popup dense flat icon="close">
          <q-tooltip>{{ $t("lostEquipment.timeline.close") }}</q-tooltip>
        </q-btn>
      </q-bar>

      <file-retrieval-dialog
        v-model="showRetrieval"
        :agent-id="agentId"
        :hostname="hostname"
      />

      <wipe-order-dialog
        v-model="showWipe"
        :agent-id="agentId"
        :hostname="hostname"
        :lost-mode-cycle="activeCycle"
      />

      <q-card-section
        v-if="loading"
        class="flex flex-center"
        style="height: 420px"
      >
        <q-circular-progress indeterminate size="50px" color="secondary" />
      </q-card-section>

      <template v-else>
        <q-card-section v-if="state" class="q-pb-none">
          <div class="text-caption text-grey-7">
            {{
              $t("lostEquipment.timeline.caseMeta", {
                reason: state.reason,
                who: state.marked_by || "?",
                when: formatDate(state.marked_at),
              })
            }}
          </div>
        </q-card-section>

        <!-- La política del ambiente, a la vista. Que la evidencia se borra sola
             y si está cifrada es lo que ADR-025 exige que sea verdad; mostrarlo
             acá es lo que permite desmentirlo cuando NO lo es. -->
        <q-card-section v-if="retention" class="q-pt-sm q-pb-none">
          <q-chip dense square icon="auto_delete" class="text-caption">
            {{
              $t("lostEquipment.timeline.retention", {
                days: retention.prune_days,
                closed: retention.closed_case_days,
              })
            }}
          </q-chip>
          <q-chip
            v-if="encrypted !== null"
            dense
            square
            class="text-caption"
            :icon="encrypted ? 'lock' : 'lock_open'"
            :color="encrypted ? 'positive' : 'warning'"
          >
            {{
              $t(
                encrypted
                  ? "lostEquipment.timeline.encrypted"
                  : "lostEquipment.timeline.notEncrypted",
              )
            }}
          </q-chip>
        </q-card-section>

        <q-card-section v-if="!cycles.length">
          <!-- Un caso recién abierto no tiene ciclos todavía: se dice, en vez de
               mostrar una lista vacía que se lee como "algo falló". -->
          <q-banner dense class="obs-notice">
            <template v-slot:avatar><q-icon name="hourglass_empty" /></template>
            {{ $t("lostEquipment.timeline.noCycles") }}
          </q-banner>
        </q-card-section>

        <q-card-section v-else class="row q-col-gutter-md">
          <!-- recorrido -->
          <div class="col-12 col-md-6">
            <div
              v-if="points.length"
              ref="mapEl"
              style="height: 420px; width: 100%; border-radius: 4px"
            ></div>
            <q-banner v-else dense class="obs-notice">
              <template v-slot:avatar><q-icon name="location_off" /></template>
              {{ $t("lostEquipment.timeline.noPoints") }}
            </q-banner>
          </div>

          <!-- ciclos -->
          <div class="col-12 col-md-6">
            <q-list separator style="max-height: 420px; overflow-y: auto">
              <q-item
                v-for="c in cycles"
                :key="c.cycle"
                clickable
                @click="focusCycle(c)"
              >
                <q-item-section avatar top>
                  <q-avatar
                    square
                    size="72px"
                    v-if="c.screen && c.screen.has_asset"
                  >
                    <!-- 050 (V2-G15): la ampliación es un control alcanzable con TAB. -->
                    <q-btn
                      v-if="thumbs[c.screen.id]"
                      flat
                      dense
                      padding="0"
                      :aria-label="$t('lostEquipment.timeline.screenAlt')"
                      @click.stop="openFull(c.screen.id)"
                    >
                      <img
                        :src="thumbs[c.screen.id]"
                        :alt="$t('lostEquipment.timeline.screenAlt')"
                      />
                    </q-btn>
                    <q-icon v-else name="image" color="grey-6" />
                  </q-avatar>
                  <q-avatar square size="72px" v-else>
                    <q-icon name="visibility_off" color="grey-6" />
                  </q-avatar>

                  <!-- La foto de webcam va SEPARADA de la captura de pantalla y
                       no la reemplaza: son dos evidencias distintas del mismo
                       ciclo. Sólo aparece si el ciclo la trae, así que una flota
                       con la webcam apagada no ve nada de esto. -->
                  <q-avatar
                    v-if="c.webcam && c.webcam.has_asset"
                    square
                    size="72px"
                    class="q-mt-xs"
                  >
                    <!-- 050 (V2-G15): la ampliación es un control alcanzable con TAB. -->
                    <q-btn
                      v-if="thumbs[c.webcam.id]"
                      flat
                      dense
                      padding="0"
                      :aria-label="$t('lostEquipment.timeline.webcamAlt')"
                      @click.stop="openFull(c.webcam.id)"
                    >
                      <img
                        :src="thumbs[c.webcam.id]"
                        :alt="$t('lostEquipment.timeline.webcamAlt')"
                      />
                    </q-btn>
                    <q-icon v-else name="photo_camera" color="grey-6" />
                    <q-badge floating color="grey" class="obs-chip-neutral" rounded>
                      <q-icon name="photo_camera" size="12px" />
                    </q-badge>
                  </q-avatar>
                </q-item-section>

                <q-item-section>
                  <q-item-label>
                    {{
                      $t("lostEquipment.timeline.cycleLabel", {
                        cycle: c.cycle,
                        when: formatDate(c.when),
                      })
                    }}
                  </q-item-label>

                  <q-item-label caption v-if="c.geo">
                    {{
                      $t("lostEquipment.timeline.geoMeta", {
                        source: $t(sourceKey(c.geo.source)),
                        accuracy: c.geo.accuracy_m ?? "?",
                      })
                    }}
                  </q-item-label>
                  <q-item-label caption v-else>
                    {{ $t("lostEquipment.timeline.noGeo") }}
                  </q-item-label>

                  <!-- El motivo por el que este ciclo no trae imagen. Se muestra
                       SIEMPRE que exista: distinguir "el equipo está apagado" de
                       "este equipo nunca va a dar capturas" es la razón de que la
                       fila se guarde aunque no haya archivo. -->
                  <q-item-label caption v-if="c.screen && c.screen.note">
                    <!-- V2-G06 (sondas f5df9ee, c107): el motivo pliega dentro
                         del chip en vez de salirse de su fondo. -->
                    <q-chip
                      dense
                      square
                      size="sm"
                      color="warning"
                      text-color="black"
                      class="obs-chip-pliega"
                    >
                      {{ $t(reasonKey(c.screen.note)) }}
                    </q-chip>
                  </q-item-label>

                  <!-- El motivo de la webcam es una fila aparte y no un texto
                       pegado al de la pantalla: en un mismo ciclo puede haber
                       captura y no foto, o al revés, y juntarlos haría pensar
                       que falló todo. El icono es lo que distingue de cuál de
                       las dos evidencias habla el motivo. -->
                  <q-item-label caption v-if="c.webcam && c.webcam.note">
                    <q-chip
                      dense
                      square
                      size="sm"
                      color="warning"
                      text-color="black"
                      icon="photo_camera"
                      class="obs-chip-pliega"
                    >
                      <!-- 🟡 050 V2-G06 (lote X sobre 2e0db1a, F5): igual que el chip
                           hermano de pantalla, la frase pliega y el chip crece. -->
                      {{ $t(reasonWebcamKey(c.webcam.note)) }}
                    </q-chip>
                  </q-item-label>

                  <q-item-label caption v-if="c.sessionUser">
                    {{
                      $t("lostEquipment.timeline.sessionUser", {
                        user: c.sessionUser,
                      })
                    }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </div>
        </q-card-section>
      </template>

      <!-- imagen completa -->
      <!-- 050 V2-G06 (2026-11-19): la q-card sin ancho dejaba la q-img en 0×0
           (su alto sale del ancho por padding-bottom) y el visor medía 2×23 px
           en 1024, 1280 y 1440. Ancho propio y la imagen contenida en la altura. -->
      <q-dialog v-model="fullDialog" full-width>
        <q-card>
          <q-img
            :src="fullSrc"
            :alt="$t('lostEquipment.timeline.screenAlt')"
            fit="contain"
            style="max-height: 85vh"
          />
        </q-card>
      </q-dialog>
    </q-card>
  </q-dialog>
</template>

<script>
// Feature 030 · Fase 1 · la línea de tiempo de un caso de equipo perdido (T012).
//
// Un ciclo es lo que el agente capturó de una vez: el punto de ubicación y la
// captura de pantalla del mismo momento. El servidor las guarda como filas
// separadas con el mismo número de ciclo, y acá se vuelven a juntar para
// mostrarlas como una sola línea — que es como lo piensa quien sigue el caso.
//
// DOS COSAS QUE NO SON OBVIAS:
//
//  1. Las miniaturas se bajan por axios como blob y se muestran con un object
//     URL. Un `<img src="/agents/.../file/">` no llevaría la cabecera de
//     autenticación —la evidencia está detrás de `can_view_lost_evidence`— y
//     además dejaría una URL que se puede pegar en cualquier parte. Los object
//     URL se revocan al cerrar el diálogo; si no, cada apertura filtraría unos
//     megas de memoria por caso.
//
//  2. Un ciclo SIN imagen se muestra igual, con su motivo traducido. Es la
//     misma razón por la que el servidor guarda la fila sin archivo: la lista
//     tiene que poder decir "acá no se pudo capturar, y por esto".
import { ref, computed, watch, nextTick, onBeforeUnmount } from "vue";
import L from "leaflet";
import { destruirMapa } from "@/utils/mapa";
import "leaflet/dist/leaflet.css";

import { fetchLostEvidence, fetchLostEvidenceFile } from "@/api/lostmode";
import { formatDate } from "@/utils/format";
import FileRetrievalDialog from "@/components/agents/FileRetrievalDialog.vue";
import WipeOrderDialog from "@/components/agents/WipeOrderDialog.vue";

export default {
  name: "LostCaseTimelineDialog",
  components: { FileRetrievalDialog, WipeOrderDialog },
  props: {
    modelValue: { type: Boolean, default: false },
    agentId: { type: String, required: true },
    hostname: { type: String, default: "" },
  },
  emits: ["update:modelValue"],
  setup(props, { emit }) {
    const show = computed({
      get: () => props.modelValue,
      set: (v) => emit("update:modelValue", v),
    });

    const loading = ref(false);
    const showRetrieval = ref(false);
    const showWipe = ref(false);
    const state = ref(null);
    const evidence = ref([]);
    // Política de retención y cifrado del ambiente (030 · Fase 3). Vienen con el
    // caso y no de la Configuración global: quien mira la línea de tiempo tiene
    // que saber cuánto le queda a lo que está mirando, sin cambiar de pantalla.
    const retention = ref(null);
    const encrypted = ref(null);
    const thumbs = ref({});
    const fullDialog = ref(false);
    const fullSrc = ref("");
    const mapEl = ref(null);
    let map = null;

    // Los ciclos, del más reciente al más antiguo: lo último que se supo del
    // equipo es lo que importa cuando alguien abre el caso.
    const cycles = computed(() => {
      const porCiclo = new Map();

      for (const pieza of evidence.value) {
        if (!porCiclo.has(pieza.cycle)) {
          porCiclo.set(pieza.cycle, { cycle: pieza.cycle });
        }
        const c = porCiclo.get(pieza.cycle);

        if (pieza.kind === "geo") c.geo = pieza;
        if (pieza.kind === "screen") c.screen = pieza;
        if (pieza.kind === "webcam") c.webcam = pieza;

        // La hora del EQUIPO cuando existe; si no, la del servidor al recibir.
        // Entre las dos puede haber horas si el equipo estuvo sin red.
        if (!c.when) c.when = pieza.captured_at || pieza.created;
        if (!c.sessionUser && pieza.session_user)
          c.sessionUser = pieza.session_user;
      }

      return [...porCiclo.values()].sort((a, b) => b.cycle - a.cycle);
    });

    // Ciclo vigente del caso (el más reciente): ancla la orden de wipe al caso
    // perdido abierto (RF-G06). Null si aún no hay evidencia cargada.
    const activeCycle = computed(() => cycles.value[0]?.cycle ?? null);

    const points = computed(() =>
      cycles.value
        .filter((c) => c.geo && c.geo.lat != null && c.geo.lng != null)
        .map((c) => ({ ...c.geo, cycle: c.cycle })),
    );

    // Se reusan las traducciones de fuente del diálogo de ubicación (feature
    // 023): son las mismas cinco fuentes y tener dos redacciones para lo mismo
    // sería peor que la dependencia.
    function sourceKey(source) {
      return source
        ? `agentTabs.location.source_${source}`
        : "lostEquipment.timeline.noGeo";
    }

    function reasonKey(note) {
      return `lostEquipment.timeline.reason_${note}`;
    }

    // La cámara y la pantalla comparten códigos de motivo —el agente los emite
    // desde el mismo catálogo— pero no siempre significan lo mismo para quien
    // lee el caso: `permiso_denegado` en la pantalla habla de Grabación de
    // pantalla y en la cámara habla de Cámara, que son dos permisos distintos
    // que se conceden por separado. Los que difieren llevan sufijo `_camara`; el
    // resto —`sin_sesion`, `fallo_captura`— describen la misma situación desde
    // el mismo equipo y se traducen una sola vez.
    const motivosPropiosDeLaCamara = ["permiso_denegado", "so_no_soportado"];

    function reasonWebcamKey(note) {
      const sufijo = motivosPropiosDeLaCamara.includes(note)
        ? `${note}_camara`
        : note;
      return `lostEquipment.timeline.reason_${sufijo}`;
    }

    async function load() {
      loading.value = true;
      state.value = null;
      evidence.value = [];
      retention.value = null;
      encrypted.value = null;
      try {
        const data = await fetchLostEvidence(props.agentId);
        state.value = data?.state ?? null;
        evidence.value = data?.evidence ?? [];
        retention.value = data?.retention ?? null;
        // `?? null` y no `?? false`: "el servidor no lo dijo" (una consola
        // nueva contra un backend viejo) no es lo mismo que "no cifra", y
        // pintar el aviso rojo en ese caso sería una alarma inventada.
        encrypted.value = data?.encryption?.enabled ?? null;
      } catch (e) {
        console.error(e);
      }
      loading.value = false;

      await nextTick();
      renderMap();
      loadThumbs();
    }

    // Las miniaturas se piden una por una y en segundo plano: un caso largo
    // puede tener decenas de capturas y bajarlas todas antes de dibujar dejaría
    // la lista en blanco sin explicación.
    async function loadThumbs() {
      for (const c of cycles.value) {
        // Pantalla y webcam son dos piezas distintas del mismo ciclo y se bajan
        // por separado. La cara va después de la pantalla a propósito: si el
        // operador no llega a ver todo, lo primero que aparece es la pantalla,
        // que es la evidencia menos sensible de las dos.
        await bajarMiniatura(c.screen);
        await bajarMiniatura(c.webcam);
      }
    }

    async function bajarMiniatura(pieza) {
      if (!pieza || !pieza.has_asset || thumbs.value[pieza.id]) return;
      try {
        const blob = await fetchLostEvidenceFile(props.agentId, pieza.id);
        thumbs.value[pieza.id] = URL.createObjectURL(blob);
      } catch (e) {
        // Un 403 acá es lo normal cuando el operador puede seguir el caso pero
        // no tiene `can_view_lost_evidence`: la lista se ve igual, sin las
        // imágenes. No es un error que valga interrumpir.
        console.debug("evidencia no disponible", e);
      }
    }

    // 046 (UI-D02): colores del mapa desde los tokens del tema, no hex literales.
    function coloresMapa() {
      return {
        // 050 (V2-G05): el mapa dibuja datos, no acciones ⇒ neutro, no teal.
        primario: getComputedStyle(document.body)
          .getPropertyValue("--obs-text-2")
          .trim(),
        relleno: getComputedStyle(document.body)
          .getPropertyValue("--obs-on-dark")
          .trim(),
      };
    }

    function renderMap() {
      cleanupMap();
      if (!mapEl.value || !points.value.length) return;

      const ultimo = points.value[0];
      map = L.map(mapEl.value).setView([ultimo.lat, ultimo.lng], 14);
      const { primario: cPrimario, relleno: cRelleno } = coloresMapa();
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      // El recorrido va en orden cronológico (los ciclos vienen al revés).
      const enOrden = [...points.value].reverse();
      if (enOrden.length > 1) {
        L.polyline(
          enOrden.map((p) => [p.lat, p.lng]),
          {
            color: cPrimario,
            weight: 3,
            opacity: 0.6,
            dashArray: "4 6",
            className: "obs-mapa-traza",
          },
        ).addTo(map);
      }

      for (const p of enOrden) {
        const esUltimo = p.cycle === ultimo.cycle;
        if (p.accuracy_m) {
          L.circle([p.lat, p.lng], {
            radius: p.accuracy_m,
            color: cPrimario,
            fillOpacity: esUltimo ? 0.12 : 0.05,
            weight: 1,
            className: "obs-mapa-precision",
          }).addTo(map);
        }
        L.circleMarker([p.lat, p.lng], {
          radius: esUltimo ? 8 : 5,
          color: cPrimario,
          fillColor: esUltimo ? cPrimario : cRelleno,
          fillOpacity: 0.9,
          weight: 2,
          className: esUltimo
            ? "obs-mapa-punto obs-mapa-punto--ultimo"
            : "obs-mapa-punto",
        }).addTo(map);
      }

      if (enOrden.length > 1) {
        map.fitBounds(L.latLngBounds(enOrden.map((p) => [p.lat, p.lng])), {
          padding: [40, 40],
        });
      }

      setTimeout(() => map && map.invalidateSize(), 300);
    }

    function focusCycle(c) {
      if (!map || !c.geo || c.geo.lat == null) return;
      map.setView([c.geo.lat, c.geo.lng], 16);
    }

    function openFull(id) {
      fullSrc.value = thumbs.value[id] ?? "";
      if (fullSrc.value) fullDialog.value = true;
    }

    function cleanupMap() {
      if (map) {
        destruirMapa(map);
        map = null;
      }
    }

    function cleanup() {
      cleanupMap();
      // Sin esto cada apertura del caso deja los blobs de todas las capturas
      // colgando en memoria hasta que se recargue la consola.
      for (const url of Object.values(thumbs.value)) URL.revokeObjectURL(url);
      thumbs.value = {};
      fullDialog.value = false;
      fullSrc.value = "";
    }

    // `immediate` no es un detalle: la vista monta este componente con `v-if`
    // recién cuando hay un caso elegido, así que llega al DOM con `show` YA en
    // true y el watch normal no se dispararía nunca — el diálogo se abriría
    // vacío y para siempre. Es el tipo de error que no da ningún mensaje.
    watch(
      show,
      (v) => {
        if (v) load();
        else cleanup();
      },
      { immediate: true },
    );

    // Si la vista se destruye con el diálogo abierto (una navegación), el watch
    // no alcanza a limpiar y los object URL de las capturas quedan colgando.
    onBeforeUnmount(cleanup);

    return {
      show,
      showRetrieval,
      showWipe,
      activeCycle,
      loading,
      state,
      retention,
      encrypted,
      cycles,
      points,
      thumbs,
      mapEl,
      fullDialog,
      fullSrc,
      sourceKey,
      reasonKey,
      reasonWebcamKey,
      renderMap,
      focusCycle,
      openFull,
      cleanup,
      formatDate,
    };
  },
};
</script>
