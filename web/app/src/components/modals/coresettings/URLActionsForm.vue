<template>
  <q-dialog
    ref="dialogRef"
    @hide="onDialogHide"
    @show="loadEditor"
    @before-hide="cleanupEditors"
  >
    <q-card
      class="q-dialog-plugin"
      :style="`width: ${props.type === 'web' ? 50 : 60}vw; max-width: ${props.type === 'web' ? 60 : 70}vw`"
    >
      <q-bar>
        {{ title }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("urlActionsCommon.close") }}</q-tooltip>
        </q-btn>
      </q-bar>

      <div style="max-height: 80vh" class="scroll">
        <!-- name -->
        <q-card-section>
          <q-input
            :label="$t('urlActionsCommon.name')"
            outlined
            dense
            v-model="localAction.name"
            :rules="[(val) => !!val || $t('urlActionsForm.fieldRequired')]"
          />
        </q-card-section>

        <!-- description -->
        <q-card-section>
          <q-input
            :label="$t('urlActionsCommon.description')"
            outlined
            dense
            type="textarea"
            rows="2"
            v-model="localAction.desc"
          />
        </q-card-section>

        <!-- pattern -->
        <q-card-section>
          <q-input
            :label="$t('urlActionsCommon.urlPattern')"
            outlined
            dense
            v-model="localAction.pattern"
            class="obs-mono-values"
            :rules="[(val) => !!val || $t('urlActionsForm.fieldRequired')]"
          />
        </q-card-section>

        <q-card-section v-if="type === 'rest'">
          <q-select
            v-model="localAction.rest_method"
            class="obs-mono-values obs-opciones-valor"
            :label="$t('urlActionsForm.method')"
            :options="URLActionMethods"
            outlined
            dense
            map-options
            emit-value
          />
        </q-card-section>

        <q-card-section v-show="type === 'rest'">
          <q-toolbar>
            <q-tabs v-model="tab" dense shrink>
              <q-tab
                name="body"
                :label="$t('urlActionsForm.requestBody')"
                :ripple="false"
                :disable="disableBodyTab"
              />
              <q-tab
                name="headers"
                :label="$t('urlActionsForm.requestHeaders')"
                :ripple="false"
              />
            </q-tabs>
          </q-toolbar>
          <div ref="editorDiv" :style="{ height: '30vh' }"></div>
        </q-card-section>
      </div>

      <q-card-actions align="right">
        <q-btn
          v-if="type === 'rest'"
          flat
          :label="$t('urlActionsForm.test')"
          color="primary"
          @click="testWebHook"
        />
        <q-btn flat :label="$t('urlActionsCommon.cancel')" v-close-popup />
        <q-btn
          flat
          :label="$t('urlActionsCommon.submit')"
          color="primary"
          @click="submit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
// composition imports
import { ref, computed, reactive, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useDialogPluginComponent, useQuasar, extend } from "quasar";
import { editURLAction, saveURLAction } from "@/api/core";
import { notifySuccess } from "@/utils/notify";
import { URLAction, URLActionType } from "@/types/core/urlactions";

// ui imports
import TestURLAction from "@/components/modals/coresettings/TestURLAction.vue";

import * as monaco from "monaco-editor";
import { temaDeMonaco } from "@/utils/monaco-tema";
import { OBS_FONT_MONO } from "@/utils/fonts";

// define emits
defineEmits([...useDialogPluginComponent.emits]);

// define props
const props = defineProps<{ type: URLActionType; action?: URLAction }>();

// setup quasar
const $q = useQuasar();
const { dialogRef, onDialogHide, onDialogOK } = useDialogPluginComponent();
const { t } = useI18n();

// dialog title depends on edit/add mode and action type
const title = computed(() => {
  if (props.action) {
    return props.type === "web"
      ? t("urlActionsForm.titleEditWeb")
      : t("urlActionsForm.titleEditHook");
  }
  return props.type === "web"
    ? t("urlActionsForm.titleAddWeb")
    : t("urlActionsForm.titleAddHook");
});

// static data
const URLActionMethods = [
  { value: "get", label: "GET" },
  { value: "post", label: "POST" },
  { value: "put", label: "PUT" },
  { value: "delete", label: "DELETE" },
  { value: "patch", label: "PATCH" },
];

const localAction: URLAction = props.action
  ? reactive(extend({}, props.action))
  : reactive({
      name: "",
      desc: "",
      pattern: "",
      action_type: props.type,
      rest_body: "{\n    \n}",
      rest_method: "post",
      rest_headers: `{\n  "Content-Type": "application/json"\n}`, // eslint-disable-line
    } as URLAction);

const disableBodyTab = computed(() =>
  ["get", "delete"].includes(localAction.rest_method),
);
const tab = ref(disableBodyTab.value ? "headers" : "body");

watch(
  () => localAction.rest_method,
  () => {
    disableBodyTab.value ? (tab.value = "headers") : undefined;
  },
);

async function submit() {
  $q.loading.show();

  try {
    props.action
      ? await editURLAction(localAction.id, localAction)
      : await saveURLAction(localAction);
    onDialogOK();
    notifySuccess(t("urlActionsForm.notifyEdited"));
  } catch (e) {}

  $q.loading.hide();
}

const editorDiv = ref<HTMLElement | null>(null);
let editor: monaco.editor.IStandaloneCodeEditor;
var modelBodyUri = monaco.Uri.parse("model://body"); // a made up unique URI for our model
var modelHeadersUri = monaco.Uri.parse("model://headers"); // a made up unique URI for our model
var modelBody = monaco.editor.createModel(
  localAction.rest_body,
  "json",
  modelBodyUri,
);

var modelHeaders = monaco.editor.createModel(
  localAction.rest_headers,
  "json",
  modelHeadersUri,
);

function testWebHook() {
  $q.dialog({
    component: TestURLAction,
    componentProps: {
      urlAction: localAction,
    },
  });
}

// watch tab change and change model
watch(tab, (newValue, oldValue) => {
  if (oldValue === "body") {
    localAction.rest_body = editor.getValue();
  } else if (oldValue === "headers") {
    localAction.rest_headers = editor.getValue();
  }

  if (newValue === "body") {
    editor.setModel(modelBody);
    editor.setValue(localAction.rest_body);
  } else if (newValue === "headers") {
    editor.setModel(modelHeaders);
    editor.setValue(localAction.rest_headers);
  }
});

function loadEditor() {
  const theme = temaDeMonaco($q.dark.isActive);

  if (!editorDiv.value) return;

  editor = monaco.editor.create(editorDiv.value, {
    fontFamily: OBS_FONT_MONO,
    model: tab.value === "body" ? modelBody : modelHeaders,
    theme: theme,
    automaticLayout: true,
    minimap: { enabled: false },
    quickSuggestions: false,
  });

  editor.onDidChangeModelContent(() => {
    if (tab.value === "body") {
      localAction.rest_body = editor.getValue();
    } else if (tab.value === "headers") {
      localAction.rest_headers = editor.getValue();
    }
  });
}

function cleanupEditors() {
  modelBody.dispose();
  modelHeaders.dispose();
  editor.dispose();
}
</script>
