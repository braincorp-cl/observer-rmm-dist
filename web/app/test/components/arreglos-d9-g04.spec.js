// 050 (sondas d9 sobre 05488a2): dos estados con el puntero encima que bajaban
// del 4,5:1 (V2-G04), medidos por el fork G con control positivo.
//
// 1. La etiqueta de un campo relleno o standout toma --obs-text-2 con el puntero
//    encima: el velo --obs-hover la dejaba a 4,13 en oscuro.
// 2. Un q-btn plano o delineado con texto de color usa un velo neutro del tema
//    con el puntero encima, no su propio color: daba 3,84 en oscuro y 4,33 en
//    claro.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SASS = readFileSync(resolve(AQUI, "../../src/css/app.sass"), "utf8");

describe("V2-G04 (d9): estados con el puntero encima", () => {
  it("la etiqueta de un campo relleno con el puntero encima va en --obs-text-2", () => {
    expect(SASS).toMatch(
      /body \.q-field--filled:not\(\.q-field--error\) \.q-field__control:hover \.q-field__label,\nbody \.q-field--standout:not\(\.q-field--error\) \.q-field__control:hover \.q-field__label\n {2}color: var\(--obs-text-2\)/,
    );
  });

  it("el velo de un botón plano de color es neutro en claro y oscurece en oscuro", () => {
    const claro = SASS.indexOf("body.desktop .q-btn--flat:is(.text-primary");
    const oscuro = SASS.indexOf("body.desktop.body--dark .q-btn--flat:is(.text-primary");
    expect(claro).toBeGreaterThan(0);
    expect(oscuro).toBeGreaterThan(claro);
    expect(SASS.slice(claro, oscuro)).toMatch(/background: var\(--obs-text\)\n {2}opacity: \.06/);
    expect(SASS.slice(oscuro)).toMatch(/background: var\(--obs-deep\)\n {2}opacity: \.5/);
  });

  it("V2-G02: el velo de un campo relleno enfocado en oscuro es --obs-hover", () => {
    expect(SASS).toMatch(
      /body\.body--dark \.q-field\.q-field--filled\.q-field--highlighted \.q-field__control:before\n {2}background: var\(--obs-hover\)/,
    );
  });

  it("sin colores literales en las reglas nuevas", () => {
    const nuevo = SASS.slice(SASS.indexOf("050 (sondas d9 sobre 05488a2, V2-G04"));
    expect(nuevo).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});
