<template>
  <!-- 050 (T027): con `embedded` es la página /scripts (sin q-bar ni cierre). -->
  <component
    :is="embedded ? 'div' : QDialog"
    ref="dialogRef"
    :class="{ 'obs-mgr': embedded }"
    @hide="onDialogHide"
  >
    <q-card
      :flat="embedded"
      :class="embedded ? 'obs-mgr__card' : 'q-dialog-plugin'"
      id="script-manager-card"
      :style="
        embedded
          ? null
          : {
              width: `${$q.screen.width - 100}px`,
              'max-width': `${$q.screen.width - 100}px`,
              height: `${$q.screen.height - 100}px`,
              'max-height': `${$q.screen.height - 100}px`,
            }
      "
    >
      <ObsSectionNav
        v-if="embedded"
        wide
        :groups="libraryGroups"
        :section="library"
        :aria-label="$t('scriptManager.title')"
        @select="selectLibrary"
      />
      <div v-if="embedded" class="obs-page obs-mgr__main">
        <ObsPageHead
          :title="$t('scriptManager.pageTitle')"
          :crumbs="[$t('scriptManager.pageTitle'), libraryLabel]"
        >
          <q-btn
            outline
            no-caps
            class="obs-page__btn"
            icon="refresh"
            :aria-label="$t('scriptManager.refresh')"
            @click="getScripts"
          />
          <q-btn
            outline
            no-caps
            class="obs-page__btn"
            :label="$t('scriptManager.scriptSnippets')"
            @click="ScriptSnippetModal"
          />
          <q-btn
            outline
            no-caps
            class="obs-page__btn"
            :label="$t('scriptManager.uploadScript')"
            @click="uploadScriptModal"
          />
          <q-btn
            unelevated
            no-caps
            color="primary"
            class="obs-page__btn"
            :label="$t('scriptManager.newScript')"
            @click="newScriptModal"
          />
        </ObsPageHead>
        <div class="obs-page__filters">
          <q-input
            v-model="search"
            dense
            outlined
            clearable
            class="obs-page__field obs-mgr__search"
            :label="$t('scriptManager.searchPlaceholder')"
            :title="$t('scriptManager.searchPlaceholder')"
          >
            <template v-slot:prepend>
              <q-icon name="search" />
            </template>
          </q-input>
          <q-btn
            no-caps
            dense
            rounded
            :outline="!showScriptTemplates"
            :unelevated="showScriptTemplates"
            :color="showScriptTemplates ? 'primary' : undefined"
            class="obs-page__chip"
            :aria-pressed="showScriptTemplates ? 'true' : 'false'"
            :label="$t('scriptManager.includeTemplates')"
            @click="setShowScriptTemplates(!showScriptTemplates)"
          />
          <q-btn
            no-caps
            dense
            rounded
            :outline="!showHiddenScripts"
            :unelevated="showHiddenScripts"
            :color="showHiddenScripts ? 'primary' : undefined"
            class="obs-page__chip"
            :aria-pressed="showHiddenScripts ? 'true' : 'false'"
            :label="$t('scriptManager.showHidden')"
            @click="showHiddenScripts = !showHiddenScripts"
          />
          <q-btn
            dense
            no-caps
            outline
            class="obs-page__chip"
            icon="view_column"
            :label="$t('scriptManager.columnsBtn')"
          >
            <q-menu>
              <q-list dense style="min-width: 220px">
                <q-item v-for="c in optionalColumns" :key="c.name" tag="label">
                  <q-item-section side>
                    <q-checkbox v-model="pageVisibleColumns" :val="c.name" />
                  </q-item-section>
                  <q-item-section>{{ c.label }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
          <q-space />
          <span class="obs-mgr__count">
            {{ libraryScripts.length }}
            {{ $t("scriptManager.countLabel") }}
          </span>
        </div>
        <q-table
          flat
          bordered
          dense
          class="obs-mgr__table"
          :rows="libraryScripts"
          :columns="pageColumns"
          :visible-columns="pageVisibleColumns"
          :loading="loading"
          :filter="search"
          :pagination="{ rowsPerPage: 0, sortBy: 'favorite', descending: true }"
          :rows-per-page-options="[0]"
          row-key="id"
          binary-state-sort
          hide-bottom
          :no-data-label="$t('scriptManager.noScriptsFound')"
        >
          <template v-slot:header-cell-favorite="props">
            <q-th :props="props" auto-width>
              <q-icon
                name="star"
                size="16px"
                :aria-label="$t('scriptManager.columnFavorites')"
              />
            </q-th>
          </template>
          <template v-slot:body="props">
            <q-tr
              :props="props"
              class="cursor-pointer"
              :class="{ 'obs-mgr__row--hidden': props.row.hidden }"
              @dblclick="
                props.row.script_type === 'builtin'
                  ? viewCodeModal(props.row)
                  : editScriptModal(props.row)
              "
            >
              <q-menu context-menu>
                <q-list dense style="min-width: 200px">
                  <q-item
                    v-for="a in rowActions(props.row)"
                    :key="a.key"
                    clickable
                    v-close-popup
                    :disable="a.disable"
                    @click="a.run"
                  >
                    <q-item-section side><q-icon :name="a.icon" /></q-item-section>
                    <q-item-section>{{ a.label }}</q-item-section>
                  </q-item>
                  <q-separator />
                  <q-item clickable v-close-popup>
                    <q-item-section>{{ $t("scriptsCommon.close") }}</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
              <q-td key="favorite" :props="props" auto-width @click.stop>
                <!-- 050 (T030, G05): el botón queda neutro (también su hover);
                     solo la estrella de un favorito va en ámbar (excepción b). -->
                <q-btn
                  flat
                  dense
                  round
                  size="sm"
                  class="obs-mgr__star"
                  :aria-label="
                    props.row.favorite
                      ? $t('scriptManager.removeFavorite')
                      : $t('scriptManager.addFavorite')
                  "
                  @click="favoriteScript(props.row)"
                >
                  <q-icon
                    :name="props.row.favorite ? 'star' : 'star_outline'"
                    :color="props.row.favorite ? 'warning' : undefined"
                  />
                </q-btn>
              </q-td>
              <q-td key="name" :props="props">
                <div class="obs-mgr__name obs-mgr__name--cell">
                  <img
                    v-if="props.row.script_type === 'builtin'"
                    class="obs-brand-mark vertical-middle q-mr-xs"
                    :src="ormmMark"
                    style="height: 16px; width: 16px"
                    :alt="$t('scriptManager.templateMarkTip')"
                  />{{ props.row.name }}
                </div>
                <div class="obs-mgr__desc"><template v-for="(t, i) in trozosTexto(props.row.description)" :key="i"><span v-if="t.nw" class="obs-nowrap obs-token-entero">{{ t.s }}</span><template v-else>{{ t.s }}</template></template></div>
              </q-td>
              <q-td key="shell" :props="props">{{ etiquetaShell(props.row.shell) }}</q-td>
              <q-td key="supported_platforms" :props="props">{{
                platformsLabel(props.row)
              }}</q-td>
              <q-td key="category" :props="props">
                <span class="obs-mgr__cat"><template
                  v-for="(parte, i) in partesCategoria(props.row.category || $t('scriptManager.uncategorized'))"
                  :key="i"
                ><wbr v-if="i" />{{ parte }}</template></span>
              </q-td>
              <q-td key="desc" :props="props">
                <span class="obs-mgr__cat"><template v-for="(t, i) in trozosTexto(props.row.description)" :key="i"><span v-if="t.nw" class="obs-nowrap obs-token-entero">{{ t.s }}</span><template v-else>{{ t.s }}</template></template></span>
              </q-td>
              <!-- V2-G01 (lote BB): sin argumentos la celda muestra «—», que es
                   interfaz y va en Archivo. -->
              <q-td
                key="args"
                :props="props"
                :class="{ mono: props.row.args.length > 0 }"
              >
                <span
                  class="obs-mgr__args"
                  :title="props.row.args.join(' ')"
                  ><template v-if="props.row.args.length"><template v-for="(a, i) in props.row.args" :key="i"><span class="obs-token-entero">{{ a }}</span>{{ i < props.row.args.length - 1 ? " " : "" }}</template></template><template v-else>{{ dash }}</template></span
                >
              </q-td>
              <q-td key="default_timeout" :props="props" class="mono">{{
                `${props.row.default_timeout} s`
              }}</q-td>
              <q-td key="actions" :props="props" auto-width @click.stop>
                <q-btn
                  flat
                  dense
                  round
                  icon="more_horiz"
                  :aria-label="$t('scriptManager.rowActions')"
                >
                  <q-menu>
                    <q-list dense style="min-width: 200px">
                      <q-item
                        v-for="a in rowActions(props.row)"
                        :key="a.key"
                        clickable
                        v-close-popup
                        :disable="a.disable"
                        @click="a.run"
                      >
                        <q-item-section side><q-icon :name="a.icon" /></q-item-section>
                        <q-item-section>{{ a.label }}</q-item-section>
                      </q-item>
                      <q-separator />
                      <q-item clickable v-close-popup>
                        <q-item-section>{{ $t("scriptsCommon.close") }}</q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                </q-btn>
              </q-td>
            </q-tr>
          </template>
        </q-table>
        <p class="obs-mgr__hint">{{ $t("scriptManager.pageHint") }}</p>
      </div>
      <q-bar v-if="!embedded">
        <q-btn
          @click="getScripts"
          class="q-mr-sm"
          dense
          flat
          push
          icon="refresh"
        />{{ $t("scriptManager.title") }}
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip>{{
            $t("scriptsCommon.close")
          }}</q-tooltip>
        </q-btn>
      </q-bar>
      <div v-if="!embedded" class="row q-pt-xs q-pl-xs">
        <q-btn-dropdown
          icon="add"
          :label="$t('scriptsCommon.newBtn')"
          no-caps
          dense
          flat
        >
          <q-list dense>
            <q-item clickable v-close-popup @click="newScriptModal">
              <q-item-section side>
                <q-icon size="xs" name="add" />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ $t("scriptManager.newScript") }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-item clickable v-close-popup @click="uploadScriptModal">
              <q-item-section side>
                <q-icon size="xs" name="cloud_upload" />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{
                  $t("scriptManager.uploadScript")
                }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-btn-dropdown>
        <q-btn
          no-caps
          dense
          flat
          class="q-ml-sm"
          :label="$t('scriptManager.scriptSnippets')"
          icon="mdi-script"
          @click="ScriptSnippetModal"
        />
        <q-btn
          dense
          flat
          no-caps
          class="q-ml-sm"
          :label="
            tableView
              ? $t('scriptManager.folderView')
              : $t('scriptManager.tableViewBtn')
          "
          :icon="tableView ? 'folder' : 'list'"
          @click="tableView = !tableView"
        />
        <q-btn
          dense
          flat
          no-caps
          class="q-ml-sm"
          :label="
            showScriptTemplates
              ? $t('scriptManager.hideScriptTemplates')
              : $t('scriptManager.showScriptTemplates')
          "
          :icon="showScriptTemplates ? 'visibility_off' : 'visibility'"
          @click="setShowScriptTemplates(!showScriptTemplates)"
        />

        <q-btn
          dense
          flat
          no-caps
          class="q-ml-sm"
          :label="
            showHiddenScripts
              ? $t('scriptManager.hideHiddenScripts')
              : $t('scriptManager.showHiddenScripts')
          "
          :icon="showHiddenScripts ? 'visibility_off' : 'visibility'"
          @click="showHiddenScripts = !showHiddenScripts"
        />

        <q-space />
        <q-input
          v-model="search"
          style="width: 300px"
          :label="$t('scriptManager.search')"
          dense
          outlined
          clearable
          class="q-pr-md q-pb-xs"
        >
          <template v-slot:prepend>
            <q-icon name="search" />
          </template>
        </q-input>
      </div>
      <!-- List View -->
      <div
        v-if="!embedded && !tableView"
        class="scroll q-pl-xs"
        :style="{
          'max-height': `${$q.screen.height - 182}px`,
          'min-height': `${$q.screen.height - 382}px`,
        }"
      >
        <q-tree
          ref="folderTree"
          :nodes="tree"
          :filter="search"
          no-connectors
          node-key="id"
          v-model:expanded="expanded"
          :no-results-label="$t('scriptManager.noScriptsFound')"
          :no-nodes-label="$t('scriptManager.noScriptsFound')"
        >
          <template v-slot:header-script="props">
            <div
              class="cursor-pointer"
              @dblclick="
                props.node.script_type === 'builtin'
                  ? viewCodeModal(props.node)
                  : editScriptModal(props.node)
              "
            >
              <q-icon
                v-if="props.node.favorite"
                color="warning"
                name="star"
                size="sm"
                class="q-px-sm"
              />
              <q-icon
                v-else
                class="obs-mgr__star q-px-sm"
                name="star_outline"
                size="sm"
              />

              <!-- 🔴 050 V2-G06/V2-G08 (enmienda 2026-12-09, lote AG sobre 6ef1f7d): en la
                   vista de CARPETAS el tipo de shell seguía solo en el tooltip (fbd57fb
                   lo arregló en la vista de tabla). Cada ícono es ancla v-dato-tip. -->
              <q-icon
                v-if="props.node.shell === 'powershell'"
                v-dato-tip="$t('scriptsCommon.shellPowershell')"
                name="mdi-powershell"
                class="obs-text-muted"
              >
                <q-tooltip>{{ $t("scriptsCommon.shellPowershell") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.node.shell === 'python'"
                v-dato-tip="$t('scriptsCommon.shellPython')"
                name="mdi-language-python"
                class="obs-text-muted"
              >
                <q-tooltip>{{ $t("scriptsCommon.shellPython") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.node.shell === 'cmd'"
                v-dato-tip="$t('scriptsCommon.shellBatch')"
                name="mdi-microsoft-windows"
                class="obs-text-muted"
              >
                <q-tooltip>{{ $t("scriptsCommon.shellBatch") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.node.shell === 'shell'"
                v-dato-tip="$t('scriptsCommon.shellShell')"
                name="mdi-bash"
                class="obs-text-muted"
              >
                <q-tooltip>{{ $t("scriptsCommon.shellShell") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.node.shell === 'nushell'"
                v-dato-tip="$t('scriptsCommon.shellNushell')"
                name="mdi-code-greater-than"
                class="obs-text-muted"
              >
                <q-tooltip>{{ $t("scriptsCommon.shellNushell") }}</q-tooltip>
              </q-icon>
              <q-icon
                v-else-if="props.node.shell === 'deno'"
                v-dato-tip="$t('scriptsCommon.shellDeno')"
                name="mdi-language-typescript"
                class="obs-text-muted"
              >
                <q-tooltip>{{ $t("scriptsCommon.shellDeno") }}</q-tooltip>
              </q-icon>

              <!-- marca de plantilla propia de Observer RMM -->
              <span
                v-if="props.node.script_type === 'builtin'"
                v-dato-tip="$t('scriptManager.templateMarkTip')"
              >
                <img
                  class="obs-brand-mark vertical-middle"
                  :src="ormmMark"
                  style="height: 20px; width: 20px"
                  :alt="$t('scriptManager.templateMarkTip')"
                />
                <q-tooltip>{{ $t("scriptManager.templateMarkTip") }}</q-tooltip>
              </span>

              <span
                class="q-pl-xs text-weight-bold"
                :class="{ 'obs-text-muted': props.node.hidden }"
                >{{ props.node.name }}</span
              >
              <span class="q-pl-xs">{{ props.node.description }}</span>
              <q-btn
                flat
                dense
                round
                size="sm"
                icon="more_horiz"
                :aria-label="$t('scriptManager.rowActions')"
                @click.stop
              >
                <q-menu>
                  <q-list dense style="min-width: 200px">
                    <q-item
                      v-for="a in rowActions(props.node)"
                      :key="a.key"
                      clickable
                      v-close-popup
                      :disable="a.disable"
                      @click="a.run"
                    >
                      <q-item-section side><q-icon :name="a.icon" /></q-item-section>
                      <q-item-section>{{ a.label }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </q-btn>
            </div>

            <!-- context menu -->
            <q-menu context-menu>
              <q-list dense style="min-width: 200px">
                <q-item
                  clickable
                  v-close-popup
                  @click="viewCodeModal(props.node)"
                >
                  <q-item-section side>
                    <q-icon name="remove_red_eye" />
                  </q-item-section>
                  <q-item-section>{{
                    $t("scriptManager.viewCode")
                  }}</q-item-section>
                </q-item>

                <q-item
                  clickable
                  v-close-popup
                  @click="cloneScriptModal(props.node)"
                >
                  <q-item-section side>
                    <q-icon name="content_copy" />
                  </q-item-section>
                  <q-item-section>{{
                    $t("scriptManager.clone")
                  }}</q-item-section>
                </q-item>

                <q-item
                  clickable
                  v-close-popup
                  @click="editScriptModal(props.node)"
                  :disable="props.node.script_type === 'builtin'"
                >
                  <q-item-section side>
                    <q-icon name="edit" />
                  </q-item-section>
                  <q-item-section>{{
                    $t("scriptsCommon.edit")
                  }}</q-item-section>
                </q-item>

                <q-item
                  clickable
                  v-close-popup
                  @click="deleteScript(props.node)"
                  :disable="props.node.script_type === 'builtin'"
                >
                  <q-item-section side>
                    <q-icon name="delete" />
                  </q-item-section>
                  <q-item-section>{{
                    $t("scriptsCommon.delete")
                  }}</q-item-section>
                </q-item>

                <q-separator></q-separator>

                <q-item
                  clickable
                  v-close-popup
                  @click="favoriteScript(props.node)"
                >
                  <q-item-section side>
                    <q-icon name="star" />
                  </q-item-section>
                  <q-item-section>{{
                    props.node.favorite
                      ? $t("scriptManager.removeFavorite")
                      : $t("scriptManager.addFavorite")
                  }}</q-item-section>
                </q-item>

                <q-item
                  clickable
                  v-close-popup
                  @click="exportScript(props.node)"
                >
                  <q-item-section side>
                    <q-icon name="cloud_download" />
                  </q-item-section>
                  <q-item-section>{{
                    $t("scriptManager.downloadScript")
                  }}</q-item-section>
                </q-item>

                <q-separator />

                <q-item clickable v-close-popup @click="hideScript(props.node)">
                  <q-item-section side>
                    <q-icon
                      :name="
                        props.node.hidden ? 'visibility' : 'visibility_off'
                      "
                    />
                  </q-item-section>
                  <q-item-section>{{
                    props.node.hidden
                      ? $t("scriptManager.showScript")
                      : $t("scriptManager.hideScript")
                  }}</q-item-section>
                </q-item>

                <q-separator></q-separator>

                <q-item clickable v-close-popup>
                  <q-item-section>{{
                    $t("scriptsCommon.close")
                  }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </template>
        </q-tree>
      </div>
      <!-- 050 (V2-G15, lote T sobre 6077156): PATRÓN DE REJILLA
           (composables/rejillaTabla.js). El botón ⋯ de cada fila era una
           parada de TAB, también en las filas que el desplazamiento virtual
           sobre-renderiza fuera del contenedor, donde el anillo no se ve.
           `observer-table` no lo implementa por dentro (sólo envuelve la
           `q-table`), así que va aquí, como en `ScheduleTable.vue`. La tabla
           pasa a ser UNA parada (el host del nombre): flechas arriba/abajo
           mueven la fila con `scrollTo` por índice, la derecha llega al ⋯,
           Enter/Espacio hacen lo mismo que el doble clic y la tecla Menú abre
           el menú contextual de la fila.
           🪤 El selector de columnas puede OCULTAR el nombre, y sin él la
           tabla se quedaría sin ninguna parada. Por eso, si el nombre no está
           entre las columnas visibles, el host pasa a ser el propio ⋯, que va
           en una columna `required` y no se puede ocultar. -->
      <div
        v-if="!embedded && tableView"
        @focusin="alEntrarFoco"
        @keydown="alTeclaRejilla"
      >
        <observer-table
          ref="tablaRejilla"
          @virtual-scroll="alDesplazarVirtual"
          :virtual-scroll-item-size="33"
          :virtual-scroll-sticky-size-start="28"
          dense
          :style="{ 'max-height': `${$q.screen.height - 182}px` }"
          :rows="visibleScripts"
          :columns="columns"
          :loading="loading"
          :pagination="{ rowsPerPage: 0, sortBy: 'favorite', descending: true }"
          :filter="search"
          row-key="id"
          binary-state-sort
          virtual-scroll
          :rows-per-page-options="[0]"
          column-select
          :exclude-columns="['actions']"
          :storage-key="storageKey"
        >
          <template v-slot:header-cell-favorite="props">
            <q-th :props="props" auto-width>
              <q-icon name="star" class="obs-mgr__star" size="sm" />
            </q-th>
          </template>

          <template v-slot:header-cell-shell="props">
            <q-th :props="props" auto-width>{{
              $t("scriptManager.shell")
            }}</q-th>
          </template>

          <template v-slot:no-data>{{
            $t("scriptManager.noScriptsFound")
          }}</template>
          <template v-slot:body="props">
            <!-- Table View -->
            <q-tr
              :props="props"
              @dblclick="
                props.row.script_type === 'builtin'
                  ? viewCodeModal(props.row)
                  : editScriptModal(props.row)
              "
              class="cursor-pointer"
            >
              <!-- Context Menu -->
              <q-menu context-menu>
                <q-list dense style="min-width: 200px">
                  <q-item
                    clickable
                    v-close-popup
                    @click="viewCodeModal(props.row)"
                  >
                    <q-item-section side>
                      <q-icon name="remove_red_eye" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("scriptManager.viewCode")
                    }}</q-item-section>
                  </q-item>

                  <q-item
                    clickable
                    v-close-popup
                    @click="cloneScriptModal(props.row)"
                  >
                    <q-item-section side>
                      <q-icon name="content_copy" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("scriptManager.clone")
                    }}</q-item-section>
                  </q-item>

                  <q-item
                    clickable
                    v-close-popup
                    @click="editScriptModal(props.row)"
                    :disable="props.row.script_type === 'builtin'"
                  >
                    <q-item-section side>
                      <q-icon name="edit" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("scriptsCommon.edit")
                    }}</q-item-section>
                  </q-item>

                  <q-item
                    clickable
                    v-close-popup
                    @click="deleteScript(props.row)"
                    :disable="props.row.script_type === 'builtin'"
                  >
                    <q-item-section side>
                      <q-icon name="delete" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("scriptsCommon.delete")
                    }}</q-item-section>
                  </q-item>

                  <q-separator></q-separator>

                  <q-item
                    clickable
                    v-close-popup
                    @click="favoriteScript(props.row)"
                  >
                    <q-item-section side>
                      <q-icon name="star" />
                    </q-item-section>
                    <q-item-section>{{
                      props.row.favorite
                        ? $t("scriptManager.removeFavorite")
                        : $t("scriptManager.addFavorite")
                    }}</q-item-section>
                  </q-item>

                  <q-item
                    clickable
                    v-close-popup
                    @click="exportScript(props.row)"
                  >
                    <q-item-section side>
                      <q-icon name="cloud_download" />
                    </q-item-section>
                    <q-item-section>{{
                      $t("scriptManager.downloadScript")
                    }}</q-item-section>
                  </q-item>

                  <q-separator />

                  <q-item
                    clickable
                    v-close-popup
                    @click="hideScript(props.row)"
                  >
                    <q-item-section side>
                      <q-icon
                        :name="
                          props.row.hidden ? 'visibility' : 'visibility_off'
                        "
                      />
                    </q-item-section>
                    <q-item-section>{{
                      props.row.hidden
                        ? $t("scriptManager.showScript")
                        : $t("scriptManager.hideScript")
                    }}</q-item-section>
                  </q-item>

                  <q-separator></q-separator>

                  <q-item clickable v-close-popup>
                    <q-item-section>{{
                      $t("scriptsCommon.close")
                    }}</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
              <!-- favorite -->
              <q-td key="favorite" :props="props">
                <q-icon
                  v-if="props.row.favorite"
                  color="warning"
                  name="star"
                  size="sm"
                />
              </q-td>
              <!-- shell icon -->
              <!-- 🔴 050 V2-G06/V2-G08 (enmienda 2026-12-09, tanda wf_5fd58e73-9a6 sobre
                   cb47239): el tipo de shell solo vivía en el tooltip del ícono; cada ícono
                   es ancla v-dato-tip (tabindex -1 en la rejilla, flechas, tooltip al foco). -->
              <q-td key="shell" :props="props">
                <q-icon
                  v-if="props.row.shell === 'powershell'"
                  v-dato-tip="$t('scriptsCommon.shellPowershell')"
                  name="mdi-powershell"
                  class="obs-text-muted"
                  size="sm"
                >
                  <q-tooltip>{{
                    $t("scriptsCommon.shellPowershell")
                  }}</q-tooltip>
                </q-icon>
                <q-icon
                  v-else-if="props.row.shell === 'python'"
                  v-dato-tip="$t('scriptsCommon.shellPython')"
                  name="mdi-language-python"
                  class="obs-text-muted"
                  size="sm"
                >
                  <q-tooltip>{{ $t("scriptsCommon.shellPython") }}</q-tooltip>
                </q-icon>
                <q-icon
                  v-else-if="props.row.shell === 'cmd'"
                  v-dato-tip="$t('scriptsCommon.shellBatch')"
                  name="mdi-microsoft-windows"
                  class="obs-text-muted"
                  size="sm"
                >
                  <q-tooltip>{{ $t("scriptsCommon.shellBatch") }}</q-tooltip>
                </q-icon>
                <q-icon
                  v-else-if="props.row.shell === 'shell'"
                  v-dato-tip="$t('scriptsCommon.shellShell')"
                  size="sm"
                  name="mdi-bash"
                  class="obs-text-muted"
                >
                  <q-tooltip>{{ $t("scriptsCommon.shellShell") }}</q-tooltip>
                </q-icon>
                <q-icon
                  v-else-if="props.row.shell === 'nushell'"
                  v-dato-tip="$t('scriptsCommon.shellNushell')"
                  size="sm"
                  name="mdi-code-greater-than"
                  class="obs-text-muted"
                >
                  <q-tooltip>{{ $t("scriptsCommon.shellNushell") }}</q-tooltip>
                </q-icon>
                <q-icon
                  v-else-if="props.row.shell === 'deno'"
                  v-dato-tip="$t('scriptsCommon.shellDeno')"
                  size="sm"
                  name="mdi-language-typescript"
                  class="obs-text-muted"
                >
                  <q-tooltip>{{ $t("scriptsCommon.shellDeno") }}</q-tooltip>
                </q-icon>
              </q-td>
              <!-- supported platforms -->
              <q-td key="supported_platforms" :props="props">
                <q-badge
                  v-if="
                    !props.row.supported_platforms ||
                    props.row.supported_platforms.length === 0
                  "
                  color="grey"
                  class="obs-chip-neutral"
                  >{{ $t("scriptManager.platformAll") }}</q-badge
                >
                <q-badge
                  v-else
                  v-for="plat in props.row.supported_platforms"
                  :key="plat"
                  color="grey"
                  class="obs-chip-neutral q-pr-xs"
                  >{{ etiquetaPlataforma(plat) }}</q-badge
                >
              </q-td>
              <!-- name -->
              <q-td
                key="name"
                :props="props"
                :class="{ 'obs-text-muted': props.row.hidden }"
              >
                <!-- marca de plantilla propia de Observer RMM -->
                <img
                  v-if="props.row.script_type === 'builtin'"
                  class="obs-brand-mark vertical-middle"
                  :src="ormmMark"
                  style="height: 20px; width: 20px"
                  :alt="$t('scriptManager.templateMarkTip')"
                />
                <!-- Host enfocable de la fila: la ÚNICA parada de tabulador de
                     la tabla. -->
                <!-- 050 (lote AD): el ID del script solo vive en el tooltip del
                     q-td; el host lo abre con foco y lo lleva en aria-label. -->
                <span
                  class="obs-rej__host obs-pliega"
                  :data-fila="props.rowIndex"
                  :tabindex="props.rowIndex === filaFoco ? 0 : -1"
                  v-dato-tip:padre="
                    `${props.row.name} · ${$t('scriptManager.idLabel', {
                      id: props.row.id,
                    })}`
                  "
                  @focus="filaFoco = props.rowIndex"
                  @keydown.enter.prevent="abrirFila(props.row)"
                  @keydown.space.prevent="abrirFila(props.row)"
                  >{{ props.row.name }}</span
                >
                <!-- 🔴 050 V2-G08 (tanda wf_004bff55-e9d sobre 2e0db1a): el nombre se
                     cortaba en JS a 50 caracteres y su único canal era un tooltip
                     que el tooltip «ID: N» (mismo q-td, 600 ms) tapaba en 10/10
                     filas reales. 🟡 V2-G06 (lote X, F4): el nombre va entero y
                     pliega (obs-pliega en el host); queda un solo tooltip, el ID. -->
                <!-- 🔴 050 V2-G01 clase 10 (tanda wf_5fd58e73-9a6 sobre cb47239): el
                     id generado va en Mono y el rótulo «ID:» en Archivo. -->
                <q-tooltip :delay="600"
                  ><i18n-t keypath="scriptManager.idLabel" tag="span"
                    ><template #id
                      ><span class="mono">{{ props.row.id }}</span></template
                    ></i18n-t
                  ></q-tooltip
                >
              </q-td>
              <!-- args -->
              <q-td key="args" :props="props" class="mono">
                <!-- 🟡 050 V2-G06 (lote X sobre 2e0db1a, F4): entero y plegado; el
                     tooltip con el valor completo deja de hacer falta. -->
                <span v-if="props.row.args.length > 0" class="obs-pliega">
                  {{ props.row.args.toString() }}
                </span>
              </q-td>

              <q-td key="category" :props="props">{{
                props.row.category
              }}</q-td>
              <!-- 🟡 050 V2-G06 (lote X sobre 2e0db1a, F4): entera y plegada. -->
              <q-td key="desc" :props="props">
                <span class="obs-pliega">{{ props.row.description }}</span>
              </q-td>
              <q-td key="default_timeout" :props="props" class="mono">{{
                props.row.default_timeout
              }}</q-td>
              <q-td key="actions" :props="props" auto-width @click.stop>
                <!-- Con el nombre visible es un control más de la fila
                     (`tabindex="-1"`, se llega con la flecha derecha); con el
                     nombre oculto es el host. -->
                <q-btn
                  flat
                  dense
                  round
                  icon="more_horiz"
                  :aria-label="$t('scriptManager.rowActions')"
                  :class="{ 'obs-rej__host': !nombreVisible(props.cols) }"
                  :data-fila="
                    nombreVisible(props.cols) ? undefined : props.rowIndex
                  "
                  :tabindex="
                    !nombreVisible(props.cols) && props.rowIndex === filaFoco
                      ? 0
                      : -1
                  "
                  @focus="filaFoco = props.rowIndex"
                >
                  <q-menu>
                    <q-list dense style="min-width: 200px">
                      <q-item
                        v-for="a in rowActions(props.row)"
                        :key="a.key"
                        clickable
                        v-close-popup
                        :disable="a.disable"
                        @click="a.run"
                      >
                        <q-item-section side
                          ><q-icon :name="a.icon"
                        /></q-item-section>
                        <q-item-section>{{ a.label }}</q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                </q-btn>
              </q-td>
              <q-td></q-td>
            </q-tr>
          </template>
        </observer-table>
      </div>
    </q-card>
  </component>
</template>

<script>
// composition imports
import { ref, computed, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useStore } from "vuex";
import { QDialog, useQuasar, useDialogPluginComponent, exportFile } from "quasar";
import { useStorage } from "@vueuse/core";
import {
  fetchScripts,
  editScript,
  downloadScript,
  removeScript,
} from "@/api/scripts";
import {
  etiquetaDe,
  CLAVES_SHELL,
  CLAVES_PLATAFORMA,
} from "@/utils/etiquetas";
import { notifySuccess } from "@/utils/notify";
import { usarRejillaTabla } from "@/composables/rejillaTabla";

// ui imports
import ScriptUploadModal from "@/components/scripts/ScriptUploadModal.vue";
import ScriptFormModal from "@/components/scripts/ScriptFormModal.vue";
import ScriptSnippets from "@/components/scripts/ScriptSnippets.vue";
import ObserverTable from "@/core/dashboard/ui/ObserverTable.vue";
import ObsSectionNav from "@/components/shell/ObsSectionNav.vue";
import ObsPageHead from "@/components/ui/ObsPageHead.vue";

import ormmMark from "@/assets/ormm_mark_128.png";

export default {
  name: "ScriptManager",
  components: {
    ObserverTable,
    ObsSectionNav,
    ObsPageHead,
  },
  props: {
    // 050 (T027): página /scripts en vez de diálogo.
    embedded: { type: Boolean, default: false },
  },
  emits: [...useDialogPluginComponent.emits],
  setup(props) {
    // setup vuex store
    const store = useStore();
    const showScriptTemplates = computed(() => store.state.showScriptTemplates);

    // setup quasar plugins
    const { dialogRef, onDialogHide } = useDialogPluginComponent();
    const $q = useQuasar();

    // i18n
    const { t } = useI18n();

    // table columns (computed for language reactivity)
    const columns = computed(() => [
      {
        name: "favorite",
        label: t("scriptManager.columnFavorites"),
        field: "favorite",
        align: "left",
        sortable: true,
      },
      {
        name: "shell",
        label: t("scriptManager.shell"),
        field: "shell",
        align: "left",
        sortable: true,
      },
      {
        name: "supported_platforms",
        label: t("scriptManager.columnPlatforms"),
        field: "supported_platforms",
        align: "left",
        sortable: true,
      },
      {
        // 🔴 050 V2-G06 (sondas 107dcc3): en el diálogo a 1280 la tabla medía 1286 px en
        // 1178 por dos columnas en nowrap (cabecera del tiempo de espera, 284 px, y
        // Categoría, 251 px) y Nombre quedaba en 77 px partido en 3 líneas. Las
        // cabeceras pliegan, Categoría pliega y Nombre tiene un piso de ancho.
        name: "name",
        label: t("scriptsCommon.name"),
        field: "name",
        align: "left",
        sortable: true,
        style: "min-width: 200px",
        headerStyle: "min-width: 200px",
      },
      {
        name: "args",
        label: t("scriptManager.columnDefaultArgs"),
        field: "args",
        align: "left",
        sortable: true,
      },
      {
        name: "category",
        label: t("scriptsCommon.category"),
        field: "category",
        align: "left",
        sortable: true,
        classes: "obs-pliega",
        style: "white-space: normal; min-width: 110px",
      },
      {
        name: "desc",
        label: t("scriptsCommon.description"),
        field: "description",
        align: "left",
        sortable: false,
      },
      {
        name: "default_timeout",
        label: t("scriptManager.columnDefaultTimeout"),
        field: "default_timeout",
        align: "left",
        sortable: true,
        headerStyle: "white-space: normal; min-width: 110px",
      },
      { name: "actions", label: "", field: "id", align: "right", required: true },
    ]);

    // script manager logic
    const scripts = ref([]);
    const showHiddenScripts = ref(false);

    async function getScripts() {
      loading.value = true;
      try {
        scripts.value = await fetchScripts({ showHiddenScripts: true });
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    async function favoriteScript(script) {
      loading.value = true;
      const notifyText = !script.favorite
        ? t("scriptManager.scriptFavorited")
        : t("scriptManager.scriptUnfavorited");
      try {
        await editScript({
          id: script.id,
          favorite: !script.favorite,
        });
        await getScripts();
        notifySuccess(notifyText);
      } catch (e) {}

      loading.value = false;
    }

    async function hideScript(script) {
      loading.value = true;
      const notifyText = !script.hidden
        ? t("scriptManager.scriptHidden")
        : t("scriptManager.scriptUnhidden");
      try {
        await editScript({
          id: script.id,
          hidden: !script.hidden,
        });
        await getScripts();
        notifySuccess(notifyText);
      } catch (e) {}

      loading.value = false;
    }

    function deleteScript(script) {
      $q.dialog({
        // 050 (V2-S05, tanda wf_09998b8f-910): confirmación destructiva ⇒ «!» neutro.
        class: "obs-dialog-danger",
        title: t("scriptManager.deleteTitle", { name: script.name }),
        cancel: true,
        ok: { label: t("scriptsCommon.delete"), color: "primary" },
      }).onOk(async () => {
        loading.value = true;
        try {
          const data = await removeScript(script.id);
          notifySuccess(data);
          getScripts();
        } catch (e) {}

        loading.value = false;
      });
    }

    async function exportScript(script) {
      loading.value = true;

      try {
        const { code, filename } = await downloadScript(script.id);
        exportFile(filename, new Blob([code]), {
          mimeType: "text/plain;charset=utf-8",
        });
      } catch (e) {
        console.error(e);
      }
      loading.value = false;
    }

    // table and tree view setup
    const storageKey = "scriptmanager_";
    const search = ref("");
    const tableView = useStorage(`${storageKey}tableView`, true);
    const expanded = useStorage(`${storageKey}expanded`, []);
    const loading = ref(false);

    // 050 (V2-G15, lote T sobre 6077156): rejilla de teclado sobre la tabla
    // virtual. 🪤 `observer-table` envuelve la `q-table` y no la expone: el
    // `scrollTo` por índice y `filteredSortedRows` viven en su `ref` interno
    // `observerTable` (igual que en `ScheduleTable.vue`).
    const tablaRejilla = ref(null);
    const qTablaRejilla = computed(
      () => tablaRejilla.value?.$refs?.observerTable ?? null,
    );
    const { filaFoco, alEntrarFoco, alTeclaRejilla, alDesplazarVirtual } =
      usarRejillaTabla({
        refTabla: qTablaRejilla,
        filas: () => visibleScripts.value,
      });

    // Si el selector de columnas ocultó el nombre, el host es el ⋯.
    function nombreVisible(cols) {
      return (cols || []).some((c) => c.name === "name");
    }

    // Enter/Espacio sobre el host: lo mismo que el doble clic de la fila.
    function abrirFila(row) {
      if (row.script_type === "builtin") viewCodeModal(row);
      else editScriptModal(row);
    }

    const visibleScripts = computed(() => {
      if (showHiddenScripts.value) {
        return showScriptTemplates.value
          ? scripts.value
          : scripts.value.filter((i) => i.script_type !== "builtin");
      } else {
        return showScriptTemplates.value
          ? scripts.value.filter((i) => !i.hidden)
          : scripts.value.filter(
              (i) => i.script_type !== "builtin" && !i.hidden,
            );
      }
    });

    const categories = computed(() => {
      let list = [];
      visibleScripts.value.forEach((script) => {
        if (!!script.category && !list.includes(script.category)) {
          list.push(script.category);
        }
      });
      return list;
    });

    const tree = computed(() => {
      if (tableView.value || visibleScripts.value.length === 0) {
        return [];
      } else {
        let nodes = [];

        // copy scripts and categories to new array
        let scriptsTemp = Object.assign([], visibleScripts.value);
        let categoriesTemp = Object.assign([], categories.value);

        // add Unassigned category
        categoriesTemp.push("Unassigned");

        const sortedCategories = categoriesTemp.sort();

        // sort by name property
        const sortedScripts = scriptsTemp.sort(function (a, b) {
          const nameA = a.name.toUpperCase();
          const nameB = b.name.toUpperCase();

          if (nameA < nameB) {
            return -1;
          }
          if (nameA > nameB) {
            return 1;
          }
          // names must be equal
          return 0;
        });

        sortedCategories.forEach((category) => {
          let temp = {
            icon: "folder",
            label: category === "Unassigned" ? t("scriptManager.unassigned") : category,
            selectable: false,
            id: category,
            children: [],
          };

          for (let x = 0; x < sortedScripts.length; x++) {
            if (sortedScripts[x].category === category) {
              temp.children.push({
                label: sortedScripts[x].name,
                header: "script",
                ...sortedScripts[x],
              });
            } else if (
              category === "Unassigned" &&
              !sortedScripts[x].category
            ) {
              temp.children.push({
                label: sortedScripts[x].name,
                header: "script",
                ...sortedScripts[x],
              });
            }
          }

          nodes.push(temp);
        });

        return nodes;
      }
    });

    // 050 (T027): página /scripts. La navegación lateral por biblioteca y
    // categoría reemplaza la vista de carpetas; filtra lo que ya se ve.
    // La biblioteca o categoría elegida vive en la URL (/scripts/:library?).
    const route = useRoute();
    const router = useRouter();
    const library = ref(
      (props.embedded && route.params.library) || "all",
    );
    if (props.embedded) {
      watch(
        () => route.params.library,
        (v) => (library.value = v || "all"),
      );
    }
    function selectLibrary(key) {
      router.replace({
        name: "Scripts",
        params: { library: key === "all" ? undefined : key },
      });
    }
    const UNCAT = "__none__";
    const libraryFilters = {
      all: () => true,
      favorites: (s) => s.favorite,
      own: (s) => s.script_type !== "builtin",
    };
    function inLibrary(s, key) {
      if (libraryFilters[key]) return libraryFilters[key](s);
      if (key === `cat:${UNCAT}`) return !s.category;
      return key.startsWith("cat:") && s.category === key.slice(4);
    }
    const libraryScripts = computed(() =>
      visibleScripts.value.filter((s) => inLibrary(s, library.value)),
    );
    const libraryGroups = computed(() => {
      const count = (key) =>
        visibleScripts.value.filter((s) => inLibrary(s, key)).length;
      // Categorías en una lista plana como la maqueta. Las «Prefijo (X):Nombre»
      // se rotulan «Nombre (X)» para que se lean completas; el title lleva el
      // nombre entero.
      const short = (c) => {
        const i = c.lastIndexOf(":");
        if (i < 0) return c;
        const pre = c.slice(0, i);
        const m = pre.match(/\(([^)]*)\)\s*$/);
        return `${c.slice(i + 1)} (${m ? m[1] : pre})`;
      };
      const cats = [...categories.value]
        .map((c) => ({ key: `cat:${c}`, label: short(c), full: c }))
        .sort((a, b) => a.label.localeCompare(b.label));
      return [
        {
          key: "library",
          label: t("scriptManager.libraryGroup"),
          items: [
            { key: "all", label: t("scriptManager.libAll") },
            { key: "favorites", label: t("scriptManager.libFavorites") },
            { key: "own", label: t("scriptManager.libOwn") },
          ].map((i) => ({ ...i, count: count(i.key) })),
        },
        {
          key: "categories",
          label: t("scriptManager.categoriesGroup"),
          items: [
            ...cats,
            { key: `cat:${UNCAT}`, label: t("scriptManager.uncategorized") },
          ].map((i) => ({ ...i, count: count(i.key) })),
        },
      ];
    });
    const libraryLabel = computed(() => {
      for (const g of libraryGroups.value) {
        const it = g.items.find((i) => i.key === library.value);
        if (it) return it.full || it.label;
      }
      return "";
    });
    const pageColumns = computed(() => [
      { name: "favorite", label: t("scriptManager.columnFavorites"), field: "favorite", align: "left", sortable: true },
      { name: "name", label: t("scriptsCommon.name"), field: "name", align: "left", sortable: true },
      { name: "shell", label: t("scriptManager.shell"), field: "shell", align: "left", sortable: true },
      { name: "supported_platforms", label: t("scriptManager.columnPlatforms"), field: (r) => (r.supported_platforms || []).join(", "), align: "left", sortable: true },
      { name: "category", label: t("scriptsCommon.category"), field: "category", align: "left", sortable: true },
      { name: "desc", label: t("scriptsCommon.description"), field: "description", align: "left" },
      { name: "args", label: t("scriptManager.columnArgsShort"), field: (r) => r.args.join(" "), align: "left", sortable: true },
      { name: "default_timeout", label: t("scriptManager.columnTimeoutShort"), field: "default_timeout", align: "left", sortable: true },
      { name: "actions", label: "", field: "id", align: "right", required: true },
    ]);
    // Selector de columnas (el ⋯ de la cabecera de la v1); la descripción ya
    // va bajo el nombre, así que su columna parte oculta.
    const FIXED = ["actions"];
    const optionalColumns = computed(() =>
      pageColumns.value.filter((c) => !FIXED.includes(c.name)),
    );
    const pageVisibleColumns = useStorage(`${storageKey}page_columns_v2`, [
      "favorite",
      "name",
      "shell",
      "supported_platforms",
      "category",
      "args",
      "default_timeout",
    ]);
    // V2-G07: la categoría («(Todos):Almacenamiento») solo puede saltar de
    // línea después de «:», nunca a mitad de palabra.
    function partesCategoria(cat) {
      return String(cat).split(/(?<=:)/);
    }
    // V2-G07 (tanda 2026-11-22): el navegador ofrece un salto entre «=» y «<»
    // y partía «SERIAL=<valor>» en la descripción; un token con =, < o > es
    // código y se pinta entero.
    // V2-G06 (lote AY sobre 59f2e38): un token con «=», «<» o «>» no se parte, pero
    // tampoco se monta sobre las columnas vecinas: va en .obs-token-entero, entero y
    // con scroll propio cuando no cabe en los 260 px de la descripción.
    // 050 (d8, V2-G07): el navegador también ofrece un salto junto a una raya
    // pegada a la palabra («—si es por volumen—») y dejaba «—» al final de una
    // línea y «si» al comienzo de la otra. Un token con raya pegada va entero.
    function trozosTexto(txt) {
      return String(txt ?? "")
        .split(/(\s+)/)
        .filter((x) => x !== "")
        .map((x) => ({
          s: x,
          nw: (/[=<>]/.test(x) || /\S[—–]|[—–]\S/.test(x)) && !/\s/.test(x),
        }));
    }

    // 050 (V2-G09, lote BA sobre 11c7bae): shell y plataformas son conjuntos
    // cerrados (ScriptShell, AgentPlat). La página /scripts pintaba el shell en
    // crudo («cmd») y las plataformas solo capitalizadas («Darwin»). Shell con
    // los mismos rótulos que sus íconos; plataforma con su nombre (macOS).
    function etiquetaShell(val) {
      return etiquetaDe(t, CLAVES_SHELL, val);
    }
    function etiquetaPlataforma(val) {
      return etiquetaDe(t, CLAVES_PLATAFORMA, val);
    }
    function platformsLabel(row) {
      const p = row.supported_platforms || [];
      return p.length ? p.map(etiquetaPlataforma).join(", ") : t("scriptManager.platformAll");
    }
    // Las 7 acciones de fila de la v1 (menú contextual), también en el botón ⋯.
    function rowActions(row) {
      const builtin = row.script_type === "builtin";
      return [
        { key: "view", icon: "remove_red_eye", label: t("scriptManager.viewCode"), run: () => viewCodeModal(row) },
        { key: "clone", icon: "content_copy", label: t("scriptManager.clone"), run: () => cloneScriptModal(row) },
        { key: "edit", icon: "edit", label: t("scriptsCommon.edit"), disable: builtin, run: () => editScriptModal(row) },
        { key: "delete", icon: "delete", label: t("scriptsCommon.delete"), disable: builtin, run: () => deleteScript(row) },
        {
          key: "favorite",
          icon: "star",
          label: row.favorite ? t("scriptManager.removeFavorite") : t("scriptManager.addFavorite"),
          run: () => favoriteScript(row),
        },
        { key: "download", icon: "cloud_download", label: t("scriptManager.downloadScript"), run: () => exportScript(row) },
        {
          key: "hide",
          icon: row.hidden ? "visibility" : "visibility_off",
          label: row.hidden ? t("scriptManager.showScript") : t("scriptManager.hideScript"),
          run: () => hideScript(row),
        },
      ];
    }

    // dialog open functions
    function viewCodeModal(script) {
      $q.dialog({
        component: ScriptFormModal,
        componentProps: {
          script: script,
          readonly: true,
        },
      });
    }

    function newScriptModal() {
      $q.dialog({
        component: ScriptFormModal,
        componentProps: {
          categories: categories.value,
          readonly: false,
        },
      }).onOk(() => {
        getScripts();
      });
    }

    function editScriptModal(script) {
      $q.dialog({
        component: ScriptFormModal,
        componentProps: {
          script: script,
          categories: categories.value,
          readonly: false,
        },
      }).onOk(() => {
        getScripts();
      });
    }

    function cloneScriptModal(script) {
      $q.dialog({
        component: ScriptFormModal,
        componentProps: {
          script: script,
          categories: categories.value,
          readonly: false,
          clone: true,
        },
      }).onOk(() => {
        getScripts();
      });
    }

    function uploadScriptModal() {
      $q.dialog({
        component: ScriptUploadModal,
        componentProps: {
          categories: categories.value,
        },
      }).onOk(() => {
        getScripts();
      });
    }

    function ScriptSnippetModal() {
      $q.dialog({
        component: ScriptSnippets,
      });
    }

    // component life cycle hooks
    onMounted(getScripts);

    return {
      partesCategoria,
      trozosTexto,
      // reactive data
      search,
      tableView,
      expanded,
      loading,
      showScriptTemplates,
      showHiddenScripts,
      ormmMark,

      // computed
      visibleScripts,

      // non-reactive data
      columns,
      storageKey,

      // api methods
      getScripts,
      deleteScript,
      favoriteScript,
      hideScript,
      exportScript,

      // dialog methods
      viewCodeModal,
      newScriptModal,
      editScriptModal,
      cloneScriptModal,
      uploadScriptModal,
      ScriptSnippetModal,

      // table and tree view methods
      tree,

      // 050 (V2-G15): rejilla de teclado
      tablaRejilla,
      filaFoco,
      alEntrarFoco,
      alTeclaRejilla,
      alDesplazarVirtual,
      nombreVisible,
      abrirFila,
      setShowScriptTemplates: (show) =>
        store.dispatch("setShowScriptTemplates", show),

      // helper methods
      etiquetaShell,
      etiquetaPlataforma,

      // 050 (T027): página
      QDialog,
      dash: "—",
      library,
      selectLibrary,
      optionalColumns,
      pageVisibleColumns,
      libraryGroups,
      libraryLabel,
      libraryScripts,
      pageColumns,
      platformsLabel,
      rowActions,

      // quasar dialog plugin
      dialogRef,
      onDialogHide,
    };
  },
};
</script>
