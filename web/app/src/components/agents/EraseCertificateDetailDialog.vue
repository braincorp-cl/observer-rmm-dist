<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="q-dialog-plugin" style="min-width: 60vw; max-width: 90vw">
      <q-bar>
        {{ $t("erase.detail.title") }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("erase.detail.close") }}</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section v-if="loading" class="row justify-center q-pa-lg">
        <q-spinner size="2em" class="obs-icon-neutral" />
      </q-card-section>

      <template v-else-if="cert">
        <!-- El veredicto de integridad va primero: es lo que hace verificable a
             un certificado, no un adorno. Documento, firma y cadena por
             separado — que la firma no esté presente NO invalida el documento. -->
        <q-card-section>
          <div class="row items-center q-gutter-sm">
            <q-badge
              :color="verification.valid ? 'positive' : 'negative'"
              class="text-body2 q-pa-sm"
            >
              <q-icon
                :name="verification.valid ? 'verified' : 'gpp_bad'"
                class="q-mr-xs"
              />
              {{
                verification.valid
                  ? $t("erase.detail.valid")
                  : $t("erase.detail.invalid")
              }}
            </q-badge>
            <q-chip
              dense
              :color="chipColor(verification.document_intact)"
              text-color="white"
            >
              {{ $t("erase.detail.documentIntact") }}
            </q-chip>
            <q-chip dense :color="signatureChipColor" text-color="white">
              {{ signatureChipLabel }}
            </q-chip>
            <q-chip
              dense
              :color="chipColor(verification.chain_intact)"
              text-color="white"
            >
              {{ $t("erase.detail.chainIntact") }}
            </q-chip>
          </div>
        </q-card-section>

        <q-separator />

        <q-card-section class="scroll" style="max-height: 55vh">
          <!-- Feature 053: que el documento declare que NO se verificó la
               destrucción tiene que verse arriba, no perdido como una celda
               más de la tabla. -->
          <q-banner v-if="notVerified" dense class="obs-notice obs-notice--warning q-mb-md">
            <template v-slot:avatar>
              <q-icon name="gpp_maybe" />
            </template>
            {{ $t("erase.detail.notVerifiedNotice") }}
          </q-banner>

          <table class="oe-detail-table">
            <tbody>
              <!-- V2-G01 lista cerrada: la fila de un listado clave-valor es
                   ranura dedicada, así que el valor va en mono CUANDO es de una
                   clase de la lista. Se decide por campo y no en bloque, porque
                   en esta misma tabla conviven identificadores y marcas de
                   tiempo (clases 10 y 8) con nombres de fabricante y rótulos de
                   método, que son interfaz. Medidos en Archivo: «Nov-02-2026
                   16:15» y «TAG-G050-0x». -->
              <tr v-for="field in fields" :key="field.key">
                <th>{{ field.label }}</th>
                <!-- V2-G01 (tanda 97dc0ea): el «—» de un dato ausente es interfaz y va en
                     Archivo aunque la ranura sea mono. -->
                <!-- V2-G07 (wf-grupos 609e44b, c249): un identificador (p. ej. el
                     sha256) no se parte: va entero con scroll propio. La prosa
                     sigue plegando con break-word. -->
                <td :class="{ mono: VALOR_MONO.has(field.key) && field.value !== dash }">
                  <span
                    v-if="VALOR_MONO.has(field.key) && field.value !== dash"
                    class="obs-token-entero"
                    >{{ field.value }}</span
                  >
                  <template v-else>{{ field.value }}</template>
                </td>
              </tr>
            </tbody>
          </table>

          <!-- Resultado por-ruta del wipe (feature 043 · T019): un certificado de
               destrucción remota lleva la verificación por relectura ruta por ruta
               (RN-08). Sólo aparece cuando el certificado es de un wipe A2. -->
          <template v-if="pathRows.length">
            <!-- 🔴 050 V2-G01 (lote AQ sobre 7cd15f3, enmienda 2026-12-18 b):
                 el conteo va en Mono (clase 3). -->
            <div class="text-subtitle2 q-mt-md q-mb-xs">
              <i18n-t keypath="erase.wipe.certPathsTitle" tag="span">
                <template #count>
                  <span class="mono">{{ pathRows.length }}</span>
                </template>
              </i18n-t>
            </div>
            <div
              v-if="verificationLevel"
              class="text-caption text-grey-7 q-mb-sm"
            >
              {{ $t("erase.wipe.certLevel", { level: verificationLevel }) }}
            </div>
            <q-markup-table dense flat bordered>
              <thead>
                <tr>
                  <th class="text-left">{{ $t("erase.wipe.colPath") }}</th>
                  <th class="text-left">
                    {{ $t("erase.wipe.colPathStatus") }}
                  </th>
                  <th class="text-right">{{ $t("erase.wipe.colBytes") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in pathRows" :key="r.path">
                  <td class="text-left oe-path">{{ r.path }}</td>
                  <td class="text-left">{{ r.status }}</td>
                  <td class="text-right" :class="{ mono: r.bytes !== dash }">{{ r.bytes }}</td>
                </tr>
              </tbody>
            </q-markup-table>
          </template>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn
            flat
            icon="picture_as_pdf"
            :label="$t('erase.certificates.downloadPdf')"
            :loading="downloading === 'pdf'"
            @click="download('pdf')"
          />
          <q-btn
            flat
            icon="data_object"
            :label="$t('erase.certificates.downloadJson')"
            :loading="downloading === 'json'"
            @click="download('json')"
          />
          <!-- V2-S05 (lote AX sobre afb9e8c): diálogo de solo lectura, Cerrar no va relleno. -->
          <q-btn
            flat
            color="primary"
            class="obs-btn-secundario"
            :label="$t('erase.detail.close')"
            v-close-popup
          />
        </q-card-actions>
      </template>
    </q-card>
  </q-dialog>
</template>

<script>
// Feature 039 · Observer Erase · detalle de un certificado.
//
// Lee el certificado completo y el resultado de verificarlo (documento, firma,
// cadena) —que el servidor recalcula en cada lectura— y ofrece las descargas.
// Sólo lectura: un certificado emitido es append-only, no hay nada que editar.

import { onMounted, ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  labelDisposition,
  labelMediaType,
  labelVerificationMethod,
  labelVerificationResult,
} from "@/utils/erase";
import { useDialogPluginComponent } from "quasar";

import {
  fetchEraseCertificate,
  fetchEraseCertificatePDF,
  fetchEraseCertificateJSON,
} from "@/api/erase";
import { formatDate } from "@/utils/format";
import { notifyError } from "@/utils/notify";

export default {
  name: "EraseCertificateDetailDialog",
  props: {
    pk: { type: Number, required: true },
  },
  emits: [...useDialogPluginComponent.emits],
  setup(props) {
    const { t } = useI18n();
    const { dialogRef, onDialogHide } = useDialogPluginComponent();

    const loading = ref(true);
    const cert = ref(null);
    const verification = ref({});
    const downloading = ref(null);

    // Guion largo del "sin valor", por binding y no como literal en el template
    // (el gate i18n no-raw-text marca cualquier texto suelto).
    const dash = "—";

    // Los campos se arman como lista label/valor para pintarlos por binding: el
    // gate i18n (no-raw-text) marca cualquier literal suelto en el template.
    // V2-G01 lista cerrada: qué claves de esta tabla son ranura de VALOR.
    // clase 10 (identificador propio o impreso en el equipo), clase 7
    // (especificación o modelo de hardware) y clase 8 (marca de tiempo
    // dedicada). Lo que NO está acá es interfaz: el fabricante, el tipo y
    // origen del medio, la disposición, el método aplicado y la norma.
    // 🪤 V2-G01 (2026-11-14): este Set existía y la fila que fallaba NO estaba
    // en él. La medida cayó en `created_at` («Emitido», fila 25 de 28) y las
    // otras TRES marcas de tiempo de la misma tabla —`concurrence_at`,
    // `started_at`, `finished_at`— tampoco estaban: no se midieron sólo porque
    // esos certificados las traían con guion. Se agregan las cuatro, y también
    // el hash del documento y el id de la llave, que son clase 10, y la versión
    // del software, que es clase 2.
    //
    // 🪤 `equipment_serial`, `issued_at` y `process_id` NO corresponden a
    // ninguna de las 28 filas de `fields`: son claves muertas. Se dejan porque
    // quitarlas no cambia nada rendido, pero quedan declaradas acá para que no
    // se lean como prueba de que esos campos están cubiertos.
    const VALOR_MONO = new Set([
      "certificate_id",
      "asset_tag",
      "equipment_serial",
      "equipment_model",
      // equipment_hostname fuera: un hostname es un nombre elegido por una
      // persona y va en Archivo (enmienda 2026-11-20 B, V2-G01 tanda 97dc0ea).
      "issued_at",
      "process_id",
      "concurrence_at",
      "started_at",
      "finished_at",
      "created_at",
      "software_version",
      "document_hash",
      "signing_key_id",
    ]);

    const fields = computed(() => {
      const c = cert.value;
      if (!c) return [];
      // Feature 053: todo lo nuevo se lee con `?.` y cae a `dash`, para que un
      // certificado v1 —emitido antes de esta feature— muestre guion en esas
      // filas sin que el diálogo tenga que ramificar por versión del esquema.
      const d = c.data ?? {};
      const eq = d.equipment ?? {};
      // V2-G01 (lote BB sobre fc50d47): el esquema 1 de la orden de WIPE
      // guardaba el HOSTNAME en `equipment.model`, sin fabricante ni casilla de
      // hostname (`erase/services.py`, «Antes esto ponía model =
      // agent_hostname»). Ese va a la fila del hostname, en Archivo.
      // 🔴 (tanda d9 sobre 05488a2): pero el esquema 1 del ingreso SÍ trae
      // fabricante y modelo de hardware (id 2 de staging: HP / ProOne 400).
      // Tomarlo por hostname dejaba «Modelo: —» y un modelo (clase 7) en
      // Archivo bajo «Nombre de red del equipo». Solo es hostname si no hay
      // fabricante ni hostname propio, y nunca en una destrucción física (el
      // acta del ingreso, aunque el operador llenara solo el modelo; lote BC).
      const modeloEsHostname =
        d.schema === "observer-erase-cert/1" &&
        c.kind !== "physical_destruction" &&
        !eq.make &&
        !eq.hostname;
      const conc = d.concurrence ?? {};
      return [
        {
          key: "certificate_id",
          label: t("erase.detail.certificateId"),
          value: c.certificate_id || dash,
        },
        {
          key: "kind",
          label: t("erase.detail.kind"),
          value: c.kind ? t(`erase.kind.${c.kind}`) : dash,
        },
        {
          key: "tenant",
          label: t("erase.detail.tenant"),
          value: c.tenant || dash,
        },
        {
          key: "asset_tag",
          label: t("erase.detail.assetTag"),
          value: c.asset_tag || dash,
        },
        // El equipo, cada dato en su casilla: hasta esta feature el hostname
        // viajaba en el lugar del modelo.
        {
          key: "equipment_make",
          label: t("erase.detail.make"),
          value: eq.make || dash,
        },
        {
          key: "equipment_model",
          label: t("erase.detail.model"),
          value: modeloEsHostname ? dash : eq.model || eq.make_model || dash,
        },
        {
          key: "equipment_hostname",
          label: t("erase.detail.hostname"),
          value: eq.hostname || (modeloEsHostname ? eq.model : "") || dash,
        },
        // RF-09. El origen es de DONDE VINO el medio, no donde se almacenó: lo
        // compone el servidor desde el acta, y queda vacío si no consta.
        {
          key: "media_type",
          label: t("erase.detail.mediaType"),
          value: labelMediaType(d.media_type) || dash,
        },
        {
          key: "media_origin",
          label: t("erase.detail.mediaOrigin"),
          value: d.media_origin || dash,
        },
        {
          key: "media_disposition",
          label: t("erase.detail.disposition"),
          value: labelDisposition(d.media_disposition) || dash,
        },
        {
          key: "media_disposition_detail",
          label: t("erase.detail.dispositionDetail"),
          value: d.media_disposition_detail || dash,
        },
        {
          key: "method_applied",
          label: t("erase.detail.method"),
          value: c.method_applied || dash,
        },
        {
          key: "standard_ref",
          label: t("erase.detail.standard"),
          value: c.standard_ref || dash,
        },
        {
          key: "verification_result",
          label: t("erase.detail.result"),
          value: labelVerificationResult(c.verification_result) || dash,
        },
        {
          key: "verification_method",
          label: t("erase.detail.verificationMethod"),
          value: labelVerificationMethod(d.verification_method) || dash,
        },
        {
          key: "verification_evidence",
          label: t("erase.detail.verificationEvidence"),
          value: d.verification_evidence || dash,
        },
        {
          key: "operator",
          label: t("erase.detail.operator"),
          value: c.operator || dash,
        },
        // Apéndice C: quien da fe va en su propio bloque, separado del operador.
        {
          key: "concurrence_name",
          label: t("erase.detail.concurrenceName"),
          value: conc.name || dash,
        },
        {
          key: "concurrence_role",
          label: t("erase.detail.concurrenceRole"),
          value: conc.role || dash,
        },
        {
          key: "concurrence_contact",
          label: t("erase.detail.concurrenceContact"),
          value: conc.contact || dash,
        },
        {
          key: "concurrence_at",
          label: t("erase.detail.concurrenceAt"),
          value: conc.at ? formatDate(conc.at) : dash,
        },
        {
          key: "started_at",
          label: t("erase.detail.startedAt"),
          value: c.started_at ? formatDate(c.started_at) : dash,
        },
        {
          key: "finished_at",
          label: t("erase.detail.finishedAt"),
          value: c.finished_at ? formatDate(c.finished_at) : dash,
        },
        {
          key: "software_version",
          label: t("erase.detail.softwareVersion"),
          value: c.software_version || dash,
        },
        {
          key: "created_at",
          label: t("erase.detail.createdAt"),
          value: c.created_at ? formatDate(c.created_at) : dash,
        },
        {
          key: "document_hash",
          label: t("erase.detail.documentHash"),
          value: c.document_hash || dash,
        },
        {
          key: "signature_alg",
          label: t("erase.detail.signatureAlg"),
          value: c.signature_alg || dash,
        },
        {
          key: "signing_key_id",
          label: t("erase.detail.signingKeyId"),
          value: c.signing_key_id || dash,
        },
      ];
    });

    // Verificación por-ruta del wipe A2 (feature 043): el emisor la guarda en
    // `data.paths_result` = {ruta: {status, bytes}}. Vacío en certificados que no
    // son de wipe (destrucción física, crypto-erase), y entonces no se pinta.
    const pathRows = computed(() => {
      const pr = cert.value?.data?.paths_result;
      if (!pr || typeof pr !== "object") return [];
      return Object.entries(pr).map(([path, v]) => ({
        path,
        status: v && typeof v === "object" ? (v.status ?? dash) : String(v),
        bytes: v && typeof v === "object" && v.bytes != null ? v.bytes : dash,
      }));
    });

    const verificationLevel = computed(
      () => cert.value?.data?.verification_level ?? "",
    );

    // Que el documento declare `NOT_VERIFIED` tiene que verse, no quedar como
    // una celda más de la tabla: es lo que distingue un certificado que
    // comprobó la destrucción de uno que solo la registra.
    const notVerified = computed(
      () => cert.value?.verification_result === "NOT_VERIFIED",
    );

    function chipColor(ok) {
      return ok ? "positive" : "negative";
    }

    // La firma tiene tres estados, no dos: válida, inválida, o ausente (el
    // certificado sin B firma el documento pero puede no llevar FEA). "Ausente"
    // NO es "inválida", así que se pinta distinto.
    const signatureChipColor = computed(() => {
      if (!verification.value.signature_present) return "grey";
      return verification.value.signature_valid ? "positive" : "negative";
    });

    const signatureChipLabel = computed(() => {
      if (!verification.value.signature_present) {
        return t("erase.detail.signatureAbsent");
      }
      return verification.value.signature_valid
        ? t("erase.detail.signatureValid")
        : t("erase.detail.signatureInvalid");
    });

    async function load() {
      loading.value = true;
      try {
        const data = await fetchEraseCertificate(props.pk);
        cert.value = data;
        verification.value = data?.verification ?? {};
      } catch (e) {
        console.error(e);
        notifyError(t("erase.detail.loadError"));
      } finally {
        loading.value = false;
      }
    }

    async function download(fmt) {
      downloading.value = fmt;
      try {
        const r =
          fmt === "pdf"
            ? await fetchEraseCertificatePDF(props.pk)
            : await fetchEraseCertificateJSON(props.pk);
        const type = fmt === "pdf" ? "application/pdf" : "application/json";
        const blob = new Blob([r.data], { type });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${cert.value.certificate_id}.${fmt}`;
        link.click();
        window.URL.revokeObjectURL(url);
      } catch (e) {
        console.error(e);
        notifyError(t("erase.certificates.downloadError"));
      } finally {
        downloading.value = null;
      }
    }

    onMounted(load);

    return {
      dialogRef,
      onDialogHide,
      loading,
      cert,
      verification,
      fields,
      VALOR_MONO,
      dash,
      pathRows,
      verificationLevel,
      notVerified,
      downloading,
      chipColor,
      signatureChipColor,
      signatureChipLabel,
      download,
    };
  },
};
</script>

<style scoped>
.oe-detail-table {
  width: 100%;
  border-collapse: collapse;
  /* V2-G07 (N-56): con layout fijo el 30 % del th manda y `break-word` puede
     partir un hash que no cabe; con layout auto el token ensancharía la tabla. */
  table-layout: fixed;
}
.oe-detail-table th,
.oe-detail-table td {
  text-align: left;
  padding: 5px 8px;
  /* 050 (T051, W011): era un gris medio al 20 % escrito a mano — lo único que
     marcó la paridad del merge de la ola 9. El token hace lo mismo y además
     cambia con el tema, que el literal no hacía. Es el patrón que ya usan
     RemoteWindowChrome, AgentHeader y ConfirmWipeOrderDialog. */
  border-bottom: 1px solid var(--obs-border);
  vertical-align: top;
  font-size: 13px;
}
.oe-detail-table th {
  width: 30%;
  font-weight: 600;
  opacity: 0.75;
}
.oe-detail-table td {
  /* V2-G07 (N-56): `break-all` partía palabras de prosa; esto pliega por
     espacios y sólo parte un token que no quepa entero. */
  overflow-wrap: break-word;
}
.oe-path {
  font-family: "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace;
  word-break: break-all;
}
</style>
