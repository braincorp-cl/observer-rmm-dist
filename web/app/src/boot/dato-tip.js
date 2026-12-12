import { boot } from "quasar/wrappers";
import { datoTip } from "@/directives/datoTip";

// 050 (V2-G06/V2-G08, lote AD): `v-dato-tip`, vía por teclado para un dato que
// solo vive en un q-tooltip. Ver src/directives/datoTip.js.
export default boot(({ app }) => {
  app.directive("dato-tip", datoTip);
});
