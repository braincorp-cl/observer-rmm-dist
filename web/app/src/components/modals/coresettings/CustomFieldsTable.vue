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
              <q-item
                clickable
                v-close-popup
                @click="editCustomField(props.row)"
              >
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
            <!-- 050 (lote AD): el id del campo solo vive en el tooltip del q-td;
               el host de la fila lo abre con foco y lo lleva en aria-label. -->
            <span
              class="obs-rej__host"
              :data-fila="props.rowIndex"
              :tabindex="props.rowIndex === filaFoco ? 0 : -1"
              v-dato-tip:padre="
                `${props.row.name} · ${$t('customFieldsTable.idTooltip', {
                  id: props.row.id,
                })}`
              "
              @focus="filaFoco = props.rowIndex"
              @keyup.enter="editCustomField(props.row)"
              >{{ props.row.name }}</span
            >
            <!-- 🔴 050 V2-G01 clase 10 (tanda wf_5fd58e73-9a6 sobre cb47239): el id
               generado va en Mono y el rótulo «ID:» en Archivo. -->
            <q-tooltip :delay="600"
              ><i18n-t keypath="customFieldsTable.idTooltip" tag="span"
                ><template #id
                  ><span class="mono">{{ props.row.id }}</span></template
                ></i18n-t
              ></q-tooltip
            >
          </q-td>
          <!-- type -->
          <!-- 050 (V2-G09, lote BA sobre 11c7bae): CustomFieldType es un
               conjunto cerrado; misma etiqueta que el formulario. -->
          <q-td>
            {{ etiquetaTipo(props.row.type) }}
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
          <!-- Lote BA (dudoso): el booleano salía como «true»/«false» en inglés.
               V2-G01 (decisión del usuario 2027-01-01, tras la tanda d9 sobre
               05488a2): la casilla predeterminada EN SU CELDA es clase 15 y va en
               Mono, como dice su letra. El lote BB la había pasado a Archivo con la
               enmienda 2026-12-20, que solo rige el aviso del campo (ahí sigue en
               Archivo: `valorEnMono("checkbox")` da false). -->
          <q-td v-if="props.row.type === 'checkbox'" class="mono">
            {{
              props.row.default_value_bool
                ? $t("customFieldsTable.boolYes")
                : $t("customFieldsTable.boolNo")
            }}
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
          <q-td v-else>
            <!-- 🟡 050 V2-G06 (lote X sobre 2e0db1a, F4): el valor por defecto se
               cortaba en JS a 60 y su único canal era un tooltip; va entero y
               pliega en la celda. -->
            <span class="obs-pliega"
              ><ValorCampo
                :tipo="props.row.type"
                :valor="props.row.default_value_string"
            /></span>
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
import { mixinRejillaTabla } from "@/composables/rejillaTabla";
import ValorCampo from "@/components/ui/ValorCampo.vue";
import { etiquetaDe, CLAVES_TIPO_CAMPO } from "@/utils/etiquetas";

export default {
  name: "CustomFieldsTable",
  components: { ValorCampo },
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
          format: (val) => this.etiquetaTipo(val),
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
    etiquetaTipo(val) {
      return etiquetaDe(this.$t, CLAVES_TIPO_CAMPO, val);
    },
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
          // 050 (V2-S05, tanda wf_09998b8f-910): confirmación destructiva ⇒ «!» neutro.
          class: "obs-dialog-danger",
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
