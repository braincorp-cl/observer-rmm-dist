<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card>
      <q-bar>
        {{ $t("reporting.assetUpload.title") }}
        <q-space />
        <q-btn v-close-popup dense flat icon="close">
          <q-tooltip>{{
            $t("reporting.common.close")
          }}</q-tooltip>
        </q-btn>
      </q-bar>
      <div class="q-pa-md column items-start q-gutter-y-md">
        <q-file
          v-model="files"
          :label="$t('reporting.assetUpload.selectFiles')"
          outlined
          multiple
          :clearable="!loading"
          style="width: 400px"
        >
          <template #file="{ file }">
            <!-- 🟡 050 V2-G06 (lote X sobre 2e0db1a, F4): pliega en vez de cortar con «…»; el title no cuenta como canal (enmienda del 13-nov, decisión 2026-12-09). -->
            <q-chip class="full-width q-my-xs obs-chip-pliega" square>
              <q-avatar>
                <q-icon name="insert_drive_file" />
              </q-avatar>

              <!-- 050 (T046, G01): el nombre del archivo es un NOMBRE ⇒ Archivo. -->
              <div class="obs-pliega relative-position">
                {{ file.name }}
              </div>

              <q-tooltip>
                {{ file.name }}
              </q-tooltip>
            </q-chip>
          </template>
        </q-file>
      </div>
      <q-card-actions align="right">
        <q-btn v-close-popup dense flat :label="$t('reporting.common.cancel')" />
        <q-btn
          color="primary"
          :label="$t('reporting.assetUpload.upload')"
          dense
          flat
          :loading="loading"
          @click="upload"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
// composition imports
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useDialogPluginComponent } from "quasar";
import { uploadAssets } from "../api/reporting";
import { notifySuccess } from "@/utils/notify";

const { t } = useI18n();

// emits
defineEmits([...useDialogPluginComponent.emits]);

// props
const props = defineProps<{ parentPath: string }>();

// setup quasar dialog
const { dialogRef, onDialogOK, onDialogHide } = useDialogPluginComponent();

const files = ref<File[]>([]);
const loading = ref(false);

async function upload() {
  loading.value = true;

  let formData = new FormData();
  files.value.forEach((file) => {
    formData.append(file.name, file);
  });

  try {
    const result = await uploadAssets(formData, props.parentPath);
    notifySuccess(t("reporting.assetUpload.uploadSuccess"));
    onDialogOK({ files: files.value, response: result });
  } finally {
    loading.value = false;
  }
}
</script>
