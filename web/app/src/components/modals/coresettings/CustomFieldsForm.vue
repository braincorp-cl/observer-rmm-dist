<template>
  <q-dialog ref="dialog" @hide="onHide">
    <q-card class="q-dialog-plugin" style="width: 60vw">
      <q-bar>
        {{ title }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("customFieldsCommon.close") }}</q-tooltip>
        </q-btn>
      </q-bar>
      <q-form @submit="submit">
        <!-- model select -->
        <q-card-section>
          <q-select
            :label="$t('customFieldsForm.target')"
            :options="modelOptions"
            map-options
            emit-value
            outlined
            dense
            :disable="editing"
            v-model="localField.model"
            :rules="[(val) => !!val || $t('customFieldsForm.fieldRequired')]"
          />
        </q-card-section>
        <!-- name -->
        <q-card-section>
          <q-input
            :label="$t('customFieldsCommon.name')"
            outlined
            dense
            v-model="localField.name"
            :rules="[(val) => !!val || $t('customFieldsForm.fieldRequired')]"
          />
        </q-card-section>
        <!-- type select -->
        <q-card-section>
          <q-select
            :label="$t('customFieldsCommon.fieldType')"
            :options="typeOptions"
            @update:model-value="clear"
            map-options
            emit-value
            outlined
            dense
            :disable="editing"
            v-model="localField.type"
            :rules="[(val) => !!val || $t('customFieldsForm.fieldRequired')]"
          />
        </q-card-section>
        <!-- input options select for single and multiple input type -->
        <q-card-section
          v-if="localField.type === 'single' || localField.type == 'multiple'"
        >
          <!-- V2-G01 (lote G01, familia 4 aprobada 2026-11-24): las opciones y el valor por
               defecto de un campo de selección los escribe una persona y son enumerados:
               van en Archivo (obs-ui-text), no en Mono. -->
          <q-select
            dense
            :label="$t('customFieldsForm.inputOptions')"
            :hint="$t('customFieldsForm.inputOptionsHint')"
            filled
            v-model="localField.options"
            class="obs-ui-text"
            use-input
            use-chips
            multiple
            hide-dropdown-icon
            input-debounce="0"
            new-value-mode="add-unique"
            @update:model-value="
              localField.default_value_string = '';
              localField.default_values_multiple = [];
            "
          />
        </q-card-section>
        <!-- default value -->
        <q-card-section v-if="!!localField.type">
          <!-- For datetime field -->
          <q-input
            v-if="localField.type === 'datetime'"
            type="datetime-local"
            dense
            :label="$t('customFieldsCommon.defaultValue')"
            stack-label
            outlined
            v-model="localField.default_value_string"
            :rules="defaultValueRules"
            reactive-rules
          />

          <!-- For Checkbox -->
          <q-toggle
            v-else-if="localField.type == 'checkbox'"
            :label="$t('customFieldsCommon.defaultValue')"
            v-model="localField.default_value_bool"
            color="primary"
          />

          <!-- Dropdown Single -->
          <q-select
            v-else-if="localField.type === 'single'"
            :label="$t('customFieldsCommon.defaultValue')"
            :options="localField.options"
            outlined
            dense
            v-model="localField.default_value_string"
            class="obs-ui-text"
            :rules="defaultValueRules"
            reactive-rules
          />

          <!-- Dropdown Multiple -->
          <q-select
            v-else-if="localField.type === 'multiple'"
            :label="$t('customFieldsForm.defaultValues')"
            :options="localField.options"
            outlined
            dense
            multiple
            v-model="localField.default_values_multiple"
            class="obs-ui-text"
            :rules="defaultValueRules"
            reactive-rules
          />

          <!-- For everything else -->
          <!-- 🔴 050 V2-G01 (lote Z sobre 9c50c59, Zd6): el valor por defecto de un
               campo de TEXTO lo escribe una persona (enmiendas 2026-11-24 C y
               2026-11-26): Archivo; el numérico sigue en Mono. Si el texto es una
               IP, MAC, versión, URL o ruta, va en Mono como en su celda (tanda
               wf_2adccb51-c98 sobre 1e65e64). -->
          <q-input
            v-else
            :label="$t('customFieldsCommon.defaultValue')"
            :type="localField.type === 'text' ? 'text' : 'number'"
            outlined
            dense
            v-model="localField.default_value_string"
            :class="
              valorEnMono(localField.type, localField.default_value_string)
                ? 'obs-mono-values'
                : 'obs-ui-text'
            "
            :rules="defaultValueRules"
            reactive-rules
            autogrow
          />
        </q-card-section>
        <q-card-section>
          <q-toggle
            v-if="localField.type !== 'checkbox'"
            :label="$t('customFieldsCommon.required')"
            v-model="localField.required"
            color="primary"
          />
          <q-toggle
            :label="$t('customFieldsForm.hideInDashboard')"
            v-model="localField.hide_in_ui"
            color="primary"
          />
          <q-toggle
            :label="$t('customFieldsCommon.hideInSummary')"
            v-model="localField.hide_in_summary"
            color="primary"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat :label="$t('customFieldsForm.cancel')" v-close-popup />
          <q-btn
            flat
            :label="$t('customFieldsForm.submit')"
            color="primary"
            type="submit"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script>
import mixins from "@/mixins/mixins";
import { valorEnMono } from "@/utils/campo-personalizado";

export default {
  name: "CustomFieldsForm",
  emits: ["hide", "ok", "cancel"],
  mixins: [mixins],
  props: { field: Object, model: String },
  data() {
    return {
      localField: {
        name: "",
        model: "",
        type: "",
        options: [],
        required: false,
        default_value_string: "",
        default_value_bool: false,
        default_values_multiple: [],
        hide_in_ui: false,
        hide_in_summary: false,
      },
    };
  },
  computed: {
    modelOptions() {
      return [
        { label: this.$t("customFieldsForm.modelClient"), value: "client" },
        { label: this.$t("customFieldsForm.modelSite"), value: "site" },
        { label: this.$t("customFieldsForm.modelAgent"), value: "agent" },
      ];
    },
    typeOptions() {
      return [
        { label: this.$t("customFieldsForm.typeText"), value: "text" },
        { label: this.$t("customFieldsForm.typeNumber"), value: "number" },
        { label: this.$t("customFieldsForm.typeSingle"), value: "single" },
        { label: this.$t("customFieldsForm.typeMultiple"), value: "multiple" },
        { label: this.$t("customFieldsForm.typeDateTime"), value: "datetime" },
        { label: this.$t("customFieldsForm.typeCheckbox"), value: "checkbox" },
      ];
    },
    title() {
      return this.editing
        ? this.$t("customFieldsForm.titleEdit")
        : this.$t("customFieldsForm.titleAdd");
    },
    editing() {
      return !!this.field;
    },
    defaultValueRules() {
      if (this.localField.required) {
        return [(val) => !!val || this.$t("customFieldsForm.defaultValueRule")];
      } else {
        return [];
      }
    },
  },
  methods: {
    valorEnMono,
    submit() {
      this.$q.loading.show();

      let data = {
        ...this.localField,
      };

      if (this.editing) {
        this.$axios
          .put(`/core/customfields/${data.id}/`, data)
          .then(() => {
            this.$q.loading.hide();
            this.onOk();
            this.notifySuccess(this.$t("customFieldsForm.notifyEdited"));
          })
          .catch(() => {
            this.$q.loading.hide();
          });
      } else {
        this.$axios
          .post("/core/customfields/", data)
          .then(() => {
            this.$q.loading.hide();
            this.onOk();
            this.notifySuccess(this.$t("customFieldsForm.notifyAdded"));
          })
          .catch(() => {
            this.$q.loading.hide();
          });
      }
    },
    clear() {
      this.localField.options = [];
      this.localField.required = false;
      this.localField.default_value_string = "";
      this.localField.default_values_multiple = [];
      this.localField.default_value_bool = false;
    },
    show() {
      this.$refs.dialog.show();
    },
    hide() {
      this.$refs.dialog.hide();
    },
    onHide() {
      this.$emit("hide");
    },
    onOk() {
      this.$emit("ok");
      this.hide();
    },
  },
  mounted() {
    // If pk prop is set that means we are editing
    if (this.field) Object.assign(this.localField, this.field);

    // Set model to current tab
    if (this.model) this.localField.model = this.model;
  },
};
</script>
