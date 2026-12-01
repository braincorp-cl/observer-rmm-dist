import { boot } from "quasar/wrappers";

// 050 (V2-G01, tanda sobre 6f99005): el «—» que marca un dato AUSENTE es interfaz
// y va en Archivo aunque su celda sea una ranura Mono (argumentos de /scripts,
// tablas del inventario, actividad, reconciliación). La tanda midió cientos de
// esos nodos repartidos en muchas plantillas distintas; en vez de ramificar cada
// celda, se marca aquí la hoja cuyo texto ENTERO es la raya. Mismo molde que
// boot/monooptions.js: un MutationObserver que barre una vez por cuadro.
const RAYA = "—";
const CLASE = "obs-raya";

function revisar(el) {
  if (!(el instanceof Element)) return;
  const hojas = el.childElementCount === 0 ? [el] : el.querySelectorAll("*:not(:has(*))");
  for (const h of hojas) {
    const esRaya = h.textContent.trim() === RAYA;
    if (esRaya !== h.classList.contains(CLASE)) h.classList.toggle(CLASE, esRaya);
  }
  // V2-G01 (tanda 9e327c5): una hoja que fue «—» y después recibió hijos (la
  // celda de argumentos de /scripts al filtrar o editar: Vue reusa el span y le
  // monta los argumentos adentro) dejaba de ser hoja y nadie le quitaba la marca.
  // Con el `!important` de la regla, los argumentos heredaban Archivo. La marca
  // sólo vale en una hoja: se le quita a todo elemento marcado que ya no lo sea.
  const marcados = el.classList.contains(CLASE) ? [el] : [];
  marcados.push(...el.querySelectorAll("." + CLASE));
  for (const m of marcados) {
    if (m.childElementCount > 0 || m.textContent.trim() !== RAYA) m.classList.remove(CLASE);
  }
}

export default boot(() => {
  if (typeof window === "undefined" || !window.MutationObserver) return;
  let pendientes = new Set();
  let agendado = false;
  const barrer = () => {
    agendado = false;
    const lote = pendientes;
    pendientes = new Set();
    lote.forEach((el) => el.isConnected && revisar(el));
  };
  new MutationObserver((registros) => {
    for (const r of registros) {
      const el = r.type === "characterData" ? r.target.parentElement : r.target;
      if (el) pendientes.add(el);
    }
    if (!agendado) {
      agendado = true;
      window.requestAnimationFrame(barrer);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
});
