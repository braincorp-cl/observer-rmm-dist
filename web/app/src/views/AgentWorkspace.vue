<template>
  <!--
    Espacio de trabajo del agente, dirección 1c (046, T016/T020). Reemplaza a
    AgentView.vue (Resumen fijo + SubTableTabs). Franjas: [columna de contexto, F4]
    | cabecera + (nav de secciones | contenido) + barra de acción anclada abajo.
    Las secciones son los *Tab.vue de la v1 sin reescribir: cambia la estructura,
    no el contenido. La sección vive en la URL (/agents/:agent_id/:section?):
    cambiar de sección usa replace y cambiar de equipo usa push (UI-E02).
  -->
  <q-page :style-fn="pageStyle" class="obs-ws row no-wrap">
    <!-- 046 T029 (UI-R01): bajo 1200 px la columna de contexto se pliega y se abre
         superpuesta desde el botón de lista de la cabecera. -->
    <!-- 🔴 050 V2-G06 (tanda wf_5fd58e73-9a6 sobre cb47239): a 1024 la columna
         superpuesta tapaba el botón que la abre, el h1 y la nav de secciones. Ahora
         arranca BAJO la cabecera (el botón sigue a la vista y alcanzable), el fondo
         transparente de abajo la cierra con un clic y Escape la cierra devolviendo
         el foco al botón. -->
    <ContextColumn
      v-if="agent && (!narrow || ctxOpen)"
      :agent="agent"
      :class="{ 'obs-ws__ctx--overlay': narrow }"
      :style="narrow ? { top: `${hdrH}px` } : null"
    />
    <div
      v-if="narrow && ctxOpen"
      class="obs-ws__scrim"
      :style="{ top: `${hdrH}px` }"
      data-obs-ctx-scrim
      @click="cerrarCtx(false)"
    />
    <div class="col column no-wrap obs-ws__main" style="min-width: 0">
      <div v-if="!agent" class="flex flex-center col">
        <q-circular-progress indeterminate size="44px" color="secondary" />
      </div>
      <template v-else>
        <AgentHeader
          ref="headerRef"
          :agent="agent"
          :urgency="urgency"
          :actions="descriptors"
          :context-toggle="narrow"
          :context-open="ctxOpen"
          :refreshing="refreshing"
          @refresh-wmi="refreshWMI"
          @toggle-context="ctxOpen = !ctxOpen"
        />
        <div class="col row no-wrap" style="min-height: 0">
          <SectionNav
            :section="section"
            :counts="navCounts"
            @select="selectSection"
          />
          <div
            ref="contentEl"
            class="col obs-ws__content"
            :data-section="section"
          >
            <component :is="sectionComponent" v-bind="sectionProps" />
          </div>
        </div>
        <ActionBar
          :agent="agent"
          :actions="descriptors"
          @refresh-lists="refreshLists"
        />
      </template>
    </div>
  </q-page>
</template>

<script>
import {
  computed,
  provide,
  ref,
  watch,
  reactive,
  onBeforeUnmount,
  nextTick,
} from "vue";
import { useStore } from "vuex";
import { useQuasar } from "quasar";
import { useRoute, useRouter } from "vue-router";
import { fetchAgent, refreshAgentWMI } from "@/api/agents";
import { notifySuccess } from "@/utils/notify";
import { useAgentActions } from "@/composables/useAgentActions";
import { useAgentUrgency } from "@/composables/useAgentUrgency";

import AgentHeader from "@/components/agents/workspace/AgentHeader.vue";
import SectionNav from "@/components/agents/workspace/SectionNav.vue";
import ActionBar from "@/components/agents/workspace/ActionBar.vue";
import ContextColumn from "@/components/agents/workspace/ContextColumn.vue";
import SummaryTab from "@/components/agents/SummaryTab.vue";
import ChecksTab from "@/components/agents/ChecksTab.vue";
import AutomatedTasksTab from "@/components/agents/AutomatedTasksTab.vue";
import WinUpdateTab from "@/components/agents/WinUpdateTab.vue";
import SoftwareTab from "@/components/agents/SoftwareTab.vue";
import HistoryTab from "@/components/agents/HistoryTab.vue";
import NotesTab from "@/components/agents/NotesTab.vue";
import AssetsTab from "@/components/agents/AssetsTab.vue";
import DebugTab from "@/components/agents/DebugTab.vue";
import AuditTab from "@/components/agents/AuditTab.vue";
import EraseCertificatesTab from "@/components/agents/EraseCertificatesTab.vue";
import ActividadTab from "@/components/agents/ActividadTab.vue";

const SECTIONS = {
  summary: SummaryTab,
  checks: ChecksTab,
  tasks: AutomatedTasksTab,
  patches: WinUpdateTab,
  software: SoftwareTab,
  assets: AssetsTab,
  history: HistoryTab,
  actividad: ActividadTab,
  notes: NotesTab,
  debug: DebugTab,
  audit: AuditTab,
  erase: EraseCertificatesTab,
};

// Alto aproximado de la cabecera (~150) y de la barra de acción (~58): el resto es
// para la sección. Los *Tab.vue leen store.state.tabHeight para sus tablas.
const CHROME = 150 + 58;

export default {
  name: "AgentWorkspace",
  components: { AgentHeader, SectionNav, ActionBar, ContextColumn },
  setup() {
    const store = useStore();
    const route = useRoute();
    const router = useRouter();
    const agent = ref(null);
    const contentEl = ref(null);
    const pageHeight = ref(0);
    const $q = useQuasar();
    const narrow = computed(() => $q.screen.width < 1200);
    const ctxOpen = ref(false);

    // Alto vivo de la cabecera: la columna superpuesta y su fondo arrancan
    // debajo, así el botón que la abre nunca queda tapado.
    const headerRef = ref(null);
    const hdrH = ref(0);
    let ro = null;
    watch(headerRef, (cmp) => {
      if (ro) ro.disconnect();
      const el = cmp && cmp.$el;
      if (!el || typeof ResizeObserver === "undefined") {
        hdrH.value = el ? el.offsetHeight : 0;
        return;
      }
      ro = new ResizeObserver(() => (hdrH.value = el.offsetHeight));
      ro.observe(el);
      hdrH.value = el.offsetHeight;
    });
    function botonCtx() {
      const el = headerRef.value && headerRef.value.$el;
      return el ? el.querySelector('[data-action="toggle-context"]') : null;
    }
    function cerrarCtx(devolverFoco) {
      ctxOpen.value = false;
      if (devolverFoco)
        nextTick(() => {
          const b = botonCtx();
          if (b) b.focus();
        });
    }
    function alEscape(ev) {
      if (ev.key !== "Escape" || ev.defaultPrevented) return;
      if (!narrow.value || !ctxOpen.value) return;
      // Un diálogo o menú abierto se lleva su propio Escape.
      if (document.querySelector(".q-dialog, .q-menu")) return;
      cerrarCtx(true);
    }
    document.addEventListener("keydown", alEscape);
    onBeforeUnmount(() => {
      document.removeEventListener("keydown", alEscape);
      if (ro) ro.disconnect();
    });

    const {
      failingChecks,
      pendingPatches,
      pendingActions,
      rebootRequired,
      loadUrgency,
    } = useAgentUrgency();
    const urgency = reactive({
      failingChecks,
      pendingPatches,
      pendingActions,
      rebootRequired,
    });

    async function load() {
      const id = route.params.agent_id;
      if (!id) return;
      store.commit("setActiveRow", id);
      const data = await fetchAgent(id);
      if (!data || route.params.agent_id !== id) return; // falló o se cambió de equipo
      agent.value = data;
      store.commit("setAgentPlatform", data.plat);
      loadUrgency(data);
    }

    // Lo que en el dashboard refrescaba la tabla: acá refresca cabecera y resumen.
    provide("refreshDashboard", () => {
      store.commit("setRefreshSummaryTab", true);
      load();
    });

    // useAgentActions usa inject("refreshDashboard"): va después del provide.
    const { actionDescriptors, getURLActions, getFavoriteScripts } =
      useAgentActions();
    // Como el menú v1, que las pide al montarse: se recargan al abrir "Más".
    function refreshLists() {
      getURLActions();
      getFavoriteScripts();
    }
    const descriptors = computed(() =>
      agent.value ? actionDescriptors(agent.value) : [],
    );

    const section = computed(() =>
      SECTIONS[route.params.section] ? route.params.section : "summary",
    );
    const sectionComponent = computed(() => SECTIONS[section.value]);
    const sectionProps = computed(() =>
      section.value === "summary" ? { embedded: true } : {},
    );

    const navCounts = computed(() => ({
      checks: urgency.failingChecks,
      patches: urgency.pendingPatches,
    }));

    function selectSection(key) {
      router.replace({
        name: "Agent",
        params: { agent_id: route.params.agent_id, section: key },
      });
    }

    // Indicador de carga en el botón: con el equipo fuera de línea la respuesta
    // tarda ~20 s (v1 mostraba el inner-loading del Resumen).
    const refreshing = ref(false);
    async function refreshWMI() {
      refreshing.value = true;
      try {
        const result = await refreshAgentWMI(route.params.agent_id);
        notifySuccess(result);
      } catch (e) {
        console.error(e);
      } finally {
        refreshing.value = false;
      }
      store.commit("setRefreshSummaryTab", true);
      load();
    }

    function pageStyle(offset, height) {
      pageHeight.value = height - offset;
      store.state.tabHeight = `${Math.max(240, height - offset - CHROME)}px`;
      return { height: `${height - offset}px` };
    }

    // Estado y última respuesta frescos sin recargar todo: la cabecera muestra
    // "hace N s" (UI-E06) y el agente hace check-in cada ~50 s; la cabecera se pone
    // al día con la misma GET del detalle, sin tocar badges ni secciones.
    // 🔴 050 (tanda d9 sobre 05488a2, V2-P11, decisión del usuario 2027-01-01): con
    // el sondeo cada 5 s el lag es la espera hasta el siguiente sondeo MÁS lo que
    // tarda la GET, y una GET de 5,03 s dio un check-in visto a los [6,249; 6,506] s,
    // sobre el tope de 6 s (en la sonda d9 otra tardó 7,5 s). Ahora cada 2,5 s y
    // con hasta 2 GET en vuelo, así que la siguiente cubre un pico aislado. Como
    // se solapan, una respuesta VIEJA que llega tarde no pisa a una más nueva.
    const SONDEO_MS = 2500;
    const EN_VUELO_MAX = 2;
    let enVuelo = 0;
    let ultimoPedido = 0;
    let ultimoAplicado = 0;
    const poll = setInterval(async () => {
      const id = route.params.agent_id;
      if (!agent.value || !id || document.hidden) return;
      if (enVuelo >= EN_VUELO_MAX) return;
      const n = ++ultimoPedido;
      enVuelo++;
      try {
        const data = await fetchAgent(id);
        if (
          data &&
          agent.value &&
          route.params.agent_id === id &&
          n > ultimoAplicado
        ) {
          ultimoAplicado = n;
          agent.value.last_seen = data.last_seen;
          agent.value.status = data.status;
        }
      } catch (e) {
        console.error(e);
      } finally {
        enVuelo--;
      }
    }, SONDEO_MS);
    onBeforeUnmount(() => clearInterval(poll));

    // Elegir otro equipo en la columna superpuesta la cierra.
    watch(
      () => route.params.agent_id,
      () => (ctxOpen.value = false),
    );
    watch(narrow, (n) => {
      if (!n) ctxOpen.value = false;
    });

    watch(
      () => route.params.agent_id,
      (n, o) => {
        if (n && n !== o) load();
      },
      { immediate: true },
    );

    return {
      agent,
      narrow,
      ctxOpen,
      headerRef,
      hdrH,
      cerrarCtx,
      urgency,
      descriptors,
      section,
      sectionComponent,
      sectionProps,
      navCounts,
      contentEl,
      selectSection,
      refreshWMI,
      refreshing,
      refreshLists,
      pageStyle,
    };
  },
};
</script>

<style lang="sass" scoped>
.obs-ws
  position: relative
  background: var(--obs-page)
.obs-ws__ctx--overlay
  position: absolute
  top: 0
  bottom: 0
  left: 0
  z-index: 5
  box-shadow: 0 8px 24px var(--obs-shadow)
.obs-ws__scrim
  position: absolute
  inset: 0
  z-index: 4
.obs-ws__content
  overflow: auto
  background: var(--obs-page)
  padding: 8px 12px
</style>
