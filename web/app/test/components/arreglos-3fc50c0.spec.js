// 050 · arreglos de la tanda wf_f8895506-9ae sobre 3fc50c0 (2026-12-19).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import messages from "@/i18n";
import CheckGraph from "@/components/graphs/CheckGraph.vue";
import WmiDetail from "@/components/agents/WmiDetail.vue";
import ProcessManager from "@/components/agents/remotebg/ProcessManager.vue";
import axios from "axios";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");
const i18n = () => createI18n({ legacy: false, globalInjection: true, locale: "es", messages });
window.scrollTo = () => {};

let w;
afterEach(() => {
  if (w) w.unmount();
  w = null;
  document.body.innerHTML = "";
});

describe("V2-G01", () => {
  it("el modo de video y las cadenas del fabricante van en Mono; la prosa sigue en Archivo", () => {
    w = mount(WmiDetail, { props: { info: [], seccion: "graphics" }, global: { plugins: [i18n()], provide: { store: { state: { tabHeight: 300 } } } } });
    const { esNombre } = w.vm;
    expect(esNombre("VideoModeDescription", "1528 x 694 x 4294967296 colores", {})).toBe(false);
    expect(esNombre("OEMStringArray", ["[MS_VM_CERT/SHA1/27d66596a61c48dd3dc7216fd715126e33f59ae7]"], {})).toBe(false);
    expect(esNombre("ErrorDescription", "Sin errores", {})).toBe(true);
    expect(esNombre("Description", "Microsoft Basic Display Adapter", {})).toBe(true);
  });
  it("una clave WMI sale en una sola familia, traiga o no dígitos (valores reales de staging)", () => {
    const archivo = [
      ["comp_sys", "Caption", ["SCL-OFI-02", "LENOVOG480"]],
      ["comp_sys", "PrimaryOwnerName", ["c.lopez", "cajero09"]],
      ["comp_sys", "Workgroup", ["WORKGROUP", "GRUPO2"]],
      ["network_adapter", "Manufacturer", ["Microsoft", "TAP-Windows Provider V9"]],
      ["mem", "DeviceLocator", ["DIMM1", "Controller0-ChannelA"]],
      ["cpu", "SocketDesignation", ["CPU 0", "U3E1"]],
    ];
    const mono = [
      ["mem", "PartNumber", ["SHARETRONIC", "VMW-4096MB"]],
      ["comp_sys", "SystemFamily", ["Latitude", "IdeaPad 5 15ITL05"]],
      ["comp_sys", "ChassisSKUNumber", ["Notebook", "E8X86AV#047"]],
      ["comp_sys_prod", "Name", ["Latitude 7420", "VMware20,1"]],
      ["base_board", "Product", ["440BX Desktop Reference Platform", "18EA"]],
      ["base_board", "SerialNumber", ["MXL524333Y"]],
    ];
    const ausente = [
      ["cpu", "AssetTag", ["Fill By OEM", "To Be Filled By O.E.M."]],
      ["base_board", "Product", ["INVALID"]],
      ["base_board", "SerialNumber", ["None"]],
      ["comp_sys", "ChassisSKUNumber", ["SKU Number"]],
    ];
    for (const [casos, esperado] of [[archivo, true], [mono, false], [ausente, true]]) {
      for (const [seccion, clave, valores] of casos) {
        const x = mount(WmiDetail, { props: { info: [], seccion }, global: { plugins: [i18n()], provide: { store: { state: { tabHeight: 300 } } } } });
        for (const v of valores) expect([seccion, clave, v, x.vm.esNombre(clave, v, { [clave]: v })]).toEqual([seccion, clave, v, esperado]);
        x.unmount();
      }
    }
  });
  it("una contraseña tecleada va en Mono en todos sus campos", () => {
    for (const [f, n] of [
      ["components/accounts/ResetPass.vue", 2],
      ["components/modals/admin/UserForm.vue", 1],
      ["components/modals/admin/UserResetPasswordForm.vue", 1],
    ]) {
      expect(fuente(f).match(/:type="isPwd \? 'password' : 'text'"\s*input-class="mono"/g)).toHaveLength(n);
    }
  });
  it("«Última medición» del cifrado: rótulo en Archivo y marca de tiempo en Mono", () => {
    expect(fuente("components/agents/DiskEncryptionDetail.vue")).toMatch(/keypath="diskEncryption\.lastMeasured"[\s\S]{0,60}?#when\s*><span class="mono">\{\{ formatDate\(measuredAt\) \}\}/);
  });
  it("el mensaje del registro de depuración va en Mono", () => {
    expect(fuente("components/logs/DebugLog.vue")).toMatch(/v-slot:body-cell-message="props">\s*<q-td :props="props" class="mono">/);
  });
});

describe("V2-G05 y V2-S05: color del interruptor y de la acción principal", () => {
  const css = fuente("css/app.sass");
  it("el neutro en oscuro alcanza solo al interruptor apagado", () => {
    expect(css).toMatch(/\.q-toggle--dark \.q-toggle__inner:not\(\.q-toggle__inner--truthy\)\n\s+color: var\(--obs-on-dark\)/);
    expect(css).not.toMatch(/\.q-toggle--dark \.q-toggle__inner\n/);
  });
  it("el OK único del detalle de un parche va en teal", () => {
    expect(fuente("components/ui/WinUpdateDialog.vue")).toMatch(/color="primary"\s*:label="\$t\('winUpdateDialog\.ok'\)"/);
  });
  it("el único botón de un aviso del plugin va en teal, sin tocar las tarjetas heredadas", () => {
    const m = css.match(/^(\.q-dialog-plugin:has\(.*only-child)\n\s+background: var\(--q-primary\)/m);
    expect(m).toBeTruthy();
    const tarjeta = (titulo) => {
      document.body.innerHTML = `<div class="q-card q-dialog-plugin">${titulo}<div class="q-card__actions"><button class="q-btn q-btn--flat">x</button></div></div>`;
      return !!document.querySelector(m[1]);
    };
    expect(tarjeta('<div class="q-dialog__title">Reinicio pendiente</div>')).toBe(true);
    expect(tarjeta('<div class="q-bar">Detalle</div>')).toBe(false);
  });
});

describe("V2-G06: un dato largo no tapa ni saca de la vista un control", () => {
  it("menús, cabecera, política y árbol del registro", () => {
    const css = fuente("css/app.sass");
    expect(css).toMatch(/\.q-menu \.q-item__section--main\n\s+overflow-wrap: anywhere/);
    expect(css).toMatch(/\.obs-usermenu\n\s+max-width: 240px/);
    expect(fuente("layouts/MainLayout.vue")).toMatch(/<q-btn-dropdown[\s\S]{0,80}?class="obs-usermenu"/);
    expect(fuente("components/automation/AutomationManager.vue")).toContain('<span class="obs-text-muted obs-pliega">{{ selectedPolicy.desc }}</span>');
    const r = fuente("components/agents/remotebg/RegistryManager.vue");
    expect(r).toContain('class="row items-center flex-nowrap registry-key"');
    expect(r).toMatch(/\.registry-key__label \{\s*min-width: 0;\s*overflow-wrap: anywhere;/);
    expect(r).toMatch(/\.registry-key > \.q-btn \{\s*flex: none;/);
  });
});

describe("V2-G08", () => {
  it("el nombre de una dependencia va encima del control y lo rotula", () => {
    const s = fuente("ee/reporting/components/ReportDependencyPrompt.vue");
    expect(s).toMatch(/:id="`obs-dep-\$\{i\}`"\s*class="obs-cf__rotulo"/);
    expect(s.match(/:aria-labelledby="`obs-dep-\$\{i\}`"/g)).toHaveLength(6);
    expect(s).not.toContain(':label="controlLabel(label)"');
  });

  async function grafico(results) {
    w = mount(CheckGraph, {
      attachTo: document.body,
      props: { check: { check_type: "script", readable_desc: "Script", check_result: { id: 7 } } },
      global: {
        plugins: [i18n()],
        stubs: { apexchart: { template: "<div />" } },
        mocks: {
          $axios: { patch: vi.fn().mockResolvedValue({ data: [{ x: "2026-12-10T10:00:00Z", y: 0, results }] }) },
          $store: { getters: { formatDate: (v) => v } },
        },
      },
    });
    w.vm.show();
    await flushPromises();
    [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Ver datos")).click();
    await flushPromises();
    const t = [...document.querySelectorAll(".obs-check-graph__datos tbody td")].map((td) => td.textContent.trim());
    return { t, nota: document.body.textContent.includes("primeros 60 caracteres") };
  }
  it("una salida que llega al tope del servidor se marca y se explica", async () => {
    const r = await grafico({ retcode: 0, stdout: "x".repeat(60), stderr: "", execution_time: 1 });
    expect(r.t).toContain(`${"x".repeat(60)}…`);
    expect(r.nota).toBe(true);
  });
  it("una salida corta va sin marca ni nota", async () => {
    const r = await grafico({ retcode: 0, stdout: "x".repeat(59), stderr: "", execution_time: 1 });
    expect(r.t).toContain("x".repeat(59));
    expect(r.nota).toBe(false);
  });
  it("la salida de error sale de la clave que escribe el servidor", async () => {
    const r = await grafico({ retcode: 1, stdout: "", stderr: "fallo real", execution_time: 1 });
    expect(r.t).toContain("fallo real");
  });
});

describe("V2-G15", () => {
  it("un sondeo fallido conserva la última lista de procesos", async () => {
    const fila = { name: "svchost.exe", pid: 1, cpu_percent: "0", membytes: 1, username: "x", id: 1 };
    const get = vi.spyOn(axios, "get").mockImplementation((url) =>
      url.includes("/processes/") ? Promise.resolve({ data: [fila] }) : Promise.resolve({ data: { total_ram: 4 } }),
    );
    w = mount(ProcessManager, { props: { agent_id: "a" }, global: { plugins: [i18n()] } });
    await flushPromises();
    expect(w.text()).toContain("svchost.exe");
    get.mockImplementation(() => Promise.reject(new Error("400")));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await w.vm.getProcesses();
    await flushPromises();
    expect(w.text()).toContain("svchost.exe");
    vi.restoreAllMocks();
  });

  describe("el anillo de la X de un aviso", () => {
    let activo;
    let quitar;
    beforeEach(async () => {
      vi.resetModules();
      vi.useFakeTimers();
      document.body.innerHTML = '<button id="pag">p</button><div class="q-notifications"><div class="q-notification"><button id="x">close</button></div></div>';
      activo = document.body;
      const { matches, scrollIntoView } = window.Element.prototype;
      const raf = window.requestAnimationFrame;
      const caf = window.cancelAnimationFrame;
      window.Element.prototype.matches = function (sel) {
        return sel === ":focus-visible" ? this === activo : matches.call(this, sel);
      };
      window.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 16);
      window.cancelAnimationFrame = (id) => clearTimeout(id);
      Object.defineProperty(document, "activeElement", { configurable: true, get: () => activo });
      document.hasFocus = () => true;
      for (const b of document.querySelectorAll("button")) {
        b.getBoundingClientRect = () => ({ left: 100, top: 100, right: 156, bottom: 136, width: 56, height: 36 });
      }
      quitar = () => {
        Object.assign(window.Element.prototype, { matches, scrollIntoView });
        window.requestAnimationFrame = raf;
        window.cancelAnimationFrame = caf;
        delete document.activeElement;
        delete document.hasFocus;
      };
      (await import("@/boot/anillo-foco")).default();
    });
    afterEach(() => {
      vi.clearAllTimers();
      vi.useRealTimers();
      quitar();
    });
    const enfocar = (id) => {
      activo = document.getElementById(id);
      document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
      activo.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
      vi.advanceTimersByTime(400);
      return document.getElementById("obs-anillo-foco");
    };
    it("sube por encima del aviso solo cuando el foco está dentro de él", () => {
      const a = enfocar("x");
      expect(a.style.display).toBe("block");
      expect(Number(a.style.zIndex)).toBeGreaterThan(9500);
      expect(Number(enfocar("pag").style.zIndex)).toBeLessThan(9500);
    });
  });
});
