// 050 · arreglos de los lotes AG–AK sobre 6ef1f7d (2026-12-15).
//
// 1. G06/G08 (enmienda 2026-12-09): datos que solo vivían en un tooltip pasan a
//    un ancla v-dato-tip: política y estado de WinUpdateTab, tipo de shell en la
//    vista de carpetas de ScriptManager, título de la ventana en las capturas de
//    ActividadTab (variante nueva `.enfocable`) y, por decisión del usuario, los
//    glifos de estado de PolicyStatus, del árbol de flota y del «atrasado» de
//    SummaryTab.
// 2. G08: el valor por defecto de un campo «multiple» se lee como lista, no JSON.
// 3. G05: radio y toggle marcados y deshabilitados en --obs-muted.
// 4. G01 clase 10: «Orden #N», la serie y el proceso del diálogo de certificar,
//    y los ids de los avisos (en la leyenda del Notify) van en Mono.
// 5. G01 (decisiones del usuario): `input[type="date"]` y las horas de la
//    jornada salen de Mono.
import { describe, it, expect, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { defineComponent, h, withDirectives, resolveDirective } from "vue";
import { Notify } from "quasar";
import messages from "@/i18n";
import { datoTip } from "@/directives/datoTip";
import CustomField from "@/components/ui/CustomField.vue";
import { notifySuccessConId } from "@/utils/notify";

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
  vi.restoreAllMocks();
});

describe("v-dato-tip.enfocable", () => {
  function montar(texto, tabindex) {
    const Comp = defineComponent({
      directives: { datoTip },
      setup() {
        return () => {
          const d = resolveDirective("datoTip");
          return withDirectives(
            h("div", { tabindex, role: "button", class: "tarjeta" }),
            [[d, texto, undefined, { enfocable: true }]],
          );
        };
      },
    });
    return mount(Comp, { attachTo: document.body });
  }

  it("no toca el tabindex, pone aria-label y abre el tooltip al foco", () => {
    w = montar("10:15 · ana · chrome.exe · Bandeja de entrada", "0");
    const el = document.querySelector(".tarjeta");
    expect(el.getAttribute("tabindex")).toBe("0");
    expect(el.getAttribute("aria-label")).toBe(
      "10:15 · ana · chrome.exe · Bandeja de entrada",
    );
    expect(el.hasAttribute("data-obs-dato-tip")).toBe(true);
    const vistos = [];
    el.addEventListener("mouseenter", () => vistos.push("in"));
    el.addEventListener("mouseleave", () => vistos.push("out"));
    el.dispatchEvent(new window.FocusEvent("focus"));
    el.dispatchEvent(new window.FocusEvent("blur"));
    expect(vistos).toEqual(["in", "out"]);
  });

  it("control: sin el modificador fija tabindex=0 sobre un elemento que no lo tenía", () => {
    const Comp = defineComponent({
      directives: { datoTip },
      setup() {
        return () =>
          withDirectives(h("span", { class: "icono" }), [
            [resolveDirective("datoTip"), "Aprobar"],
          ]);
      },
    });
    w = mount(Comp, { attachTo: document.body });
    expect(document.querySelector(".icono").getAttribute("tabindex")).toBe("0");
  });
});

describe("dato solo en tooltip: anclas nuevas (fuente)", () => {
  it("WinUpdateTab: los 4 íconos de política y los 4 de estado llevan v-dato-tip", () => {
    const s = fuente("components/agents/WinUpdateTab.vue");
    const pol = s.match(/v-(?:else-)?if="props\.row\.action === '\w+'"\n\s*v-dato-tip="\$t\('agentTabs\.patches\.\w+'\)"/g) || [];
    expect(pol.length).toBe(4);
    for (const k of ["installed", "pending", "ignored", "missing"]) {
      expect(s, k).toMatch(new RegExp(`v-dato-tip="\\$t\\('agentTabs\\.patches\\.${k}'\\)"`));
    }
  });
  it("ScriptManager, vista de carpetas: los 6 íconos de shell llevan v-dato-tip", () => {
    const s = fuente("components/scripts/ScriptManager.vue");
    const iconos = s.match(/<q-icon\n\s*v-(?:else-)?if="props\.node\.shell === '\w+'"\n\s*v-dato-tip=/g) || [];
    expect(iconos.length).toBe(6);
    // control: la vista de tabla sigue con sus 6
    const tabla = s.match(/<q-icon\n\s*v-(?:else-)?if="props\.row\.shell === '\w+'"\n\s*v-dato-tip=/g) || [];
    expect(tabla.length).toBe(6);
  });
  it("ActividadTab: la tarjeta de captura lleva el título en v-dato-tip.enfocable", () => {
    const s = fuente("components/agents/ActividadTab.vue");
    expect(s).toMatch(/v-dato-tip\.enfocable="rotuloCaptura\(c\)"/);
    expect(s).toMatch(/\[leyenda\(c\), c\.title\]\.filter\(Boolean\)\.join\(" · "\)/);
    expect(s).not.toMatch(/:aria-label="leyenda\(c\)"/);
  });
  it("glifos de estado: PolicyStatus (4), árbol de flota y «atrasado» de SummaryTab", () => {
    const ps = fuente("components/automation/modals/PolicyStatus.vue");
    for (const k of ["passing", "informational", "warning", "error"]) {
      expect(ps, k).toMatch(new RegExp(`v-dato-tip="\\$t\\('policyStatus\\.${k}'\\)"`));
    }
    expect(fuente("views/DashboardView.vue")).toMatch(/v-dato-tip="stateLabel\(st\)"/);
    expect(fuente("components/agents/SummaryTab.vue")).toMatch(
      /v-if="summary\.status === 'overdue'"\n\s*v-dato-tip="\$t\('agentTabs\.summary\.agentOverdue'\)"/,
    );
  });
});

describe("CustomField «multiple»: valor por defecto legible", () => {
  it("el aviso lista los valores separados por coma, sin JSON", () => {
    w = mount(CustomField, {
      props: {
        field: { type: "multiple", name: "Sedes", options: ["A", "B"], default_values_multiple: ["A", "B"] },
        modelValue: [],
      },
      global: { plugins: [i18n()] },
    });
    const txt = w.vm.hintText(w.props("field"));
    expect(txt).toBe("Valor por defecto: A, B");
    expect(txt).not.toMatch(/[[\]"]/);
  });
  it("control: sin valores por defecto no hay aviso", () => {
    w = mount(CustomField, {
      props: { field: { type: "multiple", name: "Sedes", options: ["A"], default_values_multiple: [] }, modelValue: [] },
      global: { plugins: [i18n()] },
    });
    expect(w.vm.hintText(w.props("field"))).toBe("");
  });
});

describe("app.sass", () => {
  const s = fuente("css/app.sass");
  it("input[type=date] sale de la regla Mono; datetime-local y time siguen", () => {
    const regla = s.match(/\ninput\[type="datetime-local"\],\ninput\[type="time"\]\n\s+font-family: \$obs-font-mono/);
    expect(regla).not.toBeNull();
    // ningún selector (fuera de comentarios) nombra el input de fecha sola
    const sinComentarios = s.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
    expect(sinComentarios).not.toMatch(/input\[type="date"\]/);
  });
  it("radio y toggle marcados y deshabilitados en --obs-muted (control: casilla sigue)", () => {
    expect(s).toMatch(
      /\.q-checkbox\.disabled \.q-checkbox__inner--truthy,\n\.q-checkbox\.disabled \.q-checkbox__inner--indet,\n\.q-radio\.disabled \.q-radio__inner--truthy,\n\.q-toggle\.disabled \.q-toggle__inner--truthy\n\s+color: var\(--obs-muted\) !important/,
    );
  });
  it("la leyenda del aviso con id va en Mono y opaca", () => {
    expect(s).toMatch(/\.q-notification\.obs-notify-id \.q-notification__caption\n\s+font-family: \$obs-font-mono\n\s+opacity: 1/);
  });
});

describe("G01 clase 10: ids en Mono", () => {
  it("WipeOrderDialog: «Orden #» en Archivo y el id en span.mono", () => {
    const s = fuente("components/agents/WipeOrderDialog.vue");
    expect(s).toMatch(/<i18n-t keypath="erase\.wipe\.detailTitle"[^>]*\s*><template #id\s*><span class="mono">\{\{ detail\.id \}\}<\/span><\/template/);
    expect(s).not.toMatch(/\$t\("erase\.wipe\.detailTitle", \{ id: detail\.id \}\)/);
  });
  it("EraseCertificatesView: serie y proceso en span.mono; el guion de ausencia no", () => {
    const s = fuente("views/EraseCertificatesView.vue");
    expect(s).toMatch(/<template #serial\s*><span v-if="certifyTarget\?\.equipment_serial" class="mono">/);
    expect(s).toMatch(/<template #process\s*><span v-if="certifyTarget\?\.process_id" class="mono">/);
    expect(s).toMatch(/<template v-else>\{\{ dash \}\}<\/template>/);
  });
  it("avisos: el id va en la leyenda con la clase Mono, sin html", () => {
    const crear = vi.spyOn(Notify, "create").mockImplementation(() => {});
    notifySuccessConId("Certificado emitido", 42);
    expect(crear).toHaveBeenCalledTimes(1);
    const o = crear.mock.calls[0][0];
    expect(o).toMatchObject({ type: "positive", message: "Certificado emitido", caption: "42", classes: "obs-notify-id" });
    expect(o.html).toBeUndefined();
    expect(fuente("views/EraseCertificatesView.vue")).toMatch(/notifySuccessConId\(t\("erase\.certify\.emitted"\), cert\.certificate_id\)/);
    expect(fuente("components/agents/AssetIntakeForm.vue")).toMatch(/notifySuccessConId\(t\("erase\.intakeForm\.created"\), created\.process_id\)/);
  });
  it("las claves de los avisos ya no llevan {id} en el mensaje (es y en)", () => {
    for (const loc of ["es", "en"]) {
      const m = messages[loc];
      expect(m.erase.certify.emitted, loc).not.toMatch(/\{id\}/);
      expect(m.erase.intakeForm.created, loc).not.toMatch(/\{id\}/);
    }
  });
});

describe("G01: horas de la jornada en Archivo", () => {
  it("«jornada {desde}–{hasta}» se pinta como frase, sin span.mono", () => {
    const s = fuente("components/agents/ActividadTab.vue");
    expect(s).toMatch(/\$t\("agentActivity\.workday", \{\n\s*desde: u\.primer_activo,\n\s*hasta: u\.ultimo_activo,/);
    expect(s).not.toMatch(/<template #desde><span class="mono">/);
  });
});
