// 050 (V2-G15, sonda d4 B): cinco tablas con `virtual-scroll` dibujaban sus 200
// filas porque nada les acotaba el alto (AdminManager, AlertsManager y
// AutomationManager en diálogo, PolicyChecksTab y PolicyAutomatedTasksTab en
// /automation). Y en /automation la GET de la tabla salía detrás de 2×N
// lecturas de conteo de la columna de políticas.
//
// jsdom no hace layout: que la tabla virtualice (cuántas <tr> quedan en el DOM)
// se midió en Chromium sobre los componentes montados (arnés con Vite, fuera
// del repo). Acá queda el contrato que lo produce y el tope de lecturas.
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import AutomationManager from "@/components/automation/AutomationManager.vue";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const lee = (p) => readFileSync(resolve(APP, p), "utf8");

// GET simulada que cuenta cuántas lecturas hay en vuelo a la vez.
function axiosQueCuenta() {
  const estado = { enVuelo: 0, maximo: 0, urls: [] };
  const get = vi.fn((url) => {
    estado.urls.push(url);
    estado.enVuelo++;
    estado.maximo = Math.max(estado.maximo, estado.enVuelo);
    return new Promise((ok) =>
      setTimeout(() => {
        estado.enVuelo--;
        ok({ data: [1, 2, 3] });
      }, 1),
    );
  });
  return { estado, get };
}

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const politicas = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));

describe("AutomationManager.loadPolicyCounts: los conteos de la columna van de a pocos", () => {
  it("con 200 políticas hace las 400 lecturas, nunca más de 4 a la vez", async () => {
    const { estado, get } = axiosQueCuenta();
    const ctx = { policies: politicas(200), policyCounts: {}, $axios: { get } };
    AutomationManager.methods.loadPolicyCounts.call(ctx);
    // Sale de inmediato sólo la primera tanda: la GET de la tabla entra detrás.
    expect(get).toHaveBeenCalledTimes(4);
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(400), { timeout: 5000 });
    await esperar(5);
    expect(estado.maximo).toBe(4);
    expect(Object.keys(ctx.policyCounts)).toHaveLength(200);
    expect(ctx.policyCounts[200]).toEqual({ checks: 3, tasks: 3 });
  });

  it("una lectura fallida deja «error» en su conteo y la cola sigue", async () => {
    const get = vi.fn((url) =>
      url === "/automation/policies/1/checks/"
        ? Promise.reject(new Error("404"))
        : Promise.resolve({ data: [1] }),
    );
    const ctx = { policies: politicas(3), policyCounts: {}, $axios: { get } };
    AutomationManager.methods.loadPolicyCounts.call(ctx);
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(6));
    await esperar(1);
    expect(ctx.policyCounts[1]).toEqual({ checks: "error", tasks: 1 });
    expect(ctx.policyCounts[3]).toEqual({ checks: 1, tasks: 1 });
  });

  it("si un «refresh» reemplaza los conteos, la tanda vieja deja de pedir", async () => {
    const { get } = axiosQueCuenta();
    const ctx = { policies: politicas(200), policyCounts: {}, $axios: { get } };
    AutomationManager.methods.loadPolicyCounts.call(ctx);
    ctx.policyCounts = {};
    await esperar(30);
    // Sólo las 4 que ya estaban en vuelo.
    expect(get).toHaveBeenCalledTimes(4);
  });
});

describe("las cinco tablas virtuales tienen el alto acotado", () => {
  it("/automation: las dos secciones de la política llevan obs-mgr__seccion", () => {
    const f = lee("src/components/automation/AutomationManager.vue");
    expect(f).toMatch(/<PolicyChecksTab\s+v-if="subtab === 'checks'"\s+ref="section"\s+class="obs-mgr__seccion"/);
    expect(f).toMatch(/<PolicyAutomatedTasksTab\s+v-else\s+ref="section"\s+class="obs-mgr__seccion"/);
  });

  it("app.sass lleva la cadena de flex hasta el q-table, fuera de la vista apilada (≤700 px)", () => {
    const s = lee("src/css/app.sass");
    const i = s.indexOf("@media (min-width: 701px)\n  .obs-mgr__main > .obs-mgr__seccion");
    expect(i).toBeGreaterThan(-1);
    const bloque = s.slice(i, s.indexOf("\n.obs-caja-tabla\n", i));
    expect(bloque).toMatch(/flex: 1 1 0/);
    expect(bloque).toMatch(/> \.col-12\n\s+height: 100%/);
    expect(bloque).toMatch(/> \.q-table__container\n\s+min-height: 0/);
  });

  it("los tres diálogos usan obs-caja-tabla en la caja y obs-caja-tabla__rejilla en el envoltorio", () => {
    for (const p of [
      "src/components/AdminManager.vue",
      "src/components/AlertsManager.vue",
      "src/components/automation/AutomationManager.vue",
    ]) {
      const f = lee(p);
      expect(f, p).toMatch(/class="[^"]*\bobs-caja-tabla\b[^"]*"/);
      expect(f, p).toMatch(/<div class="obs-caja-tabla__rejilla" @focusin="alEntrarFoco" @keydown="alTeclaRejilla">/);
    }
    // El diálogo de automatización ya no desplaza la caja (antes `class="scroll"`).
    expect(lee("src/components/automation/AutomationManager.vue")).not.toMatch(
      /<div class="scroll" style="min-height: 35vh; max-height: 35vh">/,
    );
  });

  it("los componentes de las secciones no se tocaron (el arreglo vive en el padre)", () => {
    for (const p of [
      "src/components/automation/PolicyChecksTab.vue",
      "src/components/automation/PolicyAutomatedTasksTab.vue",
    ]) {
      const f = lee(p);
      // La estructura de la que depende la cadena de app.sass:
      // raíz .row > .col-12 > envoltorio de la rejilla > q-table.
      expect(f, p).toMatch(/<template>\n  <div class="row">\n    <div class="col-12">/);
      expect(f, p).toMatch(/<div @focusin="alEntrarFoco" @keydown="alTeclaRejilla">\n      <q-table/);
    }
  });
});
