<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card style="min-width: 800px">
      <q-splitter v-model="splitterModel">
        <template v-slot:before>
          <q-tabs dense v-model="tab" vertical class="text-primary">
            <q-tab name="general" :label="$t('editAgent.tabGeneral')" />
            <q-tab
              name="customfields"
              :label="$t('editAgent.tabCustomFields')"
            />
            <q-tab name="patch" :label="$t('editAgent.tabPatch')" />
            <q-tab name="policies" :label="$t('editAgent.tabPolicies')" />
          </q-tabs>
        </template>
        <template v-slot:after>
          <q-form @submit.prevent="editAgent">
            <!-- 🔴 050 V2-G06 (sondas 107dcc3): este título no va en q-bar y F1 no lo
                 alcanza; un hostname de 63 caracteres sin espacios se salía de la
                 sección a 1024 y la tarjeta lo recortaba. Pliega y parte. -->
            <q-card-section class="row items-center no-wrap">
              <div class="text-h6 obs-pliega col">
                {{ $t("editAgent.title", { hostname: agent.hostname }) }}
              </div>
              <q-space />
              <q-btn icon="close" flat round dense v-close-popup />
            </q-card-section>
            <div class="scroll" style="height: 65vh; max-height: 65vh">
              <q-tab-panels
                v-model="tab"
                animated
                transition-prev="jump-up"
                transition-next="jump-up"
              >
                <!-- general -->
                <q-tab-panel name="general">
                  <q-card-section class="row">
                    <div class="col-2">{{ $t("editAgent.site") }}</div>
                    <div class="col-2"></div>
                    <observer-dropdown
                      class="col-8"
                      v-model="agent.site"
                      :options="siteOptions"
                      outlined
                      mapOptions
                      filterable
                    />
                  </q-card-section>
                  <q-card-section class="row">
                    <div class="col-2">{{ $t("editAgent.type") }}</div>
                    <div class="col-2"></div>
                    <q-select
                      dense
                      options-dense
                      outlined
                      v-model="agent.monitoring_type"
                      :options="monTypes"
                      emit-value
                      map-options
                      class="col-8"
                    />
                  </q-card-section>
                  <q-card-section class="row">
                    <div class="col-2">{{ $t("editAgent.description") }}</div>
                    <div class="col-2"></div>
                    <q-input
                      outlined
                      dense
                      v-model="agent.description"
                      class="col-8"
                    />
                  </q-card-section>
                  <q-card-section class="row">
                    <div class="col-2">{{ $t("editAgent.timezone") }}</div>
                    <div class="col-2"></div>
                    <observer-dropdown
                      filterable
                      outlined
                      dense
                      options-dense
                      v-model="timezone"
                      :options="allTimezones"
                      class="col-8 obs-mono-values obs-opciones-valor"
                    />
                  </q-card-section>
                  <q-card-section class="row">
                    <div class="col-10">
                      {{ $t("editAgent.runChecksEvery") }}
                    </div>
                    <q-input
                      dense
                      type="number"
                      filled
                      :label="$t('editAgent.seconds')"
                      v-model.number="agent.check_interval"
                      class="col-2"
                      :rules="[
                        (val) => !!val || $t('editAgent.required'),
                        (val) => val >= 15 || $t('editAgent.ruleMinSeconds15'),
                        (val) =>
                          val <= 86400 || $t('editAgent.ruleMaxSeconds86400'),
                      ]"
                    />
                  </q-card-section>
                  <q-card-section class="row">
                    <div class="col-10">
                      <!-- 🟡 050 V2-G05 (lote U sobre 2e0db1a, Uv1/Uv2): ícono fijo de
                           leyenda en un formulario; no dice el estado de ningún
                           equipo, así que va neutro (sin ámbar ni rojo). -->
                      <q-icon
                        class="q-pr-sm obs-icon-neutral"
                        name="fas fa-signal"
                        size="1.2em"
                      />
                      <i18n-t
                        keypath="editAgent.markOffline"
                        tag="span"
                        scope="global"
                      >
                        <template #strong>
                          <span class="text-weight-bold">{{
                            $t("editAgent.offlineWord")
                          }}</span>
                        </template>
                      </i18n-t>
                    </div>
                    <q-input
                      dense
                      type="number"
                      filled
                      :label="$t('editAgent.minutes')"
                      v-model.number="agent.offline_time"
                      class="col-2"
                      :rules="[
                        (val) => !!val || $t('editAgent.required'),
                        (val) => val >= 2 || $t('editAgent.ruleMinMinutes2'),
                        (val) =>
                          val < 9999999 || $t('editAgent.ruleMaxMinutes'),
                      ]"
                    />
                  </q-card-section>
                  <q-card-section class="row">
                    <div class="col-10">
                      <q-icon
                        class="q-pr-sm obs-icon-neutral"
                        name="fas fa-signal"
                        size="1.2em"
                      />
                      <i18n-t
                        keypath="editAgent.markOverdue"
                        tag="span"
                        scope="global"
                      >
                        <template #strong>
                          <span class="text-weight-bold">{{
                            $t("editAgent.overdueWord")
                          }}</span>
                        </template>
                      </i18n-t>
                    </div>
                    <q-input
                      dense
                      type="number"
                      filled
                      :label="$t('editAgent.minutes')"
                      v-model.number="agent.overdue_time"
                      class="col-2"
                      :rules="[
                        (val) => !!val || $t('editAgent.required'),
                        (val) => val >= 3 || $t('editAgent.ruleMinMinutes3'),
                        (val) =>
                          val < 9999999 || $t('editAgent.ruleMaxMinutes'),
                      ]"
                    />
                  </q-card-section>
                  <q-card-section class="row">
                    <q-checkbox
                      v-model="agent.overdue_email_alert"
                      :label="$t('editAgent.overdueEmailAlerts')"
                    />
                    <q-checkbox
                      v-model="agent.overdue_text_alert"
                      :label="$t('editAgent.overdueSmsAlerts')"
                    />
                    <q-checkbox
                      v-model="agent.overdue_dashboard_alert"
                      :label="$t('editAgent.overdueDashboardAlerts')"
                    />
                  </q-card-section>
                  <!-- Geocerca por sitio (feature 026) -->
                  <q-card-section class="row q-pt-none">
                    <q-checkbox
                      v-model="agent.geo_offsite_allowed"
                      :label="$t('editAgent.geoOffsiteAllowed')"
                    >
                      <q-tooltip>{{
                        $t("editAgent.geoOffsiteAllowedTooltip")
                      }}</q-tooltip>
                    </q-checkbox>
                  </q-card-section>
                </q-tab-panel>

                <!-- custom fields -->
                <q-tab-panel name="customfields">
                  <div class="text-subtitle" v-if="customFields.length === 0">
                    {{ $t("editAgent.noCustomFields") }}
                  </div>
                  <q-card-section v-for="field in customFields" :key="field.id">
                    <CustomField
                      v-model="custom_fields[field.name]"
                      :field="field"
                    />
                  </q-card-section>
                </q-tab-panel>

                <!-- patch -->
                <q-tab-panel name="patch">
                  <PatchPolicyForm :agent="agent" />
                </q-tab-panel>

                <!-- automation policies -->
                <q-tab-panel name="policies">
                  <div class="text-subtitle2">
                    {{ $t("editAgent.policies") }}
                  </div>
                  <q-list separator padding dense>
                    <q-item
                      v-for="(policy, key) in agent.applied_policies"
                      :key="key"
                    >
                      <q-item-section>
                        <q-item-label overline>
                          {{ etiqueta(CLAVES_AMBITO_POLITICA, key) }}
                        </q-item-label>
                        <!-- 🟡 050 V2-G06 (lote AB sobre 9c50c59, F9): dato libre que no plegaba. -->
                        <q-item-label class="obs-pliega">{{
                          policy ? policy.name : $t("editAgent.none")
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section side v-if="policy">
                        <q-item-label>
                          <i>{{
                            policy.active ? "" : $t("editAgent.disabled")
                          }}</i>
                        </q-item-label>
                      </q-item-section>
                    </q-item>
                  </q-list>

                  <div class="text-subtitle2">
                    {{ $t("editAgent.alertTemplate") }}
                  </div>
                  <q-list dense padding>
                    <q-item>
                      <q-item-section>
                        <q-item-label>{{
                          agent.alert_template
                            ? agent.alert_template.name
                            : $t("editAgent.none")
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section side v-if="agent.alert_template">
                        <q-item-label>
                          <i>{{
                            agent.alert_template.is_active
                              ? ""
                              : $t("editAgent.disabled")
                          }}</i>
                        </q-item-label>
                      </q-item-section>
                    </q-item>
                  </q-list>
                  <div class="text-subtitle2">
                    {{ $t("editAgent.effectivePatchPolicy") }}
                  </div>
                  <q-list separator padding dense>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.critical")
                        }}</q-item-label>
                        <q-item-label>{{
                          agent.effective_patch_policy.critical !== "inherit"
                            ? etiqueta(
                                CLAVES_APROBACION_PARCHE,
                                agent.effective_patch_policy.critical,
                              )
                            : $t("editAgent.doNothing")
                        }}</q-item-label>
                      </q-item-section>
                    </q-item>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.important")
                        }}</q-item-label>
                        <q-item-label>{{
                          agent.effective_patch_policy.important !== "inherit"
                            ? etiqueta(
                                CLAVES_APROBACION_PARCHE,
                                agent.effective_patch_policy.important,
                              )
                            : $t("editAgent.doNothing")
                        }}</q-item-label>
                      </q-item-section>
                    </q-item>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.moderate")
                        }}</q-item-label>
                        <q-item-label>{{
                          agent.effective_patch_policy.moderate !== "inherit"
                            ? etiqueta(
                                CLAVES_APROBACION_PARCHE,
                                agent.effective_patch_policy.moderate,
                              )
                            : $t("editAgent.doNothing")
                        }}</q-item-label>
                      </q-item-section>
                    </q-item>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.low")
                        }}</q-item-label>
                        <q-item-label>{{
                          agent.effective_patch_policy.low !== "inherit"
                            ? etiqueta(
                                CLAVES_APROBACION_PARCHE,
                                agent.effective_patch_policy.low,
                              )
                            : $t("editAgent.doNothing")
                        }}</q-item-label>
                      </q-item-section>
                    </q-item>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.other")
                        }}</q-item-label>
                        <q-item-label>{{
                          agent.effective_patch_policy.other !== "inherit"
                            ? etiqueta(
                                CLAVES_APROBACION_PARCHE,
                                agent.effective_patch_policy.other,
                              )
                            : $t("editAgent.doNothing")
                        }}</q-item-label>
                      </q-item-section>
                    </q-item>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.runTimeFrequency")
                        }}</q-item-label>
                        <q-item-label>{{
                          etiqueta(
                            CLAVES_FRECUENCIA_PARCHE,
                            agent.effective_patch_policy.run_time_frequency,
                          )
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section
                        v-if="
                          agent.effective_patch_policy.run_time_frequency ===
                          'daily'
                        "
                      >
                        <q-item-label>
                          <b>{{ $t("editAgent.weekDays") }}</b>
                          {{
                            weekDaystoString(
                              agent.effective_patch_policy.run_time_days,
                            )
                          }}
                          <b>{{ $t("editAgent.atHour") }}</b>
                          <span class="mono">{{
                            agent.effective_patch_policy.run_time_hour
                          }}</span>
                        </q-item-label>
                      </q-item-section>
                      <q-item-section
                        v-else-if="
                          agent.effective_patch_policy.run_time_frequency ===
                          'monthly'
                        "
                      >
                        <q-item-label>
                          <b>{{ $t("editAgent.everyMonthOnDay") }}</b>
                          <span class="mono">{{
                            agent.effective_patch_policy.run_time_day
                          }}</span>
                          <b>{{ $t("editAgent.atHour") }}</b>
                          <span class="mono">{{
                            agent.effective_patch_policy.run_time_hour
                          }}</span>
                        </q-item-label>
                      </q-item-section>
                      <q-item-section v-else>
                        <q-item-label>{{ $t("editAgent.none") }}</q-item-label>
                      </q-item-section>
                    </q-item>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.rebootAfterInstall")
                        }}</q-item-label>
                        <q-item-label>{{
                          agent.effective_patch_policy.reboot_after_install !==
                          "inherit"
                            ? etiqueta(
                                CLAVES_REINICIO_PARCHE,
                                agent.effective_patch_policy
                                  .reboot_after_install,
                              )
                            : $t("editAgent.doNothing")
                        }}</q-item-label>
                      </q-item-section>
                    </q-item>
                    <q-item>
                      <q-item-section>
                        <q-item-label overline>{{
                          $t("editAgent.failedPatchOptions")
                        }}</q-item-label>
                        <q-item-label
                          v-if="
                            agent.effective_patch_policy
                              .reprocess_failed_inherit
                          "
                          >{{ $t("editAgent.doNothing") }}</q-item-label
                        >
                        <q-item-label v-else>
                          <b>{{ $t("editAgent.reprocessFailedPatches") }}</b>
                          <span
                            v-if="agent.effective_patch_policy.reprocess_failed"
                            class="mono"
                            >{{
                              agent.effective_patch_policy
                                .reprocess_failed_times
                            }}</span
                          >
                          <template v-else>{{ $t("editAgent.never") }}</template>
                          <b>{{ $t("editAgent.emailOnFail") }}</b>
                          {{
                            agent.effective_patch_policy.email_if_fail
                              ? $t("editAgent.yes")
                              : $t("editAgent.never")
                          }}
                        </q-item-label>
                      </q-item-section>
                    </q-item>
                  </q-list>
                </q-tab-panel>
              </q-tab-panels>
            </div>
            <q-card-section class="row items-center">
              <q-btn
                :label="$t('editAgent.save')"
                color="primary"
                type="submit"
              />
            </q-card-section>
          </q-form>
        </template>
      </q-splitter>
    </q-card>
  </q-dialog>
</template>

<script>
import { useDialogPluginComponent } from "quasar";
import { useI18n } from "vue-i18n";
import mixins from "@/mixins/mixins";
import PatchPolicyForm from "@/components/modals/agents/PatchPolicyForm.vue";
import CustomField from "@/components/ui/CustomField.vue";
import ObserverDropdown from "@/components/ui/ObserverDropdown.vue";
import {
  etiquetaDe,
  CLAVES_TIPO_MONITOREO,
  CLAVES_AMBITO_POLITICA,
  CLAVES_APROBACION_PARCHE,
  CLAVES_FRECUENCIA_PARCHE,
  CLAVES_REINICIO_PARCHE,
} from "@/utils/etiquetas";

export default {
  name: "EditAgent",
  emits: [...useDialogPluginComponent.emits],
  components: { PatchPolicyForm, CustomField, ObserverDropdown },
  mixins: [mixins],
  props: {
    agent_id: !String,
  },
  setup() {
    // quasar dialog setup
    const { dialogRef, onDialogHide } = useDialogPluginComponent();

    const { t } = useI18n();

    return {
      // 050 (V2-G09, lote BA sobre 11c7bae): el ámbito de cada política y la
      // política de parches efectiva son conjuntos cerrados de la API; antes
      // se capitalizaban («Site policy», «Approve», «Daily», «Never»).
      etiqueta: (claves, val) => etiquetaDe(t, claves, val),
      CLAVES_AMBITO_POLITICA,
      CLAVES_APROBACION_PARCHE,
      CLAVES_FRECUENCIA_PARCHE,
      CLAVES_REINICIO_PARCHE,

      // dialog
      dialogRef,
      onDialogHide,
    };
  },
  data() {
    return {
      customFields: [],
      custom_fields: {},
      agent: {},
      client_options: [],
      splitterModel: 25,
      tab: "general",
      timezone: null,
      tz_inherited: true,
      original_tz: null,
      allTimezones: [],
      siteOptions: [],
    };
  },
  computed: {
    // 050 (V2-G09, lote BA sobre 11c7bae): eran cadenas sueltas y el
    // desplegable decía «server»/«workstation» con la consola en español.
    monTypes() {
      return Object.entries(CLAVES_TIPO_MONITOREO).map(([value, clave]) => ({
        value,
        label: this.$t(clave),
      }));
    },
  },
  methods: {
    getAgentInfo() {
      this.$axios.get(`/agents/${this.agent_id}/`).then((r) => {
        this.agent = r.data;
        this.allTimezones = Object.freeze(r.data.all_timezones);

        // r.data.time_zone is the actual db column from the agent
        // r.data.timezone is a computed property based on the db time_zone field
        // which whill return null if the time_zone field is not set
        // and is therefore inheriting from the default global setting
        if (r.data.time_zone === null) {
          this.timezone = r.data.timezone;
          this.original_tz = r.data.timezone;
        } else {
          this.tz_inherited = false;
          this.timezone = r.data.time_zone;
          this.original_tz = r.data.time_zone;
        }

        for (let field of this.customFields) {
          const value = r.data.custom_fields.find(
            (value) => value.field === field.id,
          );

          if (field.type === "multiple") {
            if (value) this.custom_fields[field.name] = value.value;
            else this.custom_fields[field.name] = [];
          } else if (field.type === "checkbox") {
            if (value) this.custom_fields[field.name] = value.value;
            else this.custom_fields[field.name] = false;
          } else {
            if (value) this.custom_fields[field.name] = value.value;
            else this.custom_fields[field.name] = "";
          }
        }
      });
    },
    getSiteOptions() {
      this.$axios.get("/clients/").then((r) => {
        r.data.forEach((client) => {
          this.siteOptions.push({ category: client.name });
          client.sites.forEach((site) =>
            this.siteOptions.push({
              label: site.name,
              value: site.id,
              cat: client.name,
            }),
          );
        });
      });
    },
    editAgent() {
      // TODO we need to fix the serializer to not send this stuff
      const toRemove = [
        "created_by",
        "created_time",
        "modified_by",
        "modified_time",
        "all_timezones",
        "timezone",
        "wmi_detail",
        "services",
        "status",
        "cpu_model",
        "local_ips",
        "make_model",
        "physical_disks",
        "graphics",
        "checks",
        "patches_last_installed",
        "last_seen",
        "applied_policies",
        "effective_patch_policy",
        "version",
        "operating_system",
        "plat",
        "goarch",
        "hostname",
        "public_ip",
        "total_ram",
        "disks",
        "boot_time",
        "logged_in_username",
        "last_logged_in_user",
        "needs_reboot",
        "choco_installed",
        "policy",
        "mesh_node_id",
        "block_policy_inheritance",
        "maintenance_mode",
        "alert_template",
        "client",
        "site_name",
      ];
      for (const elem of toRemove) {
        delete this.agent[elem];
      }

      // only send the timezone data if it has changed
      // this way django will keep the db column as null and inherit from the global setting
      // until we explicity change the agent's timezone
      if (this.timezone !== this.original_tz) {
        this.agent.time_zone = this.timezone;
      }

      this.$axios
        .put(`/agents/${this.agent_id}/`, {
          ...this.agent,
          custom_fields: this.formatCustomFields(
            this.customFields,
            this.custom_fields,
          ),
        })
        .then(() => {
          this.$refs.dialogRef.hide();
          this.$emit("ok");
          this.notifySuccess(this.$t("editAgent.agentEdited"));
        });
    },
    weekDaystoString(array) {
      if (array.length === 0) return this.$t("editAgent.notSet");

      let result = "";
      for (let day in array) {
        if (day === 1) result += this.$t("editAgent.dayMon") + ", ";
        else if (day === 2) result += this.$t("editAgent.dayTue") + ", ";
        else if (day === 3) result += this.$t("editAgent.dayWed") + ", ";
        else if (day === 4) result += this.$t("editAgent.dayThur") + ", ";
        else if (day === 5) result += this.$t("editAgent.dayFri") + ", ";
        else if (day === 6) result += this.$t("editAgent.daySat") + ", ";
        else if (day === 0) result += this.$t("editAgent.daySun") + ", ";
      }

      return result.trimEnd(",");
    },
  },
  mounted() {
    // Get custom fields
    this.getCustomFields("agent").then((r) => {
      this.customFields = r.data.filter((field) => !field.hide_in_ui);
    });
    this.getAgentInfo();
    this.getSiteOptions();
  },
};
</script>
