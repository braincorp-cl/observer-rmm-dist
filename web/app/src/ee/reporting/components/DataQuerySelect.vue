<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card style="width: 400px">
      <q-bar>
        {{ $t("reporting.dataQuerySelect.title") }}
        <q-space />
        <q-btn v-close-popup dense flat icon="close">
          <q-tooltip>{{
            $t("reporting.common.close")
          }}</q-tooltip>
        </q-btn>
      </q-bar>
      <q-card-section>
        <!-- 🔴 050 V2-G01 (enmienda 2026-12-09 b C, lote AS): la clave de data source
             va en Mono; el nombre de una consulta guardada, en Archivo. -->
        <observer-dropdown
          v-model="selectedQuery"
          :options="queryOptions"
          :label="$t('reporting.dataQuerySelect.queriesLabel')"
          :class="{ 'obs-mono-values obs-opciones-valor': !!dataSources }"
          outlined
        />
      </q-card-section>
      <q-card-actions>
        <q-space />
        <q-btn dense flat :label="$t('reporting.common.cancel')" v-close-popup />
        <q-btn
          :loading="loading"
          @click="submit"
          dense
          flat
          :label="$t('reporting.dataQuerySelect.select')"
          color="primary"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
// composition imports
import { ref, computed, onMounted } from "vue";
import { useDialogPluginComponent } from "quasar";
import { useI18n } from "vue-i18n";
import { useSharedReportDataQueries } from "../api/reporting";
import { notifyError } from "@/utils/notify";

// ui imports
import ObserverDropdown from "@/components/ui/ObserverDropdown.vue";

// emits
defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const props = defineProps<{ dataSources?: any }>();

// quasar dialog setup
const { dialogRef, onDialogHide, onDialogOK } = useDialogPluginComponent();

const { reportDataQueries, getReportDataQueries } = useSharedReportDataQueries;

const selectedQuery = ref<string | null>(null);
const loading = ref(false);

const queryOptions = computed(() => {
  if (props.dataSources === undefined)
    return reportDataQueries.value.map((query) => query.name);
  else return Object.keys(props.dataSources);
});

function submit() {
  if (selectedQuery.value === null)
    notifyError(t("reporting.dataQuerySelect.selectPrompt"));
  else {
    let dataQuery;
    if (props.dataSources === undefined) {
      dataQuery = reportDataQueries.value.find(
        (query) => query.name === selectedQuery.value,
      );
    } else {
      dataQuery = {
        id: 0,
        name: selectedQuery.value,
        json_query: props.dataSources[selectedQuery.value],
      };
    }
    onDialogOK(dataQuery);
  }
}

onMounted(() => {
  if (props.dataSources === undefined) {
    getReportDataQueries();
  }
});
</script>
