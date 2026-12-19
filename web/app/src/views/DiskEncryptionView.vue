<template>
  <q-page class="obs-page">
    <ObsPageHead :title="$t('diskEncryption.title')" :crumbs="[$t('nav.agents')]">
      <q-btn
        outline
        no-caps
        class="obs-page__btn"
        icon="refresh"
        :label="$t('diskEncryption.refresh')"
        :loading="loading"
        @click="load"
      />
    </ObsPageHead>

    <!-- Sólo Windows en esta fase (RN-A07): mostrar macOS/Linux en "sin dato"
         los pintaría como falsos incumplidores. El aviso lo dice para que nadie
         lea el panel como el estado de TODA la flota. -->
    <div class="obs-notice" role="note">
      <q-icon name="lock" />
      <div>{{ $t("diskEncryption.windowsOnlyNotice") }}</div>
    </div>

    <div class="obs-page__filters">
        <q-select
          dense
          outlined
          class="obs-page__field"
          clearable
          emit-value
          map-options
          v-model="filters.state"
          :options="stateOptions"
          :label="$t('diskEncryption.filterState')"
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
          :label="$t('diskEncryption.filterClient')"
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
          :label="$t('diskEncryption.filterSite')"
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
      :no-data-label="$t('diskEncryption.noData')"
      :loading-label="$t('diskEncryption.loading')"
    >
      <!-- V2-G15: el hostname es un enlace al equipo, alcanzable con TAB
           (el row-click queda como atajo de ratón). -->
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

      <template v-slot:body-cell-state="props">
        <q-td :props="props">
          <q-badge
            :color="stateColor(props.row.state)" :class="{ 'obs-chip-neutral': stateColor(props.row.state) === 'grey' }"
          >
            {{ stateLabel(props.row.state) }}
          </q-badge>
          <!-- "sin dato" con causa (RF-07). 🟡 050 V2-G08 (enmienda 2026-12-09):
               el error es un DATO y solo vivía en un tooltip de hover: va visible
               bajo la insignia. -->
          <div
            v-if="props.row.query_error"
            class="text-caption obs-text-muted obs-pliega mono"
          >
            {{ props.row.query_error }}
          </div>
        </q-td>
      </template>

      <template v-slot:body-cell-method="props">
        <!-- V2-G01 (enmienda 2026-11-21 B): el método de cifrado es un valor
             ENUMERADO («Ninguno», «XTS-AES-128»): interfaz, en Archivo, la
             columna entera con una sola familia. -->
        <q-td :props="props">
          {{ systemMethod(props.row) }}
        </q-td>
      </template>

      <template v-slot:body-cell-measured_at="props">
        <q-td :props="props" class="mono">{{ formatDate(props.row.measured_at) }}</q-td>
      </template>
    </q-table>
  </q-page>
</template>

<script>
// Feature 037 · Fase 3 · T014 — el panel de cumplimiento de cifrado (RF-04).
//
// Una fila por equipo con el veredicto de su volumen de sistema (RN-A02). Los
// cuatro estados siguen siendo cuatro: "sin dato" NO es "sin cifrar" (RN-A03),
// así que se pintan con colores distintos y el que nunca reportó no aparece como
// incumplidor.
//
// Sin gating por permiso en el cliente, igual que el resto del producto: el
// alcance lo recorta `filter_by_role` en el servidor (RN-A08) y el 403 ya se
// traduce a un toast por el interceptor de axios.
//
// Los códigos de WMI llegan crudos (RN-A05): la traducción a texto vive acá, en
// `systemMethod` y en los mapas de estado, no en el backend.

import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import ObsPageHead from "@/components/ui/ObsPageHead.vue";

import { fetchDiskEncryptionFleet } from "@/api/diskencryption";
import { fetchClients } from "@/api/clients";
import { formatDate } from "@/utils/format";
import { encryptionMethodLabel } from "@/utils/diskEncryption";

export default {
  components: { ObsPageHead },
  name: "DiskEncryptionView",
  setup() {
    const { t } = useI18n();
    const router = useRouter();

    const rows = ref([]);
    const loading = ref(false);

    const filters = ref({ state: null, client: null, site: null });
    const clients = ref([]);
    const clientOptions = ref([]);
    const siteOptions = ref([]);

    // Los cuatro estados de RF-04. El valor es el código que entiende el filtro
    // del backend; la etiqueta la redacta la consola.
    const stateOptions = [
      { value: "encrypted", label: t("diskEncryption.state.encrypted") },
      { value: "unencrypted", label: t("diskEncryption.state.unencrypted") },
      { value: "unsupported", label: t("diskEncryption.state.unsupported") },
      { value: "no_data", label: t("diskEncryption.state.no_data") },
    ];

    const columns = [
      {
        name: "hostname",
        label: t("diskEncryption.colHostname"),
        field: "hostname",
        align: "left",
        sortable: true,
        // V2-G07: token sin espacios que fijaría el ancho de la columna.
        classes: "obs-break-anywhere",
      },
      {
        name: "client_name",
        label: t("diskEncryption.colClient"),
        field: "client_name",
        align: "left",
        sortable: true,
      },
      {
        name: "site_name",
        label: t("diskEncryption.colSite"),
        field: "site_name",
        align: "left",
        sortable: true,
      },
      {
        name: "state",
        label: t("diskEncryption.colState"),
        field: "state",
        align: "left",
        sortable: true,
      },
      {
        name: "method",
        label: t("diskEncryption.colMethod"),
        field: "method",
        align: "left",
      },
      {
        name: "measured_at",
        label: t("diskEncryption.colMeasuredAt"),
        field: "measured_at",
        align: "left",
        sortable: true,
      },
    ];

    // El color separa el incumplimiento (rojo) del "no sabemos" (naranjo) del
    // "no aplica" (gris). Fusionarlos en un solo color sería el ok falso de
    // RN-A03 pintado en pantalla.
    const stateColorMap = {
      encrypted: "positive",
      unencrypted: "negative",
      unsupported: "grey",
      no_data: "warning",
    };

    function stateColor(state) {
      return stateColorMap[state] ?? "grey";
    }

    function stateLabel(state) {
      return t(`diskEncryption.state.${state}`);
    }

    // El método de cifrado del volumen de sistema, traducido. Vacío si el equipo
    // no tiene volumen de sistema (los estados "sin dato"/"no soportado").
    function systemMethod(row) {
      const vol = row.system_volume;
      if (!vol || vol.encryption_method == null) return "";
      return encryptionMethodLabel(t, vol.encryption_method);
    }

    async function load() {
      loading.value = true;
      try {
        const params = {};
        if (filters.value.state) params.state = filters.value.state;
        if (filters.value.client) params.client = filters.value.client;
        if (filters.value.site) params.site = filters.value.site;
        rows.value = (await fetchDiskEncryptionFleet(params)) ?? [];
      } finally {
        loading.value = false;
      }
    }

    async function loadClients() {
      const data = (await fetchClients()) ?? [];
      clients.value = data;
      clientOptions.value = data.map((c) => ({ value: c.id, label: c.name }));
    }

    // Al cambiar de cliente, el sitio elegido deja de ser válido: se limpia y se
    // repuebla la lista con los sitios de ese cliente.
    function onClientChange() {
      filters.value.site = null;
      const client = clients.value.find((c) => c.id === filters.value.client);
      siteOptions.value = (client?.sites ?? []).map((s) => ({
        value: s.id,
        label: s.name,
      }));
      load();
    }

    // El detalle del cifrado vive en la pestaña del equipo (T015): pinchar una
    // fila abre ese equipo, no un diálogo aparte.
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
      stateOptions,
      clientOptions,
      siteOptions,
      stateColor,
      stateLabel,
      systemMethod,
      load,
      onClientChange,
      openAgent,
      formatDate,
    };
  },
};
</script>
