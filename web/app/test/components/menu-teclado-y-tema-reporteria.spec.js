// 050 / V2-G15 (instrumento de la orquesta sobre 2fae641): dos defectos de
// producto.
//
// 1. Menú de fila abierto con la tecla Menú / Shift+F10 dentro de un gestor que
//    vive en un q-dialog (ClientsManager, SitesTable…): el foco quedaba en el
//    `div.q-menu`, el TAB lo devolvía la trampa del diálogo y las flechas no
//    hacían nada; «Eliminar» era inalcanzable. boot/menu-teclado.js lleva el
//    foco al primer ítem y hace que las flechas recorran los ítems.
// 2. Recarga dura de una ruta de reportería (`/reports/:id`,
//    `/reports/history/:id`) con el tema oscuro guardado: se veía clara, porque
//    el tema lo aplica MainLayout y esas vistas montan fuera de él.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { instalar } from "@/boot/menu-teclado";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(AQUI, "../../src");
const leer = (p) => readFileSync(resolve(SRC, p), "utf8");

vi.mock("@/api/core", () => ({
  fetchDashboardInfo: vi.fn().mockResolvedValue({ dark_mode: true, loading_bar_color: "red" }),
}));

describe("menús de fila con el teclado", () => {
  let original;
  beforeAll(() => {
    // jsdom no hace layout: sin esto ningún ítem cuenta como visible.
    original = Element.prototype.getClientRects;
    Element.prototype.getClientRects = () => [{ width: 10, height: 10 }];
    instalar(document);
  });
  afterAll(() => {
    Element.prototype.getClientRects = original;
  });

  function menu() {
    document.body.innerHTML = `
      <div class="q-dialog"><div class="q-dialog__inner"><span tabindex="0" id="host">fila</span></div></div>
      <div class="q-menu" tabindex="-1" id="menu">
        <div class="q-item" tabindex="0" id="editar">Editar</div>
        <div class="q-item" tabindex="0" id="eliminar">Eliminar</div>
        <div class="q-item disabled" tabindex="-1" id="apagado">Apagado</div>
        <div class="q-item" tabindex="0" id="sitios">Sitios</div>
      </div>`;
    return document.getElementById("menu");
  }
  const tecla = (key, el = document.activeElement) =>
    el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  it("abierto con el teclado, el foco pasa del div.q-menu al primer ítem", () => {
    const m = menu();
    tecla("ContextMenu", document.getElementById("host"));
    m.focus();
    expect(document.activeElement.id).toBe("editar");
  });

  // Sondas de 2b8573a: en la campana el único q-item enfocable es el último.
  it("si hay un enlace o un botón antes del primer ítem, el foco va a ese control", () => {
    document.body.innerHTML = `
      <button id="host">campana</button>
      <div class="q-menu" tabindex="-1" id="menu">
        <div class="q-item"><a href="/agents/1" id="enlace">equipo</a>
          <button tabindex="-1" id="fuera">x</button><button id="posponer">posponer</button></div>
        <div class="q-item" tabindex="0" id="todas">Ver todas</div>
      </div>`;
    tecla("Enter", document.getElementById("host"));
    document.getElementById("menu").focus();
    expect(document.activeElement.id).toBe("enlace");
  });

  it("abierto con el ratón, el foco no se mueve", () => {
    const m = menu();
    document.dispatchEvent(new Event("pointerdown"));
    m.focus();
    expect(document.activeElement.id).toBe("menu");
  });

  it("las flechas recorren los ítems (saltan el deshabilitado y dan la vuelta); Inicio y Fin", () => {
    const m = menu();
    tecla("ContextMenu", document.getElementById("host"));
    m.focus();
    tecla("ArrowDown");
    expect(document.activeElement.id).toBe("eliminar");
    tecla("ArrowDown");
    expect(document.activeElement.id).toBe("sitios");
    tecla("ArrowDown");
    expect(document.activeElement.id).toBe("editar");
    tecla("ArrowUp");
    expect(document.activeElement.id).toBe("sitios");
    tecla("Home");
    expect(document.activeElement.id).toBe("editar");
    tecla("End");
    expect(document.activeElement.id).toBe("sitios");
  });

  it("la trampa del diálogo no devuelve el foco cuando cae en un menú", () => {
    const src = leer("boot/trampa-dialogo.js");
    expect(src).toMatch(/ev\.target\.closest\("\.q-menu"\)/);
  });

  it("el boot está registrado", () => {
    expect(readFileSync(resolve(AQUI, "../../quasar.config.js"), "utf8")).toMatch(/"menu-teclado"/);
  });
});

describe("tema del usuario en las vistas fuera de MainLayout", () => {
  it("aplicarTemaDelUsuario pone el tema oscuro guardado", async () => {
    const { aplicarTemaDelUsuario } = await import("@/composables/useTemaDelUsuario");
    const $q = { dark: { set: vi.fn() }, loadingBar: { setDefaults: vi.fn() } };
    await aplicarTemaDelUsuario($q);
    expect($q.dark.set).toHaveBeenCalledWith(true);
    expect($q.loadingBar.setDefaults).toHaveBeenCalled();
  });

  // 050 (pasada final, V2-P09): siguen aplicando el tema del usuario, pero el
  // recordado en el navegador, sin GET /core/dashinfo/ (la v1 no lo pide).
  it("toda vista de reportería de nivel superior aplica el tema recordado, sin pedir dashinfo", () => {
    const rutas = leer("router/routes.js");
    const vistas = [...rutas.matchAll(/import\("@\/(ee\/reporting\/views\/[^"]+\.vue)"\)/g)].map((m) => m[1]);
    expect(vistas.length).toBeGreaterThanOrEqual(2);
    for (const v of vistas) {
      expect(leer(v), v).toMatch(/useTemaRecordado\(\)/);
      expect(leer(v), v).not.toMatch(/useTemaDelUsuario\(\)|fetchDashboardInfo|getDashInfo|axios/);
    }
  });
});
