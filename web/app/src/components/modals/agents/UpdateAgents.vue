<template>
  <q-card>
    <q-bar>
      {{ $t("updateAgents.title") }}
      <q-space />
      <q-btn dense flat icon="close" v-close-popup>
        <q-tooltip>{{ $t("updateAgents.close") }}</q-tooltip>
      </q-btn>
    </q-bar>

    <q-separator />

    <!-- 050 (ola 6, G02 y V2-S05): aviso informativo con el color de estado info
         (borde e ícono); el texto queda neutro para mantener AA. -->
    <q-banner class="obs-notice obs-notice--info q-ma-md">
      <template v-slot:avatar>
        <q-icon name="info" />
      </template>
      {{ $t("updateAgents.autoUpdateInfo") }}
    </q-banner>

    <q-card-section>
      {{ $t("updateAgents.selectVersion") }}
      <q-select
        class="obs-mono-values"
        square
        disable
        dense
        options-dense
        outlined
        v-model="version"
        :options="versions"
      />
    </q-card-section>

    <q-card-section v-show="version !== null">
      {{ $t("updateAgents.selectAgent") }}
      <br />
      <q-separator />

      <q-input
        v-model="search"
        dense
        outlined
        clearable
        debounce="100"
        :placeholder="$t('updateAgents.search')"
        class="q-my-sm"
      >
        <template v-slot:prepend>
          <q-icon name="search" />
        </template>
      </q-input>

      <q-checkbox
        v-model="selectAll"
        :label="$t('updateAgents.selectAll')"
        @update:model-value="selectAllAction"
      />

      <q-btn
        v-show="group.length !== 0"
        :label="$t('updateAgents.update')"
        color="primary"
        @click="update"
        class="q-ml-xl"
      />

      <q-separator />

      <!-- 🟡 050 V2-G06 (lote AB sobre 9c50c59, F9): «hostname (cliente > sitio)»
           sin espacios desbordaba la lista; parte dentro de su scroll. -->
      <q-option-group
        v-model="group"
        :options="agentOptions"
        color="primary"
        type="checkbox"
        style="max-height: 60vh; max-width: 40vw; overflow-wrap: anywhere"
        class="scroll"
      />
    </q-card-section>
  </q-card>
</template>

<script>
import mixins from "@/mixins/mixins";

export default {
  name: "UpdateAgents",
  emits: ["close"],
  mixins: [mixins],

  data() {
    return {
      versions: [],
      version: null,
      agents: [],
      group: [],
      selectAll: false,
      search: "",
    };
  },

  methods: {
    selectAllAction() {
      this.selectAll ? (this.group = this.filteredAgentIds) : (this.group = []);
    },

    getVersions() {
      this.$q.loading.show();
      this.$axios
        .get("/agents/versions/")
        .then((r) => {
          this.versions = r.data.versions;
          this.version = r.data.versions[0];
          this.agents = r.data.agents;
          this.$q.loading.hide();
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },

    update() {
      const data = { agent_ids: this.group };
      this.$axios.post("/agents/update/", data).then(() => {
        this.$emit("close");
        this.notifySuccess(this.$t("updateAgents.updateStarted"));
      });
    },
  },

  computed: {
    agentIds() {
      return this.agents.map((k) => k.agent_id);
    },

    filteredAgents() {
      const term = this.search?.toLowerCase().trim();

      if (!term) {
        return this.agents;
      }

      return this.agents.filter((agent) => {
        const searchableText = [
          agent.hostname,
          agent.client,
          agent.site,
          agent.agent_id,
        ]
          .join(" ")
          .toLowerCase();

        return searchableText.includes(term);
      });
    },

    filteredAgentIds() {
      return this.filteredAgents.map((agent) => agent.agent_id);
    },

    agentOptions() {
      return this.filteredAgents
        .map((agent) => ({
          label: `${agent.hostname} (${agent.client} > ${agent.site})`,
          value: agent.agent_id,
        }))
        .sort((a, b) => a.label.localeCompare(b.label));
    },
  },

  mounted() {
    this.getVersions();
  },
};
</script>
