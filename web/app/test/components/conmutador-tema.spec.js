// 050: el conmutador claro/oscuro de la barra superior. Un doble clic rápido
// mandaba dos `PATCH /accounts/users/ui/` con el mismo `dark_mode`.
import { describe, it, expect, vi, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { computed } from "vue";
import { useQuasar } from "quasar";
import axios from "axios";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  crearGuardadoTema,
  useConmutadorTema,
} from "@/composables/useConmutadorTema";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

// Un PATCH que el test resuelve a mano, para tenerlo «en vuelo».
function envioControlado() {
  const llamadas = [];
  const enviar = vi.fn(
    (valor) =>
      new Promise((ok, falla) => {
        llamadas.push({ valor, ok, falla });
      }),
  );
  return { enviar, llamadas };
}

// Dos clics en el MISMO turno, antes de que el q-toggle se repinte: es lo que
// pasa con un doble clic rápido (o con dos `click()` seguidos de un script).
function dobleClic(wrapper) {
  const el = wrapper.find(".q-toggle").element;
  el.click();
  el.click();
}

let montado = null;
afterEach(() => {
  if (montado) {
    // El tema es global (body--dark): se deja en claro para el test siguiente.
    montado.vm.$q.dark.set(false);
    montado.unmount();
    montado = null;
  }
});

describe("crearGuardadoTema: los PATCH del tema van de a uno", () => {
  it("un clic durante un PATCH en vuelo no sale hasta que termina, y sale con el valor nuevo", async () => {
    const { enviar, llamadas } = envioControlado();
    const guardar = crearGuardadoTema(enviar);
    guardar(true);
    guardar(false);
    expect(llamadas.map((l) => l.valor)).toEqual([true]);
    llamadas[0].ok();
    await flushPromises();
    expect(llamadas.map((l) => l.valor)).toEqual([true, false]);
  });

  it("varios clics durante el vuelo se resumen en el último, y si coincide con el enviado no sale nada", async () => {
    const { enviar, llamadas } = envioControlado();
    const guardar = crearGuardadoTema(enviar);
    guardar(true);
    guardar(false);
    guardar(true);
    llamadas[0].ok();
    await flushPromises();
    expect(llamadas.map((l) => l.valor)).toEqual([true]);
  });

  it("si el PATCH falla, el pendiente sale aunque coincida con el que falló", async () => {
    const { enviar, llamadas } = envioControlado();
    const guardar = crearGuardadoTema(enviar);
    guardar(true);
    guardar(false);
    guardar(true);
    llamadas[0].falla(new Error("500"));
    await flushPromises();
    expect(llamadas.map((l) => l.valor)).toEqual([true, true]);
  });

  it("sin PATCH en vuelo, cada clic sale en el acto", async () => {
    const { enviar, llamadas } = envioControlado();
    const guardar = crearGuardadoTema(enviar);
    guardar(true);
    llamadas[0].ok();
    await flushPromises();
    guardar(false);
    expect(llamadas.map((l) => l.valor)).toEqual([true, false]);
  });
});

describe("conmutador montado como en MainLayout", () => {
  // La misma plantilla que la barra superior: el valor del evento se ignora.
  const Conmutador = {
    template: "<q-toggle :model-value=\"modoOscuro\" @update:model-value=\"alternarTema\" />",
    setup() {
      return useConmutadorTema();
    },
  };

  it("un doble clic alterna dos veces y manda true y luego false, nunca dos iguales", async () => {
    const pendientes = [];
    const patch = vi
      .spyOn(axios, "patch")
      .mockImplementation(() => new Promise((ok) => pendientes.push(ok)));
    montado = mount(Conmutador);
    montado.vm.$q.dark.set(false);
    await flushPromises();

    dobleClic(montado);
    // El primer PATCH está en vuelo; el segundo espera.
    expect(patch.mock.calls.map((c) => c[1])).toEqual([{ dark_mode: true }]);
    // Y el tema ya volvió a claro: cada clic alternó.
    expect(montado.vm.$q.dark.isActive).toBe(false);

    pendientes.shift()();
    await flushPromises();
    expect(patch.mock.calls.map((c) => c[0])).toEqual([
      "/accounts/users/ui/",
      "/accounts/users/ui/",
    ]);
    expect(patch.mock.calls.map((c) => c[1])).toEqual([
      { dark_mode: true },
      { dark_mode: false },
    ]);
  });

  it("control: con el v-model de antes, el mismo doble clic emitía dos veces true", async () => {
    const patch = vi.spyOn(axios, "patch").mockResolvedValue({});
    const Antes = {
      template: "<q-toggle v-model=\"darkMode\" />",
      setup() {
        const $q = useQuasar();
        const darkMode = computed({
          get: () => $q.dark.isActive,
          set: (value) => {
            axios.patch("/accounts/users/ui/", { dark_mode: value });
            $q.dark.set(value);
          },
        });
        return { darkMode };
      },
    };
    montado = mount(Antes);
    montado.vm.$q.dark.set(false);
    await flushPromises();

    dobleClic(montado);
    await flushPromises();
    expect(patch.mock.calls.map((c) => c[1])).toEqual([
      { dark_mode: true },
      { dark_mode: true },
    ]);
  });

  it("MainLayout usa el conmutador nuevo y ya no el v-model con PATCH en el setter", () => {
    const fuente = readFileSync(resolve(APP, "src/layouts/MainLayout.vue"), "utf8");
    expect(fuente).toMatch(
      /:model-value="darkMode"\s+@update:model-value="alternarTema"/,
    );
    expect(fuente).not.toMatch(/v-model="darkMode"/);
    expect(fuente).not.toMatch(/dark_mode:/);
  });
});
