<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="q-dialog-plugin" :style="dialogStyle">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6 obs-pliega">{{ title }}</div>
      </q-card-section>
      <q-card-section>
        <div>
          <strong>{{ $t("winUpdateDialog.categories") }}</strong>
          {{ categories.join(", ") }}
        </div>
        <div class="q-mt-md">
          <strong>{{ $t("winUpdateDialog.description") }}</strong>
          <div
            v-for="(para, i) in descriptionParagraphs"
            :key="i"
            class="q-mt-xs"
          >
            {{ para }}
          </div>
        </div>
        <div class="q-mt-md">
          <strong>{{ $t("winUpdateDialog.supportUrls") }}</strong>
          <div v-for="url in supportUrls" :key="url" class="q-mt-xs">
            <a
              :href="url"
              target="_blank"
              rel="noopener"
              class="text-primary"
              >{{ url }}</a
            >
          </div>
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <!-- 🔴 V2-S05 (tanda wf_f8895506-9ae sobre 3fc50c0): un OK único es la acción
             principal, como en PreDialog. -->
        <q-btn
          color="primary"
          :label="$t('winUpdateDialog.ok')"
          @click="onDialogOK"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed } from "vue";
import { useDialogPluginComponent } from "quasar";

const props = defineProps({
  title: { type: String, required: true },
  dialogStyle: { type: [String, Object], default: () => ({}) },
  categories: { type: Array, default: () => [] },
  description: { type: String, default: "" },
  supportUrls: { type: Array, default: () => [] },
});

defineEmits([...useDialogPluginComponent.emits]);

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const descriptionParagraphs = computed(() =>
  props.description
    .split(/\. +/)
    .map((para) => (para.endsWith(".") ? para : para + ".")),
);
</script>
