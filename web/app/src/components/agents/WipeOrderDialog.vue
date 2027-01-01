<template>
  <!-- wipe (feature 043 · A2): borrado selectivo por rutas. Se ordena desde el
       caso perdido abierto (RF-G06), después de recuperar (orden invariante
       RN-03, no bloqueante). Crear la orden NO borra: exige una segunda persona
       (RF-G02) y la ventana de arrepentimiento, y el despacho sigue GATED
       (ADR-029). El permiso `can_wipe_device` lo gatea el servidor. -->
  <q-dialog v-model="show" @show="load" full-width>
    <q-card>
      <q-bar>
        <q-icon name="delete_sweep" />
        <div class="text-weight-bold">
          {{ $t("erase.wipe.title", { hostname: hostname }) }}
        </div>
        <q-space />
        <q-btn v-close-popup dense flat icon="close">
          <q-tooltip>{{ $t("erase.wipe.close") }}</q-tooltip>
        </q-btn>
      </q-bar>

      <!-- Aviso no bloqueante "borrar sin recuperar" (D-06 / RN-03): sólo si no
           consta una recuperación completada para este equipo. No impide crear. -->
      <q-banner
        v-if="!fileretrievalDone"
        dense
        class="obs-notice obs-notice--warning q-ma-md"
      >
        <template v-slot:avatar>
          <q-icon name="warning" />
        </template>
        {{ $t("erase.wipe.retrievalWarning") }}
      </q-banner>

      <!-- Feature 055 · RF-11. La sobrescritura no es sanitización defendible
           sobre medio de estado sólido: el nivelado de desgaste y las celdas de
           reserva dejan fuera del alcance del comando parte del dato.

           🔑 Tres respuestas, no dos. Si NO se sabe qué medio hay, el diálogo
           lo DICE en vez de callar: el silencio se leería como aprobación, que
           es justo el ok falso que RN-02 prohíbe. -->
      <!-- 050 (tanda del sistema de diseño): este aviso ES una advertencia, así
           que lleva el modificador que faltaba. El de abajo NO: «no se sabe qué
           medio tiene» es ausencia de dato, no una alerta, y se queda neutro. -->
      <q-banner
        v-if="overwriteDefensible === false"
        dense
        class="obs-notice obs-notice--warning q-ma-md"
      >
        <template v-slot:avatar>
          <q-icon name="warning" />
        </template>
        {{ $t("storageMedia.warnings.overwriteOnSolidState") }}
      </q-banner>
      <q-banner
        v-else-if="overwriteDefensible === null"
        dense
        class="obs-notice q-ma-md"
      >
        <template v-slot:avatar>
          <q-icon name="help_outline" />
        </template>
        {{ $t("storageMedia.warnings.overwriteUnknownMedia") }}
      </q-banner>

      <q-card-section class="q-gutter-sm">
        <q-select
          v-model="selectedTemplate"
          dense
          filled
          clearable
          emit-value
          map-options
          :options="templateOptions"
          :label="$t('erase.wipe.templateLabel')"
          :hint="$t('erase.wipe.templateHint')"
          :loading="loadingTemplates"
        />
        <q-input
          v-model="pathsAddText"
          type="textarea"
          autogrow
          outlined
          class="obs-mono-values"
          :label="$t('erase.wipe.pathsAddLabel')"
          :hint="$t('erase.wipe.pathsAddHint')"
        />
        <q-input
          v-model="pathsRemoveText"
          type="textarea"
          autogrow
          outlined
          class="obs-mono-values"
          :label="$t('erase.wipe.pathsRemoveLabel')"
          :hint="$t('erase.wipe.pathsRemoveHint')"
        />

        <!-- Vista previa de las rutas resueltas (plantilla + añadidas − quitadas).
             Es orientativa: el servidor las materializa y valida el tope (RF-07). -->
        <!-- 🔴 050 V2-G01 (lote AQ sobre 7cd15f3, enmienda 2026-12-18 b): el
             conteo de la fila clave-valor va en Mono (clase 3). -->
        <div class="text-caption text-grey-7">
          <i18n-t keypath="erase.wipe.resolvedTitle" tag="span">
            <template #count>
              <span class="mono">{{ resolvedPaths.length }}</span>
            </template>
          </i18n-t>
        </div>
        <q-list
          v-if="resolvedPaths.length"
          bordered
          separator
          dense
          class="oe-preview"
        >
          <q-item v-for="p in resolvedPaths" :key="p">
            <q-item-section>
              <q-item-label class="oe-path"
                ><template v-for="(seg, i) in pathParts(p)" :key="i"
                  >{{ seg }}<wbr /></template
              ></q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
        <div v-else class="text-caption text-grey-6">
          {{ $t("erase.wipe.resolvedEmpty") }}
        </div>

        <q-input
          v-model="reason"
          dense
          filled
          :label="$t('erase.wipe.reasonLabel')"
          :hint="$t('erase.wipe.reasonHint')"
        />
        <div class="row items-center q-gutter-md">
          <q-toggle v-model="dryRun" :label="$t('erase.wipe.dryRun')" />
          <q-space />
          <q-btn
            color="primary"
            icon="send"
            :label="$t('erase.wipe.launch')"
            :loading="launching"
            @click="launch"
          />
        </div>
      </q-card-section>

      <q-separator />

      <q-card-section>
        <q-table
          dense
          flat
          bordered
          row-key="id"
          :rows="orders"
          :columns="columns"
          :loading="loading"
          :no-data-label="$t('erase.wipe.noOrders')"
        >
          <template v-slot:body-cell-status="props">
            <q-td :props="props">
              <q-badge
                :color="statusColor(props.row.status)"
                :class="{
                  'obs-chip-neutral': statusColor(props.row.status) === 'grey',
                }"
              >
                {{ $t("erase.status." + props.row.status) }}
              </q-badge>
            </q-td>
          </template>
          <template v-slot:body-cell-dry_run="props">
            <q-td :props="props">
              <q-icon
                :name="props.row.dry_run ? 'science' : 'delete_forever'"
                class="obs-icon-neutral"
              />
            </q-td>
          </template>
          <template v-slot:body-cell-actions="props">
            <q-td :props="props">
              <q-btn
                dense
                flat
                icon="visibility"
                :aria-label="$t('erase.wipe.view')"
                @click="openOrder(props.row.id)"
              >
                <q-tooltip>{{ $t("erase.wipe.view") }}</q-tooltip>
              </q-btn>
              <q-btn
                v-if="props.row.status === 'pending_confirmation'"
                dense
                flat
                icon="how_to_reg"
                color="primary"
                :aria-label="$t('erase.wipe.confirm')"
                @click="confirm(props.row)"
              >
                <q-tooltip>{{ $t("erase.wipe.confirm") }}</q-tooltip>
              </q-btn>
              <q-btn
                v-if="cancelable(props.row.status)"
                dense
                flat
                icon="cancel"
                color="primary"
                :aria-label="$t('erase.wipe.cancel')"
                @click="cancel(props.row.id)"
              >
                <q-tooltip>{{ $t("erase.wipe.cancel") }}</q-tooltip>
              </q-btn>
            </q-td>
          </template>
        </q-table>
      </q-card-section>

      <!-- Detalle de una orden: resultado por-ruta + verificación por relectura
           (RN-08) + descarga del certificado C si la orden verificó (T019). -->
      <q-card-section v-if="detail">
        <div class="row items-center q-gutter-sm q-mb-sm">
          <!-- 🔴 050 V2-G01 clase 10 (lote AH sobre 6ef1f7d): el id generado de la
               orden va en Mono; el rótulo «Orden #» en Archivo, como «ID: N». -->
          <div class="text-subtitle2">
            <i18n-t keypath="erase.wipe.detailTitle" tag="span" scope="global"
              ><template #id
                ><span class="mono">{{ detail.id }}</span></template
              ></i18n-t
            >
          </div>
          <q-badge
            :color="verifiedColor(detail.verified)"
            :class="{
              'obs-chip-neutral': verifiedColor(detail.verified) === 'grey',
            }"
          >
            {{ verifiedLabel(detail.verified) }}
          </q-badge>
          <q-space />
          <q-btn
            v-if="detail.certificate"
            dense
            flat
            no-caps
            color="primary"
            icon="verified"
            :label="$t('erase.wipe.viewCertificate')"
            @click="openCertificate(detail.certificate)"
          />
        </div>
        <!-- Lote BA (dudoso): `method_applied` es texto libre del agente (la
             técnica, p. ej. «overwrite-rename-delete/1pass»), sin choices:
             va tal cual, como en el certificado. -->
        <div v-if="detail.method_applied" class="text-caption q-mb-sm">
          {{ $t("erase.wipe.method", { method: detail.method_applied }) }}
        </div>
        <q-markup-table v-if="resultRows.length" dense flat bordered>
          <thead>
            <tr>
              <th class="text-left">{{ $t("erase.wipe.colPath") }}</th>
              <th class="text-left">{{ $t("erase.wipe.colPathStatus") }}</th>
              <th class="text-right">{{ $t("erase.wipe.colBytes") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in resultRows" :key="r.path">
              <td class="text-left oe-path">{{ r.path }}</td>
              <td class="text-left">{{ r.status }}</td>
              <!-- V2-G01 (lote BB): el «—» de un dato ausente va en Archivo. -->
              <!-- Lote BC sobre 2f82ace (V2-G01): Mono solo si es un tamaño; un
                   texto del agente en `bytes` («N/A», un error) va en Archivo. -->
              <td class="text-right" :class="{ mono: esTamano(r.bytes) }">
                {{ r.bytes }}
              </td>
            </tr>
          </tbody>
        </q-markup-table>
        <div v-else class="text-caption text-grey-7">
          {{ $t("erase.wipe.resultEmpty") }}
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script>
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useQuasar } from "quasar";

import ConfirmWipeOrderDialog from "@/components/agents/ConfirmWipeOrderDialog.vue";
import EraseCertificateDetailDialog from "@/components/agents/EraseCertificateDetailDialog.vue";
import {
  createWipeOrder,
  fetchWipeOrders,
  fetchWipeOrder,
  cancelWipeOrder,
  fetchWipePathTemplates,
  fetchFileRetrievalOrders,
} from "@/api/erase";
import { fetchStorageMediaDetail } from "@/api/storagemedia";
import { overwriteIsDefensible } from "@/utils/storageMedia";
import { notifySuccess, notifyError } from "@/utils/notify";
import { formatDate } from "@/utils/format";
import { etiquetaDe, respaldoCrudo, CLAVES_PLATAFORMA } from "@/utils/etiquetas";

// Estados en los que una orden aún se puede cancelar desde la consola (antes de
// despacharse). Después es terminal.
const CANCELABLE = ["pending_confirmation", "confirmed", "recovery_window"];

// 050 (V2-G05): solo tokens de estado, el mismo mapa que WipeOrdersView.
const STATUS_COLOR = {
  draft: "grey",
  pending_confirmation: "warning",
  confirmed: "warning",
  recovery_window: "warning",
  dispatched: "info",
  executed: "negative",
  incomplete: "negative",
  cancelled: "positive",
  failed: "negative",
};

export default {
  name: "WipeOrderDialog",
  props: {
    modelValue: { type: Boolean, default: false },
    agentId: { type: String, required: true },
    hostname: { type: String, default: "" },
    lostModeCycle: { type: Number, default: null },
  },
  emits: ["update:modelValue"],
  setup(props, { emit }) {
    const { t } = useI18n();
    const $q = useQuasar();

    const show = computed({
      get: () => props.modelValue,
      set: (v) => emit("update:modelValue", v),
    });

    const templates = ref([]);
    const selectedTemplate = ref(null);
    const loadingTemplates = ref(false);
    const pathsAddText = ref("");
    const pathsRemoveText = ref("");
    const reason = ref("");
    // Destructivo: el simulacro (dry_run) es el default seguro (RF-G05).
    const dryRun = ref(true);
    const launching = ref(false);
    const loading = ref(false);
    const orders = ref([]);
    const detail = ref(null);
    // Sin evidencia en contra se asume que NO se recuperó, y se muestra el aviso.
    const fileretrievalDone = ref(false);

    // 050 (V2-G09, lote BA sobre 11c7bae): el ámbito de la plantilla
    // (WipePathTemplate.OS_CHOICES) iba crudo entre paréntesis («(any)»).
    const CLAVES_AMBITO_SO = { ...CLAVES_PLATAFORMA, any: "erase.wipe.osAny" };
    const templateOptions = computed(() =>
      templates.value.map((tpl) => ({
        value: tpl.id,
        label: tpl.os_scope
          ? `${tpl.name} (${etiquetaDe(t, CLAVES_AMBITO_SO, tpl.os_scope)})`
          : tpl.name,
      })),
    );

    const columns = [
      {
        name: "status",
        label: t("erase.wipe.colStatus"),
        field: "status",
        align: "left",
      },
      {
        name: "dry_run",
        label: t("erase.wipe.colDryRun"),
        field: "dry_run",
        align: "center",
      },
      {
        name: "ordered_by",
        label: t("erase.wipe.colOrderedBy"),
        field: "ordered_by",
        align: "left",
      },
      {
        name: "ordered_at",
        label: t("erase.wipe.colOrderedAt"),
        field: "ordered_at",
        align: "left",
        // 050 (G01 clase 8): marca de tiempo dedicada en su celda, en Mono.
        format: (v) => formatDate(v),
        classes: "mono obs-nowrap",
      },
      {
        name: "actions",
        label: t("erase.wipe.colActions"),
        field: "actions",
        align: "right",
      },
    ];

    function splitLines(text) {
      return text
        .split("\n")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    }

    const pathsAdd = computed(() => splitLines(pathsAddText.value));
    const pathsRemove = computed(() => splitLines(pathsRemoveText.value));

    // Previsualización client-side: plantilla + añadidas − quitadas, sin repetir.
    // El servidor hace la materialización real y valida el tope.
    const resolvedPaths = computed(() => {
      const tpl = templates.value.find((x) => x.id === selectedTemplate.value);
      const base = tpl && Array.isArray(tpl.paths) ? tpl.paths : [];
      const removed = new Set(pathsRemove.value);
      const out = [];
      const seen = new Set();
      for (const p of [...base, ...pathsAdd.value]) {
        if (removed.has(p) || seen.has(p)) continue;
        seen.add(p);
        out.push(p);
      }
      return out;
    });

    // 050 (V2-G09, lote BA sobre 11c7bae): el agente reporta por ruta un token
    // fijo («borrado+verificado») o «error: <motivo>» (ejecutarBorradoSeguro).
    // El token se traduce; el motivo es texto del agente y va tal cual.
    const ESTADOS_RUTA = { "borrado+verificado": "erase.wipe.pathErasedVerified" };
    function estadoDeRuta(estado) {
      const m = /^error:\s*(.*)$/s.exec(estado);
      if (m) return t("erase.wipe.pathFailed", { detail: m[1] });
      return etiquetaDe(t, ESTADOS_RUTA, estado, respaldoCrudo);
    }

    // Filas del resultado por-ruta del reporte del agente. `order.result` es un
    // dict {ruta: {status, bytes}} con una clave meta "_" que se descarta.
    const resultRows = computed(() => {
      const res = detail.value && detail.value.result;
      if (!res || typeof res !== "object") return [];
      return Object.entries(res)
        .filter(([k]) => k !== "_")
        .map(([path, v]) => ({
          path,
          status: estadoDeRuta(
            v && typeof v === "object" ? (v.status ?? "—") : String(v),
          ),
          bytes: v && typeof v === "object" && v.bytes != null ? v.bytes : "—",
        }));
    });

    // Un tamaño en bytes (número, con o sin separadores o unidad) va en Mono.
    function esTamano(b) {
      return b !== "—" && /^\d[\d.,\s]*(?:[KMGT]i?B|B)?$/i.test(String(b).trim());
    }

    function statusColor(status) {
      return STATUS_COLOR[status] ?? "grey";
    }

    function cancelable(status) {
      return CANCELABLE.includes(status);
    }

    // La verificación por relectura (RN-08) tiene tres estados: confirmada,
    // no-confirmada (incompleta) y aún desconocida (null, sin reporte todavía).
    function verifiedColor(v) {
      if (v === true) return "positive";
      if (v === false) return "negative";
      return "grey";
    }
    function verifiedLabel(v) {
      if (v === true) return t("erase.wipe.verifiedYes");
      if (v === false) return t("erase.wipe.verifiedNo");
      return t("erase.wipe.verifiedUnknown");
    }

    // Feature 055 · null = "no se sabe", que NO es lo mismo que "sí es
    // defendible". El tri-estado llega hasta la pantalla sin aplanarse.
    const overwriteDefensible = ref(null);

    async function loadMediaVerdict() {
      try {
        const data = await fetchStorageMediaDetail(props.agentId);
        const sistema = (data?.media ?? []).find((d) => d.is_system_disk);
        // La regla vive en `utils/storageMedia.js`, en un solo lugar. Acá
        // estaba copiada, y la copia se quedó atrás.
        overwriteDefensible.value = overwriteIsDefensible(sistema);
      } catch (e) {
        // Que no se pueda leer el inventario no autoriza a afirmar nada: se
        // queda en "no se sabe", con su aviso propio.
        overwriteDefensible.value = null;
      }
    }

    async function loadTemplates() {
      loadingTemplates.value = true;
      try {
        templates.value = (await fetchWipePathTemplates(props.agentId)) ?? [];
      } catch (e) {
        console.error(e);
      } finally {
        loadingTemplates.value = false;
      }
    }

    async function loadOrders() {
      loading.value = true;
      try {
        const all = (await fetchWipeOrders()) ?? [];
        // El listado global no filtra por equipo en el servidor; se recorta al
        // equipo abierto por hostname (la orden lo congela al crearse).
        orders.value = props.hostname
          ? all.filter((o) => o.agent_hostname === props.hostname)
          : all;
      } catch (e) {
        console.error(e);
      } finally {
        loading.value = false;
      }
    }

    async function loadRetrievalState() {
      try {
        const ro = (await fetchFileRetrievalOrders(props.agentId)) ?? [];
        // "Recuperado" = existe al menos una orden de recuperación completada.
        fileretrievalDone.value = ro.some((o) => o.status === "done");
      } catch (e) {
        console.error(e);
        fileretrievalDone.value = false;
      }
    }

    async function load() {
      await Promise.all([
        loadTemplates(),
        loadOrders(),
        loadRetrievalState(),
        loadMediaVerdict(),
      ]);
    }

    async function launch() {
      if (!reason.value.trim()) {
        notifyError(t("erase.wipe.needReason"));
        return;
      }
      launching.value = true;
      try {
        await createWipeOrder(props.agentId, {
          action: "wipe",
          template: selectedTemplate.value,
          paths_add: pathsAdd.value,
          paths_remove: pathsRemove.value,
          dry_run: dryRun.value,
          reason: reason.value.trim(),
          lost_mode_cycle: props.lostModeCycle,
        });
        notifySuccess(t("erase.wipe.launched"));
        pathsAddText.value = "";
        pathsRemoveText.value = "";
        reason.value = "";
        selectedTemplate.value = null;
        await loadOrders();
      } catch (e) {
        console.error(e);
        // El 422 (tope) y el 403 los traduce el interceptor a un toast; aquí
        // sólo queda un aviso genérico si fue otra cosa.
        notifyError(t("erase.wipe.launchError"));
      } finally {
        launching.value = false;
      }
    }

    async function openOrder(pk) {
      try {
        detail.value = await fetchWipeOrder(pk);
      } catch (e) {
        console.error(e);
      }
    }

    function confirm(order) {
      // Segunda confirmación (RF-G02) + ventana de arrepentimiento: la conduce
      // el diálogo de 039, que exige una persona distinta a la que ordenó.
      $q.dialog({
        component: ConfirmWipeOrderDialog,
        componentProps: { order },
      }).onOk(() => loadOrders());
    }

    async function cancel(pk) {
      try {
        await cancelWipeOrder(pk, {});
        await loadOrders();
        if (detail.value && detail.value.id === pk) {
          await openOrder(pk);
        }
      } catch (e) {
        console.error(e);
      }
    }

    function openCertificate(pk) {
      $q.dialog({
        component: EraseCertificateDetailDialog,
        componentProps: { pk },
      });
    }

    return {
      esTamano,
      show,
      overwriteDefensible,
      selectedTemplate,
      templateOptions,
      loadingTemplates,
      pathsAddText,
      pathsRemoveText,
      reason,
      dryRun,
      launching,
      loading,
      orders,
      detail,
      fileretrievalDone,
      resolvedPaths,
      resultRows,
      columns,
      statusColor,
      cancelable,
      verifiedColor,
      verifiedLabel,
      load,
      launch,
      openOrder,
      confirm,
      cancel,
      openCertificate,
      // 050 (G07): trozos que terminan en un separador, para un <wbr> tras cada uno.
      pathParts: (p) => String(p).split(/(?<=[\\/])/),
    };
  },
};
</script>

<style scoped>
.oe-preview {
  max-height: 180px;
  overflow-y: auto;
}
.oe-path {
  font-family: "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace;
  /* 050 (G07): break-all partia segmentos; pliega en los separadores (<wbr>)
     y solo parte un segmento que por si solo no cabe. */
  white-space: normal;
  overflow-wrap: break-word;
}
</style>
