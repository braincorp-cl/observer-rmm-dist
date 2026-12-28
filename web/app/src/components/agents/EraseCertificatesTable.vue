<template>
  <q-table
    dense
    flat
    bordered
    row-key="id"
    :rows="rows"
    :columns="columns"
    :loading="loading"
    :rows-per-page-options="[25, 50, 0]"
    :no-data-label="$t('erase.certificates.noData')"
    :loading-label="$t('erase.certificates.loading')"
    @row-click="onRowClick"
  >
    <!-- 050 (pasada final, V2-S02): la cabecera ordenable era un q-btn dentro
         del th. Pintaba el rótulo con la letra y la tinta del botón (14 px y
         la tinta de texto principal) y la fila medía 41 px, en vez del th 1c de
         la flota (12 px, tinta secundaria, 28 px). Ahora es el mismo q-th de
         la flota y de /lost-equipment; el clic ordena como en cualquier th
         ordenable de Quasar. V2-G15 se conserva: el th ordenable es parada de
         TAB y Enter o Espacio llaman al mismo props.sort (patrón de
         AuditManager). -->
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
    <template v-slot:body-cell-kind="props">
      <q-td :props="props">
        <q-badge :color="kindColor(props.row.kind)">
          {{ kindLabel(props.row.kind) }}
        </q-badge>
      </q-td>
    </template>

    <template v-slot:body-cell-verification_result="props">
      <q-td :props="props">
        <q-badge
          :color="resultColor(props.row.verification_result)" :class="{ 'obs-chip-neutral': resultColor(props.row.verification_result) === 'grey' }"
        >
          {{ resultLabel(props.row.verification_result) }}
        </q-badge>
      </q-td>
    </template>

    <template v-slot:body-cell-created_at="props">
      <q-td :props="props" class="mono">{{ formatDate(props.row.created_at) }}</q-td>
    </template>

    <template v-slot:body-cell-actions="props">
      <q-td :props="props" auto-width @click.stop>
        <q-btn
          dense
          flat
          round
          size="sm"
          icon="visibility"
          :aria-label="$t('erase.certificates.view')"
          @click="$emit('view', props.row)"
        >
          <q-tooltip>{{ $t("erase.certificates.view") }}</q-tooltip>
        </q-btn>
        <q-btn
          dense
          flat
          round
          size="sm"
          icon="picture_as_pdf"
          :loading="downloading === props.row.id + ':pdf'"
          :aria-label="$t('erase.certificates.downloadPdf')"
          @click="download(props.row, 'pdf')"
        >
          <q-tooltip>{{ $t("erase.certificates.downloadPdf") }}</q-tooltip>
        </q-btn>
        <q-btn
          dense
          flat
          round
          size="sm"
          icon="data_object"
          :loading="downloading === props.row.id + ':json'"
          :aria-label="$t('erase.certificates.downloadJson')"
          @click="download(props.row, 'json')"
        >
          <q-tooltip>{{ $t("erase.certificates.downloadJson") }}</q-tooltip>
        </q-btn>
      </q-td>
    </template>
  </q-table>
</template>

<script>
// Feature 039 · Observer Erase · reportería de certificados (RF-C).
//
// Componente presentacional compartido por la vista de reportería (la flota) y
// por la pestaña de la ficha del activo (un equipo): las filas llegan por prop,
// el filtrado/carga lo hace cada anfitrión. Acá viven sólo la traducción de los
// códigos (kind, verificación) y las descargas —PDF y JSON van con el nombre
// que fijó el servidor, el mismo que quedó en la auditoría.

import { ref } from "vue";
import { useI18n } from "vue-i18n";

import {
  fetchEraseCertificatePDF,
  fetchEraseCertificateJSON,
} from "@/api/erase";
import { formatDate } from "@/utils/format";
import { notifyError } from "@/utils/notify";
import { labelVerificationResult } from "@/utils/erase";

export default {
  name: "EraseCertificatesTable",
  props: {
    rows: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  emits: ["view"],
  setup(props, { emit }) {
    const { t } = useI18n();
    const downloading = ref(null);

    const columns = [
      {
        name: "certificate_id",
        // V2-G07: identificador generado, entero en una línea; el ancho extra
        // lo absorbe el scroll propio de la tabla (enmienda de V2-G06).
        classes: "mono obs-nowrap",
        label: t("erase.certificates.colId"),
        field: "certificate_id",
        align: "left",
        sortable: true,
      },
      {
        name: "kind",
        label: t("erase.certificates.colKind"),
        field: "kind",
        align: "left",
        sortable: true,
      },
      {
        name: "tenant",
        label: t("erase.certificates.colTenant"),
        field: "tenant",
        align: "left",
        sortable: true,
      },
      {
        name: "asset_tag",
        classes: "mono",
        label: t("erase.certificates.colAssetTag"),
        field: "asset_tag",
        align: "left",
      },
      {
        name: "method_applied",
        // V2-G01 (2026-11-20): método = valor enumerado ⇒ interfaz (Archivo).
        // Lote BA (dudoso): NO es un conjunto cerrado. Es texto libre sin
        // choices: la técnica que reporta el agente
        // («overwrite-rename-delete/1pass») o lo que escribe el operador en la
        // destrucción física. Va tal cual, como lo declara el certificado firmado.
        label: t("erase.certificates.colMethod"),
        field: "method_applied",
        align: "left",
      },
      {
        name: "standard_ref",
        // V2-G01 (2026-11-20): nombre de norma con versión embebida ⇒ Archivo.
        label: t("erase.certificates.colStandard"),
        field: "standard_ref",
        align: "left",
      },
      {
        name: "verification_result",
        label: t("erase.certificates.colResult"),
        field: "verification_result",
        align: "left",
        sortable: true,
      },
      {
        name: "operator",
        label: t("erase.certificates.colOperator"),
        field: "operator",
        align: "left",
      },
      {
        name: "created_at",
        label: t("erase.certificates.colCreatedAt"),
        field: "created_at",
        align: "left",
        sortable: true,
      },
      {
        name: "actions",
        label: t("erase.certificates.colActions"),
        field: "actions",
        align: "right",
      },
    ];

    // Dos clases de certificado: destrucción remota (Bloque A) y destrucción
    // física manual (C7). El color las separa; nunca se fusionan.
    function kindColor() {
      // 046 (UI-D05): la clase de certificado es una categoría, no estado ni acción ⇒ neutro
      return "secondary";
    }

    function kindLabel(kind) {
      return kind ? t(`erase.kind.${kind}`) : "—";
    }

    // "PASS" es el único verde; vacío o cualquier otro valor NO se pinta como
    // aprobado (el certificado dice lo que verificó, no lo que se asume).
    function resultColor(result) {
      return result === "PASS" ? "positive" : "grey";
    }

    // 050 (V2-G09, lote BA sobre 11c7bae): el chip mostraba el código crudo
    // («PASS», «NOT_VERIFIED»). Pasa por el mismo catálogo que el detalle del
    // certificado; un código que no está (un v1) queda crudo, nunca vacío.
    function resultLabel(result) {
      return labelVerificationResult(result) || "—";
    }

    async function download(row, fmt) {
      downloading.value = `${row.id}:${fmt}`;
      try {
        const r =
          fmt === "pdf"
            ? await fetchEraseCertificatePDF(row.id)
            : await fetchEraseCertificateJSON(row.id);
        const type = fmt === "pdf" ? "application/pdf" : "application/json";
        const blob = new Blob([r.data], { type });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${row.certificate_id}.${fmt}`;
        link.click();
        // Se revoca el object URL: si no, el archivo queda vivo en memoria de la
        // pestaña hasta cerrarla.
        window.URL.revokeObjectURL(url);
      } catch (e) {
        console.error(e);
        notifyError(t("erase.certificates.downloadError"));
      } finally {
        downloading.value = null;
      }
    }

    // Pinchar la fila (fuera de los botones de acción, que frenan la
    // propagación) abre el detalle.
    function onRowClick(evt, row) {
      emit("view", row);
    }

    return {
      downloading,
      columns,
      kindColor,
      kindLabel,
      resultColor,
      resultLabel,
      download,
      onRowClick,
      formatDate,
    };
  },
};
</script>
