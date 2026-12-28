import { onMounted } from "vue";
import { useQuasar } from "quasar";
import { fetchDashboardInfo } from "@/api/core";
import { colorDeBarraDeCarga } from "@/utils/barra-carga";
import {
  leerTemaRecordado,
  recordarTemaDelUsuario,
} from "@/utils/tema-recordado";

/**
 * 050 (V2-G15, instrumento de la orquesta sobre 2fae641): el arranque de TEMA de
 * las vistas que montan FUERA de MainLayout.
 *
 * El tema del usuario lo aplica `store.getDashInfo()` (Dark.set), y esa acción
 * la despacha MainLayout al montarse. Una ruta de nivel superior —las ventanas
 * remotas, y las de reportería `/reports/:id` y `/reports/history/:id`, que son
 * pantalla completa con el iframe del reporte— no pasa por MainLayout: con una
 * recarga dura (o abierta con window.open, que es como se abren) se quedaba en
 * claro aunque el usuario tuviera oscuro guardado. Navegando por la SPA se veía
 * oscura sólo porque MainLayout ya lo había aplicado antes. Medido en
 * `/reports/schedules` (cae en `/reports/:id`): clara tras recarga dura, oscura
 * por la SPA.
 *
 * Lo que hacía RemoteWindowChrome desde V2-P10, extraído para que toda vista de
 * nivel superior lo comparta y la próxima no nazca con el mismo defecto.
 */

// 050 (pasada final, V2-P09): el tema recordado vive en @/utils/tema-recordado.
export { leerTemaRecordado, recordarTemaDelUsuario };

function aplicar($q, { dark_mode, loading_bar_color }) {
  $q.dark.set(dark_mode);
  // 🪤 V2-G02: el valor crudo dejaba el #f44336 de fábrica cuando el usuario
  // tenía "red" guardado; el remapeo vive en @/utils/barra-carga.
  $q.loadingBar.setDefaults({
    color: colorDeBarraDeCarga(loading_bar_color),
  });
}

/** Aplica el tema recordado. Devuelve false si este navegador no tiene ninguno. */
export function aplicarTemaRecordado($q) {
  const t = leerTemaRecordado();
  if (!t) return false;
  aplicar($q, t);
  return true;
}

export async function aplicarTemaDelUsuario($q) {
  try {
    const datos = await fetchDashboardInfo();
    aplicar($q, datos);
    recordarTemaDelUsuario(datos);
  } catch (e) {
    console.error(e);
  }
}

export function useTemaDelUsuario() {
  const $q = useQuasar();
  onMounted(() => aplicarTemaDelUsuario($q));
}

/**
 * 050 (pasada final, V2-P09): arranque de tema de las vistas de reportería
 * (`/reports/:id`, `/reports/history/:id`). Sin petición: aplica el tema
 * recordado, y lo hace al preparar la vista y no al montarla, así que tampoco
 * hay un primer cuadro en el tema equivocado. Si el navegador no tiene tema
 * recordado (nunca abrió la consola), queda el tema por defecto, que es lo que
 * hace la v1.
 */
export function useTemaRecordado() {
  aplicarTemaRecordado(useQuasar());
}

export default useTemaDelUsuario;
