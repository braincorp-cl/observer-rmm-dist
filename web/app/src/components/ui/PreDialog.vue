<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="q-dialog-plugin" :style="dialogStyle">
      <q-card-section>
        <div class="text-h6" :class="{ mono: titleMono }">{{ title }}</div>
        <q-btn
          dense
          flat
          size="md"
          icon="content_copy"
          @click="copyOutput(message)"
          ><q-tooltip>{{ $t("preDialog.copyToClipboard") }}</q-tooltip></q-btn
        >
      </q-card-section>

      <q-card-section class="q-pt-none">
        <!-- V2-G01 (tanda wf_1cd2b637-25a sobre 518b384, enmienda 2026-12-19 d): la salida
             cruda va en Mono; el mensaje de un evento de Windows es texto de lectura y
             va en Archivo, igual que la celda que abre este diálogo. -->
        <pre class="q-pa-sm" :class="{ 'obs-pre--texto': !mono }">{{ message }}</pre>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn color="primary" :label="$t('preDialog.ok')" @click="onOKClick" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { useDialogPluginComponent } from "quasar";
import { copyOutput } from "@/utils/helpers";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  dialogStyle: {
    type: [String, Object],
    default: () => ({}),
  },
  message: {
    type: String,
    default: "",
  },
  mono: {
    type: Boolean,
    default: true,
  },
  titleMono: {
    type: Boolean,
    default: false,
  },
});

defineEmits([...useDialogPluginComponent.emits]);

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

function onOKClick() {
  onDialogOK();
}
</script>

<style>
pre {
  font-family: "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace;
  white-space: pre-wrap;
}
pre.obs-pre--texto {
  font-family: inherit;
}
</style>
