<template>
  <div v-if="!selectedAgent" class="q-pa-sm">
    {{ $t("agentTabs.noAgentSelected") }}
  </div>
  <div v-else>
    <q-table
      grid
      class="tabs-tbl-sticky"
      :style="{ 'max-height': tabHeight }"
      :rows="notes"
      :columns="columns"
      v-model:pagination="pagination"
      row-key="id"
      :rows-per-page-options="[0]"
      :loading="loading"
      :hide-bottom="notes.length > 0"
      virtual-scroll
      :no-data-label="$t('agentTabs.notes.noNotes')"
    >
      <template v-slot:top>
        <q-btn
          class="q-mr-sm"
          dense
          flat
          push
          @click="getNotes"
          icon="refresh"
        />
        <q-btn
          icon="add"
          :label="$t('agentTabs.notes.addNote')"
          no-caps
          dense
          flat
          push
          @click="addNote"
        />
        <q-space />
        <export-table-btn :data="notes" :columns="columns" />
      </template>

      <template v-slot:loading>
        <q-inner-loading showing color="secondary" />
      </template>

      <template v-slot:item="props">
        <q-card class="notes-card q-pa-none q-ma-xs" bordered>
          <q-card-section>
            <div class="row">
              <!-- 🟡 050 V2-G06 (lote AB sobre 9c50c59, F4b): el usuario (correo o
                   login sin espacios) desbordaba la tarjeta de 20vw; la columna
                   puede encogerse y el usuario pliega. -->
              <div class="col obs-min-w-0">
                <!-- V2-G01: marca de tiempo dedicada. -->
                <div class="text-subtitle2 mono">
                  {{ formatDate(props.row.entry_time) }}
                </div>
                <div class="text-caption obs-pliega">{{ props.row.username }}</div>
              </div>
              <div class="col-auto">
                <q-btn round flat icon="more_vert">
                  <q-menu cover auto-close>
                    <q-list dense>
                      <q-item
                        clickable
                        v-close-popup
                        @click="editNote(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="edit" />
                        </q-item-section>
                        <q-item-section>{{
                          $t("agentTabs.common.edit")
                        }}</q-item-section>
                      </q-item>

                      <q-item
                        clickable
                        v-close-popup
                        @click="deleteNote(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="delete" />
                        </q-item-section>
                        <q-item-section>{{
                          $t("agentTabs.common.delete")
                        }}</q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                </q-btn>
              </div>
            </div>
          </q-card-section>
          <q-card-section style="max-height: 20vh" class="scroll">
            <!-- V2-G01 (2026-11-20): <pre> aplicaba la monoespaciada del
                 navegador al texto libre de la nota; se conservan los saltos. -->
            <div class="obs-nota-texto">{{ props.row.note }}</div>
          </q-card-section>
        </q-card>
      </template>
    </q-table>
  </div>
</template>

<script>
// composition imports
import { ref, computed, watch, onMounted } from "vue";
import { useStore } from "vuex";
import { useQuasar } from "quasar";
import { useI18n } from "vue-i18n";
import {
  fetchAgentNotes,
  editAgentNote,
  saveAgentNote,
  removeAgentNote,
} from "@/api/agents";
import { notifySuccess } from "@/utils/notify";

// ui imports
import ExportTableBtn from "@/components/ui/ExportTableBtn.vue";

export default {
  name: "NotesTab",
  components: {
    ExportTableBtn,
  },
  setup() {
    const { t } = useI18n();

    // table columns (computed so labels follow the active locale)
    const columns = computed(() => [
      {
        name: "entry_time",
        label: t("agentTabs.notes.colDate"),
        field: "entry_time",
      },
      {
        name: "username",
        label: t("agentTabs.notes.colUser"),
        field: "username",
      },
      {
        name: "note",
        label: t("agentTabs.notes.colNote"),
        field: "note",
      },
    ]);

    // setup vuex
    const store = useStore();
    const selectedAgent = computed(() => store.state.selectedRow);
    const tabHeight = computed(() => store.state.tabHeight);
    const formatDate = computed(() => store.getters.formatDate);

    // setup quasar
    const $q = useQuasar();

    // notes tab logic
    const noteText = ref("");
    const notes = ref([]);
    const loading = ref(false);
    const pagination = ref({
      rowsPerPage: 0,
      sortBy: "id",
      descending: false,
    });

    async function getNotes() {
      loading.value = true;
      notes.value = await fetchAgentNotes(selectedAgent.value);
      loading.value = false;
    }

    function addNote() {
      noteText.value = "";
      $q.dialog({
        title: t("agentTabs.notes.addNote"),
        prompt: {
          model: noteText,
          type: "textarea",
          isValid: (val) => !!val,
        },
        style: "width: 90vw; max-width: 90vw",
        ok: { label: t("agentTabs.notes.add") },
        cancel: true,
      }).onOk(async () => {
        loading.value = true;
        try {
          const result = await saveAgentNote({
            agent_id: selectedAgent.value,
            note: noteText.value,
          });
          notifySuccess(result);
          await getNotes();
        } catch (e) {
          console.error(e);
        }
        loading.value = false;
      });
    }

    function editNote(note) {
      $q.dialog({
        title: t("agentTabs.notes.editNote"),
        prompt: {
          model: note.note,
          type: "textarea",
          isValid: (val) => !!val,
        },
        style: "width: 90vw; max-width: 90vw",
        ok: { label: t("agentTabs.common.save") },
        cancel: true,
      }).onOk(async (data) => {
        loading.value = true;
        try {
          const result = await editAgentNote(note.pk, { note: data });
          notifySuccess(result);
          await getNotes();
        } catch (e) {
          console.error(e);
        }
        loading.value = false;
      });
    }

    function deleteNote(note) {
      $q.dialog({
        // 050 (V2-S05, tanda wf_09998b8f-910): confirmación destructiva ⇒ «!» neutro.
        class: "obs-dialog-danger",
        title: t("agentTabs.notes.deleteNoteTitle"),
        cancel: true,
        ok: { label: t("agentTabs.common.delete"), color: "primary" },
      }).onOk(async () => {
        loading.value = true;
        try {
          const result = await removeAgentNote(note.pk);
          notifySuccess(result);
          await getNotes();
        } catch (e) {
          console.error(e);
        }
        loading.value = false;
      });
    }

    watch(selectedAgent, (newValue) => {
      if (newValue) {
        getNotes();
      }
    });

    onMounted(() => {
      if (selectedAgent.value) getNotes();
    });

    return {
      // reactive data
      notes,
      loading,
      pagination,
      selectedAgent,
      tabHeight,
      noteText,

      // non-reactive data
      columns,

      // methods
      formatDate,
      getNotes,
      addNote,
      editNote,
      deleteNote,
    };
  },
};
</script>

<style lang="sass" scoped>
.notes-card
  width: 100%
  max-width: 20vw

.obs-nota-texto
  white-space: pre-wrap
  overflow-wrap: anywhere
</style>
