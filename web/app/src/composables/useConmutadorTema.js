import { computed } from "vue";
import { useQuasar } from "quasar";
import axios from "axios";
import { recordarTemaDelUsuario } from "@/utils/tema-recordado";

/**
 * 050: el conmutador claro/oscuro de la barra superior (MainLayout).
 *
 * 🪤 Nota de la medición: un doble clic rápido mandaba DOS veces
 * `PATCH /accounts/users/ui/` con el MISMO `dark_mode`. El q-toggle calcula «el
 * siguiente valor» a partir de su prop `model-value`, y esa prop recién se
 * actualiza en el próximo render; dos clics que llegan antes de ese render
 * emiten los dos el mismo valor, y el `v-model` lo mandaba tal cual (la prueba
 * lo reproduce). Lo mismo pasa si `store.getDashInfo()` (al montar y cada 4 min)
 * vuelve con el valor viejo mientras un PATCH está en vuelo: el clic siguiente
 * repetía el valor ya enviado.
 *
 * El arreglo tiene dos mitades:
 *  1. El valor nuevo sale del estado LOCAL (`$q.dark.isActive`, que cambia en el
 *     acto con `$q.dark.set`), no del valor que trae el evento. Cada clic
 *     alterna el tema, aunque el q-toggle todavía no se haya repintado.
 *  2. Los PATCH van de a uno (`crearGuardadoTema`): si llega un clic mientras
 *     uno está en vuelo, se guarda el último valor pedido y se manda al
 *     terminar, sólo si difiere del que se acaba de mandar. Nunca sale un PATCH
 *     repetido y el servidor termina con el último clic (dos PATCH en paralelo
 *     pueden llegar en otro orden).
 */

/**
 * Serializa el guardado de una preferencia booleana.
 *
 * @param {(valor: boolean) => Promise<unknown>} enviar  hace el PATCH.
 * @returns {(valor: boolean) => Promise<void>}  pide guardar `valor`.
 */
export function crearGuardadoTema(enviar) {
  let enVuelo = false;
  // Último valor que el servidor recibió con éxito, o que está recibiendo.
  let ultimoEnviado;
  let hayPendiente = false;
  let pendiente;

  async function guardar(valor) {
    if (enVuelo) {
      pendiente = valor;
      hayPendiente = true;
      return;
    }
    enVuelo = true;
    ultimoEnviado = valor;
    try {
      await enviar(valor);
    } catch (e) {
      // El interceptor de axios ya avisa del error. Se olvida lo enviado para
      // que el próximo valor pendiente salga aunque coincida con éste.
      ultimoEnviado = undefined;
    }
    enVuelo = false;
    if (hayPendiente) {
      hayPendiente = false;
      if (pendiente !== ultimoEnviado) await guardar(pendiente);
    }
  }

  return guardar;
}

export function useConmutadorTema() {
  const $q = useQuasar();
  const guardar = crearGuardadoTema((valor) =>
    axios.patch("/accounts/users/ui/", { dark_mode: valor }),
  );

  // Se ignora el valor que emite el q-toggle a propósito (ver arriba).
  function alternarTema() {
    const nuevo = !$q.dark.isActive;
    $q.dark.set(nuevo);
    // 050 (pasada final, V2-P09): la próxima vista de reportería abre ya en este
    // tema, sin esperar al siguiente getDashInfo.
    recordarTemaDelUsuario({ dark_mode: nuevo });
    return guardar(nuevo);
  }

  return { modoOscuro: computed(() => $q.dark.isActive), alternarTema };
}

export default useConmutadorTema;
