<template>
  <q-dialog ref="dialogRef" maximized @hide="onDialogHide">
    <q-card>
      <q-bar>
        {{ $t("reporting.assets.title") }}
        <q-space />
        <q-btn v-close-popup dense flat icon="close">
          <q-tooltip>{{
            $t("reporting.common.close")
          }}</q-tooltip>
        </q-btn>
      </q-bar>
      <!-- V2-G06 (lote AZ sobre 60f931d): la barra del diálogo mide 56 px
           (app.sass, `.q-dialog .q-card > .q-bar`), no 32: la tarjeta medía 781 en
           757 y los paneles quedaban 24 px bajo el borde. -->
      <FileBrowser
        ref="fileBrowser"
        :nodes="nodes"
        :height="`${$q.screen.height - 56}px`"
        :loading="isLoading"
        @lazy-load="loadAssets"
      >
        <template #action-bar="{ selectedTreeNode, selectedTableNodes }">
          <q-btn
            class="q-ml-sm"
            icon="add"
            :label="$t('reporting.assets.upload')"
            no-caps
            dense
            flat
            @click="uploadFiles(selectedTreeNode)"
          />
          <q-btn
            class="q-ml-sm"
            :label="$t('reporting.assets.newFolder')"
            no-caps
            dense
            flat
            @click="newFolder(selectedTreeNode)"
          />
          <q-btn-dropdown
            :disable="selectedTableNodes.length === 0"
            class="q-ml-sm"
            flat
            outline
            dense
            no-caps
            :label="$t('reporting.assets.bulkActions')"
          >
            <q-list>
              <q-item
                v-close-popup
                clickable
                dense
                @click="deleteFiles(selectedTableNodes, selectedTreeNode)"
              >
                <q-item-section side>
                  <q-icon name="delete" />
                </q-item-section>
                <q-item-section>
                  <q-item-label>{{
                    $t("reporting.common.delete")
                  }}</q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </q-btn-dropdown>
        </template>

        <template #table-menu="{ item, selectedTreeNode }">
          <q-menu context-menu>
            <q-list dense style="min-width: 200px">
              <q-item v-close-popup clickable @click="sendRename(item)">
                <q-item-section side>
                  <q-icon name="edit" />
                </q-item-section>
                <q-item-section>{{
                  $t("reporting.assets.rename")
                }}</q-item-section>
              </q-item>
              <q-item v-close-popup clickable @click="downloadFile(item)">
                <q-item-section side>
                  <q-icon name="cloud_download" />
                </q-item-section>
                <q-item-section>{{
                  $t("reporting.assets.download")
                }}</q-item-section>
              </q-item>

              <q-item
                v-close-popup
                clickable
                @click="deleteFiles([item], selectedTreeNode)"
              >
                <q-item-section side>
                  <q-icon name="delete" />
                </q-item-section>
                <q-item-section>{{
                  $t("reporting.common.delete")
                }}</q-item-section>
              </q-item>

              <q-separator></q-separator>

              <q-item v-close-popup clickable>
                <q-item-section>{{
                  $t("reporting.common.close")
                }}</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </template>
      </FileBrowser>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
// composition imports
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useFileBrowser } from "@/composables/filebrowser";
import {
  fetchReportAssets,
  renameReportAsset,
  createAssetFolder,
  deleteAssets,
  downloadAsset,
} from "../api/reporting";
import { useQuasar, useDialogPluginComponent, exportFile } from "quasar";

// ui imports
import FileBrowser from "@/components/FileBrowser.vue";
import AssetFileUpload from "./AssetFileUpload.vue";

// type imports
import type {
  LazyLoadCallbackParams,
  FileSystemNodeTable,
  QTreeFileNode,
} from "@/types/filebrowser";
import { UploadAssetsResponse } from "../types/reporting";

// emits
defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();

// setup quasar
const $q = useQuasar();

// quasar dialog setup
const { dialogRef, onDialogHide /* onDialogOK */ } = useDialogPluginComponent();

// setup filebrowser
const { createFileNode, createFolderNode, getFile } = useFileBrowser();

// data
const nodes = ref([
  createFolderNode(t("reporting.assets.root"), "/", "storage"),
] as QTreeFileNode[]);
const fileBrowser = ref<InstanceType<typeof FileBrowser> | null>(null);
const isLoading = ref(false);

async function loadAssets({ path, isDone, isFail }: LazyLoadCallbackParams) {
  try {
    const result = await fetchReportAssets(path);
    isDone(parseNode(result));
  } catch (e) {
    isFail();
  }
}

function uploadFiles(node: QTreeFileNode) {
  $q.dialog({
    component: AssetFileUpload,
    componentProps: {
      parentPath: node.path,
    },
  }).onOk(
    ({
      files,
      response,
    }: {
      files: File[];
      response: UploadAssetsResponse;
    }) => {
      // the upload view returns an object with the old filename as the key and the
      // new filename as the value in case there are name conflicts
      files.forEach((file) => {
        const path = response[file.name].filename;
        const asset_id = response[file.name].id;
        const name = getFile(path);
        const fileNode = createFileNode(
          name,
          path,
          file.size.toString(),
          asset_id
        );
        node.children?.push(fileNode);
      });

      fileBrowser.value?.reloadTable();
    }
  );
}

function newFolder(node: QTreeFileNode) {
  $q.dialog({
    title: t("reporting.assets.enterFolderName"),
    prompt: {
      model: "",
      isValid: (val) => val.length > 0,
      type: "text",
      // 050 (pasada final, V2-G01): el nombre de la carpeta es una ruta
      // relativa (clase 5) y en la rejilla sale en Mono; el valor que se
      // teclea va también en Mono (enmiendas 2026-12-09 b C y 2026-12-18).
      // `inputClass` alcanza solo el <input>: el título queda en Archivo.
      inputClass: "mono",
    },
    cancel: true,
    persistent: true,
  }).onOk(async (data: string) => {
    isLoading.value = true;
    const folderName = data;
    const folderPath = `${node.path}/${folderName}`;
    try {
      const newPath = await createAssetFolder(folderPath);

      const folderNode = createFolderNode(getFile(newPath), newPath);
      node.children?.push(folderNode);

      fileBrowser.value?.reloadTable();
      isLoading.value = false;
    } catch (e) {
      isLoading.value = false;
    }
  });
}

function sendRename(node: FileSystemNodeTable) {
  $q.dialog({
    // 050 (d8, V2-G09): el tipo llegaba crudo del árbol («file», «folder») y el
    // título decía «Ingresa un nuevo nombre de file». Una clave por tipo.
    title: t(
      node.type === "folder"
        ? "reporting.assets.enterNewFolderName"
        : "reporting.assets.enterNewFileName",
    ),
    prompt: {
      model: node.name,
      isValid: (val) => val.length > 0,
      type: "text",
      // 050 (pasada final, V2-G01): «observer-logo.png» salía en Mono en la
      // celda Nombre y en Archivo en este input. Es la misma ruta (clase 5):
      // Mono en las dos ranuras.
      inputClass: "mono",
    },
    cancel: true,
    persistent: true,
  }).onOk(async (data: string) => {
    isLoading.value = true;
    const oldPath = node.path;
    const newName = data;
    try {
      const newPath = await renameReportAsset(oldPath, newName);

      const treeNode = fileBrowser.value?.getNodeByKey(node.id);

      if (treeNode === undefined) {
        console.error("Node key not found");
        return;
      }

      treeNode.label = getFile(newPath);
      treeNode.path = newPath;

      if (treeNode.type === "folder" && treeNode.children) {
        updatePathOnChildNodes(treeNode.children, oldPath, newPath);
      }

      fileBrowser.value?.reloadTable();
      isLoading.value = false;
    } catch (e) {
      isLoading.value = false;
    }
  });
}

async function downloadFile(node: FileSystemNodeTable) {
  isLoading.value = true;
  try {
    const result = await downloadAsset(node.path);
    if (result.type === "application/zip")
      exportFile(`${node.name}.zip`, result);
    else exportFile(node.name, result);
    isLoading.value = false;
  } catch (e) {
    isLoading.value = false;
  }
}

function deleteFiles(
  nodes: FileSystemNodeTable[],
  selectedTreeNode: QTreeFileNode
) {
  const assetsPhrase =
    nodes.length > 1
      ? t("reporting.assets.nAssets", { n: nodes.length })
      : t("reporting.assets.oneAsset");
  $q.dialog({
    // 050 (V2-S05, tanda wf_09998b8f-910): confirmación destructiva ⇒ «!» neutro.
    class: "obs-dialog-danger",
    title: t("reporting.assets.confirmTitle"),
    message: t("reporting.assets.deleteConfirmMessage", {
      assets: assetsPhrase,
    }),
    cancel: true,
    persistent: true,
  }).onOk(async () => {
    try {
      const paths = nodes.map((node) => node.path);
      await deleteAssets(paths);

      selectedTreeNode.children = selectedTreeNode.children?.filter(
        (node) => !paths.includes(node.path)
      );

      fileBrowser.value?.reloadTable();

      isLoading.value = false;
    } catch (e) {
      isLoading.value = false;
    }
  });
}

// recursive function to update path on child nodes
function updatePathOnChildNodes(
  nodes: QTreeFileNode[],
  oldPath: string,
  newPath: string
) {
  nodes.forEach((node) => {
    node.path = node.path.replace(oldPath, newPath);

    if (node.children) {
      updatePathOnChildNodes(node.children, oldPath, newPath);
    }
  });
}

// recursive function to parse file system output into Quasar tree nodes
function parseNode(nodes: QTreeFileNode[]): QTreeFileNode[] {
  let parsedNodes: QTreeFileNode[] = [];

  nodes.forEach((node) => {
    let tempNode: QTreeFileNode =
      node.type === "folder"
        ? createFolderNode(node.name, node.path)
        : createFileNode(node.name, node.path, node.size, node.asset_id);

    if (node.children) {
      const parsedNode = parseNode(node.children);
      if (tempNode.children) tempNode.children = parsedNode;
    }

    parsedNodes.push(tempNode);
  });

  return parsedNodes;
}
</script>
