// 050 (pasada final sobre 05e9c93, parte F1): defectos de producto que dejó la
// pasada final de la UI v2.
//
// 1. V2-G01: el valor de los inputs de Renombrar y Nueva carpeta de Recursos de
//    reportes va en Mono (ruta, clase 5), como el nombre en la rejilla.
// 2. V2-G07: el mensaje de la campana pliega solo tras una coma; una lista de
//    IP pegada por comas ya no se parte dentro de un número.
// 3. V2-S02: la tabla de Certificados de borrado usa el th 1c de la flota (sin
//    q-btn dentro), sin perder el orden por columna ni la parada de TAB.
// 4. V2-S04: /settings redirige a /settings/general, sin dejar /settings en el
//    historial.
// 5. V2-P03 I5: «Filas por página» de Ingresos con las opciones de v1.
import { describe, it, expect, afterEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { createRouter, createMemoryHistory } from "vue-router";
import { defineComponent, h, nextTick } from "vue";
import { useQuasar } from "quasar";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import messages from "@/i18n";
import { trozosTrasComa } from "@/utils/cortes";
import EraseCertificatesTable from "@/components/agents/EraseCertificatesTable.vue";
import AlertsIcon from "@/components/AlertsIcon.vue";
import routes from "@/router/routes";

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

// Cuerpo de una función de un SFC, hasta la siguiente `function` de primer nivel.
function cuerpoDe(s, nombre) {
  const i = s.indexOf(`function ${nombre}(`);
  expect(i, nombre).toBeGreaterThan(-1);
  const fin = s.indexOf("\nfunction ", i + 1);
  return s.slice(i, fin === -1 ? undefined : fin);
}

describe("V2-G01 · Recursos de reportes: Renombrar y Nueva carpeta en Mono", () => {
  const s = fuente("ee/reporting/components/ReportAssets.vue");

  it.each(["newFolder", "sendRename"])("%s: el prompt lleva inputClass mono", (fn) => {
    const cuerpo = cuerpoDe(s, fn);
    expect(cuerpo).toMatch(/prompt: \{[\s\S]*?inputClass: "mono",[\s\S]*?\}/);
    // El título del diálogo (el rótulo) no se toca: sigue en Archivo.
    expect(cuerpo).not.toMatch(/title:[^\n]*mono/);
  });

  it("el prompt de $q.dialog pone la clase en el <input>, no en el rótulo", async () => {
    const Abre = defineComponent({
      setup() {
        const $q = useQuasar();
        $q.dialog({
          title: "Ingrese el nuevo nombre",
          prompt: { model: "observer-logo.png", type: "text", inputClass: "mono" },
          cancel: true,
        });
        return () => h("div");
      },
    });
    w = mount(Abre, { attachTo: document.body, global: { plugins: [i18n()] } });
    await flushPromises();
    await nextTick();
    const input = document.querySelector(".q-dialog input");
    expect(input, "el diálogo no abrió").toBeTruthy();
    expect(input.value).toBe("observer-logo.png");
    expect(input.classList.contains("mono")).toBe(true);
    // El título del diálogo no lleva la clase.
    const titulo = document.querySelector(".q-dialog .q-dialog__title");
    expect(titulo.classList.contains("mono")).toBe(false);
  });
});

describe("V2-G07 · campana: el mensaje pliega solo tras una coma", () => {
  const LISTA =
    "172.16.128.73,169.254.222.26,169.254.80.166,192.168.100.2,169.254.84.146,169.254.67.90,192.168.1.106,192.168.11.1,192.168.8.1,192.168.56.1.";
  const MENSAJE =
    "Desinstalación manual del agente en EQUIPO-01 (Cliente / Sitio). " +
    "Ejecutada por NT AUTHORITY\\SYSTEM (sesión de consola: operador) el 20-08-2026 12:20:41 -04. " +
    `IP LAN: ${LISTA} IP pública: 203.0.113.10. Origen del aviso: agente.`;

  it("cada trozo termina en una coma y ninguna IP queda partida", () => {
    const trozos = trozosTrasComa(MENSAJE);
    expect(trozos.join("")).toBe(MENSAJE);
    expect(trozos.length).toBe(10);
    for (const t of trozos.slice(0, -1)) expect(t.endsWith(",")).toBe(true);
    // Toda IP de la lista vive entera dentro de un trozo.
    for (const ip of LISTA.replace(/\.$/, "").split(",")) {
      expect(trozos.some((t) => t.includes(ip)), ip).toBe(true);
    }
    expect(trozos).toContain("169.254.84.146,");
  });

  it("solo corta donde el separador va pegado; vacío y nulo no dan trozos", () => {
    expect(trozosTrasComa("uno, dos; tres")).toEqual(["uno, dos; tres"]);
    expect(trozosTrasComa("a;b,c")).toEqual(["a;", "b,", "c"]);
    expect(trozosTrasComa("termina en coma,")).toEqual(["termina en coma,"]);
    expect(trozosTrasComa("")).toEqual([]);
    expect(trozosTrasComa(null)).toEqual([]);
    expect(trozosTrasComa(undefined)).toEqual([]);
  });

  it("AlertsIcon pinta los trozos como texto (sin v-html) con <wbr> entre ellos", () => {
    const s = fuente("components/AlertsIcon.vue");
    expect(s).not.toContain("v-html");
    expect(s).toContain('v-for="(trozo, i) in trozosTrasComa(alert.message)"');
    expect(s).toContain('><wbr v-if="i" />{{ trozo }}</template');
    expect(s).toContain('<q-item-label class="obs-campana__mensaje">');
    // El estilo en línea con `break-word` era la causa: ya no está.
    expect(s).not.toContain("overflow-wrap: break-word; max-width: 60ch");
  });

  it("montado: un nodo de texto por trozo, <wbr> entre ellos y el HTML escapado", async () => {
    const msg = `Aviso <b>x</b> en EQUIPO-01. IP LAN: ${LISTA} Fin.`;
    w = mount(AlertsIcon, {
      attachTo: document.body,
      global: {
        plugins: [i18n()],
        stubs: { "router-link": true },
        mocks: {
          $axios: {
            patch: () =>
              Promise.resolve({
                data: {
                  alerts_count: 1,
                  alerts: [{ id: 1, severity: "error", message: msg, alert_time: "2026-12-27T10:00:00Z", agent_id: null }],
                },
              }),
          },
          $store: { state: { dash_info_color: "info", dash_warning_color: "warning", dash_negative_color: "negative" } },
        },
      },
    });
    await flushPromises();
    await w.find("button").trigger("click");
    await flushPromises();
    const lab = document.querySelector(".obs-campana__mensaje");
    expect(lab, "el menú no abrió").toBeTruthy();
    // El texto llega escapado: ningún <b> del mensaje se vuelve elemento.
    expect(lab.querySelector("b")).toBeNull();
    expect(lab.querySelectorAll("wbr").length).toBe(9);
    const textos = [...lab.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
      .map((n) => n.textContent);
    expect(textos[0]).toContain("Aviso <b>x</b> en EQUIPO-01. IP LAN: 172.16.128.73,");
    expect(textos).toContain("169.254.84.146,");
    expect(textos.join("")).toBe(msg);
    // El ícono y el texto quedan separados por un espacio, como antes.
    expect(lab.textContent.startsWith("error Aviso")).toBe(true);
  });

  it("el rótulo no parte palabras: overflow-wrap normal y scroll propio", () => {
    const sass = fuente("css/app.sass");
    const i = sass.indexOf(".q-item__label.obs-campana__mensaje");
    expect(i).toBeGreaterThan(-1);
    const bloque = sass.slice(i).split("\n").slice(1).join("\n").split(/\n(?=\S)/)[0];
    expect(bloque).toMatch(/overflow-wrap: normal/);
    expect(bloque).toMatch(/overflow-x: auto/);
    expect(bloque).toMatch(/max-width: 60ch/);
    expect(bloque).not.toMatch(/anywhere|break-word|break-all/);
  });
});

describe("V2-S02 · Certificados de borrado: th 1c de la flota", () => {
  const filas = [
    { id: 1, certificate_id: "OE-B", kind: "remote_destruction", tenant: "B", created_at: "2026-11-02T16:15:00Z", verification_result: "PASS" },
    { id: 2, certificate_id: "OE-A", kind: "physical_destruction", tenant: "A", created_at: "2026-11-01T16:15:00Z", verification_result: "" },
  ];

  function monta() {
    w = mount(EraseCertificatesTable, {
      attachTo: document.body,
      props: { rows: filas },
      global: { plugins: [i18n()] },
    });
    return w;
  }

  it("la cabecera no lleva q-btn: es el mismo q-th que la flota", () => {
    monta();
    const thead = w.find("thead");
    expect(thead.exists()).toBe(true);
    expect(thead.findAll(".q-btn").length).toBe(0);
    const ths = thead.findAll("th");
    expect(ths.length).toBe(10);
    // El rótulo es texto directo del th, seguido del ícono de orden de Quasar.
    const cert = ths[0];
    expect(cert.classes()).toContain("sortable");
    expect(cert.text()).toMatch(/^Certificado/);
    expect(cert.find(".q-table__sort-icon").exists()).toBe(true);
  });

  it("los 5 ordenables son parada de TAB; los demás no", () => {
    monta();
    const ths = w.find("thead").findAll("th");
    const ordenables = ths.filter((th) => th.attributes("tabindex") === "0");
    expect(ordenables.map((th) => th.text().replace(/arrow_upward/, "").trim())).toEqual([
      "Certificado",
      "Tipo",
      "Cliente",
      "Verificación",
      "Emitido",
    ]);
    for (const th of ordenables) expect(th.attributes("role")).toBe("button");
    for (const th of ths.filter((x) => x.attributes("tabindex") !== "0")) {
      expect(th.attributes("role")).toBeUndefined();
    }
  });

  it("Enter y clic ordenan por la columna", async () => {
    monta();
    const primera = () => w.find("tbody tr").findAll("td")[0].text();
    expect(primera()).toBe("OE-B");
    const th = w.find("thead").findAll("th")[0];
    await th.trigger("keydown", { key: "Enter" });
    expect(th.classes()).toContain("sorted");
    expect(primera()).toBe("OE-A");
    await th.trigger("click");
    expect(primera()).toBe("OE-B");
    await th.trigger("keydown", { key: " " });
    expect(th.classes()).not.toContain("sorted");
  });
});

describe("V2-S04 · /settings lleva la sección en la URL", () => {
  // Las rutas reales con componentes de mentira: acá solo importa el ruteo.
  const Nada = defineComponent({ render: () => h("div") });
  const sinComponentes = (lista) =>
    lista.map((r) => ({
      ...r,
      ...(r.component ? { component: Nada } : {}),
      ...(r.children ? { children: sinComponentes(r.children) } : {}),
    }));
  const router = () =>
    createRouter({ history: createMemoryHistory(), routes: sinComponentes(routes) });

  it("/settings redirige a /settings/general", async () => {
    const r = router();
    await r.push("/settings");
    expect(r.currentRoute.value.fullPath).toBe("/settings/general");
    expect(r.currentRoute.value.name).toBe("Settings");
    expect(r.currentRoute.value.params.section).toBe("general");
    expect(r.currentRoute.value.redirectedFrom.fullPath).toBe("/settings");
  });

  it("el botón atrás vuelve a la página anterior, no a /settings", async () => {
    const r = router();
    await r.push("/alerts");
    await r.push("/settings");
    expect(r.currentRoute.value.fullPath).toBe("/settings/general");
    const vuelta = new Promise((ok) => {
      const quita = r.afterEach((to) => {
        quita();
        ok(to.fullPath);
      });
    });
    r.back();
    expect(await vuelta).toBe("/alerts");
  });

  it("las secciones y /preferences siguen resolviendo igual", () => {
    const r = router();
    expect(r.resolve("/settings/webhooks").params.section).toBe("webhooks");
    expect(r.resolve("/settings/webhooks").name).toBe("Settings");
    expect(r.resolve("/preferences").name).toBe("Preferences");
    expect(r.resolve({ name: "Settings", params: { section: "general" } }).href).toBe(
      "/settings/general",
    );
  });

  it("el riel y el menú apuntan a /settings/general", () => {
    for (const f of ["components/shell/NavRail.vue", "components/shell/NavMenu.vue"]) {
      const s = fuente(f);
      expect(s, f).toContain(":to=\"{ name: 'Settings', params: { section: 'general' } }\"");
      expect(s, f).not.toContain(":to=\"{ name: 'Settings' }\"");
    }
  });
});

describe("V2-P03 I5 · Ingresos: «Filas por página» de v1", () => {
  const s = fuente("views/EraseCertificatesView.vue");

  it("la tabla de ingresos ofrece 25, 50 y Todas (0)", () => {
    const i = s.indexOf('<div v-show="tab === \'intake\'">');
    const fin = s.indexOf("</q-table>", i);
    const tabla = s.slice(i, fin);
    expect(tabla).toContain(':rows="intakes"');
    expect(tabla).toContain(':rows-per-page-options="[25, 50, 0]"');
    expect(tabla).not.toContain("[25, 50, 100]");
  });

  it("la de faltantes de reconciliación (paginada en el servidor) sigue como v1", () => {
    const i = s.indexOf(':rows="recReport.missing_items || []"');
    expect(s.slice(i, s.indexOf("</q-table>", i))).toContain(
      ':rows-per-page-options="[25, 50, 100]"',
    );
  });
});

describe("V2-G09 (d8): el título de Renombrar en Recursos no deja el tipo crudo", () => {
  const src = readFileSync(resolve(SRC, "ee/reporting/components/ReportAssets.vue"), "utf8");
  it("usa una clave por tipo y no interpola node.type", () => {
    expect(src).not.toMatch(/enterNewName"?, \{ type: node\.type \}/);
    expect(src).toContain('"reporting.assets.enterNewFolderName"');
    expect(src).toContain('"reporting.assets.enterNewFileName"');
  });
  it("las dos claves existen en es y en en", () => {
    const es = JSON.parse(readFileSync(resolve(SRC, "i18n/es.json"), "utf8")).reporting.assets;
    const en = JSON.parse(readFileSync(resolve(SRC, "i18n/en.json"), "utf8")).reporting.assets;
    expect(es.enterNewFileName).toBe("Ingresa un nuevo nombre de archivo");
    expect(es.enterNewFolderName).toBe("Ingresa un nuevo nombre de carpeta");
    expect(en.enterNewFileName).toBe("Enter a new file name");
    expect(en.enterNewFolderName).toBe("Enter a new folder name");
  });
});

describe("V2-G05 (d8): el KPI de chequeos no va en rojo si solo hay advertencias", () => {
  const src = readFileSync(resolve(SRC, "views/DashboardView.vue"), "utf8");
  it("rojo solo con un chequeo en error; si no, ámbar", () => {
    expect(src).toContain("const checksError = n((x) => x.checks && x.checks.failing > 0);");
    expect(src).toContain(
      'numClass: checksError > 0 ? "obs-fleet__kpi-num--neg" : tone(checks, "obs-fleet__kpi-num--warn")',
    );
  });
});

describe("V2-G02 (d8): text-grey-8 también se remapea a token fuera del espacio de agente", () => {
  it("la regla global cubre text-grey-8", () => {
    const sass = readFileSync(resolve(SRC, "css/app.sass"), "utf8");
    expect(sass).toContain(".text-grey-6, .text-grey-7, .text-grey-8\n  color: var(--obs-muted) !important");
  });
});

describe("V2-G04 (d8): contraste del texto sobre ámbar y de la etiqueta enfocada", () => {
  const sass = readFileSync(resolve(SRC, "css/app.sass"), "utf8");
  it("chips y badges ámbar usan --obs-on-brand", () => {
    expect(sass).toContain("body .q-chip.bg-warning, body .q-badge.bg-warning\n  color: var(--obs-on-brand) !important");
  });
  it("la etiqueta del campo enfocado usa la tinta secundaria", () => {
    expect(sass).toContain(
      "body .q-field--highlighted:not(.q-field--error) .q-field__label\n  color: var(--obs-text-2) !important",
    );
  });
});

describe("V2-G02 (d8): Monaco define los marcadores de snippet con tokens", () => {
  it("snippetTabstop y snippetFinalTabstop están en el cromo", () => {
    const ts = readFileSync(resolve(SRC, "utils/monaco-tema.ts"), "utf8");
    for (const k of [
      "editor.snippetTabstopHighlightBackground",
      "editor.snippetTabstopHighlightBorder",
      "editor.snippetFinalTabstopHighlightBackground",
      "editor.snippetFinalTabstopHighlightBorder",
    ])
      expect(ts).toContain(`"${k}"`);
  });
});
