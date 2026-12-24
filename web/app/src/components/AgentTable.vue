<template>
  <!-- 🪤 Los dos oyentes de la RAÍZ son el seguro del patrón de rejilla.
       Chrome, al destruir el nodo que tiene el foco, NO lo manda al <body>:
       lo sube al ancestro enfocable más cercano, y el scroller virtual de
       Quasar lleva `tabindex=-1`. Un salto de Inicio/Fin recicla la fila
       enfocada, así que el foco termina en `tbody.q-virtual-scroll__content`
       y desde ahí la rejilla queda MUERTA: los `keydown` viven en la fila,
       la flecha siguiente no hace nada y el anillo toma la forma del cuerpo
       de la tabla, 371px por encima del borde de la ventana (medido en los
       dos temas, pasos 4 y 7 de la sonda de teclas). Un `.focus()` diferido
       NO lo arregla —se desplegó y se midió: el foco seguía en el tbody—,
       así que se ataja donde aterriza. -->
  <div class="q-pa-none" @focusin="alEntrarFoco" @keydown="alTeclaRejilla">
    <!-- 🪤 050 (V2-G15): sin estos dos la aritmetica del desplazamiento
         virtual esta MAL y el navegador manda las filas enfocadas fuera de
         pantalla al tabular. Medido en el tablero servido: 171 filas de 46,5
         px dan 7.951 px de contenido y el scrollHeight del contenedor decia
         5.537 — un 30 % corto, porque sin `virtual-scroll-item-size` Quasar
         estima el alto y recien lo corrige al renderizar. Con la estimacion
         corta, el destino que calcula el navegador —y el `scrollTo` por
         índice de abajo— sale equivocado: la fila terminaba en y=801, 857,
         895, 942, 989 y 1036 con un viewport de 757 (medido, paradas 62..67).
         Y `virtual-scroll-sticky-size-start` son los 28 px del encabezado
         pegajoso: sin declararlos, una fila traída a la vista aterriza DEBAJO
         de él (medido: y=3 y y=-91). Los 46,5 px son el alto real de 38 de las
         41 filas renderizadas. Estos dos son los que hacen que el `scrollTo`
         por índice del patrón de rejilla caiga donde debe. -->
    <q-table
      ref="tablaAgentes"
      dense
      @virtual-scroll="alDesplazarVirtual"
      :table-class="{
        'table-bgcolor': !$q.dark.isActive,
        'table-bgcolor-dark': $q.dark.isActive,
      }"
      class="agents-tbl-sticky"
      :table-style="{ 'max-height': tableHeight }"
      :rows="agents"
      :filter="search"
      :filter-method="filterTable"
      :columns="columns"
      :visible-columns="visibleColumns"
      row-key="id"
      binary-state-sort
      virtual-scroll
      :virtual-scroll-item-size="46.5"
      :virtual-scroll-sticky-size-start="28"
      v-model:pagination="pagination"
      :rows-per-page-options="[0]"
      :no-data-label="$t('agentTable.noAgents')"
      :loading="agentTableLoading"
    >
      <!-- header slots -->
      <template v-slot:header-cell-smsalert="props">
        <q-th auto-width :props="props">
          <q-icon name="phone_android" size="1.5em">
            <q-tooltip>{{ sms_overdue_text }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <template v-slot:header-cell-emailalert="props">
        <q-th auto-width :props="props">
          <q-icon name="email" size="1.5em">
            <q-tooltip>{{ email_overdue_text }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <template v-slot:header-cell-dashboardalert="props">
        <q-th auto-width :props="props">
          <q-icon name="notifications" size="1.5em">
            <q-tooltip>{{ dashboard_overdue_text }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <template v-slot:header-cell-plat="props">
        <q-th auto-width :props="props"></q-th>
      </template>
      <template v-slot:header-cell-mon-type="props">
        <q-th auto-width :props="props"></q-th>
      </template>
      <template v-slot:header-cell-checks-status="props">
        <q-th :props="props">
          <q-icon name="fas fa-check-double" size="1.2em">
            <q-tooltip>{{ $t("agentTable.checksStatus") }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <template v-slot:header-cell-patchespending="props">
        <q-th auto-width :props="props">
          <q-icon name="verified_user" size="1.5em">
            <q-tooltip>{{ $t("agentTable.patchesPending") }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <template v-slot:header-cell-pendingactions="props">
        <q-th auto-width :props="props">
          <q-icon name="far fa-clock" size="1.5em">
            <q-tooltip>{{ $t("agentTable.pendingActions") }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <template v-slot:header-cell-agentstatus="props">
        <q-th auto-width :props="props">
          <q-icon name="fas fa-signal" size="1.2em">
            <q-tooltip>{{ $t("agentTable.agentStatus") }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <template v-slot:header-cell-needs_reboot="props">
        <q-th auto-width :props="props">
          <q-icon name="fas fa-power-off" size="1.2em">
            <q-tooltip>{{ $t("agentTable.reboot") }}</q-tooltip>
          </q-icon>
        </q-th>
      </template>
      <!-- body slots -->
      <template v-slot:body="props">
        <q-tr
          @contextmenu="agentRowSelected(props.row.agent_id, props.row.plat)"
          :props="props"
          :class="rowSelectedClass(props.row.agent_id)"
          :aria-current="props.row.agent_id === selectedRow ? 'true' : undefined"
          @click="openAgentWorkspace(props.row.agent_id, props.row.plat)"
          @dblclick="rowDoubleClicked(props.row.agent_id, props.row.plat)"
        >
          <q-menu context-menu>
            <AgentActionMenu :agent="props.row" />
          </q-menu>
          <q-td key="smsalert" :props="props">
            <q-checkbox
              tabindex="-1"
              v-dato-tip="`${$t('agentTable.overriddenByAlertTemplate')} ${props.row.alert_template.name}`"
              v-if="
                props.row.alert_template &&
                props.row.alert_template.always_text !== null
              "
              v-model="props.row.alert_template.always_text"
              disable
              dense
            >
              <q-tooltip>
                {{ $t("agentTable.overriddenByAlertTemplate") }}
                {{ props.row.alert_template.name }}
              </q-tooltip>
            </q-checkbox>

            <q-checkbox
              tabindex="-1"
              v-else
              dense
              @update:model-value="
                overdueAlert('text', props.row, props.row.overdue_text_alert)
              "
              v-model="props.row.overdue_text_alert"
            >
              <q-tooltip>{{ sms_overdue_text }}</q-tooltip>
            </q-checkbox>
          </q-td>
          <q-td key="emailalert" :props="props">
            <q-checkbox
              tabindex="-1"
              v-dato-tip="`${$t('agentTable.overriddenByAlertTemplate')} ${props.row.alert_template.name}`"
              v-if="
                props.row.alert_template &&
                props.row.alert_template.always_email !== null
              "
              v-model="props.row.alert_template.always_email"
              disable
              dense
            >
              <q-tooltip>
                {{ $t("agentTable.overriddenByAlertTemplate") }}
                {{ props.row.alert_template.name }}
              </q-tooltip>
            </q-checkbox>

            <q-checkbox
              tabindex="-1"
              v-else
              dense
              @update:model-value="
                overdueAlert('email', props.row, props.row.overdue_email_alert)
              "
              v-model="props.row.overdue_email_alert"
            >
              <q-tooltip>{{ email_overdue_text }}</q-tooltip>
            </q-checkbox>
          </q-td>
          <q-td key="dashboardalert" :props="props">
            <q-checkbox
              tabindex="-1"
              v-dato-tip="`${$t('agentTable.overriddenByAlertTemplate')} ${props.row.alert_template.name}`"
              v-if="
                props.row.alert_template &&
                props.row.alert_template.always_alert !== null
              "
              v-model="props.row.alert_template.always_alert"
              disable
              dense
            >
              <q-tooltip>
                {{ $t("agentTable.overriddenByAlertTemplate") }}
                {{ props.row.alert_template.name }}
              </q-tooltip>
            </q-checkbox>

            <q-checkbox
              tabindex="-1"
              v-else
              dense
              @update:model-value="
                overdueAlert(
                  'dashboard',
                  props.row,
                  props.row.overdue_dashboard_alert,
                )
              "
              v-model="props.row.overdue_dashboard_alert"
            >
              <q-tooltip>{{ dashboard_overdue_text }}</q-tooltip>
            </q-checkbox>
          </q-td>

          <q-td key="plat" :props="props">
            <q-icon
              v-if="props.row.plat === 'windows'"
              v-dato-tip="$t('agentTable.osWindows')"
              name="mdi-microsoft-windows"
              size="sm"
              class="obs-icon-neutral"
            >
              <q-tooltip>{{ $t("agentTable.osWindows") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else-if="props.row.plat === 'linux'"
              v-dato-tip="$t('agentTable.osLinux')"
              name="mdi-linux"
              size="sm"
              class="obs-icon-neutral"
            >
              <q-tooltip>{{ $t("agentTable.osLinux") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else-if="props.row.plat === 'darwin'"
              v-dato-tip="$t('agentTable.osMacos')"
              name="mdi-apple"
              size="sm"
              class="obs-icon-neutral"
            >
              <q-tooltip>{{ $t("agentTable.osMacos") }}</q-tooltip>
            </q-icon>
            <!--
              Agente de 32 bits sobre un Windows de 64 bits: instalación
              equivocada. Va junto al icono de plataforma porque es un problema de
              arquitectura, y en la TABLA y no sólo en el detalle porque el equipo
              se ve perfectamente sano — está en línea, reporta, y hasta dice que
              se está actualizando. Sin esta marca no hay forma de encontrarlo
              mirando la flota.
            -->
            <q-icon
              v-if="props.row.wrong_arch_install"
              v-dato-tip="$t('agentTable.wrongArchInstall')"
              name="warning"
              size="sm"
              color="negative"
              class="q-ml-xs"
            >
              <q-tooltip>{{ $t("agentTable.wrongArchInstall") }}</q-tooltip>
            </q-icon>
          </q-td>

          <q-td key="mon-type" :props="props">
            <q-icon
              v-if="props.row.monitoring_type === 'server'"
              v-dato-tip="$t('agentTable.typeServer')"
              name="dns"
              size="sm"
              class="obs-icon-neutral"
            >
              <q-tooltip>{{ $t("agentTable.typeServer") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else
              v-dato-tip="$t('agentTable.typeWorkstation')"
              name="computer"
              size="sm"
              class="obs-icon-neutral"
            >
              <q-tooltip>{{ $t("agentTable.typeWorkstation") }}</q-tooltip>
            </q-icon>
          </q-td>

          <q-td key="checks-status" :props="props">
            <q-icon
              v-if="props.row.maintenance_mode"
              v-dato-tip="maintenanceTip(props.row)"
              name="construction"
              size="1.2em"
              class="obs-icon-neutral"
            >
              <!--
                🔴 050 V2-G05 (lote AP sobre 7cd15f3, decisión del usuario
                2026-12-18): el modo mantenimiento es configuración; el ícono va
                neutro y el glifo dice el valor. El aviso lo carga el banner
                global de MainLayout. La feature 036 agregó al tooltip desde
                cuándo y quién.
              -->
              <q-tooltip>
                {{ $t("agentTable.maintenanceEnabled") }}<br />
                <!-- 🔴 050 V2-G01 (tanda wf_9eedcc25-00b): «Desde:» es una fila
                     clave-valor; la marca de tiempo va en Mono (clase 8), como
                     «Emitido:» de /verificar. «desconocido» queda en Archivo. -->
                <i18n-t keypath="agentTable.maintenanceSince" tag="span">
                  <template #since>
                    <span :class="{ mono: !!props.row.maintenance_mode_since }">{{
                      maintenanceSinceText(props.row)
                    }}</span>
                  </template>
                </i18n-t><br />
                {{
                  $t("agentTable.maintenanceBy", {
                    by:
                      props.row.maintenance_mode_by ||
                      $t("agentTable.maintenanceUnknown"),
                  })
                }}
              </q-tooltip>
            </q-icon>
            <q-icon
              v-else-if="props.row.checks.failing > 0"
              v-dato-tip="$t('agentTable.checksFailing')"
              name="fas fa-check-double"
              size="1.2em"
              :color="dash_negative_color"
            >
              <q-tooltip>{{ $t("agentTable.checksFailing") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else-if="props.row.checks.warning > 0"
              v-dato-tip="$t('agentTable.checksWarning')"
              name="fas fa-check-double"
              size="1.2em"
              :color="dash_warning_color"
            >
              <q-tooltip>{{ $t("agentTable.checksWarning") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else-if="props.row.checks.info > 0"
              v-dato-tip="$t('agentTable.checksInfo')"
              name="fas fa-check-double"
              size="1.2em"
              :color="dash_info_color"
            >
              <q-tooltip>{{ $t("agentTable.checksInfo") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else
              v-dato-tip="$t('agentTable.checksPassing')"
              name="fas fa-check-double"
              size="1.2em"
              :color="dash_positive_color"
            >
              <q-tooltip>{{ $t("agentTable.checksPassing") }}</q-tooltip>
            </q-icon>
          </q-td>

          <!-- 050: cliente y sitio en una celda (el sitio también existe como columna elegible) -->
          <q-td key="client_name" :props="props">
            <div class="obs-agtbl__main">{{ props.row.client_name }}</div>
            <div
              v-if="!visibleColumns.includes('site_name')"
              class="obs-agtbl__sub"
            >
              {{ props.row.site_name }}
            </div>
          </q-td>
          <q-td key="site_name" :props="props">{{ props.row.site_name }}</q-td>
          <!-- 050: equipo y descripción en una celda (la descripción también es columna elegible) -->
          <q-td key="hostname" :props="props">
            <!-- A11Y (hallazgo #1 de la auditoría): única ruta de teclado para
                 entrar a un equipo. El <q-tr> no puede ser el control: su rol
                 implícito es `row` y cambiarlo a `button` dejaría a los <q-td>
                 como `cell` sin fila contenedora. Así que el control vive en la
                 celda, con el molde ya correcto del repo
                 (clients/ClientsManager.vue:116) más Espacio. Al ser enfocable,
                 la tecla Menú/Shift+F10 emite `contextmenu`, que burbujea hasta
                 el <q-tr> y abre el AgentActionMenu de :96 sin ratón — el mismo
                 mecanismo por el que el QTree del tablero ya es operable.
                 No lleva @click: el clic burbujea al de la fila, así que el
                 clic y el doble clic (046 F4 / RN-03) quedan intactos. -->
            <!-- 🪤 050 (V2-G15 / V2-G14): PATRÓN DE REJILLA, no una parada de
                 tabulador por fila. Con `tabindex="0"` en las 171 filas pasaban
                 dos cosas, las dos medidas: (1) cruzar la tabla pedía 171 TAB;
                 (2) el TAB caía en las filas SOBRE-RENDERIZADAS que el
                 desplazamiento virtual deja bajo el pliegue del contenedor
                 —y=772..838 con la ventana en 757—, donde el anillo no se
                 dibuja A PROPÓSITO porque la capa se oculta cuando el control
                 está entero fuera de pantalla. Y traerlas a la vista NO era
                 arreglo: el nodo enfocado SE RECICLA, así que al desplazar el
                 contenedor el foco queda sobre OTRO equipo (medido:
                 BOG-SRV-PROXY ⇒ BUE-CAJA-01). Por eso ahora la tabla es UNA
                 parada de tabulador y las flechas mueven la fila, con
                 `scrollTo` POR ÍNDICE del scroller virtual, que es lo único que
                 mantiene sincronizados la fila enfocada y su dato. -->
            <div
              class="obs-agtbl__host"
              style="display: inline-block"
              role="button"
              :tabindex="props.rowIndex === filaFoco ? 0 : -1"
              :data-fila="props.rowIndex"
              :aria-label="
                $t('agentTable.openAgentAria', { hostname: props.row.hostname })
              "
              @focus="filaFoco = props.rowIndex"
              @keydown.space.prevent
              @keyup.enter="
                openAgentWorkspace(props.row.agent_id, props.row.plat)
              "
              @keyup.space="
                openAgentWorkspace(props.row.agent_id, props.row.plat)
              "
            >
              {{ props.row.hostname }}
            </div>
            <div
              v-if="props.row.description && !visibleColumns.includes('description')"
              class="obs-agtbl__sub"
            >
              {{ props.row.description }}
            </div>
          </q-td>
          <q-td key="description" :props="props">{{
            props.row.description
          }}</q-td>
          <q-td key="user" :props="props">
            <span class="text-italic" v-if="props.row.italic">{{
              props.row.logged_username
            }}</span>
            <span v-else>{{ props.row.logged_username }}</span>
          </q-td>
          <q-td :props="props" key="patchespending">
            <q-icon
              v-if="props.row.has_patches_pending"
              v-dato-tip="$t('agentTable.patchesPending')"
              name="verified_user"
              size="1.5em"
              :color="dash_warning_color"
            >
              <q-tooltip>{{ $t("agentTable.patchesPending") }}</q-tooltip>
            </q-icon>
          </q-td>
          <q-td :props="props" key="pendingactions">
            <!-- 🔴 050 V2-G06/V2-G08 (enmienda 2026-12-09, tanda wf_5fd58e73-9a6
                 sobre cb47239): el número de acciones pendientes solo vivía en el
                 tooltip de ratón. El ícono pasa a ancla v-dato-tip (tabindex -1
                 dentro de la rejilla, aria-label con el dato, tooltip al foco) y
                 Enter abre el mismo diálogo que el clic. -->
            <q-icon
              v-if="props.row.pending_actions_count > 0"
              v-dato-tip="
                `${$t('agentTable.pendingActionCount')} ${props.row.pending_actions_count}`
              "
              role="button"
              @click.stop="showPendingActionsModal(props.row)"
              @keydown.enter.stop.prevent="showPendingActionsModal(props.row)"
              name="far fa-clock"
              size="1.4em"
              class="cursor-pointer obs-icon-neutral"
            >
              <!-- 🔴 050 V2-G01 (lote AQ sobre 7cd15f3, enmienda 2026-12-18 b):
                   el conteo de la fila clave-valor va en Mono (clase 3). -->
              <q-tooltip
                >{{ $t("agentTable.pendingActionCount") }}
                <span class="mono">{{
                  props.row.pending_actions_count
                }}</span></q-tooltip
              >
            </q-icon>
          </q-td>
          <!-- needs reboot -->
          <q-td key="needsreboot">
            <q-icon
              v-if="props.row.needs_reboot"
              v-dato-tip="$t('agentTable.rebootRequired')"
              name="fas fa-power-off"
              :color="dash_warning_color"
            >
              <q-tooltip>{{ $t("agentTable.rebootRequired") }}</q-tooltip>
            </q-icon>
          </q-td>
          <q-td key="agentstatus">
            <q-icon
              v-if="props.row.status === 'overdue'"
              v-dato-tip="$t('agentTable.agentOverdue')"
              name="fas fa-signal"
              size="1.2em"
              :color="dash_negative_color"
            >
              <q-tooltip>{{ $t("agentTable.agentOverdue") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else-if="props.row.status === 'offline'"
              v-dato-tip="$t('agentTable.agentOffline')"
              name="fas fa-signal"
              size="1.2em"
              :color="dash_warning_color"
            >
              <q-tooltip>{{ $t("agentTable.agentOffline") }}</q-tooltip>
            </q-icon>
            <q-icon
              v-else
              v-dato-tip="$t('agentTable.agentOnline')"
              name="fas fa-signal"
              size="1.2em"
              :color="dash_positive_color"
            >
              <q-tooltip>{{ $t("agentTable.agentOnline") }}</q-tooltip>
            </q-icon>
          </q-td>
          <q-td key="last_seen" :props="props" class="mono">{{
            formatDate(props.row.last_seen)
          }}</q-td>
          <q-td key="boot_time" :props="props">{{
            bootTime(props.row.boot_time)
          }}</q-td>
        </q-tr>
      </template>
    </q-table>
  </div>
</template>

<script>
import mixins from "@/mixins/mixins";
import { mapState } from "vuex";
import { date } from "quasar";
import EditAgent from "@/components/modals/agents/EditAgent.vue";
import PendingActions from "@/components/logs/PendingActions.vue";
import AgentActionMenu from "@/components/agents/AgentActionMenu.vue";
import { runURLAction } from "@/api/core";
import { runTakeControl, runRemoteBackground } from "@/api/agents";

import { mixinRejillaTabla } from "@/composables/rejillaTabla";

export default {
  name: "AgentTable",
  // Contrato del patrón de rejilla (`composables/rejillaTabla.js`). La clase del
  // host se mantiene en `obs-agtbl__host` a propósito: es la que miden los
  // instrumentos de la 050 y la que tiene estilo en `css/app.sass`.
  // 🪤 Las flechas de la fila YA NO viven en el template: el oyente de la raíz
  // las atiende, y así el tope sale de `filteredSortedRows` en vez de
  // `agents.length`, que con un filtro activo mandaba Fin a un índice que no
  // existe en la lista renderizada.
  components: {
    AgentActionMenu,
  },
  props: ["agents", "columns", "search", "visibleColumns"],
  inject: ["refreshDashboard"],
  // 🪤 UNA sola clave `mixins`. El primer intento añadió `mixins: [mixinRejillaTabla]`
  // arriba sin ver que el componente YA tenía esta: en un objeto literal la
  // segunda clave PISA a la primera, así que el mixin quedó declarado y muerto.
  // El build y los dos lint pasaron sin decir nada; lo delató una prueba que
  // falló con «alDesplazarVirtual no está definido en la instancia».
  mixins: [mixins, mixinRejillaTabla],
  data() {
    return {
      pagination: {
        rowsPerPage: 0,
        sortBy: "hostname",
        descending: false,
      },
      // Índice de la fila que lleva el tabulador (patrón de rejilla).
    };
  },
  methods: {
    // Contrato del `since=None` (feature 036): un equipo puede estar en
    // mantenimiento sin fecha —los que ya lo estaban antes de la migración, o
    // cualquier escritura futura que se salte el sellado— y ahí se dice
    // "desconocido". Nunca una fecha inventada.
    maintenanceSinceText(row) {
      if (!row.maintenance_mode_since)
        return this.$t("agentTable.maintenanceUnknown");
      return this.formatDate(row.maintenance_mode_since);
    },
    // 050 (lote AD): el mismo texto del tooltip de mantenimiento, para el
    // aria-label de su ancla (`v-dato-tip`): desde cuándo y quién son datos.
    maintenanceTip(row) {
      return [
        this.$t("agentTable.maintenanceEnabled"),
        this.$t("agentTable.maintenanceSince", {
          since: this.maintenanceSinceText(row),
        }),
        this.$t("agentTable.maintenanceBy", {
          by: row.maintenance_mode_by || this.$t("agentTable.maintenanceUnknown"),
        }),
      ].join(" · ");
    },
    filterTable(rows, terms, cols, cellValue) {
      const hiddenFields = [
        "version",
        "operating_system",
        "public_ip",
        "cpu_model",
        "graphics",
        "local_ips",
        "make_model",
        "physical_disks",
        "custom_fields",
        "serial_number",
      ];
      // quasar filter only does visible columns so this is a hack to add hidden columns we want to filter
      // originally I was modifying cols directly but this led to phantom colum so doing it this way now
      // (ref. de issue del proyecto de origen: 1264)
      const allColumns = [...cols, ...hiddenFields.map((field) => ({ field }))];

      const lowerTerms = terms ? terms.toLowerCase() : "";
      let advancedFilter = false;
      let availability = null;
      let checks = false;
      let patches = false;
      let actions = false;
      let reboot = false;
      let maintenance = false;
      let search = "";

      const params = lowerTerms.trim().split(" ");
      // parse search text and set variables
      params.forEach((param) => {
        if (param.includes("is:")) {
          advancedFilter = true;
          let filter = param.split(":")[1];
          if (filter === "patchespending") patches = true;
          if (filter === "actionspending") actions = true;
          else if (filter === "checksfailing") checks = true;
          else if (filter === "rebootneeded") reboot = true;
          // feature 036: destino del botón "Ver listado" del banner global
          else if (filter === "maintenance") maintenance = true;
          else if (
            filter === "online" ||
            filter === "offline" ||
            filter === "expired" ||
            filter === "overdue"
          )
            availability = filter;
        } else {
          search = param + "";
        }
      });

      return rows.filter((row) => {
        if (advancedFilter) {
          if (checks && !row.checks.has_failing_checks) return false;
          if (patches && !row.has_patches_pending) return false;
          if (actions && row.pending_actions_count === 0) return false;
          if (reboot && !row.needs_reboot) return false;
          if (maintenance && !row.maintenance_mode) return false;
          if (availability === "online" && row.status !== "online")
            return false;
          else if (availability === "offline" && row.status !== "offline")
            return false;
          else if (availability === "overdue" && row.status !== "overdue")
            return false;
          else if (availability === "expired") {
            let now = new Date();
            let last_seen = new Date(row.last_seen);
            let diff = date.getDateDiff(now, last_seen, "days");
            if (diff < 30) return false;
          }
        }

        // Normal text filter
        return allColumns.some((col) => {
          let valObj = cellValue(col, row);
          if (Array.isArray(valObj)) {
            valObj = valObj.map((item) => (item.value ? item.value : item));
          }
          const val = valObj + "";
          const haystack =
            val === "undefined" || val === "null" ? "" : val.toLowerCase();
          return haystack.indexOf(search) !== -1;
        });
      });
    },
    rowDoubleClicked(agent_id, agentPlatform) {
      clearTimeout(this._openTimer);
      this.$store.commit("setActiveRow", agent_id);
      this.$q.loading.show();
      // give time for store to change active row
      setTimeout(() => {
        this.$q.loading.hide();
        switch (this.agentDblClickAction) {
          case "editagent":
            this.showEditAgent(agent_id);
            break;
          case "takecontrol":
            runTakeControl(agent_id);
            break;
          case "remotebg":
            runRemoteBackground(agent_id, agentPlatform);
            break;
          case "urlaction":
            runURLAction({ agent_id: agent_id, action: this.agentUrlAction });
            break;
        }
      }, 500);
    },
    showPendingActionsModal(agent) {
      this.$q.dialog({
        component: PendingActions,
        componentProps: {
          agent: agent,
        },
      });
    },
    // 046 F4 (RN-03): un clic navega al espacio de trabajo 1c. Espera 250 ms para
    // no comerse el doble clic de la v1 (editar / tomar control / segundo plano /
    // acción URL, según preferencia del usuario): si llega el doble clic, se cancela.
    openAgentWorkspace(agent_id, agentPlatform) {
      this.agentRowSelected(agent_id, agentPlatform);
      clearTimeout(this._openTimer);
      this._openTimer = setTimeout(() => {
        this.$router.push({ name: "Agent", params: { agent_id } });
      }, 250);
    },
    agentRowSelected(agent_id, agentPlatform) {
      this.$store.commit("setActiveRow", agent_id);
      this.$store.commit("setAgentPlatform", agentPlatform);
    },
    overdueAlert(category, agent, alert_action) {
      let db_field = "";
      if (category === "email") db_field = "overdue_email_alert";
      else if (category === "text") db_field = "overdue_text_alert";
      else if (category === "dashboard") db_field = "overdue_dashboard_alert";

      const action = !alert_action
        ? this.$t("agentTable.actionEnabled")
        : this.$t("agentTable.actionDisabled");
      const categoryLabel = {
        email: this.$t("agentTable.categoryEmail"),
        text: this.$t("agentTable.categoryText"),
        dashboard: this.$t("agentTable.categoryDashboard"),
      }[category];
      const data = {
        [db_field]: !alert_action,
      };
      // 🔴 050 V2-G05 (lote AP sobre 7cd15f3): encender y apagar la alerta son
      // dos éxitos; el color dice el resultado (éxito), no lo configurado.
      const alertColor = this.dash_positive_color;
      this.$axios.put(`/agents/${agent.agent_id}/`, data).then(() => {
        this.$q.notify({
          // A11Y: sin textColor. `black` lo remapeaba app.sass:327 a
          // var(--obs-text) —texto de página sobre fondo de marca— y daba
          // 3,04:1 (positivo) y 2,94:1 (info) en claro, 1,67:1 y 2,60:1 en
          // oscuro: bajo el 4,5:1 de AA. El `white` por defecto de Notify cae
          // en los overrides por tema (app.sass:112-116) y da 5,39 a 8,41:1.
          color: alertColor,
          icon: "fas fa-check-circle",
          message: this.$t("agentTable.alertToggled", {
            category: categoryLabel,
            action: action,
            hostname: agent.hostname,
          }),
          timeout: 5000,
        });
      });
    },
    agentClass(status) {
      if (status === "offline") {
        return "agent-offline";
      } else if (status === "overdue") {
        return "agent-overdue";
      } else {
        return "agent-normal";
      }
    },
    // 050 (V2-G05, tanda wf_f8e61594-a7f): el tinte de la fila resaltada marca el
    // agente ACTIVO (el último cuyo espacio de trabajo se abrió con el clic, o con
    // el menú contextual): es navegación, no un estado. La fila lo declara con
    // aria-current, como un ítem actual de una lista de navegación.
    rowSelectedClass(agent_id) {
      if (agent_id === this.selectedRow) {
        return this.$q.dark.isActive ? "highlight-dark" : "highlight";
      } else {
        return "";
      }
    },
    showEditAgent(agent_id) {
      this.$q
        .dialog({
          component: EditAgent,
          componentProps: {
            agent_id: agent_id,
          },
        })
        .onOk(() => {
          this.refreshDashboard();
          this.$store.commit("setRefreshSummaryTab", true);
        });
    },
  },
  computed: {
    rejillaFilas() {
      return this.agents;
    },
    rejillaRef() {
      return "tablaAgentes";
    },
    rejillaClaseHost() {
      return "obs-agtbl__host";
    },
    // Textos de alerta por vencimiento (computed para reaccionar al cambio de idioma).
    dashboard_overdue_text() {
      return this.$t("agentTable.dashboardOverdueText");
    },
    email_overdue_text() {
      return this.$t("agentTable.emailOverdueText");
    },
    sms_overdue_text() {
      return this.$t("agentTable.smsOverdueText");
    },
    ...mapState([
      "tableHeight",
      "dash_info_color",
      "dash_positive_color",
      "dash_negative_color",
      "dash_warning_color",
    ]),
    agentDblClickAction() {
      return this.$store.state.agentDblClickAction;
    },
    agentUrlAction() {
      return this.$store.state.agentUrlAction;
    },
    selectedRow() {
      return this.$store.state.selectedRow;
    },
    agentTableLoading() {
      return this.$store.state.agentTableLoading;
    },
    formatDate() {
      return this.$store.getters.formatDate;
    },
  },
};
</script>
