// 050 (lote BB sobre fc50d47): Mono puesta a un valor que NO es de la lista cerrada
// de V2-G01, por regla general, por defecto o por una ranura que mezcla tipos.
//
// 1. Cifrado: «Tipos de protector» ya muestra etiquetas («TPM») y seguía con
//    `classes: "mono"`; un q-td con :props SÍ aplica las clases de la columna.
// 2. CheckGraph «Ver datos»: «resultado» en Mono solo en ping (salida cruda); el
//    servicio y el registro de eventos guardan una frase.
// 3. Campos personalizados: la casilla («Sí»/«No») va en Archivo (2026-12-20).
// 4. Programaciones: en «1, Última» el número va en Mono y la palabra en Archivo.
// 5. Historial: el nombre de una tarea (`task_run`) va en Archivo.
// 6. El «—» de un dato ausente va en Archivo (wipe, /scripts, verificación, cifrado).
// 7. Ejecutar script por email: aviso propio traducido, no la frase de la API en <pre>.
// 8. Certificado de esquema 1: el hostname que viajaba en `model` va a su fila.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { valorEnMono } from "@/utils/campo-personalizado";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(AQUI, "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");

describe("lote BB: Mono solo para la lista cerrada", () => {
  it("cifrado: la columna de tipos de protector ya no pide Mono", () => {
    const s = fuente("components/agents/DiskEncryptionDetail.vue");
    const i = s.indexOf('name: "key_protector_types"');
    expect(i).toBeGreaterThan(0);
    const bloque = s.slice(s.lastIndexOf("{", i), s.indexOf("}", i));
    expect(bloque).not.toContain('classes: "mono"');
    expect(s).toContain(
      ':class="{ mono: props.row.encryption_percentage != null }"',
    );
  });

  it("CheckGraph: «resultado» va en Mono solo en ping", () => {
    const s = fuente("components/graphs/CheckGraph.vue");
    expect(s).toContain(
      'classes: this.check.check_type === "ping" ? "mono" : ""',
    );
  });

  // Decisión del usuario 2027-01-01 (tanda d9): en el AVISO la casilla sigue en
  // Archivo (enmienda 2026-12-20), pero en su CELDA de la tabla es clase 15 (Mono).
  it("campos personalizados: la casilla va en Archivo en el aviso y en Mono en su celda", () => {
    expect(valorEnMono("checkbox", true)).toBe(false);
    expect(valorEnMono("checkbox", "true")).toBe(false);
    expect(valorEnMono("number", "587")).toBe(true);
    expect(valorEnMono("datetime", "2026-12-31T10:00")).toBe(true);
    expect(valorEnMono("date", "2026-12-31")).toBe(false);
    const s = fuente("components/modals/coresettings/CustomFieldsTable.vue");
    expect(s).toContain("<q-td v-if=\"props.row.type === 'checkbox'\" class=\"mono\">");
  });

  it("programaciones: días y semanas del mes van trozo a trozo", () => {
    const s = fuente("core/settings/components/ScheduleTable.vue");
    expect(s).toContain('return col.name === "run_time";');
    expect(s).toContain("trozosOrdinales(col.value)");
    expect(s).toContain("mono: /\\d/.test(x)");
    expect(s).not.toContain('/\\d/.test(String(col.value ?? ""))');
  });

  it("historial: Mono solo para el comando literal de cmd_run", () => {
    const s = fuente("components/agents/HistoryTab.vue");
    expect(s).toContain('classes: (row) => (row.type === "cmd_run" ? "mono" : "")');
  });

  it("el «—» de un dato ausente no va en Mono", () => {
    // Lote BC: Mono solo si es un tamaño (esTamano excluye el «—»).
    expect(fuente("components/agents/WipeOrderDialog.vue")).toContain(
      ':class="{ mono: esTamano(r.bytes) }"',
    );
    expect(fuente("components/scripts/ScriptManager.vue")).toContain(
      ':class="{ mono: props.row.args.length > 0 }"',
    );
    const v = fuente("views/VerifyCertificateView.vue");
    expect(v).toContain(':class="{ mono: !!resultado.issued_at }"');
    expect(v).toContain("$t(`erase.kind.${resultado.kind}`)");
  });

  it("Ejecutar script por email muestra su aviso traducido", () => {
    const s = fuente("components/modals/agents/RunScript.vue");
    expect(s).toContain('porCorreo.value = state.value.output === "email";');
    expect(s).toContain('$t("runScript.emailQueued")');
    for (const lang of ["es", "en"]) {
      const d = JSON.parse(fuente(`i18n/${lang}.json`));
      expect(d.runScript.emailQueued).toBeTruthy();
    }
  });

  // Tanda d9 sobre 05488a2: la regla se acota al esquema 1 de la orden de wipe
  // (sin fabricante ni hostname); el del ingreso trae modelo de hardware.
  it("certificado de esquema 1: el hostname no se pinta como modelo", () => {
    const s = fuente("components/agents/EraseCertificateDetailDialog.vue");
    expect(s).toMatch(/d\.schema === "observer-erase-cert\/1" &&\s*c\.kind !== "physical_destruction" &&\s*!eq\.make &&\s*!eq\.hostname;/);
    expect(s).toContain("value: modeloEsHostname ? dash : eq.model || eq.make_model || dash,");
    expect(s).toContain('value: eq.hostname || (modeloEsHostname ? eq.model : "") || dash,');
  });
});
