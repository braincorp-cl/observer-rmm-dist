<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide" persistent>
    <!-- V2-G08 (sondas de afb9e8c): a 1024, 65vw son 665 px y el rótulo «Ejecutar en
         semanas» quedaba en «Ejecutar en sema…»; con 720 entra entero. -->
    <q-card
      class="q-dialog-plugin"
      style="width: 65vw; min-width: max(65vw, min(720px, 95vw))"
    >
      <q-bar>
        {{
          task
            ? $t("automatedTask.editingTitle", { name: task.name })
            : $t("automatedTask.addingTitle")
        }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{ $t("automatedTask.close") }}</q-tooltip>
        </q-btn>
      </q-bar>
      <q-card-section v-if="scriptOptions.length === 0">
        <p>{{ $t("automatedTask.noScript1") }}</p>
        <p>{{ $t("automatedTask.noScript2") }}</p>
      </q-card-section>
      <q-stepper v-else v-model="step" ref="stepper" color="primary" animated>
        <!-- 🔴 050 (G05, 14.ª corrida): los tres pasos llevaban `:error`, que
             pinta el TAB entero con `var(--q-negative)` (rótulo, punto y línea
             heredan `currentColor`): color de estado en la superficie propia
             de un control de navegación. Acá no hay nada que reponer: este
             stepper NO tiene `header-nav`, así que sólo se avanza por
             `validateStep()`, que llama a `form.validate()` —el que marca cada
             campo con `q-field--error`, el canal permitido— y deja al usuario
             en el paso cuyos campos ya están en rojo.
             🪤 `isValidStep2` además sólo se asigna `true`: su `:error` nunca
             podía encenderse. Era un control muerto además de ilegal. -->
        <!-- 🔴 050 V2-S05 (enmienda 2026-12-18, punto 4; tanda wf_0ab8bc58-4ca
             sobre 0c97dcd): además del campo en rojo, el paso que no valida lo
             avisa en un banner, como en la plantilla de alerta. -->
        <template v-if="pasoIncompleto" #message>
          <q-banner dense class="bg-transparent text-body2">
            <template #avatar>
              <q-icon name="warning" color="negative" />
            </template>
            {{ $t("automatedTask.stepIncomplete") }}
          </q-banner>
        </template>
        <q-step
          :name="1"
          :title="$t('automatedTask.step1Title')"
          :done="step > 1"
        >
          <q-form @submit.prevent ref="taskGeneralForm">
            <q-card-section>
              <q-input
                :rules="[(val) => !!val || $t('automatedTask.required')]"
                filled
                dense
                v-model="state.name"
                :label="$t('automatedTask.nameLabel')"
                hide-bottom-space
              />
            </q-card-section>
            <q-card-section v-show="!isAgentTask">
              {{ $t("automatedTask.supportedPlatforms") }}
              <q-option-group
                v-model="state.task_supported_platforms"
                :options="plat_options"
                type="checkbox"
                inline
              />
            </q-card-section>
            <q-card-section>
              <q-checkbox
                dense
                :label="$t('automatedTask.collectorTask')"
                v-model="collector"
                class="q-pb-sm"
                @update:model-value="
                  state.custom_field = null;
                  state.collector_all_output = false;
                "
              />
              <observer-dropdown
                v-if="collector"
                :rules="[(val) => !!val || $t('automatedTask.required')]"
                v-model="state.custom_field"
                :options="customFieldOptions"
                :label="$t('automatedTask.customFieldLabel')"
                filled
                mapOptions
                :hint="
                  state.collector_all_output
                    ? $t('automatedTask.collectorHintAll')
                    : $t('automatedTask.collectorHintLast')
                "
                filterable
              />
              <q-checkbox
                v-if="collector"
                dense
                :label="$t('automatedTask.saveAllOutput')"
                v-model="state.collector_all_output"
                class="q-py-sm"
              />
            </q-card-section>
            <q-card-section>
              <observer-dropdown
                v-model="state.alert_severity"
                :options="severityOptions"
                :label="$t('automatedTask.alertSeverity')"
                filled
                mapOptions
                :rules="[(val) => !!val || $t('automatedTask.required')]"
              />
            </q-card-section>
          </q-form>
        </q-step>

        <q-step
          :name="2"
          :title="$t('automatedTask.step2Title')"
          :done="step > 2"
        >
          <div class="scroll" style="max-height: 60vh">
            <q-form @submit.prevent="addAction">
              <!-- V2-G06: a 1024 los cuatro campos en col-3 cortaban el rótulo; bajo lg
                   van de a dos. q-col-gutter para que los anchos sumen 12. -->
              <div class="row q-pa-sm q-col-gutter-x-xs q-col-gutter-y-sm items-center">
                <div class="text-subtitle2 col-12">
                  {{ $t("automatedTask.actionTypeLabel") }}
                </div>
                <q-option-group
                  class="col-12"
                  inline
                  v-model="actionType"
                  :options="[
                    { label: $t('automatedTask.typeScript'), value: 'script' },
                    { label: $t('automatedTask.typeCommand'), value: 'cmd' },
                  ]"
                />

                <observer-dropdown
                  v-if="actionType === 'script'"
                  class="col-12 col-sm-6 col-lg-3"
                  :label="$t('automatedTask.selectScript')"
                  v-model="script"
                  :options="scriptOptions"
                  filled
                  mapOptions
                  filterable
                />

                <q-select
                  v-if="actionType === 'script'"
                  class="col-12 col-sm-6 col-lg-3 obs-mono-values"
                  dense
                  :label="$t('automatedTask.scriptArgs')"
                  :hint="$t('automatedTask.scriptArgsHint')"
                  filled
                  v-model="defaultArgs"
                  use-input
                  use-chips
                  multiple
                  hide-dropdown-icon
                  input-debounce="0"
                  new-value-mode="add"
                />

                <q-select
                  v-if="actionType === 'script'"
                  class="col-12 col-sm-6 col-lg-3 obs-mono-values"
                  dense
                  :label="$t('scriptsCommon.envVarsLabel')"
                  :hint="$t('scriptsCommon.envVarsLabelHint')"
                  filled
                  v-model="defaultEnvVars"
                  use-input
                  use-chips
                  multiple
                  hide-dropdown-icon
                  input-debounce="0"
                  new-value-mode="add"
                />

                <!-- V2-G06/S05 (tanda 6f99005): con el rótulo de v1 «Tiempo de espera
                     (segundos)» la columna lg-2 lo cortaba a 1440; va en lg-3 y el
                     botón Agregar baja a la línea siguiente. -->
                <q-input
                  v-if="actionType === 'script'"
                  class="col-6 col-lg-3"
                  filled
                  dense
                  v-model.number="defaultTimeout"
                  type="number"
                  :label="$t('automatedTask.timeout')"
                />

                <q-input
                  v-if="actionType === 'cmd'"
                  :label="$t('automatedTask.commandLabel')"
                  v-model="command"
                  dense
                  filled
                  class="col-12 col-sm obs-mono-values obs-tarea-comando"
                />
                <!-- V2-S05/G06 (tanda 8042dd7): una sola fila como v1 —Comando
                     flexible, espera con ancho para su rótulo entero, las shells
                     en línea que pliegan (3+1 a 1440, 2x2 a 1280) y Agregar a su
                     derecha—. La grilla de 2 columnas en `col` colapsaba a 8 px. -->
                <q-input
                  v-if="actionType === 'cmd'"
                  class="col-6 col-sm-auto obs-tarea-espera"
                  filled
                  dense
                  v-model.number="defaultTimeout"
                  type="number"
                  :label="$t('automatedTask.timeout')"
                />
                <q-option-group
                  v-if="actionType === 'cmd'"
                  class="col-auto q-pl-sm obs-tarea-shells"
                  inline
                  v-model="shell"
                  :options="[
                    { label: $t('automatedTask.shellCmd'), value: 'cmd' },
                    {
                      label: $t('automatedTask.shellPowershell'),
                      value: 'powershell',
                    },
                    {
                      label: $t('automatedTask.shellBash'),
                      value: '/bin/bash',
                    },
                    { label: $t('automatedTask.shellCustom'), value: 'custom' },
                  ]"
                />
                <!-- S05: arriba, junto a la primera fila de shells, como v1.
                     🟡 050 V2-G06 (lote X sobre 2e0db1a, F6): sin los 50 px fijos,
                     que no alcanzaban para ícono + «Agregar». -->
                <q-btn
                  class="col-auto self-start"
                  type="submit"
                  flat
                  dense
                  icon="add"
                  :label="$t('automatedTask.add')"
                  color="primary"
                />
              </div>
            </q-form>
            <div v-if="shell === 'custom'" class="col-5">
              <q-input
                v-model="custom_shell"
                class="obs-mono-values"
                outlined
                :label="$t('automatedTask.customShell')"
                stack-label
                placeholder="/usr/bin/python3"
              />
            </div>
            <div class="text-subtitle2 q-pa-sm">
              {{ $t("automatedTask.actionsLabel") }}
              <q-checkbox
                class="float-right"
                :label="$t('automatedTask.continueOnError')"
                v-model="state.continue_on_error"
                dense
              >
                <q-tooltip>{{
                  $t("automatedTask.continueOnErrorTip")
                }}</q-tooltip>
              </q-checkbox>
            </div>
            <div class="q-pt-sm" style="height: 150px">
              <draggable
                class="q-list"
                handle=".handle"
                ghost-class="ghost"
                v-model="state.actions"
                item-key="index"
              >
                <template v-slot:item="{ index, element }">
                  <q-item>
                    <q-item-section avatar>
                      <q-icon
                        class="handle"
                        style="cursor: move"
                        name="drag_handle"
                      />
                    </q-item-section>
                    <q-item-section v-if="element.type === 'script'">
                      <q-item-label>
                        <q-icon size="sm" name="description" />
                        &nbsp; {{ element.name }}
                      </q-item-label>
                      <q-item-label caption>
                        {{ $t("automatedTask.arguments") }}
                        <span class="mono">{{ element.script_args }}</span>
                      </q-item-label>
                      <q-item-label caption>
                        {{ $t("automatedTask.envVars") }}
                        <span class="mono">{{ element.env_vars }}</span>
                      </q-item-label>
                      <q-item-label caption>
                        {{ $t("automatedTask.timeoutShort") }}
                        <span class="mono">{{ element.timeout }}</span>
                      </q-item-label>
                    </q-item-section>
                    <q-item-section v-else>
                      <q-item-label>
                        <q-icon size="sm" name="terminal" />
                        &nbsp;
                        <q-icon
                          size="sm"
                          :name="
                            element.shell === 'cmd'
                              ? 'mdi-microsoft-windows'
                              : 'mdi-powershell'
                          "
                          class="obs-icon-neutral"
                        />
                        <!-- 🟡 050 V2-G06 (lote AB sobre 9c50c59, F4b): un token sin
                             espacios quedaba bajo la X a 1024; el comando pliega. -->
                        <span class="mono obs-pliega">{{ element.command }}</span>
                      </q-item-label>
                      <q-item-label caption>
                        {{ $t("automatedTask.timeoutShort") }}
                        <span class="mono">{{ element.timeout }}</span>
                      </q-item-label>
                    </q-item-section>
                    <q-item-section side>
                      <q-btn
                        flat
                        round
                        dense
                        icon="close"
                        :aria-label="$t('automatedTask.removeAction')"
                        @click="removeAction(index)"
                      />
                    </q-item-section>
                  </q-item>
                </template>
              </draggable>
            </div>
          </div>
        </q-step>

        <q-step :name="3" :title="$t('automatedTask.step3Title')">
          <div class="scroll" style="height: 60vh; max-height: 60vh">
            <q-form @submit.prevent ref="taskDetailForm">
              <q-card-section>
                <q-option-group
                  v-model="state.task_type"
                  :label="$t('automatedTask.taskRunType')"
                  :options="taskTypeOptions"
                  dense
                  inline
                  @update:model-value="$refs.taskDetailForm.resetValidation()"
                />
              </q-card-section>

              <!-- task start/expire time fields -->
              <q-card-section
                v-if="
                  ['runonce', 'daily', 'weekly', 'monthly'].includes(
                    state.task_type,
                  )
                "
                class="row"
              >
                <!-- start time input -->
                <q-input
                  class="col-6 q-pa-sm"
                  type="datetime-local"
                  dense
                  :label="
                    isPosix && state.task_type !== 'runonce'
                      ? $t('automatedTask.runAt')
                      : $t('automatedTask.startTime')
                  "
                  stack-label
                  filled
                  v-model="state.run_time_date"
                  :hint="
                    isPosix && state.task_type !== 'runonce'
                      ? $t('automatedTask.hintPosix')
                      : $t('automatedTask.hintTz')
                  "
                  :rules="[(val) => !!val || $t('automatedTask.required')]"
                />

                <!-- expires on input -->
                <q-input
                  v-if="!isPosix"
                  class="col-6 q-pa-sm"
                  type="datetime-local"
                  dense
                  stack-label
                  :label="$t('automatedTask.expiresOn')"
                  filled
                  v-model="state.expire_date"
                  :hint="$t('automatedTask.hintTz')"
                />
              </q-card-section>

              <q-card-section
                v-if="
                  state.task_type === 'onboarding' ||
                  state.task_type === 'runonce'
                "
                class="row"
              >
                <span v-if="state.task_type === 'onboarding'">{{
                  $t("automatedTask.onboardingMsg")
                }}</span>
                <span v-else-if="state.task_type === 'runonce'">{{
                  $t("automatedTask.runonceMsg")
                }}</span>
              </q-card-section>

              <!-- daily options -->
              <q-card-section
                v-if="!isPosix && state.task_type === 'daily'"
                class="row"
              >
                <!-- daily interval -->
                <q-input
                  :rules="[
                    (val) => !!val || $t('automatedTask.required'),
                    (val) =>
                      (val > 0 && val < 256) ||
                      $t('automatedTask.dailyIntervalErr'),
                  ]"
                  dense
                  type="number"
                  :label="$t('automatedTask.runEvery')"
                  v-model.number="state.daily_interval"
                  filled
                  class="col-6 q-pa-sm"
                >
                  <template v-slot:append>
                    <span class="text-subtitle2">{{
                      $t("automatedTask.days")
                    }}</span>
                  </template>
                </q-input>
                <div class="col-6 q-pa-sm"></div>
              </q-card-section>

              <!-- weekly options -->
              <q-card-section v-if="state.task_type === 'weekly'" class="row">
                <!-- weekly interval -->
                <q-input
                  v-if="!isPosix"
                  :rules="[
                    (val) => !!val || $t('automatedTask.required'),
                    (val) =>
                      (val > 0 && val < 53) ||
                      $t('automatedTask.weeklyIntervalErr'),
                  ]"
                  class="col-6 q-pa-sm obs-mono-values"
                  dense
                  :label="$t('automatedTask.runEvery')"
                  v-model="state.weekly_interval"
                  filled
                >
                  <template v-slot:append>
                    <span class="text-subtitle2">{{
                      $t("automatedTask.weeks")
                    }}</span>
                  </template>
                </q-input>

                <div class="col-6 q-pa-sm"></div>

                <div class="col-12 q-pa-sm">
                  <!-- day of week input -->
                  {{ $t("automatedTask.runOnDaysColon") }}
                  <q-option-group
                    :rules="[
                      (val) => val.length > 0 || $t('automatedTask.required'),
                    ]"
                    inline
                    dense
                    :options="dayOfWeekOptions"
                    type="checkbox"
                    v-model="state.run_time_bit_weekdays"
                  />
                </div>
              </q-card-section>

              <!-- monthly options -->
              <q-card-section v-if="state.task_type === 'monthly'" class="row">
                <!-- type of monthly schedule -->
                <q-option-group
                  class="col-12 q-pa-sm"
                  v-model="monthlyType"
                  inline
                  :options="[
                    { label: $t('automatedTask.onDays'), value: 'days' },
                    { label: $t('automatedTask.onWeeks'), value: 'weeks' },
                  ]"
                />

                <!-- month select input -->
                <q-select
                  :rules="[
                    (val) => val.length > 0 || $t('automatedTask.required'),
                  ]"
                  class="col-4 q-pa-sm obs-select-envuelve"
                  filled
                  dense
                  options-dense
                  v-model="state.monthly_months_of_year"
                  :options="monthOptions"
                  :label="$t('automatedTask.runOnMonths')"
                  multiple
                  emit-value
                  map-options
                >
                  <template v-slot:before-options>
                    <q-item>
                      <q-item-section>
                        <q-item-label>{{
                          $t("automatedTask.allMonths")
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section side>
                        <q-checkbox
                          dense
                          v-model="allMonthsCheckbox"
                          @update:model-value="toggleMonths"
                        />
                      </q-item-section>
                    </q-item>
                  </template>

                  <template
                    v-slot:option="{ itemProps, opt, selected, toggleOption }"
                  >
                    <q-item v-bind="itemProps">
                      <q-item-section>
                        <q-item-label v-html="opt.label" />
                      </q-item-section>
                      <q-item-section side>
                        <q-checkbox
                          dense
                          :model-value="selected"
                          @update:model-value="
                            toggleOption(opt);
                            allMonthsCheckbox = false;
                          "
                        />
                      </q-item-section>
                    </q-item>
                  </template>
                </q-select>

                <!-- days of month select input -->
                <q-select
                  v-if="monthlyType === 'days'"
                  :rules="[
                    (val) => val.length > 0 || $t('automatedTask.required'),
                  ]"
                  class="col-4 q-pa-sm obs-mono-values"
                  filled
                  dense
                  options-dense
                  v-model="state.monthly_days_of_month"
                  :options="dayOfMonthOptions"
                  :label="$t('automatedTask.runOnDaysSelect')"
                  multiple
                  emit-value
                  map-options
                >
                  <template v-slot:selected-item="{ opt }">
                    <span
                      class="obs-sel-item"
                      :class="{ 'obs-ui-text': !/^\d+$/.test(opt.label) }"
                      >{{ opt.label }}</span
                    >
                  </template>
                  <template v-slot:before-options>
                    <q-item>
                      <q-item-section>
                        <q-item-label class="obs-ui-text">{{
                          $t("automatedTask.allDays")
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section side>
                        <q-checkbox
                          dense
                          v-model="allMonthDaysCheckbox"
                          @update:model-value="toggleMonthDays"
                        />
                      </q-item-section>
                    </q-item>
                  </template>

                  <template
                    v-slot:option="{ itemProps, opt, selected, toggleOption }"
                  >
                    <q-item v-bind="itemProps">
                      <q-item-section>
                        <q-item-label
                          v-html="opt.label"
                          :class="{ 'obs-ui-text': !/^\d+$/.test(opt.label) }"
                        />
                      </q-item-section>
                      <q-item-section side>
                        <q-checkbox
                          dense
                          :model-value="selected"
                          @update:model-value="
                            toggleOption(opt);
                            allMonthDaysCheckbox = false;
                          "
                        />
                      </q-item-section>
                    </q-item>
                  </template>
                </q-select>

                <div v-if="monthlyType === 'days'" class="col-4"></div>

                <!-- week of month select input -->
                <q-select
                  v-if="monthlyType === 'weeks'"
                  :rules="[
                    (val) => val.length > 0 || $t('automatedTask.required'),
                  ]"
                  class="col-4 q-pa-sm"
                  filled
                  dense
                  options-dense
                  v-model="state.monthly_weeks_of_month"
                  :options="weekOptions"
                  :label="$t('automatedTask.runOnWeeks')"
                  multiple
                  emit-value
                  map-options
                >
                  <template
                    v-slot:option="{ itemProps, opt, selected, toggleOption }"
                  >
                    <q-item v-bind="itemProps">
                      <q-item-section>
                        <q-item-label v-html="opt.label" />
                      </q-item-section>
                      <q-item-section side>
                        <q-checkbox
                          dense
                          :model-value="selected"
                          @update:model-value="toggleOption(opt)"
                        />
                      </q-item-section>
                    </q-item>
                  </template>
                </q-select>

                <!-- day of week select input -->
                <q-select
                  v-if="monthlyType === 'weeks'"
                  :rules="[
                    (val) => val.length > 0 || $t('automatedTask.required'),
                  ]"
                  class="col-4 q-pa-sm obs-select-envuelve"
                  filled
                  dense
                  options-dense
                  v-model="state.run_time_bit_weekdays"
                  :options="dayOfWeekOptions"
                  :label="$t('automatedTask.runOnDaysSelect')"
                  multiple
                  emit-value
                  map-options
                >
                  <template v-slot:before-options>
                    <q-item>
                      <q-item-section>
                        <q-item-label class="obs-ui-text">{{
                          $t("automatedTask.allDays")
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section side>
                        <q-checkbox
                          dense
                          v-model="allWeekDaysCheckbox"
                          @update:model-value="toggleWeekDays"
                        />
                      </q-item-section>
                    </q-item>
                  </template>

                  <template
                    v-slot:option="{ itemProps, opt, selected, toggleOption }"
                  >
                    <q-item v-bind="itemProps">
                      <q-item-section>
                        <q-item-label v-html="opt.label" />
                      </q-item-section>
                      <q-item-section side>
                        <q-checkbox
                          dense
                          :model-value="selected"
                          @update:model-value="
                            toggleOption(opt);
                            allWeekDaysCheckbox = false;
                          "
                        />
                      </q-item-section>
                    </q-item>
                  </template>
                </q-select>
              </q-card-section>

              <q-card-section
                v-if="
                  state.task_type !== 'checkfailure' &&
                  state.task_type !== 'manual' &&
                  state.task_type !== 'onboarding'
                "
                class="row"
              >
                <div v-if="!isPosix" class="col-12 text-h6">
                  {{ $t("automatedTask.advancedWin") }}
                </div>
                <q-input
                  v-if="!isPosix"
                  class="col-6 q-pa-sm obs-mono-values"
                  dense
                  :label="$t('automatedTask.repeatEvery')"
                  filled
                  v-model="state.task_repetition_interval"
                  :placeholder="$t('automatedTask.repeatEveryPlaceholder')"
                  lazy-rules
                  :rules="[
                    (val) =>
                      !val ||
                      validateTimePeriod(val) ||
                      $t('automatedTask.timePeriodErr'),
                  ]"
                />

                <q-input
                  v-if="!isPosix"
                  :disable="!state.task_repetition_interval"
                  class="col-6 q-pa-sm obs-mono-values"
                  dense
                  :label="$t('automatedTask.repeatDuration')"
                  filled
                  v-model="state.task_repetition_duration"
                  :placeholder="$t('automatedTask.repeatDurationPlaceholder')"
                  lazy-rules
                  :rules="[
                    (val) =>
                      validateTimePeriod(val) ||
                      $t('automatedTask.timePeriodErr'),
                    (val) => (state.task_repetition_interval ? !!val : true), // field is required if repetition interval is set
                    (val) =>
                      convertPeriodToSeconds(val) >=
                        convertPeriodToSeconds(
                          state.task_repetition_interval,
                        ) || $t('automatedTask.durationGtInterval'),
                  ]"
                />

                <q-checkbox
                  v-if="!isPosix"
                  :disable="!state.task_repetition_interval"
                  class="col-6 q-pa-sm"
                  dense
                  v-model="state.stop_task_at_duration_end"
                  :label="$t('automatedTask.stopAtDurationEnd')"
                />
                <div class="col-6"></div>

                <q-input
                  v-if="!isPosix"
                  class="col-6 q-pa-sm obs-mono-values"
                  dense
                  :label="$t('automatedTask.randomDelay')"
                  filled
                  v-model="state.random_task_delay"
                  :placeholder="$t('automatedTask.randomDelayPlaceholder')"
                  lazy-rules
                  :rules="[
                    (val) =>
                      !val ||
                      validateTimePeriod(val) ||
                      $t('automatedTask.timePeriodErr'),
                  ]"
                />
                <div class="col-6"></div>
                <q-checkbox
                  v-if="!isPosix"
                  :disable="!state.expire_date"
                  class="col-6 q-pa-sm"
                  dense
                  v-model="state.remove_if_not_scheduled"
                  :label="$t('automatedTask.deleteIfNotScheduled')"
                >
                  <q-tooltip>{{ $t("automatedTask.mustSetExpire") }}</q-tooltip>
                </q-checkbox>
                <div class="col-6"></div>
                <q-checkbox
                  v-if="!isPosix"
                  :disable="state.task_type === 'runonce'"
                  class="col-6 q-pa-sm"
                  dense
                  v-model="state.run_asap_after_missed"
                  :label="$t('automatedTask.runAsapMissed')"
                />

                <div class="col-6"></div>

                <observer-dropdown
                  v-if="!isPosix"
                  class="col-6 q-pa-sm"
                  :label="$t('automatedTask.taskInstancePolicy')"
                  :options="taskInstancePolicyOptions"
                  v-model="state.task_instance_policy"
                  filled
                  mapOptions
                />
              </q-card-section>

              <!-- check failure options -->
              <q-card-section
                v-else-if="state.task_type === 'checkfailure'"
                class="row"
              >
                <observer-dropdown
                  class="col-6 q-pa-sm"
                  :rules="[(val) => !!val || $t('automatedTask.required')]"
                  v-model="state.assigned_check"
                  filled
                  :options="checkOptions"
                  :label="$t('automatedTask.selectCheck')"
                  mapOptions
                  filterable
                />
              </q-card-section>
            </q-form>
          </div>
        </q-step>
      </q-stepper>
      <q-card-actions align="right">
        <q-btn flat :label="$t('automatedTask.cancel')" v-close-popup />
        <q-btn
          v-if="step > 1"
          :label="$t('automatedTask.back')"
          @click="$refs.stepper.previous()"
          color="primary"
          flat
        />
        <q-btn
          v-if="step < 3"
          @click="
            validateStep(
              step === 1 ? $refs.taskGeneralForm : undefined,
              $refs.stepper,
            )
          "
          color="primary"
          :label="$t('automatedTask.next')"
          flat
        />
        <q-btn
          v-else
          :label="
            task ? $t('automatedTask.editTask') : $t('automatedTask.addTask')
          "
          color="primary"
          @click="validateStep($refs.taskDetailForm, $refs.stepper)"
          :loading="loading"
          flat
          dense
          push
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
// composition imports
import {
  computed,
  reactive,
  ref,
  watch,
  onMounted,
  defineComponent,
} from "vue";
import { useDialogPluginComponent, extend } from "quasar";
import { useI18n } from "vue-i18n";
import draggable from "vuedraggable";
import { saveTask, updateTask } from "@/api/tasks";
import { useScriptDropdown } from "@/composables/scripts";
import { useCheckDropdown } from "@/composables/checks";
import { useCustomFieldDropdown } from "@/composables/core";
import { notifySuccess, notifyError } from "@/utils/notify";
import { validateTimePeriod } from "@/utils/validation";
import {
  convertPeriodToSeconds,
  convertToBitArray,
  convertFromBitArray,
  formatDateInputField,
} from "@/utils/format";

// ui imports
import ObserverDropdown from "@/components/ui/ObserverDropdown.vue";

export default defineComponent({
  components: { ObserverDropdown, draggable },
  name: "AddAutomatedTask",
  emits: [...useDialogPluginComponent.emits],
  props: {
    parent: Object, // parent policy or agent for task
    task: Object, // only for editing
    plat: String,
  },
  setup(props) {
    const { t } = useI18n(); // i18n

    // setup quasar dialog
    const { dialogRef, onDialogHide, onDialogOK } = useDialogPluginComponent();

    // static option data (computed for i18n reactivity)
    const severityOptions = computed(() => [
      { label: t("automatedTask.severityInfo"), value: "info" },
      { label: t("automatedTask.severityWarning"), value: "warning" },
      { label: t("automatedTask.severityError"), value: "error" },
    ]);

    const taskTypeOptions = computed(() => [
      { label: t("automatedTask.typeDaily"), value: "daily" },
      { label: t("automatedTask.typeWeekly"), value: "weekly" },
      { label: t("automatedTask.typeMonthly"), value: "monthly" },
      { label: t("automatedTask.typeRunonce"), value: "runonce" },
      { label: t("automatedTask.typeCheckfailure"), value: "checkfailure" },
      { label: t("automatedTask.typeOnboarding"), value: "onboarding" },
      { label: t("automatedTask.typeManual"), value: "manual" },
    ]);

    const dayOfWeekOptions = computed(() => [
      { label: t("automatedTask.dowMonday"), value: 0x2 },
      { label: t("automatedTask.dowTuesday"), value: 0x4 },
      { label: t("automatedTask.dowWednesday"), value: 0x8 },
      { label: t("automatedTask.dowThursday"), value: 0x10 },
      { label: t("automatedTask.dowFriday"), value: 0x20 },
      { label: t("automatedTask.dowSaturday"), value: 0x40 },
      { label: t("automatedTask.dowSunday"), value: 0x1 },
    ]);

    const dayOfMonthOptions = computed(() => {
      let result = [];
      let day = 0x1;
      for (let i = 1; i <= 31; i++) {
        result.push({ label: `${i}`, value: day });
        day = day << 1;
      }
      result.push({ label: t("automatedTask.lastDay"), value: 0x80000000 });
      return result;
    });

    const monthOptions = computed(() => [
      { label: t("automatedTask.monthJanuary"), value: 0x1 },
      { label: t("automatedTask.monthFebruary"), value: 0x2 },
      { label: t("automatedTask.monthMarch"), value: 0x4 },
      { label: t("automatedTask.monthApril"), value: 0x8 },
      { label: t("automatedTask.monthMay"), value: 0x10 },
      { label: t("automatedTask.monthJune"), value: 0x20 },
      { label: t("automatedTask.monthJuly"), value: 0x40 },
      { label: t("automatedTask.monthAugust"), value: 0x80 },
      { label: t("automatedTask.monthSeptember"), value: 0x100 },
      { label: t("automatedTask.monthOctober"), value: 0x200 },
      { label: t("automatedTask.monthNovember"), value: 0x400 },
      { label: t("automatedTask.monthDecember"), value: 0x800 },
    ]);

    const weekOptions = computed(() => [
      { label: t("automatedTask.weekFirst"), value: 0x1 },
      { label: t("automatedTask.weekSecond"), value: 0x2 },
      { label: t("automatedTask.weekThird"), value: 0x4 },
      { label: t("automatedTask.weekFourth"), value: 0x8 },
      { label: t("automatedTask.weekLast"), value: 0x10 },
    ]);

    const taskInstancePolicyOptions = computed(() => [
      { label: t("automatedTask.policyParallel"), value: 0 },
      { label: t("automatedTask.policyQueue"), value: 1 },
      { label: t("automatedTask.policyIgnore"), value: 2 },
      { label: t("automatedTask.policyStop"), value: 3 },
    ]);

    const plat_options = computed(() => [
      { label: t("automatedTask.platWindows"), value: "windows" },
      { label: t("automatedTask.platLinux"), value: "linux" },
      { label: t("automatedTask.platMacos"), value: "darwin" },
    ]);

    // setup dropdowns
    const {
      script,
      scriptName,
      scriptOptions,
      defaultTimeout,
      defaultArgs,
      defaultEnvVars,
    } = useScriptDropdown({
      onMount: true,
    });

    // set defaultTimeout to 30
    defaultTimeout.value = 30;

    const { checkOptions, getCheckOptions } = useCheckDropdown(props.parent);
    const { customFieldOptions } = useCustomFieldDropdown({ onMount: true });

    const isAgentTask = computed(() => {
      return !!props.plat;
    });

    // add task logic
    const localTask = props.task
      ? reactive(extend(true, {}, props.task))
      : reactive({
          ...props.parent,
          actions: [],
          assigned_check: null,
          custom_field: null,
          name: null,
          expire_date: null,
          run_time_date: formatDateInputField(Date.now()),
          run_time_bit_weekdays: [],
          weekly_interval: 1,
          daily_interval: 1,
          monthly_months_of_year: [],
          monthly_days_of_month: [],
          monthly_weeks_of_month: [],
          task_instance_policy: 0,
          task_repetition_interval: null,
          task_repetition_duration: null,
          stop_task_at_duration_end: false,
          random_task_delay: null,
          remove_if_not_scheduled: false,
          run_asap_after_missed: true,
          task_type: "daily",
          alert_severity: "info",
          collector_all_output: false,
          continue_on_error: true,
          task_supported_platforms: [],
        });

    const isPosix = computed(() => {
      return (
        (!!props.plat && props.plat !== "windows") ||
        localTask.task_supported_platforms?.includes("linux") ||
        localTask.task_supported_platforms?.includes("darwin")
      );
    });

    const task_supported_platforms = computed(() => {
      // if editing, keep value from api
      if (props.task) {
        return props.task.task_supported_platforms;
      }
      // default for new tasks (policy tasks only)
      if (!props.plat || !isPosix.value) {
        return ["windows"];
      } else if (props.plat === "linux") {
        return ["linux"];
      } else if (props.plat === "darwin") {
        return ["darwin"];
      }
      return [];
    });

    // set the default, have to do it this way to avoid circular dependency issue
    localTask.task_supported_platforms = task_supported_platforms.value;

    const actionType = ref("script");
    const command = ref("");
    const shell = ref("cmd");
    const custom_shell = ref("");
    const monthlyType = ref("days");
    const collector = ref(false);
    const loading = ref(false);

    // before-options check boxes that will select all options

    // if all months is selected or cleared it will either clear the monthly_months_of_year array or add all options to it.
    const allMonthsCheckbox = ref(false);
    function toggleMonths() {
      localTask.monthly_months_of_year = allMonthsCheckbox.value
        ? monthOptions.value.map((month) => month.value)
        : [];
    }

    const allMonthDaysCheckbox = ref(false);
    function toggleMonthDays() {
      localTask.monthly_days_of_month = allMonthDaysCheckbox.value
        ? dayOfMonthOptions.value.map((day) => day.value)
        : [];
    }

    const allWeekDaysCheckbox = ref(false);
    function toggleWeekDays() {
      localTask.run_time_bit_weekdays = allWeekDaysCheckbox.value
        ? dayOfWeekOptions.value.map((day) => day.value)
        : [];
    }

    // function for adding script and commands to be run from task
    function addAction() {
      if (
        actionType.value === "script" &&
        (!script.value || !defaultTimeout.value)
      ) {
        notifyError(t("automatedTask.scriptTimeoutRequired"));
        return;
      } else if (
        actionType.value === "cmd" &&
        (!command.value || !defaultTimeout.value)
      ) {
        notifyError(t("automatedTask.commandTimeoutRequired"));
        return;
      }

      if (actionType.value === "script") {
        localTask.actions.push({
          type: "script",
          name: scriptName.value,
          script: script.value,
          timeout: defaultTimeout.value,
          script_args: defaultArgs.value,
          env_vars: defaultEnvVars.value,
        });
      } else if (actionType.value === "cmd") {
        let tempShell = shell.value;
        if (shell.value === "custom" && !!custom_shell.value) {
          tempShell = custom_shell.value;
        } else {
          tempShell = shell.value;
        }
        localTask.actions.push({
          type: "cmd",
          command: command.value,
          shell: tempShell,
          timeout: defaultTimeout.value,
        });
      }

      // clear fields after add
      script.value = null;
      defaultArgs.value = [];
      defaultEnvVars.value = [];
      defaultTimeout.value = 30;
      command.value = "";
    }

    function removeAction(index) {
      localTask.actions.splice(index, 1);
    }

    // runs whenever task data is saved
    function processTaskDataforDB(taskData) {
      // copy data
      let data = Object.assign({}, taskData);

      // converts fields from arrays to integers
      data.run_time_bit_weekdays =
        taskData.run_time_bit_weekdays.length > 0
          ? convertFromBitArray(taskData.run_time_bit_weekdays)
          : null;

      data.monthly_months_of_year =
        taskData.monthly_months_of_year.length > 0
          ? convertFromBitArray(taskData.monthly_months_of_year)
          : null;

      data.monthly_days_of_month =
        taskData.monthly_days_of_month.length > 0
          ? convertFromBitArray(taskData.monthly_days_of_month)
          : null;

      data.monthly_weeks_of_month =
        taskData.monthly_weeks_of_month.length > 0
          ? convertFromBitArray(taskData.monthly_weeks_of_month)
          : null;

      // Add Z back to run_time_date and expires_date
      data.run_time_date += "Z";

      if (taskData.expire_date) data.expire_date += "Z";

      // change task type if monthly day of week is set
      if (localTask.task_type === "monthly" && monthlyType.value === "weeks") {
        data.task_type = "monthlydow";
      }

      return data;
    }

    // runs when editing a task to convert values to be compatible with quasar
    function processTaskDatafromDB() {
      // converts fields from integers to arrays
      localTask.run_time_bit_weekdays = localTask.run_time_bit_weekdays
        ? convertToBitArray(localTask.run_time_bit_weekdays)
        : [];
      localTask.monthly_months_of_year = localTask.monthly_months_of_year
        ? convertToBitArray(localTask.monthly_months_of_year)
        : [];
      localTask.monthly_days_of_month = localTask.monthly_days_of_month
        ? convertToBitArray(localTask.monthly_days_of_month)
        : [];
      localTask.monthly_weeks_of_month = localTask.monthly_weeks_of_month
        ? convertToBitArray(localTask.monthly_weeks_of_month)
        : [];

      // remove milliseconds and Z to work with native date input
      localTask.run_time_date = formatDateInputField(
        localTask.run_time_date,
        true,
      );

      if (localTask.expire_date)
        localTask.expire_date = formatDateInputField(
          localTask.expire_date,
          true,
        );

      // set task type if monthlydow is being used
      if (localTask.task_type === "monthlydow") {
        localTask.task_type = "monthly";
        monthlyType.value = "weeks";
      }
    }

    async function submit() {
      loading.value = true;
      try {
        const result = props.task
          ? await updateTask(localTask.id, processTaskDataforDB(localTask))
          : await saveTask(processTaskDataforDB(localTask));
        notifySuccess(result);
        onDialogOK();
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    // format task data to match what quasar expects if editing
    if (props.task) processTaskDatafromDB();

    watch(
      () => localTask.task_type,
      () => {
        localTask.assigned_check = null;
        localTask.run_time_bit_weekdays = [];
        localTask.remove_if_not_scheduled = false;
        localTask.task_repetition_interval = null;
        localTask.task_repetition_duration = null;
        localTask.stop_task_at_duration_end = false;
        localTask.random_task_delay = null;
        localTask.weekly_interval = 1;
        localTask.daily_interval = 1;
        localTask.monthly_months_of_year = [];
        localTask.monthly_days_of_month = [];
        localTask.monthly_weeks_of_month = [];
        localTask.task_instance_policy = 0;
        localTask.expire_date = null;
      },
    );

    // check the collector box when editing task and custom field is set
    if (props.task && props.task.custom_field) collector.value = true;

    // stepper logic
    const step = ref(1);
    // 🪤 Acá vivían `isValidStep1/2/3`. Su único consumidor era el `:error`
    // de cada `q-step`, que se retiró por el criterio del color: sin ese
    // consumidor serían tres refs que nadie lee, que es el otro defecto que
    // este proyecto ya encontró tres veces.

    // El aviso del paso se va al cambiar de paso o al corregir un dato.
    const pasoIncompleto = ref(false);
    watch([step, () => localTask], () => (pasoIncompleto.value = false), {
      deep: true,
    });

    function validateStep(form, stepper) {
      if (step.value === 1 && localTask.task_supported_platforms.length === 0) {
        notifyError(t("automatedTask.atLeastOnePlatform"));
        return;
      }

      if (step.value === 2) {
        if (localTask.actions.length > 0) {
          stepper.next();
          return;
        } else {
          notifyError(t("automatedTask.atLeastOneAction"));
        }

        // steps 1 or 3
      } else {
        form.validate().then((result) => {
          pasoIncompleto.value = !result;
          if (step.value === 1) {
            if (result) stepper.next();
          } else if (step.value === 3) {
            if (result) submit();
          }
        });
      }
    }

    onMounted(() => {
      getCheckOptions(props.parent);
    });

    return {
      // reactive data
      state: localTask,
      script,
      defaultTimeout,
      defaultArgs,
      defaultEnvVars,
      actionType,
      command,
      shell,
      custom_shell,
      allMonthsCheckbox,
      allMonthDaysCheckbox,
      allWeekDaysCheckbox,
      collector,
      monthlyType,
      loading,
      step,
      scriptOptions,
      checkOptions,
      customFieldOptions,
      isPosix,
      isAgentTask,

      // non-reactive data
      validateTimePeriod,
      convertPeriodToSeconds,
      severityOptions,
      dayOfWeekOptions,
      dayOfMonthOptions,
      weekOptions,
      monthOptions,
      taskTypeOptions,
      taskInstancePolicyOptions,
      plat_options,

      pasoIncompleto,

      // methods
      submit,
      validateStep,
      addAction,
      removeAction,
      toggleMonths,
      toggleMonthDays,
      toggleWeekDays,

      // quasar dialog
      dialogRef,
      onDialogHide,
    };
  },
});
</script>

<style scoped>
.ghost {
  opacity: 0.5;
}
</style>
