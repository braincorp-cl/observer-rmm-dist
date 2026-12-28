<template>
  <q-btn dense flat icon="notifications">
    <!-- 046 (UI-D04): sin transparent; el rojo translúcido dejaba el conteo a 3,36:1 -->
    <q-badge v-if="alertsCount > 0" :color="badgeColor" floating class="mono">{{
      alertsCountText()
    }}</q-badge>
    <q-menu :style="{ 'max-height': `${$q.screen.height - 100}px` }">
      <q-list separator>
        <q-item v-if="alertsCount === 0">{{
          $t("alertsIcon.noNewAlerts")
        }}</q-item>
        <q-item v-for="alert in topAlerts" :key="alert.id">
          <q-item-section>
            <!-- Sin agente no hay a dónde ir: las alertas `custom` y las de
                 desinstalación manual nacen desacopladas del equipo (el agente
                 se borra y Alert.agent es CASCADE). Enlazarlas igual daba
                 /agents/null y un encabezado "null - null - null". -->
            <q-item-label overline v-if="alert.agent_id"
              ><router-link :to="`/agents/${alert.agent_id}`">{{
                $t("alertsIcon.agentPath", {
                  client: alert.client,
                  site: alert.site,
                  hostname: alert.hostname,
                })
              }}</router-link></q-item-label
            >
            <q-item-label overline v-else>{{
              $t("alertsIcon.noAgent")
            }}</q-item-label>
            <!-- V2-G08: el mensaje no tiene cota; con lines="1" se cortaba con
                 elipsis sin forma de leerlo. Pliega y el menú queda acotado. -->
            <!-- 050 (pasada final, V2-G07): la lista de IP del aviso de
                 desinstalación manual («…,169.254.84.146,…») es una sola
                 palabra para el navegador, y `overflow-wrap: break-word` la
                 partía dentro de un número. Pliega solo tras cada coma (<wbr>
                 entre trozos, texto escapado por Vue); un token que no quepa
                 queda entero, con scroll propio (.obs-campana__mensaje). -->
            <q-item-label class="obs-campana__mensaje">
              <q-icon
                size="xs"
                :class="`text-${alertIconColor(alert.severity)}`"
                :name="alert.severity"
              ></q-icon> <template
                v-for="(trozo, i) in trozosTrasComa(alert.message)"
                :key="i"
                ><wbr v-if="i" />{{ trozo }}</template
              >
            </q-item-label>
          </q-item-section>

          <q-item-section side top>
            <q-item-label caption>{{
              getTimeLapse(alert.alert_time)
            }}</q-item-label>
            <q-item-label>
              <q-btn
                flat
                round
                dense
                size="sm"
                icon="snooze"
                :aria-label="$t('alertsIcon.snoozeAlert')"
                @click="snoozeAlert(alert)"
                v-close-popup
              >
                <q-tooltip>{{ $t("alertsIcon.snoozeAlert") }}</q-tooltip>
              </q-btn>
              <q-btn
                flat
                round
                dense
                size="sm"
                icon="flag"
                :aria-label="$t('alertsIcon.resolveAlert')"
                @click="resolveAlert(alert)"
                v-close-popup
              >
                <q-tooltip>{{ $t("alertsIcon.resolveAlert") }}</q-tooltip>
              </q-btn>
            </q-item-label>
          </q-item-section>
        </q-item>
        <q-item clickable v-close-popup @click="showOverview">{{
          $t("alertsIcon.viewAll", { count: alertsCount })
        }}</q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>

<script>
import { mapState } from "vuex";
import mixins from "@/mixins/mixins";
import AlertsOverview from "@/components/modals/alerts/AlertsOverview.vue";
import { getTimeLapse } from "@/utils/format";
import { trozosTrasComa } from "@/utils/cortes";

export default {
  name: "AlertsIcon",
  mixins: [mixins],
  setup() {
    return {
      getTimeLapse,
      // 050 (pasada final, V2-G07): el mensaje pliega solo tras una coma.
      trozosTrasComa,
    };
  },
  data() {
    return {
      alertsCount: 0,
      topAlerts: [],
      poll: null,
    };
  },
  computed: {
    ...mapState([
      "dash_info_color",
      "dash_warning_color",
      "dash_negative_color",
    ]),
    badgeColor() {
      const severities = this.topAlerts.map((alert) => alert.severity);

      if (severities.includes("error")) return this.dash_negative_color;
      else if (severities.includes("warning")) return this.dash_warning_color;
      else return this.dash_info_color;
    },
  },
  methods: {
    getAlerts() {
      this.$axios.patch("alerts/", { top: 10 }).then((r) => {
        this.alertsCount = r.data.alerts_count;
        this.topAlerts = r.data.alerts;
      });
    },
    showOverview() {
      this.$q
        .dialog({
          component: AlertsOverview,
        })
        .onDismiss(() => {
          this.getAlerts();
        });
    },
    snoozeAlert(alert) {
      this.$q
        .dialog({
          title: this.$t("alertsIcon.snoozeTitle"),
          message: this.$t("alertsIcon.snoozeMsg"),
          prompt: {
            model: "",
            type: "number",
            isValid: (val) => !!val && val > 0 && val < 9999,
          },
          cancel: true,
        })
        .onOk((days) => {
          this.$q.loading.show();

          const data = {
            id: alert.id,
            type: "snooze",
            snooze_days: days,
          };

          this.$axios
            .put(`alerts/${alert.id}/`, data)
            .then(() => {
              this.getAlerts();
              this.$q.loading.hide();
              this.notifySuccess(this.$t("alertsIcon.snoozedMsg", { days }));
            })
            .catch(() => {
              this.$q.loading.hide();
            });
        });
    },
    resolveAlert(alert) {
      this.$q.loading.show();

      const data = {
        id: alert.id,
        type: "resolve",
      };

      this.$axios
        .put(`alerts/${alert.id}/`, data)
        .then(() => {
          this.getAlerts();
          this.$q.loading.hide();
          this.notifySuccess(this.$t("alertsIcon.resolvedMsg"));
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    alertIconColor(severity) {
      if (severity === "error") return this.dash_negative_color;
      else if (severity === "warning") return this.dash_warning_color;
      else return this.dash_info_color;
    },
    alertsCountText() {
      if (this.alertsCount > 99) return "99+";
      else return this.alertsCount;
    },
    pollAlerts() {
      this.poll = setInterval(
        () => {
          this.getAlerts();
        },
        60 * 1 * 1000,
      );
    },
  },
  mounted() {
    this.getAlerts();
    this.pollAlerts();
  },
  beforeUnmount() {
    clearInterval(this.poll);
  },
};
</script>
