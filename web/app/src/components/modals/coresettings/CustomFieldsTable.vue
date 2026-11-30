<template>
  <!-- 050 (V2-G15): PATRÓN DE REJILLA (composables/rejillaTabla.js). La fila
       sólo respondía a doble clic y a clic derecho; el host de la celda del
       nombre es la única parada de TAB: Enter edita y la tecla Menú abre el
       menú contextual de la fila (Editar / Eliminar). -->
  <div @focusin="alEntrarFoco" @keydown="alTeclaRejilla">
  <q-table
    ref="tablaRejilla"
    @virtual-scroll="alDesplazarVirtual"
    :virtual-scroll-item-size="33"
    :virtual-scroll-sticky-size-start="28"
    dense
    :rows="data"
    :columns="columns"
    v-model:pagination="pagination"
    row-key="id"
    binary-state-sort
    hide-pagination
    virtual-scroll
    :rows-per-page-options="[0]"
    :no-data-label="$t('customFieldsTable.noData')"
  >
    <!-- body slots -->
    <template v-slot:body="props">
      <q-tr
        :props="props"
        class="cursor-pointer"
        @dblclick="editCustomField(props.row)"
      >
        <!-- context menu -->
        <q-menu context-menu>
          <q-list dense style="min-width: 200px">
            <q-item clickable v-close-popup @click="editCustomField(props.row)">
              <q-item-section side>
                <q-icon name="edit" />
              </q-item-section>
              <q-item-section>{{
                $t("customFieldsCommon.edit")
              }}</q-item-section>
            </q-item>
            <q-item
              clickable
              v-close-popup
              @click="deleteCustomField(props.row)"
            >
              <q-item-section side>
                <q-icon name="delete" />
              </q-item-section>
              <q-item-section>{{
                $t("customFieldsCommon.delete")
              }}</q-item-section>
            </q-item>

            <q-separator></q-separator>

            <q-item clickable v-close-popup>
              <q-item-section>{{
                $t("customFieldsCommon.close")
              }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
        <!-- name -->
        <q-td>
          <span
            class="obs-rej__host"
            :data-fila="props.rowIndex"
            :tabindex="props.rowIndex === filaFoco ? 0 : -1"
            @focus="filaFoco = props.rowIndex"
            @keyup.enter="editCustomField(props.row)"
            >{{ props.row.name }}</span
          >
          <q-tooltip :delay="600">{{
            $t("customFieldsTable.idTooltip", { id: props.row.id })
          }}</q-tooltip>
        </q-td>
        <!-- type -->
        <q-td>
          {{ capitalize(props.row.type) }}
        </q-td>
        <!-- hide in ui -->
        <q-td>
          <q-icon v-if="props.row.hide_in_ui" name="check" />
        </q-td>
        <!-- hide in summary tab -->
        <q-td>
          <q-icon v-if="props.row.hide_in_summary" name="check" />
        </q-td>
        <!-- default value -->
        <q-td v-if="props.row.type === 'checkbox'" class="mono">
          {{ props.row.default_value_bool }}
        </q-td>
        <q-td v-else-if="props.row.type === 'multiple'">
          <span v-if="props.row.default_values_multiple.length > 0">{{
            props.row.default_values_multiple
          }}</span>
        </q-td>
        <!-- 050 (G01, enmienda 2026-11-11): 'datetime' lleva fecha y hora en su
             celda (clase 8) y va en Mono con el resto de valores. -->
        <!-- 050 (G01, enmienda 2026-11-24 C): 'single' es un enumerado escrito por
             una persona y también va en Archivo. -->
        <!-- 050 (G01, tanda db8ba85): una fecha SIN hora («2026-11-30») queda
             fuera de la lista cerrada y va en Archivo (pista 2026-10-18 d). -->
        <q-td
          v-else
          :class="{
            mono:
              props.row.type !== 'single' &&
              !/^\d{4}-\d{2}-\d{2}$/.test(
                String(props.row.default_value_string || '').trim(),
              ),
          }"
        >
          <!-- 🪤 050 (G08, 13.ª corrida): iba sin segundo argumento porque
               resolvia al `truncateText` DEL MIXIN, que cortaba a 60 fijo. Al
               unificar en el util el umbral tiene que ir escrito: sin el, el
               util no recorta y el «...» que el tooltip espera no aparece. -->
          {{ truncateText(props.row.default_value_string, 60) }}
          <!-- V2-G01 (wf-grupos 609e44b, c031): el tooltip se teletransporta
               fuera del td; repite la misma condición mono que la celda. -->
          <q-tooltip
            v-if="(props.row.default_value_string || '').length > 60"
            :class="{
              mono:
                props.row.type !== 'single' &&
                !/^\d{4}-\d{2}-\d{2}$/.test(
                  String(props.row.default_value_string || '').trim(),
                ),
            }"
            style="font-size: 12px"
            >{{ props.row.default_value_string }}</q-tooltip
          >
        </q-td>
        <!-- required -->
        <q-td>
          <q-icon v-if="props.row.required" name="check" />
        </q-td>
      </q-tr>
    </template>
  </q-table>
  </div>
</template>

<script>
import CustomFieldsForm from "@/components/modals/coresettings/CustomFieldsForm.vue";
import mixins from "@/mixins/mixins";
// 🪤 050 (G08, 13.ª corrida): habia DOS `truncateText`, el de este util y uno
// del mixin global que cortaba a 60 fijo e ignoraba el segundo argumento. Este
// archivo era el unico que llamaba al del mixin, asi que el duplicado se fue y
// el umbral queda escrito donde se usa.
import { truncateText } from "@/utils/format";
import { mixinRejillaTabla } from "@/composables/rejillaTabla";

export default {
  name: "CustomFieldsTable",
  emits: ["refresh"],
  mixins: [mixins, mixinRejillaTabla],
  props: {
    data: !Array,
  },
  data() {
    return {
      pagination: {
        rowsPerPage: 0,
        sortBy: "name",
        descending: true,
      },
    };
  },
  computed: {
    columns() {
      return [
        {
          name: "name",
          label: this.$t("customFieldsCommon.name"),
          field: "name",
          align: "left",
          sortable: true,
        },
        {
          name: "type",
          label: this.$t("customFieldsCommon.fieldType"),
          field: "type",
          align: "left",
          sortable: true,
        },
        {
          name: "hide_in_ui",
          label: this.$t("customFieldsTable.hideInUi"),
          field: "hide_in_ui",
          align: "left",
          sortable: true,
        },
        {
          name: "hide_in_summary",
          label: this.$t("customFieldsCommon.hideInSummary"),
          field: "hide_in_summary",
          align: "left",
          sortable: true,
        },
        {
          name: "default_value",
          label: this.$t("customFieldsCommon.defaultValue"),
          field: "default_value",
          align: "left",
          sortable: true,
        },
        {
          name: "required",
          label: this.$t("customFieldsCommon.required"),
          field: "required",
          align: "left",
          sortable: true,
        },
      ];
    },
  },
  methods: {
    truncateText,
    editCustomField(field) {
      this.$q
        .dialog({
          component: CustomFieldsForm,
          componentProps: {
            field: field,
          },
        })
        .onOk(() => {
          this.refresh();
        });
    },
    deleteCustomField(field) {
      this.$q
        .dialog({
          title: this.$t("customFieldsTable.deleteTitle", { name: field.name }),
          cancel: true,
          ok: {
            label: this.$t("customFieldsCommon.delete"),
            color: "primary",
          },
        })
        .onOk(() => {
          this.$q.loading.show();
          this.$axios
            .delete(`/core/customfields/${field.id}/`)
            .then(() => {
              this.refresh();
              this.$q.loading.hide();
              this.notifySuccess(
                this.$t("customFieldsTable.notifyDeleted", {
                  name: field.name,
                }),
              );
            })
            .catch(() => {
              this.$q.loading.hide();
            });
        });
    },
    refresh() {
      this.$emit("refresh");
    },
  },
};
</script>
