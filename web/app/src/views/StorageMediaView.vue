<template>
  <q-page class="obs-page">
    <!-- 050 (cableado T047): la vista llegaba del merge con el chrome de la v1
         (q-pa-md + text-h6 + q-banner gris + campos `filled` en grilla). Pasa al
         lenguaje de las páginas de flota, el mismo de su hermana /cifrado:
         ObsPageHead con migas, aviso neutro `obs-notice` y barra de filtros. -->
    <ObsPageHead
      :title="$t('storageMedia.title')"
      :crumbs="[$t('nav.agents')]"
    >
      <q-btn
        outline
        no-caps
        class="obs-page__btn"
        icon="refresh"
        :label="$t('storageMedia.refresh')"
        :loading="loading"
        @click="load"
      />
    </ObsPageHead>

    <!-- Sólo Windows en esta fase: mostrar macOS/Linux en "sin dato" los
         pintaría como falsos desconocidos. El aviso lo dice para que nadie lea
         el panel como el estado de TODA la flota. -->
    <div class="obs-notice" role="note">
      <q-icon name="storage" />
      <div>{{ $t("storageMedia.windowsOnlyNotice") }}</div>
    </div>

    <div class="obs-page__filters">
      <q-select
        dense
        outlined
        class="obs-page__field"
        clearable
        emit-value
        map-options
        v-model="filters.verdict"
        :options="verdictOptions"
        :label="$t('storageMedia.filterVerdict')"
        @update:model-value="load"
      />
      <q-select
        dense
        outlined
        class="obs-page__field obs-select-envuelve"
        clearable
        emit-value
        map-options
        v-model="filters.client"
        :options="clientOptions"
        :label="$t('storageMedia.filterClient')"
        @update:model-value="onClientChange"
      />
      <q-select
        dense
        outlined
        class="obs-page__field obs-select-envuelve"
        clearable
        emit-value
        map-options
        v-model="filters.site"
        :options="siteOptions"
        :label="$t('storageMedia.filterSite')"
        :disable="!filters.client"
        @update:model-value="load"
      />
    </div>

    <q-table
      dense
      flat
      bordered
      row-key="agent_id"
      @row-click="openAgent"
      :rows="rows"
      :columns="columns"
      :loading="loading"
      :rows-per-page-options="[25, 50, 0]"
      :no-data-label="$t('storageMedia.noData')"
      :loading-label="$t('storageMedia.loading')"
    >
      <!-- 050 (V2-G15): cabecera ordenable alcanzable con TAB. -->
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
      <!-- 050 (V2-G15): el equipo se abre por teclado desde el hostname. -->
      <template v-slot:body-cell-hostname="props">
        <q-td :props="props">
          <router-link
            class="obs-mgr__link"
            :to="{ name: 'Agent', params: { agent_id: props.row.agent_id } }"
            @click.stop
            >{{ props.row.hostname }}</router-link
          >
        </q-td>
      </template>

      <template v-slot:body-cell-verdict="props">
        <q-td :props="props">
          <q-badge
            :color="verdictColor(props.row.verdict)"
            :class="{
              'obs-chip-neutral': verdictColor(props.row.verdict) === 'grey',
            }"
          >
            {{ verdictLabel(props.row.verdict) }}
          </q-badge>
          <!-- La causa del "sin dato", si la hay. El error de consulta se ve al
               pasar el mouse sin ensuciar la columna, y el texto de ayuda
               explica qué significa cada veredicto: el panel informa
               decisiones de baja y no puede dejarlas a la interpretación. -->
          <!-- 🟡 050 V2-G08 (enmienda 2026-12-09): el error de consulta es un DATO
               y va visible; la ayuda del veredicto sigue en el tooltip. -->
          <div
            v-if="props.row.query_error"
            class="text-caption obs-text-muted obs-pliega mono"
          >
            {{ props.row.query_error }}
          </div>
          <q-tooltip>
            {{ verdictHelp(props.row.verdict) }}
          </q-tooltip>
        </q-td>
      </template>

      <template v-slot:body-cell-media="props">
        <!-- 050 (V2-G01): el tipo de medio es interfaz (Archivo); modelo y
             capacidad son valores (Mono). -->
        <q-td :props="props">
          <template v-if="props.row.system_disk">
            <template
              v-for="(parte, i) in systemMediaParts(props.row)"
              :key="i"
              ><template v-if="i > 0">{{ SEPARADOR }}</template
              ><span :class="parte.ui ? 'obs-ui-text' : 'mono'">{{
                parte.text
              }}</span></template
            >
          </template>
        </q-td>
      </template>

      <template v-slot:body-cell-measured_at="props">
        <q-td :props="props" class="mono">{{ formatDate(props.row.measured_at) }}</q-td>
      </template>
    </q-table>
  </q-page>
</template>

<script>
// Feature 055 · el panel de categoría de sanitización alcanzable (RF-06).
//
// Una fila por equipo con el veredicto de su disco de sistema (RN-03). Los seis
// veredictos siguen siendo seis, y en particular "sin dato" NO es "sin
// categoría alcanzable" (RN-02): se pintan con colores distintos, y el que
// nunca reportó sale en gris y no en naranjo.
//
// Sin gating por permiso en el cliente, igual que el resto del producto: el
// alcance lo recorta `filter_by_role` en el servidor y el 403 ya se traduce a
// un toast por el interceptor de axios.
//
// Los códigos llegan crudos (RN-04): la traducción a texto vive acá y en
// `@/utils/storageMedia`, no en el backend.

import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import ObsPageHead from "@/components/ui/ObsPageHead.vue";

import { fetchStorageMediaFleet } from "@/api/storagemedia";
import { fetchClients } from "@/api/clients";
import { formatDate } from "@/utils/format";
import {
  capacityLabel,
  mediaTypeLabel,
  verdictColor,
} from "@/utils/storageMedia";

export default {
  name: "StorageMediaView",
  components: { ObsPageHead },
  setup() {
    const { t } = useI18n();
    const router = useRouter();

    const rows = ref([]);
    const loading = ref(false);

    const filters = ref({ verdict: null, client: null, site: null });
    const clients = ref([]);
    const clientOptions = ref([]);
    const siteOptions = ref([]);

    // Los seis veredictos. El valor es el código que entiende el filtro del
    // backend; la etiqueta la redacta la consola.
    const verdictOptions = [
      { value: "purge_remote", label: t("storageMedia.verdict.purge_remote") },
      {
        value: "purge_live_image",
        label: t("storageMedia.verdict.purge_live_image"),
      },
      { value: "clear_remote", label: t("storageMedia.verdict.clear_remote") },
      { value: "virtual_media", label: t("storageMedia.verdict.virtual_media") },
      { value: "no_category", label: t("storageMedia.verdict.no_category") },
      { value: "no_data", label: t("storageMedia.verdict.no_data") },
    ];

    const columns = [
      {
        name: "hostname",
        label: t("storageMedia.colHostname"),
        field: "hostname",
        align: "left",
        sortable: true,
        // V2-G07: token sin espacios que fijaría el ancho de la columna.
        classes: "obs-break-anywhere",
      },
      {
        name: "client_name",
        label: t("storageMedia.colClient"),
        field: "client_name",
        align: "left",
        sortable: true,
      },
      {
        name: "site_name",
        label: t("storageMedia.colSite"),
        field: "site_name",
        align: "left",
        sortable: true,
      },
      {
        name: "verdict",
        label: t("storageMedia.colVerdict"),
        field: "verdict",
        align: "left",
        sortable: true,
      },
      {
        name: "media",
        label: t("storageMedia.colMedia"),
        field: "system_disk",
        align: "left",
      },
      {
        name: "measured_at",
        label: t("storageMedia.colMeasuredAt"),
        field: "measured_at",
        align: "left",
        sortable: true,
      },
    ];

    function verdictLabel(veredicto) {
      return t(`storageMedia.verdict.${veredicto}`);
    }

    function verdictHelp(veredicto) {
      return t(`storageMedia.verdictHelp.${veredicto}`);
    }

    // El medio del disco de sistema, en una línea. Vacío cuando el equipo no
    // tiene disco de sistema reportado: los estados "sin dato".
    function systemMedia(row) {
      const disco = row.system_disk;
      if (!disco) return "";
      const partes = [
        disco.model,
        mediaTypeLabel(t, disco.media_type_code),
        capacityLabel(disco.size_bytes),
      ];
      return partes.filter((p) => p).join(" · ");
    }

    // Lo mismo, por partes, para pintar cada una en su familia (V2-G01).
    function systemMediaParts(row) {
      const disco = row.system_disk;
      if (!disco) return [];
      return [
        { text: disco.model, ui: false },
        { text: mediaTypeLabel(t, disco.media_type_code), ui: true },
        { text: capacityLabel(disco.size_bytes), ui: false },
      ].filter((p) => p.text);
    }

    async function load() {
      loading.value = true;
      try {
        const params = {};
        if (filters.value.verdict) params.verdict = filters.value.verdict;
        if (filters.value.client) params.client = filters.value.client;
        if (filters.value.site) params.site = filters.value.site;
        rows.value = (await fetchStorageMediaFleet(params)) ?? [];
      } finally {
        loading.value = false;
      }
    }

    async function loadClients() {
      const data = (await fetchClients()) ?? [];
      clients.value = data;
      clientOptions.value = data.map((c) => ({ value: c.id, label: c.name }));
    }

    function onClientChange() {
      filters.value.site = null;
      const client = clients.value.find((c) => c.id === filters.value.client);
      siteOptions.value = (client?.sites ?? []).map((s) => ({
        value: s.id,
        label: s.name,
      }));
      load();
    }

    // El detalle vive en la pestaña del equipo: pinchar una fila abre ese
    // equipo, no un diálogo aparte.
    function openAgent(evt, row) {
      router.push({ name: "Agent", params: { agent_id: row.agent_id } });
    }

    onMounted(() => {
      loadClients();
      load();
    });

    return {
      rows,
      columns,
      loading,
      filters,
      verdictOptions,
      clientOptions,
      siteOptions,
      verdictColor,
      verdictLabel,
      verdictHelp,
      systemMedia,
      systemMediaParts,
      SEPARADOR: " · ",
      load,
      onClientChange,
      openAgent,
      formatDate,
    };
  },
};
</script>
