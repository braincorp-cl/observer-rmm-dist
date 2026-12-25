<template>
  <div v-if="!selectedAgent" class="q-pa-sm">
    {{ $t("agentActivity.noAgent") }}
  </div>
  <div v-else class="q-pa-sm">
    <!-- Feature 049-B2: estado efectivo del monitoreo, para que "sin datos" no
         se confunda con "apagado", y acceso a encenderlo/apagarlo. -->
    <div v-if="estado" class="row items-center q-gutter-sm q-mb-sm">
      <!-- 🔴 050 V2-G05 (lote AP sobre 7cd15f3, enmienda 2026-12-17 b): el
           monitoreo encendido o apagado es configuración: chip neutro, el
           glifo y el texto dicen el valor. -->
      <q-chip
        dense
        color="grey"
        class="obs-chip-neutral"
        :icon="estado.active ? 'visibility' : 'visibility_off'"
      >
        {{ estado.active ? $t("agentActivity.monitoringOn") : $t("agentActivity.monitoringOff") }}
      </q-chip>
      <span class="text-caption text-grey">{{ $t(`agentActivity.source_${estado.source}`) }}</span>
      <q-btn
        v-if="estado.can_manage"
        dense
        flat
        size="sm"
        icon="settings"
        :label="$t('agentActivity.configure')"
        @click="configurar"
      />
    </div>
    <div v-if="sinPermiso" class="q-pa-sm text-grey">
      {{ $t("agentActivity.noPermission") }}
    </div>
    <div v-else-if="dias.length === 0" class="q-pa-sm text-grey">
      {{ $t("agentActivity.noData") }}
    </div>
    <div v-else>
      <div class="row items-center q-gutter-md q-mb-sm">
        <q-select
          v-model="diaSel"
          :options="opcionesDia"
          :label="$t('agentActivity.day')"
          dense
          outlined
          emit-value
          map-options
          style="min-width: 220px"
        />
        <q-chip v-if="diaActual && diaActual.partial" dense color="warning" text-color="white">
          {{ $t("agentActivity.partial") }}
        </q-chip>
        <q-space />
        <!-- 049-E: captura del momento y exportación a Excel -->
        <q-btn
          v-if="estado && estado.active"
          dense
          flat
          size="sm"
          icon="photo_camera"
          :label="$t('agentActivity.captureNow')"
          :loading="capturando"
          :disable="enLinea === false"
          @click="capturarAhora"
        >
          <q-tooltip v-if="enLinea === false">{{ $t("activityLive.offline") }}</q-tooltip>
        </q-btn>
        <q-btn dense flat size="sm" icon="download" :label="$t('agentActivity.exportXlsx')" :loading="exportando" @click="exportar" />
      </div>

      <q-table
        v-if="diaActual"
        :rows="usuarios"
        :columns="columns"
        :visible-columns="columnasVisibles"
        row-key="usuario"
        dense
        flat
        :pagination="{ rowsPerPage: 0 }"
        hide-bottom
      />

      <!-- UI v2 (046): las cuatro listas (procesos, sitios, URL, red) no caben
           como columnas en el espacio 1c; van por usuario bajo la tabla. -->
      <template v-if="diaActual">
        <div v-for="u in usuarios" :key="`ls-${u.usuario}`" class="q-mt-sm">
          <div v-if="usuarios.length > 1" class="text-caption text-weight-medium">{{ u.usuario }}</div>
          <div class="act-listas">
            <div v-for="c in COLUMNAS_LISTA" :key="c.name" class="act-lista">
              <div class="text-caption text-grey">{{ c.label }}</div>
              <!-- 050 (lote AE, G08): la lista es un top-N; si omite elementos lo
                   dice («+N más») y el botón la despliega entera. -->
              <div :class="c.name === 'urls' ? 'act-lista__url' : 'act-lista__txt obs-rastro-scroll'">{{ (abierta(u, c.name) ? u.listas[c.name].todo : u[c.field]) || "—" }}</div>
              <q-btn
                v-if="u.listas[c.name].resto"
                flat
                dense
                no-caps
                size="sm"
                color="primary"
                class="q-px-xs"
                :aria-expanded="abierta(u, c.name) ? 'true' : 'false'"
                :label="abierta(u, c.name) ? $t('agentActivity.showLess') : $t('agentActivity.showMoreN', { n: u.listas[c.name].resto })"
                @click="alternar(u, c.name)"
              />
            </div>
          </div>
        </div>
      </template>

      <!-- Feature 049-D: tramos de 10 min por usuario (% activo, apagado,
           suspendido, sin datos) y pausas. -->
      <div v-for="u in usuarios.filter((x) => x.tramosVista)" :key="`tr-${u.usuario}`" class="q-mt-md">
        <div class="text-subtitle2">
          {{ u.usuario }}
          <span v-if="u.primer_activo" class="text-caption text-grey q-ml-sm">
            <!-- V2-G01 (decisión del usuario 2026-12-15, lote AH sobre 6ef1f7d): las
                 horas de «jornada {desde}–{hasta}» son números dentro de una frase,
                 no una marca dedicada en su celda: van en Archivo con la frase. -->
            {{
              $t("agentActivity.workday", {
                desde: u.primer_activo,
                hasta: u.ultimo_activo,
              })
            }}
          </span>
        </div>
        <div class="tramos-horas">
          <!-- V2-G01 (enmienda E): marcas de hora del eje = clase 15, Mono. -->
          <div v-for="h in 24" :key="h" class="tramos-hora mono">
            {{ h % 2 === 1 ? String(h - 1).padStart(2, "0") : "" }}
          </div>
        </div>
        <!-- 050 (lote AD): el % de cada tramo es un dato que solo vive en su
             tooltip. La barra es UNA parada de TAB (índice rodante) y las
             flechas, Inicio y Fin recorren los tramos; con foco el tooltip abre. -->
        <div class="tramos" @keydown="moverTramo($event, `tr:${u.usuario}`, u.tramosVista, todos)">
          <div
            v-for="(tr, i) in u.tramosVista"
            :key="i"
            v-dato-tip.rodante="textoTramo(tr)"
            :tabindex="i === tramoFoco(`tr:${u.usuario}`, u.tramosVista, todos) ? 0 : -1"
            class="tramo"
            :class="{ 'tramo-hora': i % 6 === 0 }"
            :style="estiloTramo(tr)"
            @focus="fijarTramo(`tr:${u.usuario}`, i)"
          >
            <q-tooltip>{{ textoTramo(tr) }}</q-tooltip>
          </div>
        </div>
        <div v-if="u.entrada" class="tramos tramos-entrada" @keydown="moverTramo($event, `e:${u.usuario}`, u.entradaVista, conEntrada)">
          <div
            v-for="(e, i) in u.entradaVista"
            :key="`e-${i}`"
            v-dato-tip.rodante="e[0] || e[1] ? $t('agentActivity.slotInput', { k: e[0], m: e[1] }) : null"
            :tabindex="i === tramoFoco(`e:${u.usuario}`, u.entradaVista, conEntrada) ? 0 : -1"
            @focus="fijarTramo(`e:${u.usuario}`, i)"
            class="tramo"
            :style="{ background: e[0] ? 'var(--obs-act-keys)' : e[1] ? 'var(--obs-act-mouse)' : 'transparent' }"
          >
            <q-tooltip v-if="e[0] || e[1]">{{ $t("agentActivity.slotInput", { k: e[0], m: e[1] }) }}</q-tooltip>
          </div>
        </div>
        <!-- 049-E: aplicaciones con tiempo activo e inactivo -->
        <div v-if="u.apps.length" class="q-mt-sm">
          <div v-for="a in abierta(u, 'apps') ? u.appsTodas : u.apps" :key="a.p" class="row items-center no-wrap text-caption">
            <div class="obs-token-entero" style="width: 160px">{{ a.p }}</div>
            <div class="col row no-wrap" style="height: 10px">
              <div :style="{ width: `${(100 * a.a) / u.appsMax}%`, background: 'var(--obs-act-app)' }" />
              <div :style="{ width: `${(100 * a.i) / u.appsMax}%`, background: 'var(--obs-act-app-idle)' }" />
            </div>
            <div class="q-ml-sm text-grey mono" style="width: 110px">{{ `${hm(a.a)} / ${hm(a.i)}` }}</div>
          </div>
          <!-- 050 (lote AE, G08): top 8 de aplicaciones; si hay más, se dice. -->
          <q-btn
            v-if="u.appsResto"
            flat
            dense
            no-caps
            size="sm"
            color="primary"
            class="q-px-xs"
            :aria-expanded="abierta(u, 'apps') ? 'true' : 'false'"
            :label="abierta(u, 'apps') ? $t('agentActivity.showLess') : $t('agentActivity.showMoreN', { n: u.appsResto })"
            @click="alternar(u, 'apps')"
          />
        </div>
        <div v-if="(u.pausas || []).length" class="text-caption text-grey q-mt-xs">
          <!-- 🔴 V2-G01 (tanda wf_f8895506-9ae sobre 3fc50c0): «Pausas: 12:00–12:45»
               no es una frase corrida sino un rótulo con su valor, como «Total: 12»
               (enmienda 2026-12-18): el rótulo en Archivo y los rangos en Mono. -->
          {{ `${$t("agentActivity.breaks")}: ` }}<span class="mono">{{ u.pausas.map((p) => `${p[0]}–${p[1]}`).join(" · ") }}</span>
        </div>
      </div>
      <div v-if="usuarios.some((x) => x.tramosVista)" class="row items-center q-gutter-sm q-mt-xs text-caption text-grey">
        <span><span class="leyenda" :style="estiloTramo({ estado: 'medido', pct: 100 })" /> {{ $t("agentActivity.legendActive") }}</span>
        <span><span class="leyenda" :style="estiloTramo({ estado: 'medido', pct: 0 })" /> {{ $t("agentActivity.legendIdle") }}</span>
        <span><span class="leyenda" :style="estiloTramo({ estado: 'apagado' })" /> {{ $t("agentActivity.legendOff") }}</span>
        <span><span class="leyenda" :style="estiloTramo({ estado: 'suspendido' })" /> {{ $t("agentActivity.legendSuspended") }}</span>
        <span><span class="leyenda leyenda-vacia" /> {{ $t("agentActivity.legendNoData") }}</span>
        <span><span class="leyenda" style="background: var(--obs-act-keys)" /> {{ $t("agentActivity.legendKeys") }}</span>
        <span><span class="leyenda" style="background: var(--obs-act-mouse)" /> {{ $t("agentActivity.legendMouse") }}</span>
        <span><span class="leyenda" style="background: var(--obs-act-app)" /> {{ $t("agentActivity.legendAppActive") }}</span>
        <span><span class="leyenda" style="background: var(--obs-act-app-idle)" /> {{ $t("agentActivity.legendAppIdle") }}</span>
      </div>

      <!-- Feature 049-C: capturas del día (servidas por la vista autenticada) -->
      <div v-if="capturas.length" class="q-mt-md">
        <div class="text-subtitle2 q-mb-xs">
          {{ $t("agentActivity.screenshots", { n: capturas.length }) }}
        </div>
        <div class="row q-gutter-sm">
          <div
            v-for="c in capturas"
            :key="c.id"
            class="cursor-pointer"
            style="width: 180px"
            tabindex="0"
            role="button"
            v-dato-tip.enfocable="rotuloCaptura(c)"
            :aria-disabled="!c.url"
            @click="verCaptura(c)"
            @keydown.enter.prevent="verCaptura(c)"
            @keydown.space.prevent="verCaptura(c)"
          >
            <q-img
              v-if="c.url"
              :src="c.url"
              :ratio="16 / 9"
              fit="cover"
              style="border-radius: 4px"
            />
            <q-skeleton v-else type="rect" style="height: 101px" />
            <!-- 🟡 050 V2-G08/V2-G06 (lotes Y y AB sobre 9c50c59, F4b): la leyenda
                 «hora · usuario · proceso» se cortaba con «…» en 180 px y el único
                 tooltip trae otro dato (el título de la ventana). Pliega entera. -->
            <div class="text-caption obs-pliega">
              {{ leyenda(c) }}
            </div>
            <q-tooltip v-if="c.title">{{ c.title }}</q-tooltip>
          </div>
        </div>
      </div>
      <q-dialog v-model="capturaAbierta">
        <q-card v-if="capturaSel" style="max-width: 95vw; width: 1200px">
          <q-bar>
            {{ leyenda(capturaSel) }}
            <q-space />
            <q-btn dense flat icon="close" v-close-popup />
          </q-bar>
          <q-img :src="capturaSel.url" fit="contain" />
          <q-card-section v-if="capturaSel.title" class="text-caption">
            {{ capturaSel.title }}
          </q-card-section>
        </q-card>
      </q-dialog>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { useStore } from "vuex";
import { useI18n } from "vue-i18n";
import { useQuasar } from "quasar";
import {
  fetchAgent,
  fetchAgentActivity,
  fetchActivityMonitoringState,
  fetchActivityScreenshots,
  fetchActivityScreenshotBlob,
  forceActivityScreenshot,
  downloadActivityExport,
} from "@/api/agents";
import ActivityMonitoringDialog from "@/components/agents/ActivityMonitoringDialog.vue";
import { topLista } from "@/utils/topLista";

export default {
  name: "ActividadTab",
  setup() {
    const store = useStore();
    const { t } = useI18n();
    // Largo del título de sitio que guarda el agente (ver la columna «sitios»).
    const LARGO_TITULO_SITIO = 60;
    const $q = useQuasar();
    const estado = ref(null);
    const selectedAgent = computed(() => store.state.selectedRow);

    const dias = ref([]);
    const diaSel = ref(null);
    const sinPermiso = ref(false);

    function hm(min) {
      const m = Number(min) || 0;
      return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
    }

    const columns = computed(() => [
      { name: "usuario", classes: "obs-wrap-words", label: t("agentActivity.user"), field: "usuario", align: "left" },
      { name: "primero", classes: "mono obs-nowrap", label: t("agentActivity.firstSeen"), field: "primero", align: "left" },
      { name: "ultimo", classes: "mono obs-nowrap", label: t("agentActivity.lastSeen"), field: "ultimo", align: "left" },
      // V2-G01 (tanda 9e327c5): activo e inactivo son duraciones con unidad
      // (clase 15), en Mono como Primero, Último y Pausas; reemplaza c043/c044.
      { name: "activo", classes: "mono obs-nowrap", label: t("agentActivity.activeTime"), field: (r) => hm(r.activo_min), align: "right" },
      { name: "inactivo", classes: "mono obs-nowrap", label: t("agentActivity.idleTime"), field: (r) => hm(r.inactivo_min), align: "right" },
      {
        name: "jornada", classes: "mono obs-nowrap",
        label: t("agentActivity.workdayCol"),
        field: (r) => (r.primer_activo ? `${r.primer_activo}–${r.ultimo_activo}` : "—"),
        align: "left",
      },
      {
        name: "pausas", classes: "mono obs-nowrap",
        label: t("agentActivity.breaks"),
        field: (r) => (r.pausasMin ? `${(r.pausas || []).length} · ${hm(r.pausasMin)}` : "—"),
        align: "right",
      },
      {
        name: "meta", classes: "mono obs-nowrap",
        label: t("agentActivity.goalPct"),
        field: (r) => (metaMin.value ? `${Math.round((100 * (r.activo_min || 0)) / metaMin.value)}%` : "—"),
        align: "right",
      },
      {
        name: "entrada", classes: "mono obs-wrap-words",
        label: t("agentActivity.keysMouse"),
        field: (r) => ("teclas" in r || r.entrada ? `${r.teclas || 0} / ${r.mouse || 0}` : "—"),
        align: "right",
      },
      { name: "capturas", classes: "mono obs-nowrap", label: t("agentActivity.captures"), field: "capturas", align: "right" },
      { name: "procs", classes: "obs-wrap-words", label: t("agentActivity.topProcesses"), field: "procsStr", align: "left" },
      // 🔴 050 (V2-G08, tanda 18 sobre 43be9fc; decisión del usuario 2026-12-25):
      // el AGENTE guarda solo los primeros 60 caracteres del título de cada sitio
      // (observer-agent, actividad_extras.go: maxLargoNombreSito). El resto no
      // llega al servidor y la UI no lo puede recuperar, así que la lista es un
      // RESUMEN por diseño y el encabezado lo declara, igual que el historial de
      // chequeos (enmienda 2026-12-20). La celda muestra entero lo guardado, sin
      // «…»: un título de justo 60 que no se cortó no debe parecer cortado.
      { name: "sitios", classes: "obs-wrap-words", label: t("agentActivity.topSitesCut", { n: LARGO_TITULO_SITIO }), field: "sitiosStr", align: "left" },
      { name: "urls", label: t("agentActivity.topUrls"), field: "urlsStr", align: "left",
  // V2-G07: token sin espacios que fijaría el ancho de la columna.
  classes: "obs-break-anywhere",
},
      { name: "red", classes: "obs-wrap-words", label: t("agentActivity.network"), field: "redStr", align: "left" },
    ]);

    const LISTAS = ["procs", "sitios", "urls", "red"];
    const columnasVisibles = computed(() => columns.value.map((c) => c.name).filter((n) => !LISTAS.includes(n)));
    const COLUMNAS_LISTA = computed(() => columns.value.filter((c) => LISTAS.includes(c.name)));

    // "Zoho Mail (persona@dominio)" -> "Zoho Mail" (mismo criterio que los reportes).
    function sinCorreo(m) {
      const out = {};
      Object.entries(m || {}).forEach(([k, v]) => {
        const n = k.replace(/\s*\([^()]*@[^()]*\)/g, "").trim();
        if (n) out[n] = (out[n] || 0) + v;
      });
      return out;
    }

    // 050 (lote AE, G08): el top-N ya no corta en silencio (utils/topLista).
    function topStr(m, n, fmt) {
      return topLista(
        Object.entries(m || {}).sort((a, b) => fmt.valor(b[1]) - fmt.valor(a[1])),
        n,
        fmt.texto,
      );
    }

    // Listas desplegadas («+N más»), por usuario y lista.
    const abiertas = ref({});
    function abierta(u, lista) {
      return !!abiertas.value[`${u.usuario}:${lista}`];
    }
    function alternar(u, lista) {
      const k = `${u.usuario}:${lista}`;
      abiertas.value = { ...abiertas.value, [k]: !abiertas.value[k] };
    }

    // 050 (lote AD): índice rodante de las barras de tramos (una parada de TAB
    // por barra; flechas, Inicio y Fin entre los tramos que tienen dato).
    const focoTramos = ref({});
    const todos = () => true;
    const conEntrada = (e) => !!(e && (e[0] || e[1]));
    function tramoFoco(clave, lista, valido) {
      const v = focoTramos.value[clave];
      if (v !== undefined) return v;
      return (lista || []).findIndex((x) => valido(x));
    }
    function fijarTramo(clave, i) {
      if (focoTramos.value[clave] !== i) focoTramos.value = { ...focoTramos.value, [clave]: i };
    }
    function moverTramo(ev, clave, lista, valido) {
      const pasos = { ArrowRight: 1, ArrowLeft: -1, Home: "ini", End: "fin" };
      if (!(ev.key in pasos)) return;
      const idx = (lista || []).map((_, j) => j).filter((j) => valido(lista[j]));
      if (!idx.length) return;
      ev.preventDefault();
      let p = idx.indexOf(tramoFoco(clave, lista, valido));
      if (p < 0) p = 0;
      const paso = pasos[ev.key];
      p = paso === "ini" ? 0 : paso === "fin" ? idx.length - 1 : Math.max(0, Math.min(idx.length - 1, p + paso));
      fijarTramo(clave, idx[p]);
      const el = ev.currentTarget.children[idx[p]];
      if (el) el.focus();
    }

    const opcionesDia = computed(() =>
      dias.value.map((d) => ({ label: d.date, value: d.date }))
    );
    const diaActual = computed(() => dias.value.find((d) => d.date === diaSel.value) || null);
    const metaMin = computed(() => (estado.value && estado.value.expected_min) || 0);

    // --- 049-D: tramos de 10 min (mismo criterio que los reportes) ---
    function aMin(hhmm) {
      const [h, m] = String(hhmm || "").split(":").map(Number);
      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
    }

    function tramosDe(u, huecos) {
      if (!u.tramos || !Object.keys(u.tramos).length) return null;
      const motivo = {};
      (huecos || []).forEach((h) => {
        const a = aMin(h.desde);
        const b = aMin(h.hasta);
        if (a === null || b === null) return;
        for (let i = Math.floor(a / 10); i < Math.min(Math.floor((b + 9) / 10), 144); i++) {
          if (!(i in motivo)) motivo[i] = h.motivo || "apagado";
        }
      });
      return Array.from({ length: 144 }, (_, i) => {
        const par = u.tramos[String(i)];
        const t = `${String(Math.floor(i / 6)).padStart(2, "0")}:${(i % 6) * 10 || "00"}`;
        if (par && par[1] > 0) {
          return { t, estado: "medido", pct: Math.min(Math.round((100 * par[0]) / par[1]), 100) };
        }
        return { t, estado: motivo[i] || "sin_datos", pct: null };
      });
    }

    // Estilo del tramo: el verde del token con opacidad según el % activo
    // (opacity en vez de un color mezclado, para que el color siga siendo el token).
    function estiloTramo(tr) {
      if (tr.estado === "medido") {
        return tr.pct === 0
          ? { background: "var(--obs-act-idle)" }
          : { background: "var(--obs-act-on)", opacity: (0.15 + (0.85 * tr.pct) / 100).toFixed(2) };
      }
      if (tr.estado === "apagado") return { background: "var(--obs-act-off)" };
      if (tr.estado === "suspendido") return { background: "var(--obs-act-susp)" };
      return { background: "transparent" };
    }

    function textoTramo(tr) {
      if (tr.estado === "medido") return t("agentActivity.slotActive", { t: tr.t, pct: tr.pct });
      const clave = { apagado: "legendOff", suspendido: "legendSuspended" }[tr.estado] || "legendNoData";
      return `${tr.t} · ${t(`agentActivity.${clave}`)}`;
    }

    // 049-E: activo e inactivo por aplicación (top 8).
    function appsDe(x) {
      const a = x.procs || {};
      const i = x.procs_i || {};
      const todas = [...new Set([...Object.keys(a), ...Object.keys(i)])]
        .map((p) => ({ p, a: a[p] || 0, i: i[p] || 0 }))
        .sort((m, n) => n.a + n.i - (m.a + m.i));
      const apps = todas.slice(0, 8);
      const appsMax = Math.max(1, ...apps.map((m) => m.a + m.i));
      const hay = Object.keys(i).length > 0;
      return {
        apps: hay ? apps : [],
        appsTodas: hay ? todas : [],
        appsResto: hay ? Math.max(0, todas.length - 8) : 0,
        appsMax,
      };
    }

    const usuarios = computed(() => {
      if (!diaActual.value) return [];
      const doc = diaActual.value.data || {};
      const dia = (doc.dias || [])[0] || {};
      const u = dia.usuarios || [];
      return u.map((x) => ({
        ...x,
        tramosVista: tramosDe(x, dia.huecos),
        entradaVista: Array.from({ length: 144 }, (_, i) => (x.entrada || {})[String(i)] || [0, 0]),
        ...appsDe(x),
        listas: (() => {
          const l = {
            urls: topStr(x.urls, 4, { valor: (v) => v, texto: (k, v) => `${k} (${hm(v)})` }),
            procs: topLista(
              Object.entries(x.procs || {}).sort((a, b) => b[1] - a[1]),
              6,
              (proceso, min) => `${proceso} (${hm(min)})`,
            ),
            sitios: topStr(sinCorreo(x.sitios), 5, { valor: (v) => v, texto: (k, v) => `${k} (${hm(v)})` }),
            red: topStr(x.red, 4, {
              valor: (v) => v.min || 0,
              texto: (k, v) => t("agentActivity.networkItem", { app: k, tiempo: hm(v.min), destinos: v.destinos }),
            }),
          };
          return l;
        })(),
        pausasMin: (x.pausas || []).reduce((acc, p) => {
          const a = aMin(p[0]);
          const b = aMin(p[1]);
          return a !== null && b !== null && b >= a ? acc + (b - a) : acc;
        }, 0),
      })).map((x) => ({
        ...x,
        urlsStr: x.listas.urls.corta,
        procsStr: x.listas.procs.corta,
        sitiosStr: x.listas.sitios.corta,
        redStr: x.listas.red.corta,
      }));
    });

    // 049-E: sin conexión no se ofrece «Captura ahora» (no hay a quién pedírsela).
    const enLinea = ref(null);

    async function cargarEstado() {
      estado.value = null;
      enLinea.value = null;
      if (!selectedAgent.value) return;
      try {
        estado.value = await fetchActivityMonitoringState(selectedAgent.value);
      } catch (e) {
        estado.value = null;
      }
      try {
        const agent = await fetchAgent(selectedAgent.value);
        enLinea.value = agent ? agent.status === "online" : null;
      } catch (e) {
        enLinea.value = null;
      }
    }

    function configurar() {
      $q.dialog({
        component: ActivityMonitoringDialog,
        componentProps: {
          level: "agent",
          id: selectedAgent.value,
          name: estado.value ? estado.value.hostname : "",
        },
      }).onOk(cargarEstado);
    }

    async function cargar() {
      sinPermiso.value = false;
      dias.value = [];
      cargarEstado();
      if (!selectedAgent.value) return;
      try {
        const data = await fetchAgentActivity(selectedAgent.value);
        dias.value = Array.isArray(data) ? data : [];
        diaSel.value = dias.value.length ? dias.value[0].date : null;
        // Al cambiar de equipo la fecha puede ser la misma y el watch no salta.
        cargarCapturas();
      } catch (e) {
        if (e.response && e.response.status === 403) sinPermiso.value = true;
      }
    }

    // --- 049-C: capturas del día ---
    const capturas = ref([]);
    const capturaSel = ref(null);
    const capturaAbierta = ref(false);
    let cargaCapturas = 0;

    function liberarCapturas() {
      capturas.value.forEach((c) => c.url && URL.revokeObjectURL(c.url));
      capturas.value = [];
    }

    async function cargarCapturas() {
      const turno = ++cargaCapturas;
      liberarCapturas();
      if (!selectedAgent.value || !diaSel.value || sinPermiso.value) return;
      let lista = [];
      try {
        lista = await fetchActivityScreenshots(selectedAgent.value, diaSel.value);
      } catch (e) {
        return;
      }
      if (turno !== cargaCapturas) return;
      capturas.value = lista.map((c) => ({ ...c, url: "" }));
      // Miniaturas de a cuatro, para no abrir 100 descargas a la vez.
      const cola = [...capturas.value];
      const agente = selectedAgent.value;
      async function trabajador() {
        while (cola.length && turno === cargaCapturas) {
          const c = cola.shift();
          try {
            const blob = await fetchActivityScreenshotBlob(agente, c.id);
            if (turno === cargaCapturas) c.url = URL.createObjectURL(blob);
          } catch (e) {
            // una captura ilegible no corta la galería
          }
        }
      }
      await Promise.all([trabajador(), trabajador(), trabajador(), trabajador()]);
    }

    function verCaptura(c) {
      if (!c.url) return;
      capturaSel.value = c;
      capturaAbierta.value = true;
    }

    // 🔴 050 V2-G06/V2-G08 (enmienda 2026-12-09, lote AG sobre 6ef1f7d): el título
    // de la ventana capturada solo vivía en el tooltip de ratón de la tarjeta;
    // sin miniatura (descarga fallida o pendiente) Enter no abre el diálogo que lo
    // muestra. La tarjeta lo lleva en su aria-label y abre el tooltip al foco.
    function rotuloCaptura(c) {
      return [leyenda(c), c.title].filter(Boolean).join(" · ");
    }

    function leyenda(c) {
      return [hora(c.captured_at), c.username, c.process].filter(Boolean).join(" · ");
    }

    function hora(iso) {
      const d = new Date(iso);
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }

    // --- 049-E: captura del momento y exportación XLSX ---
    const capturando = ref(false);
    const exportando = ref(false);

    async function capturarAhora() {
      capturando.value = true;
      try {
        const r = await forceActivityScreenshot(selectedAgent.value);
        if (r.estado === "ok") {
          await cargarCapturas();
          $q.notify({ type: "positive", message: t("activityLive.state_ok") });
        } else {
          $q.notify({ type: "warning", message: t(`activityLive.state_${r.estado}`) });
        }
      } catch (e) {
        $q.notify({ type: "negative", message: t("activityLive.state_error") });
      } finally {
        capturando.value = false;
      }
    }

    async function exportar() {
      exportando.value = true;
      try {
        const hasta = diaSel.value || new Date().toISOString().slice(0, 10);
        const d = new Date(`${hasta}T12:00:00`);
        d.setDate(d.getDate() - 29);
        const desde = d.toISOString().slice(0, 10);
        const blob = await downloadActivityExport({ agent_id: selectedAgent.value, desde, hasta });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `actividad_${estado.value ? estado.value.hostname : "equipo"}_${desde}_${hasta}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (e) {
        $q.notify({ type: "negative", message: t("activityLive.state_error") });
      } finally {
        exportando.value = false;
      }
    }

    onMounted(cargar);
    watch(selectedAgent, cargar);
    watch(diaSel, cargarCapturas);
    onBeforeUnmount(liberarCapturas);

    return { abierta, alternar, tramoFoco, fijarTramo, moverTramo, todos, conEntrada, columnasVisibles, COLUMNAS_LISTA, enLinea, capturando, exportando, capturarAhora, exportar, estiloTramo, textoTramo, selectedAgent, estado, configurar, capturas, capturaSel, capturaAbierta, verCaptura, hora, leyenda, rotuloCaptura, dias, diaSel, diaActual, usuarios, opcionesDia, columns, sinPermiso, hm };
  },
};
</script>

<style scoped>
.tramos-horas,
.tramos {
  display: flex;
  width: 100%;
}
.tramos-hora {
  flex: 6;
  font-size: 10px;
  color: var(--obs-faint);
}
.tramos {
  height: 16px;
  border: 1px solid var(--obs-border);
  border-radius: 3px;
  overflow: hidden;
}
.tramo {
  flex: 1;
}
.tramos-entrada {
  height: 5px;
  margin-top: 2px;
}
.tramo-hora {
  border-left: 1px solid var(--obs-border);
}
.leyenda {
  display: inline-block;
  width: 12px;
  height: 12px;
  vertical-align: middle;
  border-radius: 2px;
}
.act-listas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 4px 16px;
}
/* V2-G06 (sondas f5df9ee, c247): la lista pliega entre palabras, pero un nombre
   de proceso que no cabe («WindowsPackageManagerServer.exe») ya no se parte:
   queda entero y la lista tiene scroll propio. min-width 0 deja la columna en
   su pista de la grilla. */
.act-lista {
  min-width: 0;
}
/* V2-G06 (tanda 9e327c5): el rastro visible del scroll lo da .obs-rastro-scroll
   (app.sass). */
.act-lista__txt {
  overflow-wrap: normal;
  overflow-x: auto;
}
.act-lista__url {
  overflow-wrap: anywhere;
}
.leyenda-vacia {
  border: 1px solid var(--obs-border);
}
</style>
