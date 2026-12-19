<template>
  <!--
    050 (T032): con `embedded` es la página /settings/:section (navegación lateral
    de 5 grupos, sin pestañas, barra de guardado fija abajo). Sin `embedded` sigue
    siendo el diálogo de v1. Cada campo y su guardado son los mismos en los dos.
  -->
  <component
    :is="embedded ? 'div' : QCard"
    :class="embedded ? 'obs-mgr obs-set' : 'row no-wrap'"
    :style="embedded ? null : 'min-width: 60vw'"
  >
    <ObsSectionNav
      v-if="embedded"
      wide
      :groups="navGroups"
      :section="tab"
      :aria-label="$t('settingsPage.navLabel')"
      @select="selectSection"
    />
    <div v-else class="obs-set__tabs">
      <q-tabs dense v-model="tab" vertical class="text-primary">
        <q-tab name="general" :label="$t('editCoreSettings.tabGeneral')" />
        <q-tab
          name="emailalerts"
          :label="$t('editCoreSettings.tabEmailAlerts')"
        />
        <q-tab name="smsalerts" :label="$t('editCoreSettings.tabSmsAlerts')" />
        <q-tab
          name="meshcentral"
          :label="$t('editCoreSettings.tabMeshCentral')"
        />
        <q-tab
          name="customfields"
          :label="$t('editCoreSettings.tabCustomFields')"
        />
        <q-tab name="keystore" :label="$t('editCoreSettings.tabKeyStore')" />
        <q-tab
          name="urlactions"
          :label="$t('editCoreSettings.tabUrlActions')"
        />
        <q-tab name="webhooks" :label="$t('editCoreSettings.tabWebHooks')" />
        <q-tab name="retention" :label="$t('editCoreSettings.tabRetention')" />
        <q-tab name="apikeys" :label="$t('editCoreSettings.tabApiKeys')" />
        <!-- SSO descartado (ADR-010, 2026-06-17): tab Single Sign-On eliminado (módulo ee/sso vaciado). -->
        <q-tab name="schedules" :label="$t('editCoreSettings.tabSchedules')" />
        <q-tab name="ai" :label="$t('editCoreSettings.tabAiAssistant')" />
        <!-- Feature 049: sección propia del monitoreo de actividad -->
        <q-tab
          name="monitoring"
          :label="$t('editCoreSettings.tabEmployeeMonitoring')"
        />
      </q-tabs>
    </div>
    <q-form
      class="obs-set__form"
      :class="{ col: !embedded }"
      @submit.prevent="editSettings"
    >
      <q-card-section v-if="!embedded" class="row items-center">
        <div class="text-h6">
          {{ $t("editCoreSettings.globalSettings") }}
        </div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>
      <component
        :is="embedded ? 'div' : QScrollArea"
        :class="{ 'obs-set__scroll': embedded }"
        :thumb-style="embedded ? undefined : thumbStyle"
        :style="embedded ? null : 'height: 60vh'"
      >
        <div :class="{ 'obs-page obs-set__page': embedded }">
          <ObsPageHead v-if="embedded" :title="sectionLabel" :crumbs="crumbs" />
          <div class="obs-set__panels">
            <!-- general -->
            <div v-if="tab === 'general'" class="obs-set__panel">
              <div class="text-subtitle2">
                {{ $t("editCoreSettings.tabGeneral") }}
              </div>
              <q-separator />
              <q-card-section class="row">
                <q-checkbox
                  v-model="settings.agent_auto_update"
                  :label="$t('editCoreSettings.agentAutoUpdate')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.agentAutoUpdateTooltip") }}
                  </q-tooltip>
                </q-checkbox>
              </q-card-section>
              <q-card-section class="row">
                <q-checkbox
                  v-model="settings.geo_tracking_enabled"
                  :label="$t('editCoreSettings.geoTracking')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.geoTrackingTooltip") }}
                  </q-tooltip>
                </q-checkbox>
              </q-card-section>
              <q-card-section class="row q-pl-lg">
                <q-checkbox
                  v-model="settings.geo_force_location_on"
                  :disable="!settings.geo_tracking_enabled"
                  :label="$t('editCoreSettings.geoForceLocation')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.geoForceLocationTooltip") }}
                  </q-tooltip>
                </q-checkbox>
              </q-card-section>
              <!-- Geocerca por sitio (feature 026) -->
              <q-card-section class="row items-center q-pl-lg q-gutter-md">
                <q-checkbox
                  v-model="settings.geo_geofence_enabled"
                  :disable="!settings.geo_tracking_enabled"
                  :label="$t('editCoreSettings.geoGeofence')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.geoGeofenceTooltip") }}
                  </q-tooltip>
                </q-checkbox>
                <q-input
                  dense
                  outlined
                  type="number"
                  style="width: 12rem"
                  v-model.number="settings.geo_geofence_radius_m"
                  :disable="
                    !settings.geo_tracking_enabled ||
                    !settings.geo_geofence_enabled
                  "
                  :label="$t('editCoreSettings.geoGeofenceRadius')"
                  :rules="[
                    (val) =>
                      (val >= 50 && val <= 1000000) ||
                      $t('editCoreSettings.geoGeofenceRadiusRule'),
                  ]"
                />
              </q-card-section>
              <!--
                  Baseline keep-awake (feature 041 · RN-08/RF-12, T032). Toggle
                  global ON por omisión: NO se indenta bajo geo_tracking porque es
                  un prerrequisito de la MEDICIÓN, no una sub-opción de geocerca —
                  un equipo dormido nunca reporta que salió del sitio. Pasivo (no
                  bloquea/alarma). Persiste en CoreSettings.keep_awake_baseline_enabled
                  y viaja al agente por el config; apagarlo revierte la flota
                  enrolada y fija el default de -power en instaladores futuros.
                -->
              <q-card-section class="row">
                <q-checkbox
                  v-model="settings.keep_awake_baseline_enabled"
                  :label="$t('editCoreSettings.keepAwakeBaseline')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.keepAwakeBaselineTooltip") }}
                  </q-tooltip>
                </q-checkbox>
              </q-card-section>
              <!--
                  RF-05 (feature 041 · RN-06, T034/T016/T017). Toggle global ON por
                  omisión: parte del módulo de perdidos/robados (uso corporativo
                  cubierto por el acta de entrega). Es un OPT-OUT para el cliente que
                  desestima ese módulo. El agente lo consulta como primer gate; con
                  esto en false es no-op en toda la flota.
                -->
              <q-card-section class="row items-center">
                <q-checkbox
                  v-model="settings.open_wifi_enabled"
                  :label="$t('editCoreSettings.openWifi')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.openWifiTooltip") }}
                  </q-tooltip>
                </q-checkbox>
                <q-icon
                  name="ion-information-circle-outline"
                  size="sm"
                  class="q-ml-sm cursor-help"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.openWifiWarning") }}
                  </q-tooltip>
                </q-icon>
              </q-card-section>
              <!--
                  Foto de webcam del modo perdido (feature 030 · Fase 2, ADR-025).
                  APAGADA de fábrica y separada de la geolocalización a propósito:
                  ubicar un activo corporativo y fotografiar la cara de quien lo
                  tiene son dos cosas distintas, y la segunda no puede quedar
                  encendida porque alguien encendió la primera.
                -->
              <q-card-section class="row">
                <q-checkbox
                  v-model="settings.lost_mode_webcam_enabled"
                  :label="$t('editCoreSettings.lostWebcam')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.lostWebcamTooltip") }}
                  </q-tooltip>
                </q-checkbox>
              </q-card-section>
              <q-card-section
                v-if="settings.lost_mode_webcam_enabled"
                class="row q-pl-lg q-pt-none"
              >
                <q-banner dense class="obs-notice full-width">
                  <template v-slot:avatar>
                    <q-icon name="warning" />
                  </template>
                  {{ $t("editCoreSettings.lostWebcamWarning") }}
                </q-banner>
              </q-card-section>
              <!--
                  Feature 038: defaults GLOBALES de la cascada al marcar un equipo
                  como perdido/robado. Son el nivel MÁS BAJO de precedencia: la
                  ficha del equipo y el propio caso pueden pisarlos. El bloqueo es
                  silencioso-diferido (se recolecta evidencia y recién luego se
                  bloquea); la alarma es opt-in.
                -->
              <q-card-section class="row items-center q-gutter-md">
                <q-checkbox
                  v-model="settings.lost_mode_auto_lock_enabled"
                  :label="$t('editCoreSettings.lostAutoLock')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.lostAutoLockTooltip") }}
                  </q-tooltip>
                </q-checkbox>
                <q-input
                  dense
                  outlined
                  type="number"
                  style="width: 14rem"
                  v-model.number="settings.lost_mode_lock_delay_min"
                  :disable="!settings.lost_mode_auto_lock_enabled"
                  :label="$t('editCoreSettings.lostLockDelay')"
                  :rules="[
                    (val) =>
                      (val >= 0 && val <= 60) ||
                      $t('editCoreSettings.lostLockDelayRule'),
                  ]"
                />
              </q-card-section>
              <q-card-section class="row items-center q-gutter-md">
                <q-checkbox
                  v-model="settings.lost_mode_no_hibernate_enabled"
                  :label="$t('editCoreSettings.lostNoHibernate')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.lostNoHibernateTooltip") }}
                  </q-tooltip>
                </q-checkbox>
                <q-checkbox
                  v-model="settings.lost_mode_webcam_override_default"
                  :label="$t('editCoreSettings.lostWebcamOverride')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.lostWebcamOverrideTooltip") }}
                  </q-tooltip>
                </q-checkbox>
                <q-checkbox
                  v-model="settings.lost_mode_alarm_enabled"
                  :label="$t('editCoreSettings.lostAlarm')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.lostAlarmTooltip") }}
                  </q-tooltip>
                </q-checkbox>
              </q-card-section>
              <!--
                  Recordatorio de mantenimiento prolongado (feature 036). NO es una
                  caducidad: el modo mantenimiento sigue siendo indefinido por
                  diseño, esto sólo avisa por correo para que el olvido tenga fecha
                  de vencimiento humana.
                -->
              <q-card-section class="row items-center q-pl-lg q-gutter-md">
                <q-checkbox
                  v-model="settings.maintenance_alert_enabled"
                  :label="$t('editCoreSettings.maintenanceAlert')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.maintenanceAlertTooltip") }}
                  </q-tooltip>
                </q-checkbox>
                <q-input
                  dense
                  outlined
                  type="number"
                  style="width: 12rem"
                  v-model.number="settings.maintenance_alert_days"
                  :disable="!settings.maintenance_alert_enabled"
                  :label="$t('editCoreSettings.maintenanceAlertDays')"
                  :rules="[
                    (val) =>
                      (val >= 1 && val <= 365) ||
                      $t('editCoreSettings.maintenanceAlertDaysRule'),
                  ]"
                />
              </q-card-section>
              <q-card-section v-if="!hosted" class="row">
                <q-checkbox
                  v-model="settings.enable_server_scripts"
                  :label="$t('editCoreSettings.enableServerScripts')"
                >
                  <q-tooltip>{{
                    $t("editCoreSettings.enableServerScriptsTooltip")
                  }}</q-tooltip>
                </q-checkbox>
                <q-btn
                  size="sm"
                  round
                  dense
                  flat
                  icon="warning"
                  @click="
                    openURL(
                      'https://docs.observer.cl/functions/permissions/#permisos-con-implicancias-de-seguridad',
                    )
                  "
                >
                </q-btn>
              </q-card-section>
              <q-card-section v-if="!hosted" class="row">
                <q-checkbox
                  v-model="settings.enable_server_webterminal"
                  :label="$t('editCoreSettings.enableWebTerminal')"
                >
                  <q-tooltip>{{
                    $t("editCoreSettings.enableWebTerminalTooltip")
                  }}</q-tooltip>
                </q-checkbox>
                <q-btn
                  size="sm"
                  round
                  dense
                  flat
                  icon="warning"
                  @click="
                    openURL(
                      'https://docs.observer.cl/functions/permissions/#permisos-con-implicancias-de-seguridad',
                    )
                  "
                >
                </q-btn>
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.defaultAgentTimezone") }}
                </div>
                <div class="col-2"></div>
                <observer-dropdown
                  filterable
                  outlined
                  dense
                  options-dense
                  v-model="settings.default_time_zone"
                  :options="allTimezones"
                  class="col-6 obs-mono-values obs-opciones-valor"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.defaultDateFormat") }}
                </div>
                <div class="col-2"></div>
                <!-- 🔴 050 V2-G01 (tanda wf_004bff55-e9d sobre 2e0db1a; enmienda
                     clase 15 A del 2026-12-09): el patrón de formato se escribe
                     literal, carácter por carácter ⇒ valor de configuración en
                     JetBrains Mono, como el resto del panel. El rótulo (columna
                     de la izquierda) sigue en Archivo. -->
                <q-input
                  outlined
                  dense
                  v-model="settings.date_format"
                  class="col-6"
                >
                  <template v-slot:after>
                    <q-btn
                      round
                      dense
                      flat
                      size="sm"
                      icon="info"
                      @click="
                        openURL(
                          'https://quasar.dev/quasar-utils/date-utils#format-for-display',
                        )
                      "
                    >
                      <q-tooltip>{{
                        $t("editCoreSettings.dateFormatTooltip")
                      }}</q-tooltip>
                    </q-btn>
                  </template>
                </q-input>
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.defaultServerPolicy") }}
                </div>
                <div class="col-2"></div>
                <q-select
                  clearable
                  map-options
                  emit-value
                  outlined
                  dense
                  options-dense
                  v-model="settings.server_policy"
                  :options="policies"
                  class="col-6"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.defaultWorkstationPolicy") }}
                </div>
                <div class="col-2"></div>
                <q-select
                  clearable
                  map-options
                  emit-value
                  outlined
                  dense
                  options-dense
                  v-model="settings.workstation_policy"
                  :options="policies"
                  class="col-6"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.defaultAlertTemplate") }}
                </div>
                <div class="col-2"></div>
                <q-select
                  clearable
                  map-options
                  emit-value
                  outlined
                  dense
                  options-dense
                  v-model="settings.alert_template"
                  :options="alertTemplateOptions"
                  class="col-6"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4 flex items-center">
                  {{ $t("editCoreSettings.receiveNotificationsOn") }}
                </div>
                <div class="col-2"></div>
                <q-checkbox
                  dense
                  v-model="settings.notify_on_info_alerts"
                  class="col-3"
                  :label="$t('editCoreSettings.informationalAlerts')"
                />
                <q-checkbox
                  dense
                  v-model="settings.notify_on_warning_alerts"
                  class="col-3"
                  :label="$t('editCoreSettings.warningAlerts')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.agentDebugLevel") }}
                </div>
                <div class="col-2"></div>
                <q-select
                  emit-value
                  map-options
                  outlined
                  dense
                  options-dense
                  v-model="settings.agent_debug_level"
                  :options="logLevelOptions"
                  class="col-6"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.clearFaultsDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  :hint="$t('editCoreSettings.disableFeatureHint')"
                  outlined
                  dense
                  v-model.number="settings.clear_faults_days"
                  class="col-6"
                  :rules="[(val) => val >= 0 || $t('editCoreSettings.minZero')]"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.resetPatchPolicyLabel") }}
                </div>
                <div class="col-2"></div>
                <!-- 050 (T034, G05): abre un diálogo con su propia confirmación;
                     el botón es una acción, no un estado. -->
                <q-btn
                  outline
                  no-caps
                  class="obs-page__btn"
                  :label="$t('editCoreSettings.reset')"
                  @click="showResetPatchPolicy"
                />
              </q-card-section>
            </div>
            <!-- email alerts -->
            <div v-if="tab === 'emailalerts'" class="obs-set__panel">
              <div class="text-subtitle2 row">
                <div>{{ $t("editCoreSettings.emailAlertRouting") }}</div>
                <q-space />
                <div>
                  <q-btn
                    size="sm"
                    outline
                    no-caps
                    icon="fas fa-plus"
                    :label="$t('editCoreSettings.addEmails')"
                    @click="toggleAddEmail"
                  />
                </div>
              </div>
              <q-separator />
              <q-card-section class="row">
                <div class="col-3">
                  {{ $t("editCoreSettings.recipients") }}
                </div>
                <div class="col-4"></div>
                <div class="col-5">
                  <q-list
                    dense
                    v-if="ready && settings.email_alert_recipients.length !== 0"
                  >
                    <q-item
                      v-for="email in settings.email_alert_recipients"
                      :key="email"
                      clickable
                      v-ripple
                      @click="removeEmail(email)"
                    >
                      <q-item-section>
                        <!-- 🔴 050 V2-G06: un correo largo quedaba bajo la papelera. -->
                        <q-item-label class="obs-pliega">{{
                          email
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section side>
                        <q-icon name="delete" />
                      </q-item-section>
                    </q-item>
                  </q-list>
                  <q-list v-else>
                    <q-item-section>
                      <q-item-label>{{
                        $t("editCoreSettings.noRecipients")
                      }}</q-item-label>
                    </q-item-section>
                  </q-list>
                </div>
              </q-card-section>
              <!-- smtp -->
              <div class="text-subtitle2">
                {{ $t("editCoreSettings.smtpSettings") }}
              </div>
              <q-separator />
              <q-card-section class="row">
                <div class="col-2">
                  {{ $t("editCoreSettings.fromEmail") }}
                </div>
                <div class="col-4"></div>
                <q-input
                  outlined
                  dense
                  v-model="settings.smtp_from_email"
                  class="obs-ui-text col-6 q-pa-none"
                  :rules="[
                    (val) =>
                      isValidEmail(val) || $t('editCoreSettings.invalidEmail'),
                  ]"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-2">{{ $t("editCoreSettings.fromName") }}</div>
                <div class="col-4"></div>
                <q-input
                  class="obs-ui-text col-6 q-pa-none"
                  outlined
                  dense
                  v-model="settings.smtp_from_name"
                />
              </q-card-section>
              <!-- V2-G01 (decisión del usuario 2026-12-12, enmienda 2026-12-09 b C): el
                   host SMTP acepta IP u hostname ⇒ Mono por el tipo de campo. -->
              <q-card-section class="row">
                <div class="col-2">{{ $t("editCoreSettings.host") }}</div>
                <div class="col-4"></div>
                <q-input
                  outlined
                  dense
                  v-model="settings.smtp_host"
                  class="obs-mono-values col-6 q-pa-none"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-2">{{ $t("editCoreSettings.port") }}</div>
                <div class="col-4"></div>
                <q-input
                  dense
                  v-model.number="settings.smtp_port"
                  type="number"
                  filled
                  class="q-pa-none"
                  :rules="[
                    (val) =>
                      (val > 0 && val <= 65535) ||
                      $t('editCoreSettings.invalidPort'),
                  ]"
                />
              </q-card-section>
              <q-card-section class="row">
                <q-checkbox
                  v-model="settings.smtp_requires_auth"
                  :label="$t('editCoreSettings.requiresAuth')"
                  class="q-pa-none"
                />
              </q-card-section>
              <q-card-section class="row" v-show="settings.smtp_requires_auth">
                <div class="col-2">
                  {{ $t("editCoreSettings.username") }}
                </div>
                <div class="col-4"></div>
                <q-input
                  outlined
                  dense
                  v-model="settings.smtp_host_user"
                  class="obs-ui-text col-6 q-pa-none"
                />
              </q-card-section>
              <q-card-section class="row" v-show="settings.smtp_requires_auth">
                <div class="col-2">
                  {{ $t("editCoreSettings.password") }}
                </div>
                <div class="col-4"></div>
                <secret-input
                  class="col-6 q-pa-none"
                  v-model="settings.smtp_host_password"
                  :is-set="settings.smtp_host_password_set"
                />
              </q-card-section>
            </div>
            <!-- twilio sms alerts -->
            <div v-if="tab === 'smsalerts'" class="obs-set__panel">
              <div class="text-subtitle2 row">
                <div>{{ $t("editCoreSettings.smsAlertRouting") }}</div>
                <q-space />
                <div>
                  <q-btn
                    size="sm"
                    outline
                    no-caps
                    icon="fas fa-plus"
                    :label="$t('editCoreSettings.addNumbers')"
                    @click="toggleAddSMSNumber"
                  />
                </div>
              </div>
              <q-separator />
              <q-card-section class="row">
                <div class="col-3">
                  {{ $t("editCoreSettings.recipients") }}
                </div>
                <div class="col-4"></div>
                <div class="col-5">
                  <q-list
                    dense
                    v-if="ready && settings.sms_alert_recipients.length !== 0"
                  >
                    <q-item
                      v-for="num in settings.sms_alert_recipients"
                      :key="num"
                      clickable
                      v-ripple
                      @click="removeSMSNumber(num)"
                    >
                      <q-item-section>
                        <q-item-label class="mono obs-pliega">{{
                          num
                        }}</q-item-label>
                      </q-item-section>
                      <q-item-section side>
                        <q-icon name="delete" />
                      </q-item-section>
                    </q-item>
                  </q-list>
                  <q-list v-else>
                    <q-item-section>
                      <q-item-label>{{
                        $t("editCoreSettings.noRecipients")
                      }}</q-item-label>
                    </q-item-section>
                  </q-list>
                </div>
              </q-card-section>
              <!-- smtp -->
              <div class="text-subtitle2">
                {{ $t("editCoreSettings.twilioSettings") }}
              </div>
              <q-separator />
              <q-card-section class="row">
                <div class="col-3">
                  {{ $t("editCoreSettings.twilioNumber") }}
                </div>
                <div class="col-3"></div>
                <q-input
                  outlined
                  dense
                  v-model="settings.twilio_number"
                  class="col-6 q-pa-none"
                  placeholder="+12131231234"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-3">
                  {{ $t("editCoreSettings.twilioAccountSid") }}
                </div>
                <div class="col-3"></div>
                <q-input
                  outlined
                  dense
                  v-model="settings.twilio_account_sid"
                  class="col-6 q-pa-none"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-3">
                  {{ $t("editCoreSettings.twilioAuthToken") }}
                </div>
                <div class="col-3"></div>
                <secret-input
                  v-model="settings.twilio_auth_token"
                  :is-set="settings.twilio_auth_token_set"
                  class="col-6 q-pa-none"
                />
              </q-card-section>
            </div>
            <!-- meshcentral -->
            <div v-if="tab === 'meshcentral'" class="obs-set__panel">
              <div class="text-subtitle2">
                {{ $t("editCoreSettings.meshSettings") }}
              </div>
              <q-separator />
              <!--
                  Conexión con MeshCentral: se lee, no se edita. El valor que
                  manda vive en local_settings.py (Ansible lo renderiza desde el
                  vault) y `initial_mesh_setup` lo copia a la base en cada corrida
                  del rol completo. Editarlo desde acá no persistía y dejaba
                  "Tomar control" roto hasta el próximo despliegue con el rol.
                  El serializer también los rechaza (read_only_fields).
                -->
              <q-card-section class="row items-center" v-if="!hosted">
                <div class="col-4">
                  {{ $t("editCoreSettings.username") }}
                </div>
                <div class="col-2"></div>
                <div class="col-6 obs-pliega">{{ settings.mesh_username }}</div>
              </q-card-section>
              <q-card-section class="row items-center" v-if="!hosted">
                <div class="col-4">
                  {{ $t("editCoreSettings.meshSite") }}
                </div>
                <div class="col-2"></div>
                <div class="col-6 mono obs-pliega">{{ settings.mesh_site }}</div>
              </q-card-section>
              <q-card-section class="row items-center" v-if="!hosted">
                <div class="col-4">
                  {{ $t("editCoreSettings.meshToken") }}
                </div>
                <div class="col-2"></div>
                <div class="col-6">
                  <q-icon
                    :name="
                      settings.mesh_token_set ? 'check_circle' : 'error_outline'
                    "
                    size="xs"
                    class="q-mr-xs obs-icon-neutral"
                  />
                  {{
                    settings.mesh_token_set
                      ? $t("editCoreSettings.meshTokenSet")
                      : $t("editCoreSettings.meshTokenMissing")
                  }}
                </div>
              </q-card-section>
              <q-card-section class="row items-center" v-if="!hosted">
                <div class="col-4">
                  {{ $t("editCoreSettings.meshDeviceGroup") }}
                </div>
                <div class="col-2"></div>
                <div class="col-6">{{ settings.mesh_device_group }}</div>
              </q-card-section>
              <q-card-section class="row items-center" v-if="!hosted">
                <div class="col-4 flex items-center">
                  {{ $t("editCoreSettings.syncMeshPerms") }}
                  <q-icon
                    right
                    name="ion-information-circle-outline"
                    size="sm"
                    class="cursor-pointer"
                  >
                    <q-tooltip class="text-caption">
                      {{ $t("editCoreSettings.syncMeshPermsTooltip") }}
                    </q-tooltip>
                  </q-icon>
                </div>
                <div class="col-2"></div>
                <div class="col-6">
                  <q-icon
                    :name="
                      settings.sync_mesh_with_ormm
                        ? 'check_circle'
                        : 'error_outline'
                    "
                    size="xs"
                    class="q-mr-xs obs-icon-neutral"
                  />
                  {{
                    settings.sync_mesh_with_ormm
                      ? $t("editCoreSettings.syncMeshPermsOn")
                      : $t("editCoreSettings.syncMeshPermsOff")
                  }}
                </div>
              </q-card-section>
              <q-card-section class="row" v-if="!hosted">
                <div class="col-4"></div>
                <div class="col-2"></div>
                <div class="col-6 text-caption text-grey-6">
                  {{ $t("editCoreSettings.meshManagedByDeploy") }}
                </div>
              </q-card-section>

              <q-card-section class="row items-center">
                <div class="col-4 flex items-center">
                  {{ $t("editCoreSettings.companyName") }}
                  <q-icon
                    name="ion-information-circle-outline"
                    size="sm"
                    class="q-ml-sm cursor-pointer"
                  >
                    <q-tooltip class="text-caption">
                      {{ $t("editCoreSettings.companyNameTooltip") }}
                    </q-tooltip>
                  </q-icon>
                </div>

                <div class="col-2"></div>

                <q-input
                  class="obs-ui-text col-6"
                  dense
                  outlined
                  v-model="settings.mesh_company_name"
                >
                </q-input>
              </q-card-section>
            </div>

            <!-- custom fields -->
            <div v-if="tab === 'customfields'" class="obs-set__panel">
              <CustomFields />
            </div>

            <!-- key store -->
            <div v-if="tab === 'keystore'" class="obs-set__panel">
              <KeyStoreTable />
            </div>

            <!-- url actions -->
            <div v-if="tab === 'urlactions'" class="obs-set__panel">
              <URLActionsTable type="web" />
            </div>

            <!-- web hooks -->
            <div v-if="tab === 'webhooks'" class="obs-set__panel">
              <URLActionsTable type="rest" />
            </div>

            <!-- retention -->
            <div v-if="tab === 'retention'" class="obs-set__panel">
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.checkHistoryDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.check_history_prune_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.disableFeatureHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.resolvedAlertsDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.resolved_alerts_prune_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.disableFeatureHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.agentHistoryDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.agent_history_prune_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.disableFeatureHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.debugLogsDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.debug_log_prune_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.disableFeatureHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.auditLogsDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.audit_log_prune_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.disableFeatureHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.reportHistoryDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.report_history_prune_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.disableFeatureHint')"
                />
              </q-card-section>

              <!-- 030 · T019 (ADR-025): estas dos NO llevan disableFeatureHint.
                     El 0 no apaga la retención de la evidencia — el campo está
                     acotado a 1..365 en el modelo. Reutilizar ese hint acá le
                     diría al operador que puede desactivar algo que la
                     normativa exige que ocurra solo. -->
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.lostEvidenceDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  type="number"
                  min="1"
                  max="365"
                  v-model="settings.lost_mode_evidence_prune_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.lostEvidenceDaysHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.lostEvidenceClosedCaseDays") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  type="number"
                  min="0"
                  max="365"
                  v-model="settings.lost_mode_evidence_closed_case_days"
                  class="col-6"
                  :hint="$t('editCoreSettings.lostEvidenceClosedCaseDaysHint')"
                />
              </q-card-section>
              <!-- Feature 053 ola 3 (RNF-06/L-04). Hasta esta ola el plazo
                     existia en la API y no se mostraba NI se leia: se podia
                     configurar, recibir 200 y no configurar nada. -->
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.eraseAttachmentRetentionDays") }}
                </div>
                <div class="col-2"></div>
                <!-- 🔴 V2-P07 (2026-11-15): esto llevaba `min="366"` nativo, y
                     un control nativo invalido BLOQUEA el submit del formulario
                     sin pintar nada: ni aviso, ni campo en rojo, ni mensaje. Con
                     el valor por omision de una instancia sin tocar (365, que es
                     el `default` del modelo y queda por debajo del minimo legal
                     que este mismo campo declara) el Guardar de Ajustes moria en
                     silencio. La regla de Quasar hace lo mismo pero VISIBLE: el
                     campo se marca, muestra el motivo y el formulario enfoca el
                     primer error. -->
                <q-input
                  dense
                  outlined
                  type="number"
                  v-model.number="settings.erase_attachment_retention_days"
                  class="col-6"
                  :rules="[
                    (v) =>
                      Number(v) >= 366 ||
                      $t('editCoreSettings.eraseAttachmentRetentionDaysHint'),
                  ]"
                  :hint="$t('editCoreSettings.eraseAttachmentRetentionDaysHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.eraseAttachmentPruneEnabled") }}
                </div>
                <div class="col-2"></div>
                <div class="col-6">
                  <q-toggle
                    v-model="settings.erase_attachment_prune_enabled"
                    :label="$t('editCoreSettings.eraseAttachmentPruneEnabled')"
                  />
                  <div class="text-caption text-grey">
                    {{ $t("editCoreSettings.eraseAttachmentPruneEnabledHint") }}
                  </div>
                </div>
              </q-card-section>

              <!-- Feature 053 ola 4 (RF-08). Nace apagado: enciende una ruta
                     SIN autenticacion en el dominio de esta instalacion. -->
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.erasePublicVerifyEnabled") }}
                </div>
                <div class="col-2"></div>
                <div class="col-6">
                  <q-toggle
                    v-model="settings.erase_public_verify_enabled"
                    :label="$t('editCoreSettings.erasePublicVerifyEnabled')"
                  />
                  <div class="text-caption text-grey">
                    {{ $t("editCoreSettings.erasePublicVerifyEnabledHint") }}
                  </div>
                </div>
              </q-card-section>
            </div>

            <div v-if="tab === 'apikeys'" class="obs-set__panel">
              <APIKeysTable />
            </div>

            <!-- SSO descartado (ADR-010, 2026-06-17): panel y SSOProvidersTable eliminados (módulo ee/sso vaciado). -->

            <!-- schedules -->
            <div v-if="tab === 'schedules'" class="obs-set__panel">
              <ScheduleTable />
            </div>

            <!-- AI Assistant (LLM OpenAI-compatible) -->
            <!-- Feature 049: Employee Monitoring. Todo APAGADO de fábrica:
                   el interruptor global no hace muestrear a nadie, solo habilita
                   a los clientes/sitios/equipos del alcance; capturas y red son
                   un escalón más y se encienden aparte. -->
            <div v-if="tab === 'monitoring'" class="obs-set__panel">
              <div class="text-subtitle2">
                {{ $t("editCoreSettings.tabEmployeeMonitoring") }}
              </div>
              <q-separator />
              <q-card-section class="q-pb-none">
                <q-toggle
                  v-model="settings.activity_monitoring_enabled"
                  :label="$t('editCoreSettings.activityMonitoring')"
                />
                <div class="text-caption text-grey">
                  {{ $t("editCoreSettings.activityMonitoringTooltip") }}
                </div>
              </q-card-section>

              <div class="text-subtitle2 q-mt-md">
                {{ $t("editCoreSettings.emScope") }}
              </div>
              <q-separator />
              <q-card-section>
                <activity-scope-table
                  :global-enabled="settings.activity_monitoring_enabled"
                />
              </q-card-section>

              <div class="text-subtitle2 q-mt-md">
                {{ $t("editCoreSettings.emSampling") }}
              </div>
              <q-separator />
              <q-card-section class="row items-center q-gutter-md">
                <q-input
                  dense
                  outlined
                  type="number"
                  style="width: 14rem"
                  v-model.number="settings.activity_interval_seg"
                  :label="$t('editCoreSettings.activityInterval')"
                  :rules="[
                    (val) =>
                      (val >= 15 && val <= 600) ||
                      $t('editCoreSettings.activityIntervalRule'),
                  ]"
                />
                <q-input
                  dense
                  outlined
                  type="number"
                  style="width: 14rem"
                  v-model.number="settings.activity_idle_seg"
                  :label="$t('editCoreSettings.activityIdle')"
                  :rules="[
                    (val) =>
                      (val >= 30 && val <= 3600) ||
                      $t('editCoreSettings.activityIdleRule'),
                  ]"
                />
                <q-checkbox
                  v-model="settings.activity_window_titles"
                  :label="$t('editCoreSettings.activityTitles')"
                >
                  <q-tooltip>
                    {{ $t("editCoreSettings.activityTitlesTooltip") }}
                  </q-tooltip>
                </q-checkbox>
              </q-card-section>
              <!-- 049-D: reuniones como actividad y jornada esperada -->
              <q-card-section class="row items-start q-gutter-md">
                <q-input
                  dense
                  outlined
                  autogrow
                  type="textarea"
                  style="width: 22rem"
                  v-model="settings.activity_always_active_patterns"
                  :label="$t('editCoreSettings.activityAlwaysActive')"
                  :hint="$t('editCoreSettings.activityAlwaysActiveHint')"
                />
                <q-input
                  dense
                  outlined
                  type="number"
                  step="0.5"
                  style="width: 14rem"
                  v-model.number="activityExpectedHours"
                  :label="$t('editCoreSettings.activityExpectedHours')"
                  :hint="$t('editCoreSettings.activityExpectedHoursHint')"
                  :rules="[
                    (val) =>
                      (val > 0 && val <= 24) ||
                      $t('editCoreSettings.activityExpectedHoursRule'),
                  ]"
                />
                <!-- 049-E: horario laboral para el filtro de los reportes -->
                <q-input
                  dense
                  outlined
                  style="width: 12rem"
                  v-model="settings.activity_work_hours"
                  :label="$t('editCoreSettings.activityWorkHours')"
                  :hint="$t('editCoreSettings.activityWorkHoursHint')"
                  :rules="[
                    (val) =>
                      /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(val || '') ||
                      $t('editCoreSettings.activityWorkHoursRule'),
                  ]"
                />
                <q-select
                  dense
                  outlined
                  multiple
                  emit-value
                  map-options
                  style="width: 20rem"
                  v-model="activityWorkDays"
                  :options="workDayOptions"
                  :label="$t('editCoreSettings.activityWorkDays')"
                />
              </q-card-section>

              <div class="text-subtitle2 q-mt-md">
                {{ $t("editCoreSettings.emVisual") }}
              </div>
              <q-separator />
              <q-card-section class="row items-center q-gutter-md">
                <q-input
                  dense
                  outlined
                  type="number"
                  style="width: 18rem"
                  v-model.number="settings.activity_screenshots_min"
                  :label="$t('editCoreSettings.activityScreenshots')"
                  :hint="$t('editCoreSettings.activityScreenshotsHint')"
                  :rules="[
                    (val) =>
                      val === 0 ||
                      (val >= 1 && val <= 240) ||
                      $t('editCoreSettings.activityScreenshotsRule'),
                  ]"
                />
              </q-card-section>

              <div class="text-subtitle2 q-mt-md">
                {{ $t("editCoreSettings.emData") }}
              </div>
              <q-separator />
              <q-card-section>
                <q-checkbox
                  v-model="settings.activity_network"
                  :label="$t('editCoreSettings.activityNetwork')"
                />
                <div class="text-caption text-grey">
                  {{ $t("editCoreSettings.activityNetworkTooltip") }}
                </div>
              </q-card-section>

              <div class="text-subtitle2 q-mt-md">
                {{ $t("editCoreSettings.emRetention") }}
              </div>
              <q-separator />
              <q-card-section class="row items-center q-gutter-md">
                <q-input
                  dense
                  outlined
                  type="number"
                  style="width: 18rem"
                  v-model.number="settings.activity_prune_days"
                  :label="$t('editCoreSettings.activityPruneDays')"
                  :hint="$t('editCoreSettings.activityPruneDaysHint')"
                  :rules="[
                    (val) =>
                      val >= 0 || $t('editCoreSettings.activityPruneDaysRule'),
                  ]"
                />
              </q-card-section>
              <q-card-section class="text-caption text-grey">
                {{ $t("editCoreSettings.emPermissionsNote") }}
              </q-card-section>
            </div>

            <div v-if="tab === 'ai'" class="obs-set__panel">
              <div class="text-subtitle2">
                {{ $t("editCoreSettings.tabAiAssistant") }}
              </div>
              <q-separator />
              <q-card-section class="row">
                <div class="col-4">{{ $t("editCoreSettings.aiApiKey") }}</div>
                <div class="col-2"></div>
                <secret-input
                  v-model="settings.open_ai_token"
                  :is-set="settings.open_ai_token_set"
                  class="col-6"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.aiBaseUrl") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.open_ai_base_url"
                  class="col-6"
                  :hint="$t('editCoreSettings.aiBaseUrlHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">{{ $t("editCoreSettings.aiModel") }}</div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  v-model="settings.open_ai_model"
                  class="col-6 obs-ui-text"
                  :hint="$t('editCoreSettings.aiModelHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.aiMaxTokens") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  type="number"
                  v-model.number="settings.open_ai_max_tokens"
                  class="col-6"
                  :rules="[
                    (val) =>
                      (!!val && val > 0) ||
                      $t('editCoreSettings.aiMaxTokensRule'),
                  ]"
                  :hint="$t('editCoreSettings.aiMaxTokensHint')"
                />
              </q-card-section>
              <q-card-section class="row">
                <div class="col-4">
                  {{ $t("editCoreSettings.aiTemperature") }}
                </div>
                <div class="col-2"></div>
                <q-input
                  dense
                  outlined
                  type="number"
                  step="0.1"
                  v-model.number="settings.open_ai_temperature"
                  class="col-6"
                  :hint="$t('editCoreSettings.aiTemperatureHint')"
                />
              </q-card-section>

              <!--
                  Feature 045: interruptor global del servidor MCP. Es otro canal:
                  el asistente del técnico usa SU modelo y SUS créditos, no el
                  token de arriba. Apagarlo corta /mcp en toda la plataforma sin
                  redeploy; quién lo usa se decide por rol (can_use_mcp).
                -->
              <div class="text-subtitle2 q-mt-md">
                {{ $t("editCoreSettings.mcpTitle") }}
              </div>
              <q-separator />
              <q-card-section>
                <q-checkbox
                  v-model="settings.mcp_enabled"
                  :label="$t('editCoreSettings.mcpEnabled')"
                />
                <div class="text-caption text-grey q-pl-sm">
                  {{ $t("editCoreSettings.mcpEnabledHint") }}
                </div>
              </q-card-section>
            </div>
          </div>
        </div>
      </component>
      <component
        :is="embedded ? 'div' : QCardSection"
        :class="embedded ? 'obs-set__bar' : 'row items-center'"
      >
        <template v-if="embedded">
          <span v-if="savable" class="obs-set__dirty" aria-live="polite">{{
            dirtyCount
              ? $t("settingsPage.unsaved", { n: dirtyCount }, dirtyCount)
              : $t("settingsPage.noChanges")
          }}</span>
          <q-space />
          <q-btn
            v-if="savable"
            outline
            no-caps
            class="obs-page__btn"
            :disable="!dirtyCount"
            :label="$t('settingsPage.reset')"
            @click="resetSettings"
          />
        </template>
        <q-btn
          v-show="
            tab === 'general' ||
            tab === 'emailalerts' ||
            tab === 'smsalerts' ||
            tab === 'meshcentral' ||
            tab === 'retention' ||
            tab === 'ai' ||
            tab === 'monitoring'
          "
          :label="$t('editCoreSettings.save')"
          color="primary"
          type="submit"
          :no-caps="embedded"
          :unelevated="embedded"
          :class="{ 'obs-page__btn': embedded }"
        />
        <q-btn
          v-show="tab === 'emailalerts'"
          :label="$t('editCoreSettings.saveAndTestEmail')"
          color="primary"
          type="submit"
          :no-caps="embedded"
          :unelevated="embedded"
          :class="{ 'obs-page__btn': embedded }"
          class="q-ml-md"
          @click="emailTest = true"
        />
        <q-btn
          v-show="tab === 'smsalerts'"
          :label="$t('editCoreSettings.saveAndTestSms')"
          color="primary"
          type="submit"
          :no-caps="embedded"
          :unelevated="embedded"
          :class="{ 'obs-page__btn': embedded }"
          class="q-ml-md"
          @click="smsTest = true"
        />
      </component>
    </q-form>
  </component>
</template>

<script>
import { openURL, QCard, QCardSection, QScrollArea } from "quasar";
import ObsSectionNav from "@/components/shell/ObsSectionNav.vue";
import ObsPageHead from "@/components/ui/ObsPageHead.vue";
import mixins from "@/mixins/mixins";
import ResetPatchPolicy from "@/components/modals/coresettings/ResetPatchPolicy.vue";
import CustomFields from "@/components/modals/coresettings/CustomFields.vue";
import KeyStoreTable from "@/components/modals/coresettings/KeyStoreTable.vue";
import URLActionsTable from "@/components/modals/coresettings/URLActionsTable.vue";
import APIKeysTable from "@/components/core/APIKeysTable.vue";
import ObserverDropdown from "@/components/ui/ObserverDropdown.vue";
import SecretInput from "@/components/ui/SecretInput.vue";
import ScheduleTable from "@/core/settings/components/ScheduleTable.vue";
import ActivityScopeTable from "@/components/modals/coresettings/ActivityScopeTable.vue";

// SSO descartado (ADR-010, 2026-06-17): el dynamic import de SSOProvidersTable
// fue eliminado junto con el módulo ee/sso (vaciado, pendiente de reimplementación).

// 050 (T032): las 13 secciones de v1 en los 5 grupos de la maqueta de ajustes.
const SECTION_GROUPS = [
  { key: "platform", items: ["general", "retention", "schedules"] },
  { key: "notifications", items: ["emailalerts", "smsalerts", "webhooks"] },
  { key: "integrations", items: ["meshcentral", "apikeys", "ai"] },
  { key: "data", items: ["customfields", "keystore", "urlactions"] },
  { key: "monitoring", items: ["monitoring"] },
];
const SECTION_LABEL = {
  general: "tabGeneral",
  emailalerts: "tabEmailAlerts",
  smsalerts: "tabSmsAlerts",
  meshcentral: "tabMeshCentral",
  customfields: "tabCustomFields",
  keystore: "tabKeyStore",
  urlactions: "tabUrlActions",
  webhooks: "tabWebHooks",
  retention: "tabRetention",
  apikeys: "tabApiKeys",
  schedules: "tabSchedules",
  ai: "tabAiAssistant",
  monitoring: "tabEmployeeMonitoring",
};
// Secciones que se guardan con el PUT /core/settings/ (las demás son tablas
// con sus propias acciones).
const SAVABLE = [
  "general",
  "emailalerts",
  "smsalerts",
  "meshcentral",
  "retention",
  "ai",
  "monitoring",
];

export default {
  name: "EditCoreSettings",
  emits: ["close"],
  props: {
    embedded: { type: Boolean, default: false },
    section: { type: String, default: null },
  },
  setup() {
    return { QCard, QCardSection, QScrollArea };
  },
  components: {
    ObsPageHead,
    ObsSectionNav,
    ActivityScopeTable,
    CustomFields,
    KeyStoreTable,
    URLActionsTable,
    APIKeysTable,
    ObserverDropdown,
    SecretInput,
    ScheduleTable,
  },
  mixins: [mixins],
  data() {
    return {
      // SSO descartado (ADR-010, 2026-06-17): flag ssoEnabled eliminado (módulo ee/sso vaciado).
      ready: false,
      policies: [],
      settings: {},
      // Copia de lo que devolvió el servidor: cuenta los cambios sin guardar y
      // permite restablecer (050, T032).
      saved: {},
      email: null,
      tab: SECTION_LABEL[this.section] ? this.section : "general",
      splitterModel: 20,
      allTimezones: [],
      emailTest: false,
      smsTest: false,
      thumbStyle: {
        right: "2px",
        borderRadius: "5px",
        backgroundColor: "var(--q-primary)",
        width: "5px",
        opacity: 0.75,
      },
      alertTemplateOptions: [],
    };
  },
  computed: {
    // 049-D: la jornada se guarda en minutos y se edita en horas.
    activityExpectedHours: {
      get() {
        const m = this.settings.activity_expected_min;
        return m ? Math.round((m / 60) * 100) / 100 : m;
      },
      set(v) {
        this.settings.activity_expected_min = Math.round(Number(v) * 60);
      },
    },
    // 049-E: días laborales "0,1,2,3,4" (0 = lunes) editados como lista.
    activityWorkDays: {
      get() {
        return String(this.settings.activity_work_days || "")
          .split(",")
          .filter((d) => d !== "")
          .map(Number);
      },
      set(v) {
        this.settings.activity_work_days = [...v]
          .sort((a, b) => a - b)
          .join(",");
      },
    },
    workDayOptions() {
      return [0, 1, 2, 3, 4, 5, 6].map((d) => ({
        value: d,
        label: this.$t(`editCoreSettings.weekday${d}`),
      }));
    },
    hosted() {
      return this.$store.state.hosted;
    },
    navGroups() {
      return SECTION_GROUPS.map((g) => ({
        key: g.key,
        label: this.$t(`settingsPage.groups.${g.key}`),
        items: g.items.map((k) => ({
          key: k,
          label: this.$t(`editCoreSettings.${SECTION_LABEL[k]}`),
        })),
      }));
    },
    sectionLabel() {
      return this.$t(`editCoreSettings.${SECTION_LABEL[this.tab]}`);
    },
    crumbs() {
      const g = SECTION_GROUPS.find((x) => x.items.includes(this.tab));
      return [
        this.$t("settingsPage.pageTitle"),
        this.$t(`settingsPage.groups.${g.key}`),
      ];
    },
    savable() {
      return SAVABLE.includes(this.tab);
    },
    dirtyCount() {
      return Object.keys(this.saved).filter(
        (k) =>
          JSON.stringify(this.settings[k]) !== JSON.stringify(this.saved[k]),
      ).length;
    },
    // Movido de data() a computed para reaccionar al cambio de idioma en caliente.
    logLevelOptions() {
      return [
        { label: this.$t("editCoreSettings.logInfo"), value: "info" },
        { label: this.$t("editCoreSettings.logWarning"), value: "warning" },
        { label: this.$t("editCoreSettings.logError"), value: "error" },
        { label: this.$t("editCoreSettings.logCritical"), value: "critical" },
      ];
    },
  },
  // SSO descartado (ADR-010, 2026-06-17): watch del tab "sso" eliminado (módulo ee/sso vaciado).
  watch: {
    section(v) {
      this.tab = SECTION_LABEL[v] ? v : "general";
    },
  },
  methods: {
    selectSection(key) {
      this.$router.push({ name: "Settings", params: { section: key } });
    },
    resetSettings() {
      this.settings = {
        ...JSON.parse(JSON.stringify(this.saved)),
        all_timezones: this.allTimezones,
      };
    },
    openURL(url) {
      openURL(url);
    },
    getCoreSettings() {
      this.$axios.get("/core/settings/").then((r) => {
        this.settings = r.data;
        this.allTimezones = Object.freeze(r.data.all_timezones);
        const saved = JSON.parse(JSON.stringify(r.data));
        delete saved.all_timezones;
        this.saved = saved;
        this.ready = true;
      });
    },
    getPolicies() {
      this.$q.loading.show();
      this.$axios
        .get("/automation/policies/")
        .then((r) => {
          this.policies = r.data.map((policy) => ({
            label: policy.name,
            value: policy.id,
          }));
          this.$q.loading.hide();
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
    getAlertTemplates() {
      this.$axios.get("alerts/templates/").then((r) => {
        this.alertTemplateOptions = r.data.map((template) => ({
          label: template.name,
          value: template.id,
        }));
      });
    },
    showResetPatchPolicy() {
      this.$q.dialog({
        component: ResetPatchPolicy,
      });
    },
    toggleAddEmail() {
      this.$q
        .dialog({
          title: this.$t("editCoreSettings.addEmailTitle"),
          prompt: {
            model: "",
            isValid: (val) => this.isValidEmail(val),
            type: "email",
          },
          cancel: true,
          ok: { label: this.$t("editCoreSettings.add"), color: "primary" },
          persistent: false,
        })
        .onOk((data) => {
          this.settings.email_alert_recipients.push(data);
        });
    },
    toggleAddSMSNumber() {
      this.$q
        .dialog({
          title: this.$t("editCoreSettings.addNumberTitle"),
          message: this.$t("editCoreSettings.addNumberMessage"),
          prompt: {
            model: "",
            // 🔴 050 V2-G01 (clase 15): el número que se teclea es un dato.
            inputClass: "mono",
          },
          html: true,
          cancel: true,
          ok: { label: this.$t("editCoreSettings.add"), color: "primary" },
          persistent: false,
        })
        .onOk((data) => {
          this.settings.sms_alert_recipients.push(data);
        });
    },
    removeEmail(email) {
      const removed = this.settings.email_alert_recipients.filter(
        (k) => k !== email,
      );
      this.settings.email_alert_recipients = removed;
    },
    removeSMSNumber(num) {
      const removed = this.settings.sms_alert_recipients.filter(
        (k) => k !== num,
      );
      this.settings.sms_alert_recipients = removed;
    },
    editSettings() {
      this.$q.loading.show();
      delete this.settings.all_timezones;
      // El input numérico vacío entrega "" y el backend espera null (campo
      // opcional): sin esto, dejar la temperatura en blanco daría 400.
      if (this.settings.open_ai_temperature === "")
        this.settings.open_ai_temperature = null;
      this.$axios
        .put("/core/settings/", this.settings)
        .then(() => {
          this.$q.loading.hide();
          if (this.emailTest) {
            this.$q.loading.show({
              message: this.$t("editCoreSettings.sendingTestEmail"),
            });
            this.$axios
              .post("/core/emailtest/")
              .then((r) => {
                this.emailTest = false;
                this.$q.loading.hide();
                this.getCoreSettings();
                this.notifySuccess(r.data, 3000);
              })
              .catch(() => {
                this.emailTest = false;
                this.$q.loading.hide();
              });
          } else if (this.smsTest) {
            this.$q.loading.show({
              message: this.$t("editCoreSettings.sendingTestSms"),
            });
            this.$axios
              .post("/core/smstest/")
              .then((r) => {
                this.smsTest = false;
                this.$q.loading.hide();
                this.getCoreSettings();
                this.notifySuccess(r.data, 3000);
              })
              .catch(() => {
                this.smsTest = false;
                this.$q.loading.hide();
              });
          } else if (this.embedded) {
            // En la página no hay diálogo que cerrar: se relee lo guardado.
            this.getCoreSettings();
            this.$store.dispatch("getDashInfo", false);
            this.notifySuccess(this.$t("editCoreSettings.settingsEdited"));
          } else {
            this.$emit("close");
            this.$store.dispatch("getDashInfo", false);
            this.notifySuccess(this.$t("editCoreSettings.settingsEdited"));
          }
        })
        .catch(() => {
          this.$q.loading.hide();
        });
    },
  },
  mounted() {
    this.getCoreSettings();
    this.getPolicies();
    this.getAlertTemplates();
  },
};
</script>
