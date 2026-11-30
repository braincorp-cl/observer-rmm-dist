<template>
  <q-input
    :class="longTextClass(field)"
    :input-class="field.type === 'number' ? 'mono' : ''"
    v-if="field.type === 'text' || field.type === 'number'"
    ref="input"
    outlined
    dense
    :label="field.name"
    :type="field.type === 'text' ? 'text' : 'number'"
    :hint="hintText(field)"
    :model-value="modelValue"
    @update:model-value="(value) => $emit('update:modelValue', value)"
    :rules="[...validationRules]"
    reactive-rules
    autogrow
  />

  <q-toggle
    v-else-if="field.type === 'checkbox'"
    ref="input"
    :label="field.name"
    :hint="hintText(field)"
    :model-value="modelValue"
    @update:model-value="(value) => $emit('update:modelValue', value)"
  />

  <q-input
    v-else-if="field.type === 'datetime'"
    :label="field.name"
    :hint="hintText(field)"
    ref="input"
    type="datetime-local"
    dense
    stack-label
    outlined
    :model-value="modelValue"
    @update:model-value="(value) => $emit('update:modelValue', value)"
    :rules="[...validationRules]"
    reactive-rules
  />

  <q-select
    v-else-if="field.type === 'single' || field.type === 'multiple'"
    ref="input"
    :model-value="modelValue"
    @update:model-value="(value) => $emit('update:modelValue', value)"
    outlined
    dense
    :hint="hintText(field)"
    :label="field.name"
    :options="field.options"
    class="obs-select-envuelve"
    :multiple="field.type === 'multiple'"
    :rules="[...validationRules]"
    reactive-rules
    clearable
  />
</template>

<script>
export default {
  name: "CustomField",
  props: ["field", "modelValue"],
  methods: {
    validate(...args) {
      return this.$refs.input.validate(...args);
    },
    hintText(field) {
      let value = "";
      if (field.type === "multiple")
        value =
          field.default_values_multiple.length > 0
            ? this.$t("customField.defaultValue", {
                value: field.default_values_multiple,
              })
            : "";
      else if (field.type === "checkbox")
        value = field.default_value_bool
          ? this.$t("customField.defaultValue", {
              value: field.default_value_bool,
            })
          : "";
      else
        value = field.default_value_string
          ? this.$t("customField.defaultValue", {
              value: field.default_value_string,
            })
          : "";

      // 050 (ola 6, G08): el aviso va entero; si no cabe lo corta el CSS con
      // elipsis y el boot autotitle deja el texto completo en title.
      return value;
    },
    longTextClass(field) {
      return field.hasOwnProperty("default_value_string") &&
        (field.default_value_string || "").length >= 130
        ? "q-mb-xl q-mt-xl"
        : "";
    },
  },
  computed: {
    validationRules() {
      const rules = [];

      if (this.field.required) {
        rules.push(
          (val) =>
            !!val ||
            this.$t("customField.isRequired", { name: this.field.name }),
        );
      }

      return rules;
    },
  },
};
</script>
