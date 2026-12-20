import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import CustomField from "@/components/ui/CustomField.vue";

// Arreglos del lote AV sobre cb47572: datos largos sin espacios (V2-G06).
const lee = (r) => readFileSync(resolve(__dirname, "../../src", r), "utf8");

describe("lote AV: un dato largo sin espacios no ensancha su contenedor", () => {
  it("el rótulo de un campo personalizado de casilla tiene tope y pliega", () => {
    const w = mount(CustomField, {
      props: { field: { type: "checkbox", name: "X".repeat(80) }, modelValue: false },
    });
    expect(w.find(".q-toggle.obs-cf__toggle").exists()).toBe(true);
    expect(lee("css/app.sass")).toMatch(
      /\.obs-cf__toggle\n {2}max-width: 100%\n {2}\.q-toggle__label\n {4}min-width: 0\n {4}overflow-wrap: anywhere/,
    );
  });
  it("los comandos del instalador pliegan dentro de su recuadro", () => {
    const s = lee("components/modals/agents/AgentDownload.vue");
    for (const v of ["info.data.cmd", "psInstallCmd", "installCmd", "uninstallCmd"])
      expect(s).toContain(`<code class="obs-pliega">{{ ${v} }}</code>`);
  });
  it("serie, firmware, título de un parche y ubicación", () => {
    const m = lee("components/agents/StorageMediaDetail.vue");
    expect(m).toContain('v-if="disco.serial_number" class="obs-min-w-0"');
    expect(m).toContain('v-if="disco.firmware_revision" class="obs-min-w-0"');
    expect(lee("components/ui/WinUpdateDialog.vue")).toContain('class="text-h6 obs-pliega"');
    expect(lee("components/agents/AgentLocationDialog.vue")).toContain("text-grey-7 obs-pliega");
  });
  it("los valores del Registro parten el token en vez de ensanchar la tabla", () => {
    const s = lee("components/agents/remotebg/RegistryManager.vue");
    expect(s).not.toContain("overflow-wrap: break-word");
  });
});
