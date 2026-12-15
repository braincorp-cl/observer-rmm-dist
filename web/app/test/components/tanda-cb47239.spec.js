// 050 · 🔴 de la tanda wf_5fd58e73-9a6 sobre cb47239 (2026-12-13).
//
// 1. G06/G08 (enmienda 2026-12-09): datos que solo vivían en un tooltip o en un
//    title pasan a un ancla enfocable (v-dato-tip): acciones pendientes de
//    AgentTable, tipo de shell de ScriptSnippets y ScriptManager, estado del
//    punto de salud de ContextColumn y nombre completo de categoría en
//    ObsSectionNav (v-dato-tip.opcional, inerte cuando no hay dato oculto).
// 2. G08: QSelect con encabezados de categoría: Enter elegía el encabezado y el
//    chip mostraba «[object Object]». Los encabezados van deshabilitados.
// 3. G06 a 1024: la columna de contexto superpuesta arranca bajo la cabecera y
//    Escape la cierra devolviendo el foco al botón.
// 4. G05 (decisión del usuario 2026-12-13): casilla marcada y deshabilitada en
//    el gris neutro.
// 5. G01 clase 10: el id de «ID: N» va en Mono, el rótulo en Archivo.
import { describe, it, expect, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { QSelect } from "quasar";
import messages from "@/i18n";
import ObsSectionNav from "@/components/shell/ObsSectionNav.vue";
import ObserverDropdown from "@/components/ui/ObserverDropdown.vue";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(AQUI, "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");
const i18n = () =>
  createI18n({ legacy: false, globalInjection: true, locale: "es", messages });

let w;
afterEach(() => {
  if (w) w.unmount();
  w = null;
  document.body.innerHTML = "";
});

describe("ObsSectionNav: nombre completo alcanzable con el foco", () => {
  const grupos = [
    {
      key: "g",
      items: [
        { key: "a", label: "Nombre (X)", full: "Prefijo (X):Nombre", count: 3 },
        { key: "b", label: "Igual", full: "Igual", count: 0 },
        { key: "c", label: "Sin full" },
      ],
    },
  ];
  it("el ítem con nombre oculto es ancla con aria-label y tooltip; los demás no", () => {
    w = mount(ObsSectionNav, {
      attachTo: document.body,
      props: { groups: grupos, section: "a" },
      global: { plugins: [i18n()] },
    });
    const items = [...document.querySelectorAll(".obs-secnav__item")];
    expect(items.length).toBe(3);
    expect(items[0].hasAttribute("data-obs-dato-tip")).toBe(true);
    expect(items[0].getAttribute("aria-label")).toBe("Prefijo (X):Nombre · 3");
    for (const i of [1, 2]) {
      expect(items[i].hasAttribute("data-obs-dato-tip")).toBe(false);
      expect(items[i].hasAttribute("aria-label")).toBe(false);
    }
    // ya no queda el title (no es canal: enmienda del 13-nov)
    expect(document.querySelectorAll(".obs-secnav__label[title]").length).toBe(0);
  });
});

describe("ObserverDropdown: los encabezados de categoría no se eligen", () => {
  it("option-disable marca los encabezados y respeta disable", () => {
    w = mount(ObserverDropdown, {
      props: {
        modelValue: [],
        multiple: true,
        mapOptions: true,
        options: [{ category: "Cliente A" }, { label: "Sitio 1", value: 1 }],
      },
      global: { plugins: [i18n()] },
    });
    const fn = w.findComponent(QSelect).props("optionDisable");
    expect(typeof fn).toBe("function");
    expect(fn({ category: "Cliente A" })).toBe(true);
    expect(fn({ label: "Sitio 1", value: 1 })).toBe(false);
    expect(fn({ label: "X", value: 2, disable: true })).toBe(true);
  });
});

describe("dato solo en tooltip: anclas nuevas (fuente)", () => {
  it("AgentTable: el ícono de acciones pendientes es ancla con Enter", () => {
    const s = fuente("components/AgentTable.vue");
    const bloque = s.slice(s.indexOf('key="pendingactions"'), s.indexOf("<!-- needs reboot -->"));
    expect(bloque).toMatch(/v-dato-tip=/);
    expect(bloque).toMatch(/pending_actions_count/);
    expect(bloque).toMatch(/@keydown\.enter[^=]*="showPendingActionsModal/);
  });
  it("ScriptSnippets y ScriptManager: cada ícono de shell lleva v-dato-tip", () => {
    for (const rel of ["components/scripts/ScriptSnippets.vue", "components/scripts/ScriptManager.vue"]) {
      const s = fuente(rel);
      const iconos = s.match(/<q-icon\n\s*v-(?:else-)?if="props\.row\.shell === '\w+'"\n\s*v-dato-tip=/g) || [];
      expect(iconos.length, rel).toBe(6);
    }
  });
  it("ContextColumn: el ítem lleva el estado del punto en v-dato-tip y el punto no usa title", () => {
    const s = fuente("components/agents/workspace/ContextColumn.vue");
    expect(s).toMatch(/v-dato-tip="`\$\{item\.hostname\} · \$\{dotText\(item\)\}`"/);
    const punto = s.slice(s.indexOf('class="obs-ctx__dot"') - 40, s.indexOf('class="obs-ctx__dot"') + 260);
    expect(punto).not.toMatch(/:title=/);
  });
  it("«ID: N»: el id va en un span mono dentro del tooltip", () => {
    for (const rel of ["components/scripts/ScriptManager.vue", "components/modals/coresettings/CustomFieldsTable.vue"]) {
      expect(fuente(rel), rel).toMatch(/<template #id\s*><span class="mono">\{\{ props\.row\.id \}\}<\/span><\/template/);
    }
  });
});

describe("AgentWorkspace a 1024: columna de contexto", () => {
  it("arranca bajo la cabecera y Escape la cierra devolviendo el foco", () => {
    const s = fuente("views/AgentWorkspace.vue");
    expect(s).toMatch(/:style="narrow \? \{ top: `\$\{hdrH\}px` \} : null"/);
    expect(s).toMatch(/class="obs-ws__scrim"\n\s*:style="\{ top: `\$\{hdrH\}px` \}"/);
    expect(s).toMatch(/ev\.key !== "Escape"/);
    expect(s).toMatch(/cerrarCtx\(true\)/);
    expect(s).toMatch(/b\.focus\(\)/);
  });
});

describe("G05: casilla marcada y deshabilitada", () => {
  it("app.sass la pinta con --obs-muted, no con el teal", () => {
    const s = fuente("css/app.sass");
    expect(s).toMatch(
      /\.q-checkbox\.disabled \.q-checkbox__inner--truthy,\n\.q-checkbox\.disabled \.q-checkbox__inner--indet,\n[^\n]*\n[^\n]*\n\s+color: var\(--obs-muted\) !important/,
    );
  });
});
