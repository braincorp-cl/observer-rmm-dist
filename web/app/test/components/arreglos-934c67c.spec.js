// 050 · arreglos de la tanda wf_167e1de3-173 sobre 934c67c (2026-12-18).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const fuente = (rel) => readFileSync(resolve(SRC, rel), "utf8");

describe("V2-G05: el valor configurado de una regla de alcance va neutro", () => {
  it("Encendido/Apagado no usa positive ni negative", () => {
    const s = fuente("components/modals/coresettings/ActivityScopeTable.vue");
    expect(s).not.toMatch(/props\.row\.value \? 'positive' : 'negative'/);
    expect(s).toMatch(/<q-chip dense color="grey" class="obs-chip-neutral">/);
  });
});

describe("V2-S05: Cancelar de los diálogos del plugin es plano (contorno)", () => {
  it("ningún `cancel: {…}` declara color sin flat", () => {
    for (const f of ["components/modals/agents/InstallAgent.vue", "components/ui/SecretInput.vue"]) {
      const s = fuente(f);
      const m = s.match(/cancel: \{[^}]*\}/s);
      expect(m && m[0]).toMatch(/flat: true/);
      expect(m[0]).not.toMatch(/color:/);
    }
  });
});

describe("V2-G01", () => {
  it("clase 13: la contraseña del login va en Mono, como el TOTP", () => {
    const s = fuente("views/LoginView.vue");
    const m = s.match(/autocomplete="current-password"[\s\S]*?>/);
    expect(m[0]).toMatch(/input-class="mono"/);
  });
  it("clase 8: «Emitido» de /verificar lleva el valor en Mono", () => {
    const s = fuente("views/VerifyCertificateView.vue");
    expect(s).toMatch(/<i18n-t keypath="erase\.verify\.issuedAtLine"[\s\S]*?<span :class="\{ mono: !!resultado\.issued_at \}">\{\{\s*formatearFecha\(resultado\.issued_at\)\s*\}\}<\/span>/);
  });
  it("clase 16: el detalle crudo de custodia va en Mono (la nota libre, desde 7cd15f3, en Archivo)", () => {
    const s = fuente("components/agents/AssetCustodyTimeline.vue");
    // Enmienda G01 2026-12-19 c: la clave es rótulo (Archivo); el valor va en Mono.
    expect(s).toMatch(/<span>\{\{ par\.prefijo \}\}<\/span/);
  });
  it("clase 5: el nombre en el explorador de archivos va en Mono", () => {
    expect(fuente("components/FileBrowser.vue")).toMatch(/class="obs-rej__host mono"/);
  });
});

describe("V2-G06: formulario de script", () => {
  const s = fuente("components/scripts/ScriptFormModal.vue");
  it("el alto ya no se calcula restando una constante a la pantalla", () => {
    expect(s).not.toMatch(/\$q\.screen\.height - 106/);
    expect(s).toMatch(/<q-card class="q-dialog-plugin column no-wrap">/);
  });
  it("«Plataformas compatibles» lleva la aclaración en el hint, no en el rótulo", () => {
    for (const f of ["components/scripts/ScriptFormModal.vue", "components/scripts/ScriptUploadModal.vue"]) {
      const t = fuente(f);
      expect(t).not.toMatch(/scriptsCommon\.supportedPlatforms'/);
      expect(t).toMatch(/:hint="\$t\('scriptsCommon\.supportedPlatformsHint'\)"/);
    }
  });
});

describe("V2-G15: capa del anillo y anclas de dato", () => {
  const a = fuente("boot/anillo-foco.js");
  it("el anillo se recorta por los contenedores con scroll", () => {
    expect(a).toMatch(/function recortePorAncestros\(el, r\)/);
    expect(a).toMatch(/const rc = recortePorAncestros\(caja, r\);/);
  });
  it("la reentrada desde la barra del navegador a un control pinta el anillo", () => {
    expect(a).toMatch(/window\.addEventListener\("focus", \(\) => \{\s*entradaDesdeFuera = performance\.now\(\);/);
  });
  it("el Espacio sobre un ancla de dato no desplaza el contenedor", () => {
    expect(fuente("directives/datoTip.js")).toMatch(/ev\.key === " " &&[\s\S]*?ev\.preventDefault\(\);/);
  });
});

describe("V2-G15: reentrada al iframe desde la barra del navegador", () => {
  const a = fuente("boot/anillo-foco.js");
  it("un documento con embed o iframe anidado se escucha igual", () => {
    expect(a).not.toMatch(/if \(!doc \|\| doc\.querySelector\("embed, object, iframe"\)\) return false;/);
    expect(a).toMatch(/"embed:hover, object:hover, iframe:hover"/);
  });
  it("con la ventana sin foco se olvida el marco ya juzgado", () => {
    expect(a).toMatch(/if \(!document\.hasFocus\(\)\) \{\s*marcoPrevio = null;\s*return;\s*\}/);
  });
});
