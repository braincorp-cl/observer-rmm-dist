<template>
  <!-- V2-G06 (sondas f5df9ee, c233): el nombre del campo lo escribe el
       administrador (hasta 100 caracteres) y como rótulo interno del q-field se
       cortaba con elipsis a 1024. Va como texto encima del control, que pliega;
       el control lo recibe como aria-label. El toggle conserva su rótulo al
       lado; una palabra que no cabe se parte (.obs-cf__toggle, lote AV). -->
  <q-toggle
    v-if="field.type === 'checkbox'"
    ref="input"
    class="obs-cf__toggle"
    :label="field.name"
    :model-value="modelValue"
    @update:model-value="(value) => $emit('update:modelValue', value)"
  />
  <div v-else class="obs-cf">
    <div :id="rotuloId" class="obs-cf__rotulo">{{ field.name }}</div>
    <q-input
      :class="longTextClass(field)"
      :input-class="field.type === 'number' ? 'mono' : ''"
      v-if="field.type === 'text' || field.type === 'number'"
      ref="input"
      outlined
      dense
      :aria-labelledby="rotuloId"
      :type="field.type === 'text' ? 'text' : 'number'"
      :bottom-slots="!!valorDefecto(field)"
      :model-value="modelValue"
      @update:model-value="(value) => $emit('update:modelValue', value)"
      :rules="[...validationRules]"
      reactive-rules
      autogrow
    >
      <template v-if="valorDefecto(field)" #hint>
        <div>
          <i18n-t keypath="customField.defaultValue" tag="span"
            ><template #value
              ><span :class="{ mono: defectoEnMono(field) }"
                ><template
                  v-for="(t, i) in trozos(valorDefecto(field))"
                  :key="i"
                  ><span
                    v-if="t.tok"
                    class="obs-token-entero"
                    :class="{ mono: esRuta(t.s) }"
                    >{{ t.s }}</span
                  ><template v-else>{{ t.s }}</template></template
                ></span
              ></template
            ></i18n-t
          >
        </div>
      </template>
    </q-input>

    <q-input
      v-else-if="field.type === 'datetime'"
      :aria-labelledby="rotuloId"
      :bottom-slots="!!valorDefecto(field)"
      ref="input"
      type="datetime-local"
      dense
      outlined
      :model-value="modelValue"
      @update:model-value="(value) => $emit('update:modelValue', value)"
      :rules="[...validationRules]"
      reactive-rules
    >
      <template v-if="valorDefecto(field)" #hint>
        <i18n-t keypath="customField.defaultValue" tag="span"
          ><template #value
            ><span :class="{ mono: defectoEnMono(field) }">{{
              valorDefecto(field)
            }}</span></template
          ></i18n-t
        >
      </template>
    </q-input>

    <q-select
      v-else-if="field.type === 'single' || field.type === 'multiple'"
      ref="input"
      :model-value="modelValue"
      @update:model-value="(value) => $emit('update:modelValue', value)"
      outlined
      dense
      :aria-labelledby="rotuloId"
      :hint="hintText(field) || undefined"
      :options="field.options"
      class="obs-select-envuelve"
      :multiple="field.type === 'multiple'"
      :rules="[...validationRules]"
      reactive-rules
      clearable
    />
  </div>
</template>

<script>
import { esRuta, valorEnMono } from "@/utils/campo-personalizado";

export default {
  name: "CustomField",
  props: ["field", "modelValue"],
  methods: {
    esRuta,
    // Valor por defecto de un campo de texto o número, como texto; "" si no hay.
    valorDefecto(field) {
      return field.default_value_string
        ? String(field.default_value_string)
        : "";
    },
    // V2-G06 (sondas f5df9ee, c235): el aviso pliega entre palabras, pero un
    // token sin espacios (una ruta) va entero en .obs-token-entero, con scroll
    // propio si no cabe, en vez de partirse por dentro.
    trozos(txt) {
      return String(txt)
        .split(/(\s+)/)
        .filter((x) => x !== "")
        .map((x) => ({ s: x, tok: !/\s/.test(x) }));
    },
    // V2-G01 (tanda wf_1cd2b637-25a sobre 518b384, enmienda 2026-12-19 c): el rótulo
    // del aviso va en Archivo y su valor en Mono, como en la celda de Ajustes.
    defectoEnMono(field) {
      return valorEnMono(field.type, this.valorDefecto(field));
    },
    validate(...args) {
      return this.$refs.input.validate(...args);
    },
    hintText(field) {
      let value = "";
      if (field.type === "multiple")
        value =
          field.default_values_multiple.length > 0
            ? // 🔴 050 V2-G08 (lote AI sobre 6ef1f7d): vue-i18n serializaba el
              // array con JSON.stringify («[ "A", "B" ]»); se lee como lista.
              this.$t("customField.defaultValue", {
                value: field.default_values_multiple.join(", "),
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
    rotuloId() {
      return `obs-cf-${this.field.id ?? this.field.name}`;
    },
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
