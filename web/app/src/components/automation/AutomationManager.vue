<template>
  <!-- 050 (T028): con `embedded` es la página /automation/:policy?/:section?
       (columna de políticas + navegación Chequeos/Tareas, sin pestañas). -->
  <component
    :is="embedded ? 'div' : QDialog"
    ref="dialog"
    :class="{ 'obs-mgr': embedded }"
    @hide="onHide"
  >
    <template v-if="embedded">
      <aside class="obs-mgr__policies">
        <div class="row items-center no-wrap obs-mgr__pol-head">
          <div class="col obs-mgr__pol-title">
            {{ $t("automationManager.policiesGroup") }}
          </div>
          <q-btn
            unelevated
            no-caps
            color="primary"
            class="obs-page__btn"
            :label="$t('automationManager.newShort')"
            @click="showAddPolicyForm"
          />
        </div>
        <q-btn
          outline
          no-caps
          class="obs-page__btn full-width q-mb-sm"
          :label="$t('automationManager.policyOverviewLong')"
          @click="showPolicyOverview"
        />
        <q-separator class="q-mb-sm" />
        <q-list dense>
          <q-item
            v-for="pol in sortedPolicies"
            :key="pol.id"
            clickable
            :active="selectedPolicy && selectedPolicy.id === pol.id"
            active-class="obs-mgr__pol--active"
            class="obs-mgr__pol"
            @click="selectPolicy(pol)"
            @dblclick="showEditPolicyForm(pol)"
          >
            <q-item-section>
              <q-item-label class="obs-mgr__pol-name obs-pliega" :title="pol.name">{{
                pol.name
              }}</q-item-label>
              <q-item-label caption :title="pol.desc">{{
                policyMeta(pol)
              }}</q-item-label>
            </q-item-section>
            <q-item-section side top>
              <!-- 🔴 050 V2-G05 (lote AP sobre 7cd15f3, decisión del usuario 2026-12-18):
                   activa o inactiva es configuración; la insignia va neutra y el texto dice el valor. -->
              <q-badge
                color="grey"
                class="obs-chip-neutral"
                >{{
                  pol.active
                    ? $t("automationManager.stateActive")
                    : $t("automationManager.stateInactive")
                }}</q-badge
              >
            </q-item-section>
          </q-item>
          <q-item v-if="!policies.length">
            <q-item-section class="obs-text-muted">{{
              $t("automationManager.noPolicies")
            }}</q-item-section>
          </q-item>
        </q-list>
      </aside>
      <ObsSectionNav
        v-if="selectedPolicy"
        :groups="sectionGroups"
        :section="subtab"
        :aria-label="$t('automationManager.policyGroup')"
        @select="selectSection"
      />
      <div class="obs-page obs-mgr__main">
        <template v-if="selectedPolicy">
          <ObsPageHead
            :title="selectedPolicy.name"
            :crumbs="[
              $t('automationManager.pageCrumb'),
              $t('automationManager.policiesCrumb'),
            ]"
          >
            <q-btn
              outline
              no-caps
              class="obs-page__btn"
              icon="refresh"
              :aria-label="$t('automationManager.refresh')"
              @click="refresh"
            />
          </ObsPageHead>
          <div class="row items-center q-gutter-sm obs-mgr__pol-meta">
            <!-- 🔴 050 V2-G05 (lote AP sobre 7cd15f3, decisión del usuario 2026-12-18):
                 activa o inactiva es configuración; la insignia va neutra y el texto dice el valor. -->
            <q-badge
              color="grey"
              class="obs-chip-neutral"
              >{{
                selectedPolicy.active
                  ? $t("automationManager.stateActive")
                  : $t("automationManager.stateInactive")
              }}</q-badge
            >
            <q-badge v-if="selectedPolicy.enforced" color="grey" class="obs-chip-neutral">{{
              $t("automationManager.stateEnforced")
            }}</q-badge>
            <q-badge
              v-if="selectedPolicy.default_server_policy"
              color="grey"
              class="obs-chip-neutral"
              >{{ $t("automationManager.defaultServer") }}</q-badge
            >
            <q-badge
              v-if="selectedPolicy.default_workstation_policy"
              color="grey"
              class="obs-chip-neutral"
              >{{ $t("automationManager.defaultWorkstation") }}</q-badge
            >
            <span class="obs-text-muted obs-pliega">{{ selectedPolicy.desc }}</span>
          </div>
          <div class="obs-page__filters">
            <q-btn
              outline
              no-caps
              class="obs-page__btn"
              @click="showRelations(selectedPolicy)"
              >{{ $t("automationManager.relationsBtn") }}{{ sep }}<span class="mono">{{
                selectedPolicy.agents_count
              }}</span></q-btn
            >
            <q-btn
              outline
              no-caps
              class="obs-page__btn"
              @click="showPolicyExclusions(selectedPolicy)"
              >{{ $t("automationManager.exclusionsBtn") }}{{ sep }}<span class="mono">{{
                exclusionsCount(selectedPolicy)
              }}</span></q-btn
            >
            <q-btn
              outline
              no-caps
              class="obs-page__btn"
              :label="patchPolicyText(selectedPolicy)"
              @click="showPatchPolicyForm(selectedPolicy)"
            />
            <q-btn
              outline
              no-caps
              class="obs-page__btn"
              :label="alertTemplateText(selectedPolicy)"
              @click="showAlertTemplateAdd(selectedPolicy)"
            />
            <q-btn
              outline
              no-caps
              class="obs-page__btn"
              icon="more_horiz"
              :aria-label="$t('automationManager.moreActions')"
            >
              <q-menu>
                <q-list dense style="min-width: 220px">
                  <q-item
                    v-for="a in policyActions(selectedPolicy)"
                    :key="a.key"
                    clickable
                    v-close-popup
                    @click="a.run"
                  >
                    <q-item-section side><q-icon :name="a.icon" /></q-item-section>
                    <q-item-section>{{ a.label }}</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
            </q-btn>
          </div>
          <div class="row items-center no-wrap obs-mgr__section-head">
            <h2 class="col obs-mgr__section-title">
              {{
                subtab === "tasks"
                  ? $t("automationManager.tabTasks")
                  : $t("automationManager.tabChecks")
              }}
            </h2>
            <q-btn
              outline
              no-caps
              class="obs-page__btn"
              icon="refresh"
              :aria-label="$t('automationManager.refresh')"
              @click="refreshSection"
            />
            <q-btn-dropdown
              v-if="subtab === 'checks'"
              unelevated
              no-caps
              color="primary"
              class="obs-page__btn"
              :label="$t('automationManager.addCheck')"
            >
              <q-list dense style="min-width: 200px">
                <q-item
                  v-for="ct in checkTypes"
                  :key="ct.type"
                  clickable
                  v-close-popup
                  @click="$refs.section.showCheckModal(ct.type)"
                >
                  <q-item-section side><q-icon size="xs" :name="ct.icon" /></q-item-section>
                  <q-item-section>{{ $t(ct.label) }}</q-item-section>
                </q-item>
              </q-list>
            </q-btn-dropdown>
            <q-btn
              v-else
              unelevated
              no-caps
              color="primary"
              class="obs-page__btn"
              :label="$t('automationManager.addTask')"
              @click="$refs.section.showAddTask()"
            />
          </div>
          <!-- 050 (V2-G15): `obs-mgr__seccion` le da a la tabla el alto que queda
               en la columna, para que virtualice (app.sass). -->
          <PolicyChecksTab
            v-if="subtab === 'checks'"
            ref="section"
            class="obs-mgr__seccion"
            embedded
            :key="`c${selectedPolicy.id}`"
            :selectedPolicy="selectedPolicy.id"
          />
          <PolicyAutomatedTasksTab
            v-else
            ref="section"
            class="obs-mgr__seccion"
            embedded
            :key="`t${selectedPolicy.id}`"
            :selectedPolicy="selectedPolicy.id"
          />
        </template>
        <div v-else class="obs-text-muted q-pa-md">
          {{ $t("automationManager.pickPolicy") }}
        </div>
      </div>
    </template>
    <div v-else class="q-dialog-plugin" style="width: 90vw; max-width: 90vw">
      <q-card>
        <q-bar>
          <q-btn
            ref="refresh"
            @click="refresh"
            class="q-mr-sm"
            dense
            flat
            push
            icon="refresh"
          />{{ $t("automationManager.title") }}
          <q-space />
          <q-btn dense flat icon="close" v-close-popup>
            <q-tooltip>{{
              $t("automationManager.close")
            }}</q-tooltip>
          </q-btn>
        </q-bar>
        <q-card-section>
          <div class="q-gutter-sm">
            <q-btn
              :label="$t('automationManager.new')"
              dense
              flat
              push
              unelevated
              no-caps
              icon="add"
              @click="showAddPolicyForm"
            />
            <q-btn
              :label="$t('automationManager.policyOverview')"
              dense
              flat
              push
              unelevated
              no-caps
              icon="remove_red_eye"
              @click="showPolicyOverview"
            />
          </div>
          <!-- 050 (V2-G15): la caja conserva sus 35vh y desplaza la tabla virtual,
               no la caja (app.sass, obs-caja-tabla). -->
          <div class="obs-caja-tabla" style="min-height: 35vh; max-height: 35vh">
            <!-- 🪤 050 (V2-G15): PATRON DE REJILLA. Con una parada de tabulador por fila,
                 el tabulador aterriza en las filas SOBRE-RENDERIZADAS que el
                 desplazamiento virtual deja fuera del contenedor, donde el anillo no se
                 dibuja a proposito porque el control esta entero fuera de pantalla
                 (medido: 13 paradas en y=785..1031 y en y=-321..-239 sobre un viewport de
                 757, en los dos temas). La tabla pasa a ser UNA parada y las flechas
                 mueven la fila, con `scrollTo` POR INDICE. Los dos oyentes de la raiz son
                 el seguro: cuando el reciclaje destruye el nodo enfocado, Chrome SUBE el
                 foco al scroller (`tabindex=-1`) y desde ahi la rejilla quedaria
                 muerta. -->
            <div class="obs-caja-tabla__rejilla" @focusin="alEntrarFoco" @keydown="alTeclaRejilla">
            <q-table
        ref="tablaRejilla"
        @virtual-scroll="alDesplazarVirtual"
        :virtual-scroll-item-size="33"
        :virtual-scroll-sticky-size-start="28"
              :table-class="{
                'table-bgcolor': !$q.dark.isActive,
                'table-bgcolor-dark': $q.dark.isActive,
              }"
              class="tabs-tbl-sticky"
              :rows="policies"
              :columns="columns"
              v-model:pagination="pagination"
              :rows-per-page-options="[0]"
              dense
              row-key="id"
              binary-state-sort
              hide-pagination
              virtual-scroll
              :no-data-label="$t('automationManager.noPolicies')"
            >
              <!-- header slots -->
              <template v-slot:header-cell-active="props">
                <q-th :props="props" auto-width>
                  <q-icon name="power_settings_new" size="1.5em">
                    <q-tooltip>{{
                      $t("automationManager.enablePolicyTip")
                    }}</q-tooltip>
                  </q-icon>
                </q-th>
              </template>

              <template v-slot:header-cell-enforced="props">
                <q-th :props="props" auto-width>
                  <q-icon name="security" size="1.5em">
                    <q-tooltip>{{
                      $t("automationManager.enforcePolicyTip")
                    }}</q-tooltip>
                  </q-icon>
                </q-th>
              </template>

              <!-- body slots -->
              <template v-slot:body="props">
                <q-tr
                  :props="props"
                  class="cursor-pointer"
                  :class="rowSelectedClass(props.row.id, selectedPolicy)"
                  @click="selectedPolicy = props.row"
                  @contextmenu="selectedPolicy = props.row"
                  @dblclick="showEditPolicyForm(props.row)"
                >
                  <!-- context menu -->
                  <q-menu context-menu>
                    <q-list dense style="min-width: 200px">
                      <q-item
                        clickable
                        v-close-popup
                        @click="showEditPolicyForm(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="edit" />
                        </q-item-section>
                        <q-item-section>{{
                          $t("automationManager.edit")
                        }}</q-item-section>
                      </q-item>

                      <q-item
                        clickable
                        v-close-popup
                        @click="showCopyPolicyForm(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="content_copy" />
                        </q-item-section>
                        <q-item-section>{{
                          $t("automationManager.copy")
                        }}</q-item-section>
                      </q-item>

                      <q-item
                        clickable
                        v-close-popup
                        @click="deletePolicy(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="delete" />
                        </q-item-section>
                        <q-item-section>{{
                          $t("automationManager.delete")
                        }}</q-item-section>
                      </q-item>

                      <q-separator></q-separator>

                      <q-item
                        clickable
                        v-close-popup
                        @click="showRelations(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="account_tree" />
                        </q-item-section>
                        <q-item-section>{{
                          $t("automationManager.showRelations")
                        }}</q-item-section>
                      </q-item>

                      <q-item
                        clickable
                        v-close-popup
                        @click="showPolicyExclusions(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="rule" />
                        </q-item-section>
                        <q-item-section>{{
                          $t("automationManager.policyExclusions")
                        }}</q-item-section>
                      </q-item>

                      <q-item
                        clickable
                        v-close-popup
                        @click="showPatchPolicyForm(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="system_update" />
                        </q-item-section>
                        <q-item-section>{{
                          patchPolicyText(props.row)
                        }}</q-item-section>
                      </q-item>

                      <q-item
                        clickable
                        v-close-popup
                        @click="showAlertTemplateAdd(props.row)"
                      >
                        <q-item-section side>
                          <q-icon name="warning" />
                        </q-item-section>
                        <q-item-section>{{
                          alertTemplateText(props.row)
                        }}</q-item-section>
                      </q-item>

                      <q-separator></q-separator>

                      <q-item clickable v-close-popup>
                        <q-item-section>{{
                          $t("automationManager.close")
                        }}</q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                  <!-- enabled checkbox -->
                  <q-td>
                    <q-checkbox
                      tabindex="-1"
                      dense
                      @update:model-value="toggleCheckbox(props.row, 'Active')"
                      v-model="props.row.active"
                    />
                  </q-td>
                  <!-- enforced checkbox -->
                  <q-td>
                    <q-checkbox
                      tabindex="-1"
                      dense
                      @update:model-value="
                        toggleCheckbox(props.row, 'Enforced')
                      "
                      v-model="props.row.enforced"
                    />
                  </q-td>
                  <!-- Host enfocable de la fila: la ÚNICA parada de tabulador de
                       la tabla. Las flechas izquierda/derecha llegan a las
                       casillas de la fila. -->
                  <q-td>
                    <span
                      class="obs-rej__host"
                      :data-fila="props.rowIndex"
                      :tabindex="props.rowIndex === filaFoco ? 0 : -1"
                      @focus="filaFoco = props.rowIndex"
                      >{{ props.row.name }}</span
                    >
                    <q-chip
                      v-if="props.row.default_server_policy"
                      color="grey"
                      class="obs-chip-neutral"
                      size="sm"
                      >{{ $t("automationManager.defaultServer") }}</q-chip
                    >
                    <q-chip
                      v-if="props.row.default_workstation_policy"
                      color="grey"
                      class="obs-chip-neutral"
                      size="sm"
                      >{{ $t("automationManager.defaultWorkstation") }}</q-chip
                    >
                  </q-td>
                  <q-td>{{ props.row.desc }}</q-td>
                  <q-td>
                    <span
                      style="cursor: pointer; text-decoration: underline"
                      class="text-primary"
                      role="button"
                      tabindex="-1"
                      @click="showRelations(props.row)"
                      @keydown.enter.prevent="showRelations(props.row)"
                      @keydown.space.prevent="showRelations(props.row)"
                      >{{
                        $t("automationManager.showRelationsCount", {
                          count: props.row.agents_count,
                        })
                      }}</span
                    >
                  </q-td>
                  <q-td>
                    <span
                      style="cursor: pointer; text-decoration: underline"
                      class="text-primary"
                      role="button"
                      tabindex="-1"
                      @click="showPolicyExclusions(props.row)"
                      @keydown.enter.prevent="showPolicyExclusions(props.row)"
                      @keydown.space.prevent="showPolicyExclusions(props.row)"
                      >{{
                        $t("automationManager.showPolicyExclusionsCount", {
                          count:
                            props.row.excluded_agents.length +
                            props.row.excluded_clients.length +
                            props.row.excluded_sites.length,
                        })
                      }}</span
                    >
                  </q-td>
                  <q-td>
                    <span
                      style="cursor: pointer; text-decoration: underline"
                      class="text-primary"
                      role="button"
                      tabindex="-1"
                      @click="showPatchPolicyForm(props.row)"
                      @keydown.enter.prevent="showPatchPolicyForm(props.row)"
                      @keydown.space.prevent="showPatchPolicyForm(props.row)"
                      >{{ patchPolicyText(props.row) }}</span
                    >
                  </q-td>
                  <q-td>
                    <span
                      style="cursor: pointer; text-decoration: underline"
                      class="text-primary"
                      role="button"
                      tabindex="-1"
                      @click="showAlertTemplateAdd(props.row)"
                      @keydown.enter.prevent="showAlertTemplateAdd(props.row)"
                      @keydown.space.prevent="showAlertTemplateAdd(props.row)"
                      >{{ alertTemplateText(props.row) }}</span
                    >
                  </q-td>
                  <q-td>
                    <q-icon
                      name="content_copy"
                      size="1.5em"
                      class="cursor-pointer"
                      :aria-label="$t('automationManager.copyTooltip')"
                      role="button"
                      tabindex="-1"
                      @click="showCopyPolicyForm(props.row)"
                      @keydown.enter.prevent="showCopyPolicyForm(props.row)"
                      @keydown.space.prevent="showCopyPolicyForm(props.row)"
                    >
                      <q-tooltip>{{
                        $t("automationManager.copyTooltip")
                      }}</q-tooltip>
                    </q-icon>
                  </q-td>
                </q-tr>
              </template>
            </q-table>
            </div>
          </div>
        </q-card-section>

        <q-card-section>
          <q-tabs
            v-model="subtab"
            dense
            inline-label
            class="text-grey"
            active-color="primary"
            indicator-color="primary"
            align="left"
            narrow-indicator
            no-caps
          >
            <q-tab
              name="checks"
              icon="fas fa-check-double"
              :label="$t('automationManager.tabChecks')"
            />
            <q-tab
              name="tasks"
              icon="fas fa-tasks"
              :label="$t('automationManager.tabTasks')"
            />
          </q-tabs>
          <q-separator />
          <q-tab-panels v-model="subtab" :animated="false">
            <q-tab-panel name="checks">
              <div class="scroll" style="min-height: 25vh; max-height: 25vh">
                <PolicyChecksTab
                  v-if="!!selectedPolicy"
                  :selectedPolicy="selectedPolicy.id"
                />
              </div>
            </q-tab-panel>
            <q-tab-panel name="tasks">
              <div class="scroll" style="min-height: 25vh; max-height: 25vh">
                <PolicyAutomatedTasksTab
                  v-if="!!selectedPolicy"
                  :selectedPolicy="selectedPolicy.id"
                />
              </div>
            </q-tab-panel>
          </q-tab-panels>
        </q-card-section>
      </q-card>
    </div>
  </component>
</template>

<script>
import { QDialog } from "quasar";
import mixins from "@/mixins/mixins";
import ObsSectionNav from "@/components/shell/ObsSectionNav.vue";
import ObsPageHead from "@/components/ui/ObsPageHead.vue";
import DialogWrapper from "@/components/ui/DialogWrapper.vue";
import PolicyForm from "@/components/automation/modals/PolicyForm.vue";
import PolicyOverview from "@/components/automation/PolicyOverview.vue";
import RelationsView from "@/components/automation/modals/RelationsView.vue";
import PatchPolicyForm from "@/components/modals/agents/PatchPolicyForm.vue";
import AlertTemplateAdd from "@/components/modals/alerts/AlertTemplateAdd.vue";
import PolicyExclusions from "@/components/automation/modals/PolicyExclusions.vue";
import PolicyChecksTab from "@/components/automation/PolicyChecksTab.vue";
import PolicyAutomatedTasksTab from "@/components/automation/PolicyAutomatedTasksTab.vue";

import { mixinRejillaTabla } from "@/composables/rejillaTabla";

// Lecturas de conteo de la columna de políticas que pueden ir a la vez (ver
// loadPolicyCounts). Deja libres conexiones del navegador para la tabla.
const CONTEOS_EN_PARALELO = 4;

export default {
  name: "AutomationManager",
  emits: ["hide", "ok", "cancel"],
  components: {
    PolicyChecksTab,
    PolicyAutomatedTasksTab,
    ObsSectionNav,
    ObsPageHead,
  },
  // 🪤 UNA sola clave `mixins`: una segunda PISA a la primera
  // y el mixin queda declarado y muerto, sin que el build ni el lint avisen.
  mixins: [mixins, mixinRejillaTabla],
  props: {
    // 050 (T028): página /automation/:policy?/:section? en vez de diálogo.
    embedded: { type: Boolean, default: false },
  },
  data() {
    return {
      QDialog,
      sep: " · ",
      sectionCounts: { checks: null, tasks: null },
      // Conteos por política para la columna (chequeos, tareas).
      policyCounts: {},
      checkTypes: [
        { type: "diskspace", icon: "far fa-hdd", label: "policyChecksTab.diskSpaceCheck" },
        { type: "ping", icon: "fas fa-network-wired", label: "policyChecksTab.pingCheck" },
        { type: "cpuload", icon: "fas fa-microchip", label: "policyChecksTab.cpuLoadCheck" },
        { type: "memory", icon: "fas fa-memory", label: "policyChecksTab.memoryCheck" },
        { type: "winsvc", icon: "fas fa-cogs", label: "policyChecksTab.windowsServiceCheck" },
        { type: "script", icon: "fas fa-terminal", label: "policyChecksTab.scriptCheck" },
        { type: "eventlog", icon: "fas fa-clipboard-list", label: "policyChecksTab.eventLogCheck" },
      ],
      countsFor: null,
      subtab: "checks",
      policies: [],
      selectedPolicy: null,
      pagination: {
        rowsPerPage: 0,
        sortBy: "name",
        descending: true,
      },
    };
  },
  computed: {
    rejillaFilas() {
      return this.policies;
    },
    rejillaRef() {
      return "tablaRejilla";
    },
    sortedPolicies() {
      return [...this.policies].sort((a, b) => a.name.localeCompare(b.name));
    },
    sectionGroups() {
      return [
        {
          key: "policy",
          label: this.$t("automationManager.policyGroup"),
          items: [
            { key: "checks", label: this.$t("automationManager.tabChecks"), count: this.sectionCounts.checks },
            { key: "tasks", label: this.$t("automationManager.tabTasks"), count: this.sectionCounts.tasks },
          ],
        },
      ];
    },
    columns() {
      return [
        {
          name: "active",
          label: this.$t("automationManager.colActive"),
          field: "active",
          align: "left",
        },
        {
          name: "enforced",
          label: this.$t("automationManager.colEnforced"),
          field: "enforced",
          align: "left",
        },
        {
          name: "name",
          label: this.$t("automationManager.colName"),
          field: "name",
          align: "left",
          sortable: true,
        },
        {
          name: "desc",
          label: this.$t("automationManager.colDescription"),
          field: "desc",
          align: "left",
        },
        {
          name: "relations",
          label: this.$t("automationManager.colRelations"),
          field: "relations",
          align: "left",
        },
        {
          name: "exclusions",
          label: this.$t("automationManager.colExclusions"),
          align: "left",
        },
        {
          name: "winupdatepolicy",
          label: this.$t("automationManager.colPatchPolicy"),
          field: "winupdatepolicy",
          align: "left",
        },
        {
          name: "alert_template",
          label: this.$t("automationManager.colAlertTemplate"),
          field: "alert_template",
          align: "left",
        },
        {
          name: "actions",
          label: this.$t("automationManager.colActions"),
          field: "actions",
          align: "left",
        },
      ];
    },
  },
  methods: {
    // 050 (T028): la política y la sección viven en la URL de la página.
    syncFromRoute() {
      if (!this.embedded) return;
      const id = Number(this.$route.params.policy);
      const sec = this.$route.params.section;
      this.subtab = sec === "tasks" ? "tasks" : "checks";
      this.selectedPolicy =
        this.policies.find((p) => p.id === id) || this.sortedPolicies[0] || null;
      // Desde el riel se llega a /automation: se completa la URL con la
      // política y la sección para que el enlace sea directo.
      if (this.selectedPolicy && (!id || !sec)) {
        this.goTo(this.selectedPolicy, this.subtab);
      }
      this.loadSectionCounts();
    },
    // Conteos de la navegación Chequeos/Tareas: las mismas lecturas de las
    // tablas de la política.
    loadSectionCounts() {
      const pol = this.selectedPolicy;
      if (!pol) return;
      if (this.countsFor === pol.id) return;
      this.countsFor = pol.id;
      this.sectionCounts = { checks: null, tasks: null };
      ["checks", "tasks"].forEach((k) =>
        this.$axios
          .get(`/automation/policies/${pol.id}/${k}/`)
          .then((r) => {
            if (this.countsFor === pol.id) this.sectionCounts[k] = r.data.length;
          })
          .catch(() => {}),
      );
    },
    goTo(policy, section) {
      this.$router.replace({
        name: "Automation",
        params: { policy: policy ? policy.id : undefined, section },
      });
    },
    selectPolicy(policy) {
      this.goTo(policy, this.subtab);
    },
    selectSection(section) {
      this.goTo(this.selectedPolicy, section);
    },
    refreshSection() {
      const r = this.$refs.section;
      if (!r) return;
      if (this.subtab === "tasks") r.getTasks();
      else r.getChecks();
      this.countsFor = null;
      this.policyCounts = {};
      this.loadSectionCounts();
      this.loadPolicyCounts();
    },
    // «N chequeos · N tareas · N equipos» bajo cada política, como la maqueta.
    //
    // 🪤 050 (V2-G15, sonda d4 B): son 2 lecturas por política y salían TODAS a
    // la vez. Con 200 políticas, las 400 lecturas quedaban en cola DELANTE de la
    // de la tabla de la sección (medido: en la sonda d4 B sobre staging la GET
    // de la tabla del diálogo fue la n.º 782 de 823 y tardó ~12 s; con la API
    // simulada, la de la sección era la 403 de 404). Ahora van de a
    // CONTEOS_EN_PARALELO y la de la sección sale séptima.
    loadPolicyCounts() {
      const conteos = this.policyCounts;
      const pendientes = [];
      this.policies.forEach((pol) => {
        if (conteos[pol.id]) return;
        conteos[pol.id] = { checks: null, tasks: null };
        pendientes.push([pol.id, "checks"], [pol.id, "tasks"]);
      });
      const leer = ([id, k]) =>
        this.$axios
          .get(`/automation/policies/${id}/${k}/`)
          .then((r) => {
            conteos[id][k] = r.data.length;
          })
          // 🪤 Esto era `.catch(() => {})`: con la peticion fallada el conteo
          // quedaba en `null` PARA SIEMPRE y el hueco se veia igual que
          // mientras carga. Ahora el fallo tiene su propio valor y se lee.
          .catch(() => {
            conteos[id][k] = "error";
          });
      // Un «refresh» reemplaza `policyCounts`: los trabajadores de la tanda
      // anterior lo notan y se detienen en vez de seguir pidiendo.
      const trabajador = async () => {
        while (pendientes.length && conteos === this.policyCounts) {
          await leer(pendientes.shift());
        }
      };
      for (let i = 0; i < CONTEOS_EN_PARALELO; i++) trabajador();
    },
    policyMeta(pol) {
      const c = this.policyCounts[pol.id] || {};
      // 🔴 050 (G08, 15.ª corrida): el hueco se rellenaba con «…», y un «…» es
      // indistinguible de la marca de un texto recortado —la clase que el
      // criterio persigue— además de no decir SI es que carga o que falló.
      // 🪤 Y el primer arreglo metía la palabra en la ranura del número
      // («sin dato chequeos · sin dato tareas»), que medido en pantalla se
      // leía mal. Cuando falta algún conteo, la frase CAMBIA entera.
      const falta = (v) => v === null || v === undefined || v === "error";
      if (falta(c.checks) || falta(c.tasks)) {
        const clave =
          c.checks === "error" || c.tasks === "error"
            ? "automationManager.policyMetaError"
            : "automationManager.policyMetaLoading";
        return this.$t(clave, { agents: pol.agents_count });
      }
      return this.$t("automationManager.policyMeta", {
        checks: c.checks,
        tasks: c.tasks,
        agents: pol.agents_count,
      });
    },
    exclusionsCount(policy) {
      return (
        policy.excluded_agents.length +
        policy.excluded_clients.length +
        policy.excluded_sites.length
      );
    },
    // Las acciones del menú contextual de la v1 que no están a la vista.
    policyActions(policy) {
      return [
        { key: "edit", icon: "edit", label: this.$t("automationManager.edit"), run: () => this.showEditPolicyForm(policy) },
        { key: "copy", icon: "content_copy", label: this.$t("automationManager.copy"), run: () => this.showCopyPolicyForm(policy) },
        {
          key: "active",
          icon: "power_settings_new",
          label: policy.active ? this.$t("automationManager.disablePolicy") : this.$t("automationManager.enablePolicy"),
          run: () => this.toggleCheckbox(policy, "Active"),
        },
        {
          key: "enforced",
          icon: "security",
          label: policy.enforced ? this.$t("automationManager.unenforcePolicy") : this.$t("automationManager.enforcePolicy"),
          run: () => this.toggleCheckbox(policy, "Enforced"),
        },
        { key: "delete", icon: "delete", label: this.$t("automationManager.delete"), run: () => this.deletePolicy(policy) },
      ];
    },
    getPolicies() {
      this.$q.loading.show();
      this.$axios
        .get("/automation/policies/")
        .then((r) => {
          this.policies = r.data;
          this.syncFromRoute();
          if (this.embedded) this.loadPolicyCounts();
          this.$q.loading.hide();
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    clearRow() {
      if (!this.embedded) this.selectedPolicy = null;
    },
    refresh() {
      this.countsFor = null;
      this.policyCounts = {};
      this.getPolicies();
      this.clearRow();
    },
    deletePolicy(policy) {
      this.$q
        .dialog({
          // 050 (V2-S05, tanda wf_09998b8f-910): confirmación destructiva ⇒ «!» neutro.
          class: "obs-dialog-danger",
          title: this.$t("automationManager.deletePolicyTitle"),
          cancel: true,
          ok: { label: this.$t("automationManager.delete"), color: "primary" },
        })
        .onOk(() => {
          this.$q.loading.show();
          this.$axios
            .delete(`/automation/policies/${policy.id}/`)
            .then(() => {
              this.refresh();
              this.$q.loading.hide();
              this.notifySuccess(this.$t("automationManager.policyDeleted"));
              this.$store.dispatch("loadTree");
            })
            .catch(() => {
              this.$q.loading.hide();
            });
        });
    },
    showRelations(policy) {
      this.$q.dialog({
        component: RelationsView,
        componentProps: {
          policy: policy,
        },
      });
    },
    showPolicyOverview() {
      this.$q.dialog({
        component: PolicyOverview,
      });
    },
    showAddPolicyForm() {
      this.$q
        .dialog({
          component: PolicyForm,
        })
        .onOk(() => {
          this.refresh();
        });
    },
    showCopyPolicyForm(policy) {
      this.$q
        .dialog({
          component: PolicyForm,
          componentProps: {
            copyPolicy: policy,
          },
        })
        .onOk(() => {
          this.refresh();
        });
    },
    showEditPolicyForm(policy) {
      this.$q
        .dialog({
          component: PolicyForm,
          componentProps: {
            policy: policy,
          },
        })
        .onOk(() => {
          this.refresh();
        });
    },
    showAlertTemplateAdd(policy) {
      this.$q
        .dialog({
          component: AlertTemplateAdd,
          componentProps: {
            type: "policy",
            object: policy,
          },
        })
        .onOk(() => {
          this.refresh();
        });
    },
    showPatchPolicyForm(policy) {
      this.$q
        .dialog({
          component: DialogWrapper,
          componentProps: {
            title:
              policy.winupdatepolicy.length > 0
                ? this.$t("automationManager.editPatchPolicy")
                : this.$t("automationManager.addPatchPolicy"),
            vuecomponent: PatchPolicyForm,
            componentProps: {
              policy: policy,
            },
          },
        })
        .onOk(() => {
          this.refresh();
        });
    },
    showPolicyExclusions(policy) {
      this.$q
        .dialog({
          component: PolicyExclusions,
          componentProps: {
            policy: policy,
          },
        })
        .onOk(() => {
          this.refresh();
        });
    },
    toggleCheckbox(policy, type) {
      this.$q.loading.show();
      let text = "";

      const data = {
        id: policy.id,
        name: policy.name,
        desc: policy.desc,
      };

      if (type === "Active") {
        text = !policy.active
          ? this.$t("automationManager.policyEnabled")
          : this.$t("automationManager.policyDisabled");
        data["active"] = !policy.active;
      } else if (type === "Enforced") {
        text = !policy.enforced
          ? this.$t("automationManager.policyEnforced")
          : this.$t("automationManager.policyEnforcementDisabled");
        data["enforced"] = !policy.enforced;
      }

      this.$axios
        .put(`/automation/policies/${data.id}/`, data)
        .then(() => {
          this.refresh();
          this.$q.loading.hide();
          this.notifySuccess(text);
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    patchPolicyText(policy) {
      return policy.winupdatepolicy.length > 0
        ? this.$t("automationManager.modifyPatchPolicy")
        : this.$t("automationManager.createPatchPolicy");
    },
    alertTemplateText(policy) {
      return policy.alert_template
        ? this.$t("automationManager.modifyAlertTemplate")
        : this.$t("automationManager.assignAlertTemplate");
    },
    rowSelectedClass(id, selectedPolicy) {
      if (selectedPolicy && selectedPolicy.id === id)
        return this.$q.dark.isActive ? "highlight-dark" : "highlight";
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
  watch: {
    "$route.params"() {
      this.syncFromRoute();
    },
  },
  mounted() {
    this.getPolicies();
  },
};
</script>
