// 050 · arreglos sobre fbd57fb (2026-12-14):
//   a) V2-G15: anillo de webterm con sesión viva (el ayudante de xterm en el
//      cursor, 9×20 px en pantalla) ⇒ la caja es el `.xterm` entero.
//   b) interceptor de axios: error sin `response` sin TypeError; cancelación
//      sin aviso.
//   c) Leaflet: destruir el mapa con un zoom animándose no deja el
//      `_onZoomTransitionEnd` agendado leyendo `_mapPane` borrado.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

function rect(left, top, width, height) {
  return () => ({
    x: left, y: top, left, top, width, height,
    right: left + width, bottom: top + height,
  });
}

describe("a) anillo de foco: ayudante de xterm con sesión viva", () => {
  let quitar;

  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
    vi.useFakeTimers();
    const matches = window.Element.prototype.matches;
    quitar = () => {
      window.Element.prototype.matches = matches;
    };
    window.Element.prototype.matches = function (sel) {
      if (sel === ":focus-visible") return this === document.activeElement;
      return matches.call(this, sel);
    };
    window.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
  });

  afterEach(() => {
    quitar();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  async function enfocar(el) {
    const boot = (await import("@/boot/anillo-foco")).default;
    boot();
    document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Tab" }));
    el.focus();
    el.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
    vi.advanceTimersByTime(60);
    return document.getElementById("obs-anillo-foco");
  }

  function terminal(taRect) {
    const term = document.createElement("div");
    term.className = "xterm";
    term.getBoundingClientRect = rect(50, 60, 600, 400);
    const ta = document.createElement("textarea");
    ta.className = "xterm-helper-textarea";
    ta.getBoundingClientRect = taRect;
    term.appendChild(ta);
    document.body.appendChild(term);
    return ta;
  }

  it("con el ayudante EN el cursor (9×20 en pantalla) el anillo rodea el .xterm", async () => {
    const ta = terminal(rect(70, 104, 9, 20));
    const capa = await enfocar(ta);
    expect(capa).not.toBeNull();
    expect(capa.style.display).not.toBe("none");
    expect(parseFloat(capa.style.width)).toBeGreaterThan(500);
    expect(parseFloat(capa.style.height)).toBeGreaterThan(300);
  });

  it("control: con el ayudante fuera de pantalla (0×0) sigue rodeando el .xterm", async () => {
    const ta = terminal(rect(-9999 * 16, 0, 0, 0));
    const capa = await enfocar(ta);
    expect(capa).not.toBeNull();
    expect(parseFloat(capa.style.width)).toBeGreaterThan(500);
  });

  it("control negativo: un textarea común no se sustituye por su contenedor", async () => {
    const caja = document.createElement("div");
    caja.getBoundingClientRect = rect(50, 60, 600, 400);
    const ta = document.createElement("textarea");
    ta.getBoundingClientRect = rect(70, 104, 120, 40);
    caja.appendChild(ta);
    document.body.appendChild(caja);
    const capa = await enfocar(ta);
    expect(capa).not.toBeNull();
    expect(parseFloat(capa.style.width)).toBeLessThan(300);
  });
});

describe("b) interceptor de axios", () => {
  let rejected;
  let notify;

  beforeEach(async () => {
    vi.resetModules();
    notify = vi.fn();
    vi.doMock("quasar", () => ({ Notify: { create: notify } }));
    vi.doMock("@/stores/auth", () => ({ useAuthStore: () => ({ token: null }) }));
    vi.doMock("@/boot/i18n", () => ({ i18n: { global: { t: (k) => k } } }));
    const axios = (await import("axios")).default;
    axios.interceptors.response.clear();
    axios.interceptors.request.clear();
    const boot = (await import("@/boot/axios")).default;
    boot({ app: { config: { globalProperties: {} } }, router: { push: vi.fn() } });
    const hs = axios.interceptors.response.handlers.filter(Boolean);
    rejected = hs[hs.length - 1].rejected;
  });

  afterEach(() => {
    vi.doUnmock("quasar");
    vi.doUnmock("@/stores/auth");
    vi.doUnmock("@/boot/i18n");
  });

  it("error sin response (tiempo agotado): no lanza TypeError y avisa con error.message", async () => {
    const err = { message: "timeout of 1000ms exceeded", code: "ECONNABORTED", config: { method: "get" } };
    await expect(rejected(err)).rejects.toMatchObject({ code: "ECONNABORTED" });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls[0][0].message).toBe("timeout of 1000ms exceeded");
    expect(notify.mock.calls[0][0].caption).toBe("");
  });

  it("cancelación del cliente: se rechaza sin aviso y sin TypeError", async () => {
    const { CanceledError } = await import("axios");
    const err = new CanceledError("canceled");
    let motivo;
    await rejected(err).catch((e) => {
      motivo = e;
    });
    expect(motivo).toBeDefined();
    expect(motivo).not.toBeInstanceOf(TypeError);
    expect(notify).not.toHaveBeenCalled();
  });

  it("control: un 400 con detalle sigue avisando con su caption", async () => {
    const err = {
      message: "Request failed",
      config: { method: "post" },
      response: { status: 400, statusText: "Bad Request", data: { detail: "nope" } },
    };
    await expect(rejected(err)).rejects.toBeDefined();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls[0][0].caption).toBe("400: Bad Request");
  });

  it("control: un 423 no avisa", async () => {
    const err = {
      message: "Locked",
      config: { method: "post" },
      response: { status: 423, statusText: "Locked", data: {} },
    };
    await expect(rejected(err)).rejects.toBeDefined();
    expect(notify).not.toHaveBeenCalled();
  });
});

describe("c) destruirMapa: zoom animándose al cerrar", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  async function mapaConZoomEnCurso() {
    const L = (await import("leaflet")).default;
    const el = document.createElement("div");
    el.style.width = "400px";
    el.style.height = "300px";
    el.getBoundingClientRect = rect(0, 0, 400, 300);
    Object.defineProperty(el, "clientWidth", { value: 400 });
    Object.defineProperty(el, "clientHeight", { value: 300 });
    document.body.appendChild(el);
    const map = L.map(el).setView([-33.45, -70.66], 12);
    // Estado que deja `_animateZoom` justo antes de su `setTimeout(…, 250)`.
    map._animatingZoom = true;
    map._animateToCenter = map.getCenter();
    map._animateToZoom = 14;
    return { L, map };
  }

  it("control negativo: map.remove() a secas deja el callback que revienta en _leaflet_pos", async () => {
    vi.useFakeTimers();
    const { map } = await mapaConZoomEnCurso();
    setTimeout(() => map._onZoomTransitionEnd(), 250);
    map.remove();
    expect(() => vi.advanceTimersByTime(300)).toThrow(/_leaflet_pos/);
  });

  it("destruirMapa termina el zoom antes de quitar los paneles y el callback sale limpio", async () => {
    vi.useFakeTimers();
    const { destruirMapa } = await import("@/utils/mapa");
    const { map } = await mapaConZoomEnCurso();
    setTimeout(() => map._onZoomTransitionEnd(), 250);
    destruirMapa(map);
    expect(map._animatingZoom).toBe(false);
    expect(() => vi.advanceTimersByTime(300)).not.toThrow();
  });

  it("destruirMapa con null no hace nada", async () => {
    const { destruirMapa } = await import("@/utils/mapa");
    expect(() => destruirMapa(null)).not.toThrow();
  });
});
