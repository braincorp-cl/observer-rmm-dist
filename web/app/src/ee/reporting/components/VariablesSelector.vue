<template>
  <q-list dense>
    <q-item-label header
      >{{ $t("reporting.variablesSelector.baseTemplateBlocks") }}
      <span v-if="copiedBlock" class="float-right">{{
        $t("reporting.variablesSelector.copied")
      }}</span></q-item-label
    >
    <q-item
      v-for="block in templateBlocks"
      :key="block"
      :inset-level="block.warning ? 0 : 1"
      clickable
      @click="copy(block.block, false, true)"
    >
      <q-item-section avatar v-if="block.warning">
        <!-- 🔴 V2-G06/V2-G08 (lote AM sobre 6fd658b): el ícono lo elige el dato
             del bloque (block.warning) y su significado solo vivía en el
             tooltip del ratón. Ancla v-dato-tip: foco, aria-label y tooltip. -->
        <q-icon
          name="warning"
          color="warning"
          v-dato-tip="$t('reporting.variablesSelector.blockNotFound')"
        >
          <q-tooltip>{{
            $t("reporting.variablesSelector.blockNotFound")
          }}</q-tooltip>
        </q-icon>
      </q-item-section>
      <q-item-section>
        <!-- 050 (V2-G01, enmienda 2026-11-20 B): el nombre de un bloque o de
             una variable lo elige el autor de la plantilla ⇒ Archivo.
             (V2-G15): la acción de copiar vive en el q-item clickable, que
             entra en el recorrido del tabulador. -->
        <span style="text-decoration-line: underline; font-size: smaller">
          {{ block.block }}
        </span>
      </q-item-section>
    </q-item>

    <q-separator />

    <q-item-label header>
      {{ $t("reporting.variablesSelector.variables") }}
      <span v-if="copiedVariable" class="float-right">{{
        $t("reporting.variablesSelector.copied")
      }}</span>
    </q-item-label>
    <q-item
      v-for="warning in [...dependencyWarnings, ...variableWarnings]"
      :key="warning"
    >
      <q-item-section avatar>
        <q-icon name="warning" color="warning" />
      </q-item-section>
      <q-item-section>
        <span style="font-size: smaller">{{ warning }}</span>
      </q-item-section>
    </q-item>

    <q-separator
      v-if="[...dependencyWarnings, ...variableWarnings].length > 0"
    />

    <q-item
      v-for="(type, prop) in variableAnalysis"
      :key="prop"
      clickable
      @click="copy(prop.toString(), type.toLowerCase() === 'array')"
      @mouseover="mouseover = prop.toString()"
      @mouseleave="mouseover = ''"
    >
      <q-item-section avatar>
        <!-- 050 (T044, G05): el tipo de la variable es un dato, no una acción:
             insignia neutra, no teal. -->
        <!-- 050 (lote AE, G08): el tipo «Array…» se normaliza a «Array» para la
             lógica de copiar, pero la insignia muestra el tipo ENTERO. -->
        <q-badge
          class="obs-chip-neutral"
          :label="tiposCompletos[prop] || type"
        ></q-badge>
      </q-item-section>
      <!-- 050 (V2-G06): sin recorte a una línea; el nombre (identificador sin
           espacios) va entero en .obs-token-entero, con scroll propio si no
           cabe. El tooltip queda como atajo de ratón. -->
      <q-item-section style="min-width: 0">
        <q-item-label>
          <span
            class="obs-token-entero"
            style="text-decoration-line: underline; font-size: smaller"
          >
            {{ prop }}
          </span>
          <q-tooltip :delay="500">
            {{ prop }}
          </q-tooltip>
        </q-item-label>
      </q-item-section>
      <q-item-section
        v-if="
          type.toLowerCase().substring(0, 5) === 'array' &&
          mouseover === prop.toString()
        "
        side
      >
        <!-- 050 (V2-G15): indicador; el q-item clickable ya copia el bucle
             for en los tipos Array (normalizados en getVariables). -->
        <q-badge :label="$t('reporting.variablesSelector.forLoop')" />
      </q-item-section>
    </q-item>
  </q-list>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { ReportDependencies } from "../types/reporting";
import {
  useSharedReportTemplates,
  useSharedReportHTMLTemplates,
} from "../api/reporting";
import { onMounted } from "vue";
import { copyToClipboard } from "quasar";
import { watchDebounced, until } from "@vueuse/core";

// setup i18n
const { t } = useI18n();

const props = defineProps<{
  variables: string;
  template: string;
  dependsOn?: string[];
  base_template?: number;
  dependencies?: ReportDependencies;
}>();

const { getAllowedValues, variableAnalysis, isLoading } =
  useSharedReportTemplates;

const { reportHTMLTemplates } = useSharedReportHTMLTemplates;

const copiedVariable = ref(false);
const copiedBlock = ref(false);
const templateBlocks = ref([] as { block: string; warning: boolean }[]);
const variableWarnings = ref([] as string[]);
const dependencyWarnings = ref([] as string[]);
const mouseover = ref("");
// 050 (lote AE, G08): tipo original de las variables «Array…», antes de
// normalizarlo; la insignia lo muestra entero.
const tiposCompletos = ref({} as Record<string, string>);

function copy(content: string, is_for = false, block = false) {
  let text = "";
  if (block) {
    text = "{% block " + content + " %}{% endblock %}";
  } else if (is_for) text = "{% for item in " + content + " %}{% endfor %}";
  else text = "{{ " + content + " }}";

  copyToClipboard(text).then(() => {
    if (block) copiedBlock.value = true;
    else copiedVariable.value = true;

    setTimeout(() => {
      if (block) copiedBlock.value = false;
      else copiedVariable.value = false;
    }, 2000);
  });
}

async function getVariables() {
  variableWarnings.value = [];
  tiposCompletos.value = {};

  // don't send variable analysis if client, site, or agent dependency isn't selected
  if (props.dependsOn) {
    for (let i = 0; i < props.dependsOn.length; i++) {
      let dep = props.dependsOn[i];
      if (dep === "client" || dep === "site" || dep === "agent") {
        if (!props.dependencies?.[dep]) return;
      }
    }
  }

  getAllowedValues({
    variables: props.variables,
    dependencies: props?.dependencies,
  });

  await until(isLoading).not.toBeTruthy();

  // check if any data queries returned empty results
  for (let key in variableAnalysis.value) {
    if (variableAnalysis.value[key].includes("0 Results")) {
      variableWarnings.value.push(
        t("reporting.variablesSelector.dataQueryNoResults", { key })
      );
    }

    if (variableAnalysis.value[key].toLowerCase().substring(0, 5) === "array") {
      tiposCompletos.value[key] = variableAnalysis.value[key];
      variableAnalysis.value[key] = "Array";
    }
  }
}

// watch for variables changes
watchDebounced(
  () => props.variables,
  () => {
    getVariables();
  },
  { debounce: 5000 }
);

// checks dependencies and adds warnings
function checkDependencies(
  dependsOn: string[] | undefined,
  dependencies: ReportDependencies | undefined
) {
  dependencyWarnings.value = [];
  // Check if dependencies aren't specified
  dependsOn?.forEach((dep) => {
    !dependencies?.[dep] &&
      dependencyWarnings.value.push(
        t("reporting.variablesSelector.missingDependency", { dep })
      );
  });
}

// watch for any dependency changes
watch(
  [() => props.dependencies, () => props.dependsOn],
  ([dependencies, dependsOn]) => {
    checkDependencies(dependsOn, dependencies);
  }
);

// checks available blocks in base template and checks if they are used
function checkBaseTemplate(template: string, base_id: number | undefined) {
  templateBlocks.value = [];
  if (base_id) {
    const base_template = reportHTMLTemplates.value.find(
      (template) => template.id === base_id
    );

    let regex = /\{% block ([A-Za-z0-9_ ]+) %\}/g,
      match: string[] | null;

    if (base_template)
      while ((match = regex.exec(base_template?.html))) {
        const full_match = match[0];
        const block_name = match[1];
        templateBlocks.value.push({
          block: block_name,
          warning: !template.includes(full_match),
        });
      }
  }
}

// watches for changes in base template and template
watch(
  [() => props.base_template, () => props.template],
  ([newBase, newTemplate]) => {
    checkBaseTemplate(newTemplate, newBase);
  }
);

onMounted(() => {
  getVariables();
  checkDependencies(props.dependsOn, props.dependencies);
  checkBaseTemplate(props.template, props.base_template);
});
</script>
