<template>
  <q-dialog ref="dialog" @hide="onHide">
    <q-card class="q-dialog-plugin" style="width: 90vw; max-width: 90vw">
      <q-bar>
        <q-btn
          @click="getPolicyTree"
          class="q-mr-sm"
          dense
          flat
          push
          icon="refresh"
        />{{ $t("policyOverview.title") }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{
            $t("policyOverview.close")
          }}</q-tooltip>
        </q-btn>
      </q-bar>
      <q-splitter v-model="splitterModel" style="height: 600px" class="obs-polov">
        <template v-slot:before>
          <!-- 050 (T028): navegación lateral en vez de pestañas. 🔴 V2-S05 (tanda
               dirigida sobre 7803e8b): va en la columna del árbol y no junto a las
               tablas. Al lado de las tablas les quitaba sus 196 px y, a 1280 y 1440,
               Chequeos y Tareas quedaban cortadas («Tareas a», «Más inforr», sin
               «Chequeo asignado»), mientras v1 las muestra enteras a los mismos
               anchos. Así el panel de la derecha tiene el ancho de v1. -->
          <div class="column no-wrap full-height">
            <ObsSectionNav
              class="obs-polov__nav"
              :groups="navGroups"
              :section="selectedTab"
              :aria-label="$t('policyOverview.title')"
              @select="selectedTab = $event"
            />
            <div class="q-pa-md col scroll">
              <q-tree
                ref="tree"
                :nodes="clientSiteTree"
                node-key="key"
                selected-color="primary"
                v-model:selected="selectedPolicyId"
              ></q-tree>
            </div>
          </div>
        </template>

        <template v-slot:after>
          <q-tab-panels
            class="full-height"
            v-model="selectedTab"
            animated
            transition-prev="jump-up"
            transition-next="jump-up"
          >
            <q-tab-panel name="checks">
              <PolicyChecksTab
                v-if="!!selectedPolicyId"
                :selectedPolicy="$refs.tree.getNodeByKey(selectedPolicyId).id"
              />
            </q-tab-panel>
            <q-tab-panel name="tasks">
              <PolicyAutomatedTasksTab
                v-if="!!selectedPolicyId"
                :selectedPolicy="$refs.tree.getNodeByKey(selectedPolicyId).id"
              />
            </q-tab-panel>
          </q-tab-panels>
        </template>
      </q-splitter>
    </q-card>
  </q-dialog>
</template>

<script>
import mixins from "@/mixins/mixins";
import ObsSectionNav from "@/components/shell/ObsSectionNav.vue";
import PolicyChecksTab from "@/components/automation/PolicyChecksTab.vue";
import PolicyAutomatedTasksTab from "@/components/automation/PolicyAutomatedTasksTab.vue";

export default {
  name: "PolicyOverview",
  emits: ["hide", "ok", "cancel"],
  components: {
    PolicyAutomatedTasksTab,
    PolicyChecksTab,
    ObsSectionNav,
  },
  mixins: [mixins],
  computed: {
    navGroups() {
      return [
        {
          key: "policy",
          items: [
            { key: "checks", label: this.$t("policyOverview.tabChecks"), icon: "fas fa-check-double" },
            { key: "tasks", label: this.$t("policyOverview.tabTasks"), icon: "fas fa-tasks" },
          ],
        },
      ];
    },
  },
  data() {
    return {
      // 22 y no 25 como v1: la columna del árbol lleva ahora también la navegación y
      // el panel de la derecha conserva el ancho que necesitan las tablas a 1280.
      splitterModel: 22,
      selectedPolicyId: null,
      selectedTab: "checks",
      clientSiteTree: [],
    };
  },
  methods: {
    getPolicyTree() {
      this.$q.loading.show();
      this.$axios
        .get("/automation/policies/overview/")
        .then((r) => {
          this.processTreeDataFromApi(r.data);
          this.$q.loading.hide();
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    processTreeDataFromApi(data) {
      /* Structure
       * [{
       *   client: Client Name 1,
       *   policy: {
       *     id: 1,
       *     name: "Policy Name 1"
       *   },
       *   sites: [{
       *     name: "Site Name 1",
       *     policy: {
       *       id: 2,
       *       name: "Policy Name 2"
       *     }
       *   }]
       * }]
       */

      var result = [];

      // Used by tree for unique identification
      let unique_id = 0;

      for (let client of data) {
        var client_temp = {};

        client_temp["label"] = client.name;
        client_temp["id"] = unique_id;
        client_temp["icon"] = "business";
        client_temp["selectable"] = false;
        client_temp["children"] = [];
        client_temp["key"] = `${unique_id}${client.name}`;

        unique_id--;

        // Add any server policies assigned to client
        if (!!client.server_policy) {
          let disabled = "";

          // Indicate if the policy is active or not
          if (!client.server_policy.active) {
            disabled = this.$t("policyOverview.disabledSuffix");
          }

          const label =
            client.server_policy.name +
            this.$t("policyOverview.serversSuffix") +
            disabled;
          client_temp["children"].push({
            label: label,
            icon: "policy",
            id: client.server_policy.id,
            key: `${client.server_policy.id}${label}`,
          });
        }

        // Add any workstation policies assigned to client
        if (!!client.workstation_policy) {
          let disabled = "";

          // Indicate if the policy is active or not
          if (!client.workstation_policy.active) {
            disabled = this.$t("policyOverview.disabledSuffix");
          }

          const label =
            client.workstation_policy.name +
            this.$t("policyOverview.workstationsSuffix") +
            disabled;
          client_temp["children"].push({
            label: label,
            icon: "policy",
            id: client.workstation_policy.id,
            key: `${client.workstation_policy.id}${label}`,
          });
        }

        // Iterate through Sites
        for (let site of client.sites) {
          var site_temp = {};
          site_temp["label"] = site.name;
          site_temp["id"] = unique_id;
          site_temp["icon"] = "apartment";
          site_temp["selectable"] = false;
          site_temp["key"] = `${unique_id}${site.name}`;

          unique_id--;

          // Add any server policies assigned to site
          if (!!site.server_policy) {
            site_temp["children"] = [];

            // Indicate if the policy is active or not
            let disabled = "";
            if (!site.server_policy.active) {
              disabled = this.$t("policyOverview.disabledSuffix");
            }

            const label =
              site.server_policy.name +
              this.$t("policyOverview.serversSuffix") +
              disabled;
            site_temp["children"].push({
              label: label,
              icon: "policy",
              id: site.server_policy.id,
              key: `${site.server_policy.id}${label}`,
            });
          }

          // Add any server policies assigned to site
          if (!!site.workstation_policy) {
            site_temp["children"] = [];

            // Indicate if the policy is active or not
            let disabled = "";
            if (!site.workstation_policy.active) {
              disabled = this.$t("policyOverview.disabledSuffix");
            }

            const label =
              site.workstation_policy.name +
              this.$t("policyOverview.workstationsSuffix") +
              disabled;
            site_temp["children"].push({
              label: label,
              icon: "policy",
              id: site.workstation_policy.id,
              key: `${site.workstation_policy.id}${label}`,
            });
          }

          // Add Site to Client children array
          client_temp.children.push(site_temp);
        }

        // Add Client and it's Sites to result array
        result.push(client_temp);
      }

      this.clientSiteTree = result;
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
  },
  mounted() {
    this.getPolicyTree();
  },
};
</script>

<style lang="sass" scoped>
// La navegación de secciones, encima del árbol: ocupa el ancho de la columna y la
// separa del árbol con una línea abajo, no a la derecha.
.obs-polov .obs-polov__nav
  width: auto
  flex: none
  overflow-y: visible
  border-right: none
  border-bottom: 1px solid var(--obs-border)
</style>
