// 050 / V2-G06 y V2-G08 (lotes AD y AE sobre c0f01e7).
//
// 1. `v-dato-tip`: un DATO que solo vive en un q-tooltip tiene que alcanzarse
//    con el teclado (enmienda 2026-12-09). El ancla se vuelve enfocable, lleva
//    el dato en aria-label y el tooltip abre con foco y cierra con blur o Escape.
//    En una fila con patrón de rejilla el ancla NO suma una parada de TAB
//    (tabindex -1) y entra en las flechas por [data-obs-dato-tip].
// 2. «+N más»: un top-N dice cuántos elementos omitió y deja ver la lista
//    entera, en vez de mostrarse como si estuviera completa.
import { describe, it, expect, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { topLista } from "@/utils/topLista";

const AQUI = dirname(fileURLToPath(import.meta.url));
const espera = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const tooltipVisible = () =>
  [...document.querySelectorAll(".q-tooltip")].filter(
    (n) => n.textContent.includes("Plantilla Servidores"),
  ).length > 0;

let envoltorio;
afterEach(() => {
  if (envoltorio) envoltorio.unmount();
  envoltorio = null;
  document.body.innerHTML = "";
});

const ICONO = {
  template: `<div>
    <q-icon name="construction" v-dato-tip="'Plantilla Servidores'" data-test="ancla">
      <q-tooltip>Plantilla Servidores</q-tooltip>
    </q-icon>
  </div>`,
};

describe("v-dato-tip: dato de un tooltip alcanzable con el teclado", () => {
  it("vuelve enfocable al ancla y le pone el dato en aria-label", async () => {
    envoltorio = mount(ICONO, { attachTo: document.body });
    const el = envoltorio.find('[data-test="ancla"]').element;
    expect(el.getAttribute("tabindex")).toBe("0");
    expect(el.getAttribute("aria-label")).toBe("Plantilla Servidores");
    expect(el.hasAttribute("data-obs-dato-tip")).toBe(true);
  });

  it("el foco abre el tooltip y el blur lo cierra", async () => {
    envoltorio = mount(ICONO, { attachTo: document.body });
    const el = envoltorio.find('[data-test="ancla"]').element;
    expect(tooltipVisible()).toBe(false);
    el.focus();
    el.dispatchEvent(new FocusEvent("focus"));
    await espera();
    await nextTick();
    expect(tooltipVisible()).toBe(true);
    el.dispatchEvent(new FocusEvent("blur"));
    await espera(400);
    await nextTick();
    expect(tooltipVisible()).toBe(false);
  });

  it("Escape cierra el tooltip abierto y no se propaga", async () => {
    envoltorio = mount(ICONO, { attachTo: document.body });
    const el = envoltorio.find('[data-test="ancla"]').element;
    el.dispatchEvent(new FocusEvent("focus"));
    await espera();
    expect(tooltipVisible()).toBe(true);
    let llegoArriba = false;
    document.body.addEventListener("keydown", () => (llegoArriba = true), {
      once: true,
    });
    el.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await espera(400);
    expect(tooltipVisible()).toBe(false);
    expect(llegoArriba).toBe(false);
  });

  it("en una fila de rejilla no suma parada de TAB", () => {
    envoltorio = mount(
      {
        template: `<table><tbody><tr>
          <td><span data-fila="0" tabindex="0">host</span></td>
          <td><span v-dato-tip="'dato'" data-test="ancla">x</span></td>
        </tr></tbody></table>`,
      },
      { attachTo: document.body },
    );
    const el = envoltorio.find('[data-test="ancla"]').element;
    expect(el.getAttribute("tabindex")).toBe("-1");
    expect(el.getAttribute("aria-label")).toBe("dato");
  });

  it("la rejilla incluye [data-obs-dato-tip] entre los controles de la fila", () => {
    const src = readFileSync(
      resolve(AQUI, "../../src/composables/rejillaTabla.js"),
      "utf8",
    );
    expect(src).toMatch(/"\[data-obs-dato-tip\]"/);
  });
});

describe("«+N más»: un top-N no corta en silencio", () => {
  const entradas = [
    ["a", 9],
    ["b", 8],
    ["c", 7],
    ["d", 6],
    ["e", 5],
    ["f", 4],
    ["g", 3],
  ];
  const texto = (k, v) => `${k} (${v})`;

  it("dice cuántos omitió y conserva la lista entera", () => {
    const l = topLista(entradas, 4, texto);
    expect(l.corta).toBe("a (9), b (8), c (7), d (6)");
    expect(l.resto).toBe(3);
    expect(l.todo).toBe("a (9), b (8), c (7), d (6), e (5), f (4), g (3)");
  });

  it("sin sobrante no promete más", () => {
    const l = topLista(entradas.slice(0, 3), 4, texto);
    expect(l.resto).toBe(0);
    expect(l.corta).toBe(l.todo);
  });

  it("el rótulo «+N más» existe en es y en", () => {
    for (const [idioma, esperado] of [
      ["es", "+3 más"],
      ["en", "+3 more"],
    ]) {
      const d = JSON.parse(
        readFileSync(resolve(AQUI, `../../src/i18n/${idioma}.json`), "utf8"),
      );
      expect(d.agentActivity.showMoreN.replace("{n}", 3)).toBe(esperado);
      expect(d.agentActivity.showLess).toBeTruthy();
    }
  });
});
