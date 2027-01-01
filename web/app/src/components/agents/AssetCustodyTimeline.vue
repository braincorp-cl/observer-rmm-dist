<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card style="min-width: 680px; max-width: 90vw">
      <q-card-section class="row items-center q-pb-none">
        <div>
          <div class="text-h6">{{ $t("erase.custody.title") }}</div>
          <div class="text-caption text-grey-7">
            {{ $t("erase.custody.subtitle") }}
          </div>
        </div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <div class="row items-center q-gutter-sm q-mb-sm">
          <q-chip
            dense
            :color="chainIntact ? 'positive' : 'negative'"
            text-color="white"
            :icon="chainIntact ? 'verified' : 'link_off'"
          >
            {{
              chainIntact
                ? $t("erase.custody.chainIntact")
                : $t("erase.custody.chainBroken")
            }}
          </q-chip>
          <div class="text-caption text-grey-7">
            <span class="mono">{{ intake.process_id || dash }}</span> {{ sep }}
            <span class="mono">{{ intake.equipment_serial || dash }}</span>
          </div>
        </div>

        <!-- No hay botones de editar ni borrar, y no están escondidos: el
             servidor los rechaza. Corregir se hace añadiendo un eslabón. -->
        <q-banner dense class="obs-notice q-mb-md">
          <template v-slot:avatar><q-icon name="lock" /></template>
          {{ $t("erase.custody.immutableNotice") }}
        </q-banner>

        <div v-if="loading" class="text-center q-pa-md">
          <q-spinner size="2em" />
        </div>

        <div v-else-if="!events.length" class="text-grey-7 q-pa-md">
          {{ $t("erase.custody.empty") }}
          <div class="text-caption q-mt-xs">
            {{ $t("erase.custody.emptyLegacy") }}
          </div>
        </div>

        <!-- En orden de CADENA (id), no por fecha: un evento registrado tarde
             sobre un hecho antiguo no reordena los eslabones. -->
        <q-timeline v-else dense color="grey">
          <q-timeline-entry
            v-for="ev in events"
            :key="ev.id"
            :title="ev.kind_label || labelCustodyKind(ev.kind)"
            :icon="iconFor(ev.kind)"
          >
            <!-- 050 (G01 clase 8): marca de tiempo dedicada del eslabon, en Mono. -->
            <template #subtitle>
              <span class="mono">{{ formatDate(ev.at) }}</span>
            </template>
            <!-- 🟡 050 V2-G06 (lote AB sobre 9c50c59, F9): ubicación, actor y
                 detalle son dato libre: pliegan. -->
            <div class="text-body2 obs-pliega">
              <div v-if="ev.location">
                {{ campo("location", ev.location) }}
              </div>
              <div>{{ campo("actor", ev.actor || dash) }}</div>
              <!-- 🔴 V2-G01 (tanda wf_167e1de3-173 sobre 934c67c): el detalle es el diccionario crudo
                   que manda la API (claves de backend, ids y marcas ISO): clase
                   16, en Mono; el rótulo «Detalle:» queda en Archivo.
                   🔴 (tanda wf_9eedcc25-00b sobre 7cd15f3): la clase 16 excluye el
                   texto que escribió una persona; el valor de una clave de texto
                   libre (motivo, nota, comentario) va en Archivo.
                   🔴 (tanda wf_1cd2b637-25a sobre 518b384, enmienda 2026-12-19 c): la
                   clave es el rótulo de su valor y va en Archivo.
                   🔴 (tanda d8 wf_e275f4fa-f5b sobre 1256953, enmiendas 2026-11-20 B y
                   2026-12-19 c): solo va en Mono un valor de la lista cerrada
                   (identificador generado, marca ISO, hash); un enumerado
                   («method: overwrite_3pass»), un nombre o un texto libre van en Archivo. -->
              <div v-if="hasDetail(ev)" class="text-caption text-grey-7">
                {{ rotulo("detail")
                }}<template v-for="par in detailPares(ev)" :key="par.clave"
                  ><span>{{ par.prefijo }}</span
                  ><span :class="{ mono: par.mono }">{{
                    par.valor
                  }}</span></template
                >
              </div>
              <!-- 🔴 050 (G08, 13.ª corrida): el hash se corta EN JS a 16 de
                   64 hex, asi que el boot `autotitle` —que copia el textContent
                   ya cortado— solo podia repetir el recorte. El valor completo
                   tiene que salir del DATO, no del DOM: va en `title` propio, y
                   el boot respeta un title propio (`hasAttribute` + sin marca).
                   🔑 Una salvaguarda que lee el DOM no repara un corte hecho
                   ANTES del DOM. -->
              <!-- 050 (G06, 5809d7e): el hash va ENTERO; si no cabe, tiene
                   scroll propio (.obs-token-entero), sin partir ni recortar. -->
              <div class="text-caption text-grey-6">
                {{ rotulo("recordHash") }}<span class="mono obs-token-entero">{{ ev.record_hash || dash }}</span>
              </div>
            </div>
          </q-timeline-entry>
        </q-timeline>
      </q-card-section>

      <q-separator />

      <q-card-section>
        <div class="row q-col-gutter-sm">
          <q-select
            class="col-12 col-sm-4 obs-select-envuelve"
            dense
            filled
            emit-value
            map-options
            v-model="nuevo.kind"
            :options="kindOptions"
            :label="$t('erase.custody.kind')"
          />
          <q-input
            class="col-12 col-sm-4"
            dense
            filled
            type="datetime-local"
            v-model="nuevo.at"
            :label="$t('erase.custody.at')"
            :hint="$t('erase.custody.atHint')"
          />
          <q-input
            class="col-12 col-sm-4"
            dense
            filled
            v-model="nuevo.location"
            :label="$t('erase.custody.location')"
          />
        </div>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat :label="$t('erase.detail.close')" v-close-popup />
        <q-btn
          color="primary"
          :loading="saving"
          :disable="!nuevo.kind"
          :label="$t('erase.custody.add')"
          @click="agregar"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useDialogPluginComponent } from "quasar";
import { fetchCustodyEvents, createCustodyEvent } from "@/api/erase";
import { labelCustodyKind } from "@/utils/erase";
import { notifySuccess } from "@/utils/notify";
import { formatDate } from "@/utils/format";

// Mismo orden que `CustodyEventKind` en el modelo, menos `received`: ese lo
// escribe el servidor al crear el acta y el backend rechaza un segundo.
// Valores del detalle que son de la lista cerrada de Mono (V2-G01): identificadores
// GENERADOS (clase 10: id, serie, asset tag, hash, número de guía o de orden), por
// el nombre de la clave, o por su forma: marca de tiempo ISO (clase 8), hash
// hexadecimal, UUID o un ENTERO solo, que en la ranura de valor de un par
// «clave: valor» es un conteo, un id o un número de configuración (clases 3, 10 y
// 15 B; enmiendas 2026-12-18 b y 2026-12-19 c). Todo lo demás —un enumerado, un
// nombre, un texto libre— va en Archivo.
// 🔴 Decisión del usuario 2027-01-01 (tanda d9 sobre 05488a2): un decimal solo
// («weight_kg: 12,5») NO es de la lista: un peso o una medida física va en
// Archivo, también si es entero. Un decimal va en Mono solo si la clave dice que
// es un tamaño de datos o una duración.
// 050 (lote BC sobre 2f82ace): la clave de un identificador también puede terminar en
// _number/_no/_num («tracking_number», «serial_no»); y una clave de TEXTO LIBRE
// (motivo, nota, descripción) va en Archivo aunque su valor sea solo dígitos o empiece
// con una marca de tiempo: lo escribió una persona.
const CLAVE_IDENTIFICADOR =
  /(^|_)(id|uuid|serial|serie|serial_number|asset_tag|tag|hash|sha1|sha256|md5|guia|tracking|orden|order|ip|mac)(_(number|no|num|nro))?$/i;
const CLAVE_TEXTO_LIBRE =
  /(^|_)(reason|motivo|note|notes|nota|notas|comment|comentario|description|descripcion|observacion|observaciones)$/i;
const CLAVE_MEDIDA_FISICA =
  /(^|_)(kg|g|gr|lb|lbs|oz|cm|mm|m|in|weight|peso|alto|ancho|largo|height|width|length|depth|temp|temperatura|celsius)$/i;
const CLAVE_TAMANO_O_DURACION =
  /(^|_)(bytes|kb|mb|gb|tb|kib|mib|gib|tib|size|capacity|capacidad|tamano|seconds|secs|segundos|ms|min|minutes|minutos|duration|duracion|elapsed)$/i;
const VALOR_ISO =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/;
const VALOR_HEX = /^(?:[0-9a-f]{16,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const VALOR_ENTERO = /^-?\d+$/;
const VALOR_DECIMAL = /^-?\d+[.,]\d+$/;

export function valorDetalleEnMono(clave, valor) {
  const v = String(valor ?? "");
  if (CLAVE_TEXTO_LIBRE.test(clave)) return false;
  if (CLAVE_IDENTIFICADOR.test(clave)) return true;
  if (CLAVE_MEDIDA_FISICA.test(clave)) return false;
  return (
    VALOR_ISO.test(v) ||
    VALOR_HEX.test(v) ||
    VALOR_ENTERO.test(v) ||
    (VALOR_DECIMAL.test(v) && CLAVE_TAMANO_O_DURACION.test(clave))
  );
}

const KINDS = [
  "relocated",
  "stored",
  "handed_to_processor",
  "sanitized",
  "destroyed",
  "returned",
];

const ICONOS = {
  received: "inventory_2",
  relocated: "local_shipping",
  stored: "warehouse",
  handed_to_processor: "factory",
  sanitized: "cleaning_services",
  destroyed: "delete_forever",
  returned: "assignment_return",
};

export default {
  name: "AssetCustodyTimeline",
  props: {
    intakeId: { type: Number, required: true },
  },
  emits: [...useDialogPluginComponent.emits],
  setup(props) {
    const { dialogRef, onDialogHide } = useDialogPluginComponent();
    const { t } = useI18n();

    const dash = "—";
    const sep = "·";
    const loading = ref(false);
    const saving = ref(false);
    const events = ref([]);
    const intake = ref({});
    const chainIntact = ref(true);
    const nuevo = ref({ kind: null, at: "", location: "" });

    const kindOptions = KINDS.map((value) => ({
      value,
      label: t(`erase.custody.kinds.${value}`),
    }));

    const cargar = async () => {
      loading.value = true;
      try {
        const data = await fetchCustodyEvents(props.intakeId);
        events.value = data.events ?? [];
        intake.value = data.intake ?? {};
        chainIntact.value = data.chain_intact ?? false;
      } finally {
        loading.value = false;
      }
    };

    const agregar = async () => {
      saving.value = true;
      try {
        // `at` vacío = ahora, que es lo que decide el servidor. Mandarlo vacío
        // sería una fecha inválida.
        const payload = { kind: nuevo.value.kind };
        if (nuevo.value.at) payload.at = new Date(nuevo.value.at).toISOString();
        if (nuevo.value.location) payload.location = nuevo.value.location;
        await createCustodyEvent(props.intakeId, payload);
        notifySuccess(t("erase.custody.added"));
        nuevo.value = { kind: null, at: "", location: "" };
        await cargar();
      } finally {
        saving.value = false;
      }
    };

    onMounted(cargar);

    return {
      dialogRef,
      onDialogHide,
      dash,
      sep,
      loading,
      saving,
      events,
      intake,
      chainIntact,
      nuevo,
      kindOptions,
      agregar,
      labelCustodyKind,
      formatDate,
      iconFor: (kind) => ICONOS[kind] || "radio_button_unchecked",
      // El `: ` va acá y no en la plantilla: el gate `lint:i18n` trata
      // cualquier texto crudo en el template como falta de traducción.
      campo: (clave, valor) => `${t(`erase.custody.${clave}`)}: ${valor}`,
      rotulo: (clave) => `${t(`erase.custody.${clave}`)}: `,
      hasDetail: (ev) => ev.detail && Object.keys(ev.detail).length > 0,
      detailText: (ev) =>
        Object.entries(ev.detail || {})
          .map(([k, v]) => `${k}: ${v}`)
          .join(" · "),
      detailPares: (ev) =>
        Object.entries(ev.detail || {}).map(([k, v], i) => ({
          clave: k,
          prefijo: `${i ? " · " : ""}${k}: `,
          valor: v,
          mono: valorDetalleEnMono(k, v),
        })),
    };
  },
};
</script>
