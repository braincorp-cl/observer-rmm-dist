<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide" persistent>
    <!-- 050 (ola 6, V2-S05): el rojo marca solo el aviso (ícono «!»), como en la
         maqueta de diálogo; el botón de confirmar es teal. -->
    <q-card
      class="q-dialog-plugin obs-dialog-danger"
      style="min-width: 25vw; max-width: 70vw"
    >
      <q-card-section class="text-h6 q-dialog__title">{{
        title || $t("confirmDialog.defaultTitle")
      }}</q-card-section>

      <q-card-section>
        <i18n-t keypath="confirmDialog.prompt" tag="span">
          <template #yes>
            <span class="text-h5 mono">{{ yesWord }}</span>
          </template>
          <template #action>{{ actionVerb }}</template>
          <template #hostname>
            <span class="text-h5 obs-pliega">{{ hostname }}</span>
          </template>
        </i18n-t>
      </q-card-section>

      <q-card-section>
        <!-- 🔴 050 V2-G01 (enmienda 2026-12-09 b A): el «yes» que se teclea es el
             literal de la clase 13, en Mono como el del enunciado. -->
        <q-input
          v-model="model"
          input-class="mono"
          autofocus
          label-slot
          :rules="[(val) => (val || '').toLowerCase() === yesWord]"
        >
          <!-- 🔴 050 V2-G01 (tanda wf_9eedcc25-00b sobre 7cd15f3): el «yes» del
               rótulo también es el literal de la clase 13: va en su propio span
               Mono; el resto del rótulo queda en Archivo. -->
          <!-- 🔴 050 (sondas 267c636): Quasar solo pinta la ranura #label con
               `label-slot`; sin él, el rótulo desaparecía. -->
          <template #label>
            <i18n-t keypath="confirmDialog.typeYes" tag="span">
              <template #yes
                ><span class="mono">{{ yesWord }}</span></template
              >
            </i18n-t>
          </template>
        </q-input>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn
          flat
          :label="$t('confirmDialog.cancel')"
          @click="onDialogCancel"
        />
        <q-btn
          :color="okColor"
          :label="okLabel || $t('confirmDialog.confirm')"
          :disable="(model || '').toLowerCase() !== 'yes'"
          @click="onDialogOK()"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { ref } from "vue";
import { useDialogPluginComponent } from "quasar";

defineProps({
  hostname: { type: String, required: true },
  actionVerb: { type: String, required: true },
  // V2-G01/i18n (lote S05 2026-11-24): sin literales en inglés; el texto por
  // defecto sale de i18n cuando quien abre el diálogo no lo pasa.
  title: { type: String, default: "" },
  okLabel: { type: String, default: "" },
  okColor: { type: String, default: "primary" },
});

defineEmits([...useDialogPluginComponent.emits]);

const model = ref("");

// palabra literal de confirmación: se escribe igual en todos los idiomas
// (la regla de validación la compara tal cual); no es texto traducible.
const yesWord = "yes";

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
</script>
