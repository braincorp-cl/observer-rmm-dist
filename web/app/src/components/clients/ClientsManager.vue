<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="q-dialog-plugin" style="width: 70vw">
      <q-bar>
        <q-btn
          @click="getClients"
          class="q-mr-sm"
          dense
          flat
          push
          icon="refresh"
        />{{ $t("clientsManager.title") }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("clientsManager.close") }}</q-tooltip>
        </q-btn>
      </q-bar>
      <!-- 050 (V2-G15, lote T sobre 6077156): PATRÓN DE REJILLA
           (composables/rejillaTabla.js). «Ver sedes» era una parada de TAB
           por fila, también en las filas que el desplazamiento virtual
           sobre-renderiza fuera del contenedor, donde el anillo no se ve. La
           tabla pasa a ser UNA parada (el host del nombre): flechas
           arriba/abajo mueven la fila con `scrollTo` por índice, la derecha
           llega a «Ver sedes», Enter/Espacio editan el cliente y la tecla Menú
           abre el menú contextual de la fila. Los oyentes de la raíz atajan
           el foco que el reciclaje sube al scroller. -->
      <div @focusin="alEntrarFoco" @keydown="alTeclaRejilla">
        <q-table
          ref="tablaRejilla"
          @virtual-scroll="alDesplazarVirtual"
          :virtual-scroll-item-size="33"
          :virtual-scroll-sticky-size-start="28"
          :rows="clients"
          :columns="columns"
          :table-class="{
            'table-bgcolor': !$q.dark.isActive,
            'table-bgcolor-dark': $q.dark.isActive,
          }"
          class="settings-tbl-sticky"
          style="height: 70vh"
          :pagination="{ rowsPerPage: 0, sortBy: 'name', descending: false }"
          dense
          row-key="id"
          binary-state-sort
          virtual-scroll
          :rows-per-page-options="[0]"
          :no-data-label="$t('clientsManager.noData')"
          :loading="loading"
        >
          <!-- top slot -->
          <template v-slot:top>
            <q-btn
              color="primary"
              :label="$t('clientsManager.new')"
              dense
              flat
              push
              no-caps
              icon="add"
              @click="showAddClient"
            />
          </template>

          <!-- loading slot -->
          <template v-slot:loading>
            <q-inner-loading showing class="obs-icon-neutral" />
          </template>

          <!-- body slots -->
          <template v-slot:body="props">
            <q-tr
              :props="props"
              class="cursor-pointer"
              @dblclick="showEditClient(props.row)"
            >
              <!-- context menu -->
              <q-menu context-menu>
                <q-list dense style="min-width: 200px">
                  <q-item
                    clickable
                    v-close-popup
                    @click="showEditClient(props.row)"
                  >
                    <q-item-section side>
                      <q-icon name="edit" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("clientsManager.edit")
                    }}</q-item-section>
                  </q-item>
                  <q-item
                    clickable
                    v-close-popup
                    @click="showClientDeleteModal(props.row)"
                  >
                    <q-item-section side>
                      <q-icon name="delete" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("clientsManager.delete")
                    }}</q-item-section>
                  </q-item>

                  <q-separator></q-separator>

                  <q-item
                    clickable
                    v-close-popup
                    @click="showAddSite(props.row)"
                  >
                    <q-item-section side>
                      <q-icon name="add" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("clientsManager.addSite")
                    }}</q-item-section>
                  </q-item>

                  <q-separator></q-separator>

                  <q-item clickable v-close-popup>
                    <q-item-section>{{
                      $t("clientsManager.close")
                    }}</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
              <!-- name -->
              <!-- Host enfocable de la fila: la ÚNICA parada de tabulador de la
                 tabla. -->
              <q-td>
                <span
                  class="obs-rej__host"
                  :data-fila="props.rowIndex"
                  :tabindex="props.rowIndex === filaFoco ? 0 : -1"
                  @focus="filaFoco = props.rowIndex"
                  @keydown.enter.prevent="showEditClient(props.row)"
                  @keydown.space.prevent="showEditClient(props.row)"
                  >{{ props.row.name }}</span
                >
              </q-td>
              <q-td>
                <span
                  style="cursor: pointer; text-decoration: underline"
                  class="text-primary"
                  role="button"
                  tabindex="-1"
                  @click="showSitesTable(props.row)"
                  @keyup.enter="showSitesTable(props.row)"
                  @keydown.space.prevent="showSitesTable(props.row)"
                  >{{
                    $t("clientsManager.showSites", {
                      count: props.row.sites.length,
                    })
                  }}</span
                >
              </q-td>
              <q-td class="mono">{{ props.row.agent_count }}</q-td>
            </q-tr>
          </template>
        </q-table>
      </div>
    </q-card>
  </q-dialog>
</template>

<script>
// composition imports
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useQuasar, useDialogPluginComponent } from "quasar";
import { fetchClients, removeClient } from "@/api/clients";
import { notifySuccess } from "@/utils/notify";
import { usarRejillaTabla } from "@/composables/rejillaTabla";

// ui imports
import ClientsForm from "@/components/clients/ClientsForm.vue";
import SitesForm from "@/components/clients/SitesForm.vue";
import DeleteClient from "@/components/clients/DeleteClient.vue";
import SitesTable from "@/components/clients/SitesTable.vue";

export default {
  name: "ClientsManager",
  emits: [...useDialogPluginComponent.emits],
  setup() {
    // setup quasar dialog
    const $q = useQuasar();
    const { t } = useI18n();
    const { dialogRef, onDialogHide } = useDialogPluginComponent();

    // i18n-aware columns (computed for language reactivity)
    const columns = computed(() => [
      {
        name: "name",
        label: t("clientsManager.colName"),
        field: "name",
        align: "left",
      },
      {
        name: "sites",
        label: t("clientsManager.colSites"),
        field: "sites",
        align: "left",
      },
      {
        name: "agent_count",
        label: t("clientsManager.colTotalAgents"),
        field: "agent_count",
        align: "left",
        // V2-G01: la vara dice «conteos y tamanos en su celda o badge» en mono.
        classes: "mono",
      },
    ]);

    // clients manager logic
    const clients = ref([]);
    const loading = ref(false);

    // 050 (V2-G15, lote T sobre 6077156): rejilla de teclado sobre la tabla
    // virtual.
    const tablaRejilla = ref(null);
    const { filaFoco, alEntrarFoco, alTeclaRejilla, alDesplazarVirtual } =
      usarRejillaTabla({
        refTabla: tablaRejilla,
        filas: () => clients.value,
      });

    async function getClients() {
      loading.value = true;
      clients.value = await fetchClients();
      loading.value = false;
    }

    function showClientDeleteModal(client) {
      // agents are still assigned to client. Need to open modal to select which site to move to
      if (client.agent_count > 0) {
        $q.dialog({
          component: DeleteClient,
          componentProps: {
            object: client,
            type: "client",
          },
        }).onOk(getClients);

        // can delete the client since there are no agents
      } else {
        $q.dialog({
          // 050 (V2-S05, tanda wf_09998b8f-910): confirmación destructiva ⇒ «!» neutro.
          class: "obs-dialog-danger",
          title: t("clientsManager.confirmTitle"),
          message: t("clientsManager.deleteMessage", { name: client.name }),
          cancel: true,
          ok: { label: t("clientsManager.delete"), color: "primary" },
        }).onOk(async () => {
          loading.value = true;
          try {
            const result = await removeClient(client.id);
            notifySuccess(result);
            await getClients();
          } catch (e) {
            console.error(e);
          }
          loading.value = false;
        });
      }
    }

    function showEditClient(client) {
      $q.dialog({
        component: ClientsForm,
        componentProps: {
          client: client,
        },
      }).onOk(getClients);
    }

    function showAddClient() {
      $q.dialog({
        component: ClientsForm,
      }).onOk(getClients);
    }

    function showAddSite(client) {
      $q.dialog({
        component: SitesForm,
        componentProps: {
          client: client.id,
        },
      }).onOk(getClients);
    }

    function showSitesTable(client) {
      $q.dialog({
        component: SitesTable,
        componentProps: {
          client: client,
        },
      });
    }

    onMounted(getClients);

    return {
      // reactive data
      clients,
      loading,

      // 050 (V2-G15): rejilla de teclado
      tablaRejilla,
      filaFoco,
      alEntrarFoco,
      alTeclaRejilla,
      alDesplazarVirtual,

      // i18n-aware columns
      columns,

      // methods
      getClients,
      showClientDeleteModal,
      showEditClient,
      showAddClient,
      showAddSite,
      showSitesTable,

      // quasar dialog
      dialogRef,
      onDialogHide,
    };
  },
};
</script>
