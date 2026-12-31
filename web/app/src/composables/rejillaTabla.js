import { ref, nextTick } from "vue";

/**
 * 050 (V2-G15) — PATRÓN DE REJILLA para las tablas con desplazamiento virtual.
 *
 * Por qué existe este archivo y no quince copias. El defecto que lo motiva está
 * MEDIDO en `_reversa_forward/050-ui-v2-webui-oficial-200`: en una `q-table` con
 * `virtual-scroll`, Quasar SOBRE-RENDERIZA filas por encima y por debajo del
 * pliegue del contenedor, y el tabulador aterriza en ellas. En
 * `t041-instalar-software` eso daba **13 paradas de TAB** con los botones `add`
 * en `y=785..1031` y `y=-321..-239` sobre un viewport de 757, en los dos temas:
 * controles que el teclado SÍ visita y en los que no hay anillo en ningún píxel
 * de la pantalla, porque la capa del anillo se oculta a propósito cuando el
 * control está entero fuera de la vista.
 *
 * 🪤 Y el arreglo barato ya está medido como MALO: traer la fila a la vista con
 * `scrollIntoView` o `focus()` no sirve, porque **el nodo de la fila SE
 * RECICLA** y al desplazar el contenedor el foco queda sobre OTRA fila (medido
 * en la flota: BOG-SRV-PROXY ⇒ BUE-CAJA-01). Por eso la tabla pasa a ser UNA
 * sola parada de tabulador y las flechas mueven la fila, con `scrollTo` POR
 * ÍNDICE del scroller virtual, que es lo único que mantiene sincronizados la
 * fila enfocada y su dato.
 *
 * Todo lo que sigue es la generalización de lo que `AgentTable.vue` ya hacía, y
 * cada 🪤 es una corrección que costó una medición.
 */

/**
 * Selector de los controles de una fila, para moverse DENTRO de ella.
 *
 * 🪤 050 (V2-G15, lote T sobre 6077156): los controles con ROL ARIA entran
 * aunque lleven `tabindex="-1"`. El patrón les pone `-1` a todos los controles
 * de la fila para que el host sea la única parada, y con eso la regla
 * `[tabindex]:not([tabindex="-1"])` los dejaba FUERA de las flechas: la raíz de
 * un `q-checkbox` o `q-toggle` es un `div` con `role` y sin nada nativo
 * visible (su `<input>` lleva `.hidden`, y el filtro de `offsetParent` lo
 * descarta), y lo mismo un `span role="button"`. Es decir, la casilla quedaba
 * sin parada de TAB y también sin flecha: inalcanzable. Los deshabilitados
 * (`aria-disabled`) no entran, porque no hay nada que hacer en ellos, salvo
 * que lleven `data-obs-dato-tip` (un dato que leer en su tooltip).
 */
const CONTROLES_DE_FILA =
  'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"]),' +
  '[contenteditable="true"],' +
  '[role="button"]:not([aria-disabled="true"]),' +
  '[role="link"]:not([aria-disabled="true"]),' +
  '[role="checkbox"]:not([aria-disabled="true"]),' +
  '[role="switch"]:not([aria-disabled="true"]),' +
  // 050 (lote AD): el ancla de un dato que solo vive en un tooltip
  // (`v-dato-tip`, src/directives/datoTip.js) entra aunque sea una casilla
  // deshabilitada: hay algo que LEER en ella, el nombre de la plantilla que
  // anula la alerta, el modo mantenimiento desde cuándo y por quién.
  "[data-obs-dato-tip]";

/**
 * 🪤 Dónde aterriza el foco cuando el reciclaje destruye el nodo enfocado.
 * Chrome NO lo manda al `<body>`: lo SUBE al ancestro enfocable más cercano, y
 * el scroller virtual de Quasar lleva `tabindex="-1"`. Desde ahí la rejilla
 * queda MUERTA, porque los `keydown` viven en la fila. Estos son los ancestros
 * en los que hay que atajarlo.
 */
const ANCESTROS_DEL_SCROLLER =
  ".q-virtual-scroll__content, .q-table__middle, tbody, table";

/**
 * Crea el controlador de la rejilla. No usa reactividad de Vue a propósito: el
 * estado (`filaFoco`, `moviendoFoco`) vive en el componente, que es quien sabe
 * si está en Options API o en `<script setup>`.
 *
 * @param {object} ctx
 * @param {() => Array} ctx.filas        filas en el MISMO orden que la tabla.
 * @param {() => object|null} ctx.tabla  la instancia de `q-table` (para `scrollTo`).
 * @param {() => string} ctx.claseHost  clase del host enfocable de la fila
 *        (p. ej. `obs-rej__host`). El host lleva además `data-fila` con el
 *        índice. 🪤 Se pide la CLASE y no un selector con `{i}`: con el selector
 *        había que destriparlo con `replace` para saber si un nodo era el host,
 *        y eso se rompe en silencio en cuanto el selector cambia de forma.
 * @param {() => number} ctx.leerFoco
 * @param {(n: number) => void} ctx.fijarFoco
 * @param {() => boolean} ctx.leerMoviendo
 * @param {(b: boolean) => void} ctx.fijarMoviendo
 * @param {(fn: Function) => void} ctx.alSiguienteCuadro  `nextTick` del componente.
 */
export function crearRejilla(ctx) {
  /**
   * 🪤 El tope NO es `filas.length`: casi todas estas tablas llevan `:filter`,
   * y con un filtro activo las filas RENDERIZADAS son menos. El índice que
   * `scrollTo` y `data-fila` usan es el de la lista filtrada y ordenada
   * (`props.rowIndex`), así que el tope tiene que salir de ahí o Fin se iría a
   * un índice que no existe. `filteredSortedRows` es la lista que la propia
   * `q-table` renderiza; `filas()` queda sólo como respaldo para cuando la
   * instancia todavía no está montada.
   *
   * 🪤 050 (V2-G15, lote T sobre 6077156): y con PAGINACIÓN del lado del
   * cliente tampoco es `filteredSortedRows`, que es la lista ENTERA: el
   * scroller virtual sólo tiene la página, y `scrollTo` cuenta desde el
   * principio de la página. Por eso se prefiere `computedRows` (la página que
   * se renderiza), que sin paginación (`rowsPerPage: 0`) es la misma lista que
   * `filteredSortedRows`. La tabla paginada pone en `data-fila` el índice EN
   * la página (`pageIndex`), no `rowIndex`.
   */
  function ultimaFila() {
    const tabla = ctx.tabla();
    const pagina = tabla && tabla.computedRows;
    if (Array.isArray(pagina)) return pagina.length - 1;
    const vistas = tabla && tabla.filteredSortedRows;
    if (Array.isArray(vistas)) return vistas.length - 1;
    return (ctx.filas() || []).length - 1;
  }

  function selector(idx) {
    return "." + ctx.claseHost() + '[data-fila="' + idx + '"]';
  }

  /**
   * 🔴 La raíz donde se BUSCA el host, y el porqué está medido. La primera
   * versión usaba `document.querySelector(selector(idx))`, o sea una búsqueda
   * GLOBAL con un índice que es POR TABLA. Con dos rejillas montadas a la vez
   * los `data-fila` COLISIONAN, y el séptimo veredicto lo midió en el diálogo
   * «Instalar software»: 75 `.obs-rej__host` en el documento —42 dentro del
   * diálogo y 33 en la tabla de software que queda detrás—, DOS con
   * `data-fila="1"`, y el primero del documento es el de detrás del velo. La
   * primera flecha enfocaba ése, la trampa de foco del diálogo rebotaba el foco
   * al botón `close`, y de ahí no salía: los controles de las 42 filas del
   * diálogo quedaban sin vía de teclado. O sea que el patrón estaba ROTO justo
   * en la superficie por la que se desplegó.
   *
   * Se acota al elemento raíz de la propia `q-table`. Si la instancia aún no
   * está montada se cae al documento, que es el único caso en que no hay
   * ambigüedad posible (no hay tabla todavía).
   */
  function raiz() {
    const tabla = ctx.tabla();
    const el = tabla && (tabla.$el || tabla.el);
    return el && el.querySelector ? el : document;
  }

  function buscarHost(idx) {
    return raiz().querySelector(selector(idx));
  }

  /**
   * 🪤 Y `esHost` tampoco puede quedarse en «tiene la clase»: un host de OTRA
   * rejilla también la tiene. Se exige además que esté dentro de ESTA tabla.
   */
  function esHost(t) {
    if (!t || !t.classList || !t.classList.contains(ctx.claseHost()))
      return false;
    const r = raiz();
    return r === document || r.contains(t);
  }

  /**
   * 🪤 Un solo cuadro NO alcanza en un salto largo, y el precio era la rejilla
   * entera. Inicio/Fin mueven el scroller cientos de filas: el nodo de la fila
   * destino todavía no existe cuando corre el primer reintento, así que el
   * `.focus()` no encontraba nada; el nodo que SÍ tenía el foco ya lo había
   * destruido el reciclaje, y el foco caía en `tbody.q-virtual-scroll__content`.
   * El nodo destino de un salto de 170 filas apareció a los ~83 ms medidos, y
   * el scroller puede tardar más con la ventana pequeña: se reintenta en
   * escalera hasta 512 ms.
   */
  /**
   * 🔴 UNA sola escalera en vuelo, y el porqué está medido. La primera versión
   * no tenía guarda de reentrada: cada `focusin` que aterriza en el scroller
   * llamaba a `enfocar()` y arrancaba OTRA escalera de reintentos. Medido en la
   * flota servida: cada Fin/Inicio produce ~22 `focusin`, todos sobre
   * `q-virtual-scroll__content` (110 en tres teclas), así que las escaleras se
   * apilaban — y eso es el `RangeError: Maximum call stack size exceeded` que el
   * séptimo veredicto contó 184 veces en este mismo archivo, con la columna del
   * error cayendo justo en el `.focus()` de abajo.
   */
  let tempo = 0;

  function cancelarEscalera() {
    if (tempo) {
      clearTimeout(tempo);
      tempo = 0;
    }
  }

  /**
   * 🔴 Guarda de REENTRADA SINCRÓNICA, y el porqué está MEDIDO en el sha
   * servido `69b0168`, DOS VECES y con el mismo dedo apuntando al mismo sitio:
   * `266ca4a5.js 0:866 Uncaught RangeError: Maximum call stack size exceeded`,
   * donde `266ca4a5.js` es ESTE archivo y la columna 866 cae exactamente en el
   * `focus()` de abajo.
   *
   * El ciclo. `focus()` despacha `focusin` EN EL ACTO, antes de retornar. Si
   * ese `focus()` recicla el nodo de la fila —y en un salto de Inicio/Fin lo
   * recicla—, el nodo enfocado se destruye durante el propio despacho y Chrome
   * sube el foco al scroller. Ese `focusin` del scroller entra a
   * `alEntrarFoco`, que llama a `enfocar`, que llama a `focus()`… sin pasar
   * NUNCA por el bucle de eventos. La escalera de reintentos no protege de
   * esto, porque no hay `setTimeout` de por medio: es una pila.
   *
   * 🪤 Y la guarda anterior (`return` mientras `leerMoviendo()`) no lo atajaba
   * porque `enfocar` apagaba la bandera ANTES del `focus()`: cuando el
   * `focusin` reentrante llegaba, el movimiento ya constaba como terminado. Por
   * eso ahora la bandera se apaga DESPUÉS, y sólo cuando el foco quedó de
   * verdad en la fila pedida.
   */
  let enfocando = false;

  function enfocarSinReentrar(el) {
    enfocando = true;
    try {
      // 🪤 `preventScroll`: `focus()` arrastra el elemento a la vista y eso
      // pelearía con la rueda del usuario y con el `scrollTo` por índice, que
      // es el que debe decidir dónde queda el scroller.
      el.focus({ preventScroll: true });
    } finally {
      enfocando = false;
    }
  }

  /** Cuántos píxeles de alto del rect caen dentro de la ventana. */
  function parteVisible(r) {
    const h = window.innerHeight || 0;
    return Math.max(0, Math.min(r.bottom, h) - Math.max(r.top, 0));
  }

  /**
   * 🔴 Asomar la fila cuando `scrollTo` por índice NO alcanza, y el porqué está
   * medido en el sha servido `ee57472`, en `UserSessionsTable`: con Fin, la fila
   * 20 quedaba en `y=756,2` con `h=14` sobre una ventana de **757**, o sea
   * **0,8 px visibles**, y el anillo no se dibujaba —con razón: no hay dónde—.
   * Un control con el foco y `:focus-visible` verdadero sin ningún indicador.
   *
   * La causa no era el anillo. Esa tabla se limita a `screen.height - 24` = 733
   * px y sus 21 filas miden 21×33 + 28 de cabecera = 721: **cabe entera**, así
   * que su scroller virtual no tiene recorrido y `scrollTo(20)` no desplaza
   * nada. Lo que estaba fuera de pantalla lo estaba por el scroll **del
   * diálogo**, que nadie movía.
   *
   * 🔑 `mover()` daba por hecho que `scrollTo` por índice basta. No basta
   * cuando el contenedor que scrollea no es el scroller de la tabla.
   *
   * 🪤 Y por qué NO se llama siempre: `scrollIntoView` está medido como MALO
   * como sustituto del `scrollTo` por índice, porque desplaza el scroller
   * virtual, recicla el nodo y el foco termina en otra fila (medido en la
   * flota: BOG-SRV-PROXY ⇒ BUE-CAJA-01). Acá es un COMPLEMENTO, no un
   * sustituto: sólo entra cuando la fila ya quedó mayormente fuera de la
   * ventana, usa `block: "nearest"` para mover lo mínimo, y después
   * **re-verifica** que el foco siga en el host de ESE índice.
   */
  function asomarALaVista(el, idx) {
    const r = el.getBoundingClientRect();
    if (!r.height) return;
    if (parteVisible(r) >= r.height / 2) return;
    if (!el.scrollIntoView) return;
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    const despues = buscarHost(idx);
    if (despues && document.activeElement !== despues) {
      enfocarSinReentrar(despues);
    }
  }

  function enfocar(idx, espera) {
    cancelarEscalera();
    const el = buscarHost(idx);
    if (el) {
      if (document.activeElement === el) {
        ctx.fijarMoviendo(false);
        return;
      }
      enfocarSinReentrar(el);
      // 🪤 Y no se da por hecho que PEGÓ. Si el `focus()` recicló el nodo, el
      // foco quedó en el scroller: se compara contra el host que hay AHORA en
      // ese índice, porque el nodo puede ser otro, y si no pegó se reintenta
      // por escalera en vez de dejar la tabla sin parada de tabulador.
      const ahora = buscarHost(idx);
      if (ahora && document.activeElement === ahora) {
        // 🪤 El orden importa: esto va ANTES de apagar la bandera, porque
        // asomar la fila mueve el scroller y eso emite `virtual-scroll`, que
        // repuntaría `filaFoco` a mitad del movimiento si la bandera ya
        // estuviera en false.
        asomarALaVista(ahora, idx);
        ctx.fijarMoviendo(false);
        return;
      }
    }
    if (espera > 512) {
      ctx.fijarMoviendo(false);
      return;
    }
    tempo = setTimeout(() => {
      tempo = 0;
      enfocar(idx, espera * 2);
    }, espera);
  }

  function mover(i) {
    const ultima = ultimaFila();
    if (ultima < 0) return;
    const idx = Math.max(0, Math.min(ultima, i));
    ctx.fijarFoco(idx);
    ctx.fijarMoviendo(true);
    const tabla = ctx.tabla();
    if (tabla && tabla.scrollTo) tabla.scrollTo(idx);
    ctx.alSiguienteCuadro(() => enfocar(idx, 16));
  }

  function enElScroller(t) {
    if (!t || !t.matches || esHost(t)) return false;
    return t.matches(ANCESTROS_DEL_SCROLLER);
  }

  /**
   * El foco aterrizó en el scroller: se devuelve a la fila del tabulador.
   *
   * 🪤 Y se IGNORA en DOS casos, cada uno medido: mientras hay un movimiento en
   * vuelo —ese movimiento ya tiene su escalera, y atender además cada `focusin`
   * del scroller es lo que apilaba ~22 escaleras por tecla— y mientras `enfocar`
   * está dentro de su propio `focus()`, que es la recursión sincrónica del
   * `RangeError`.
   */
  function alEntrarFoco(ev) {
    // 🔴 Lo primero: el `focusin` que ESTE módulo acaba de provocar con su
    // propio `focus()` no se atiende. Es la mitad de la guarda contra el
    // RangeError medido; la otra mitad es apagar la bandera después del foco.
    if (enfocando) return;
    if (ctx.leerMoviendo()) return;
    if (!enElScroller(ev.target)) return;
    enfocar(ctx.leerFoco(), 16);
  }

  /**
   * Mueve el foco DENTRO de la fila, entre sus controles. Las tablas con varios
   * controles por fila (casillas de selección más botones de acción) lo
   * necesitan: con una sola parada por tabla, sin esto los demás controles de la
   * fila quedarían inalcanzables.
   *
   * 🪤 Los controles se leen del DOM de la fila enfocada en el momento, no de
   * una lista por tabla: el reciclaje cambia el nodo y una lista fijada a mano
   * se desincroniza en silencio.
   */
  function moverEnLaFila(paso) {
    const host = buscarHost(ctx.leerFoco());
    const fila = host && host.closest("tr");
    if (!fila) return false;
    const ctrls = [host].concat(
      Array.prototype.filter.call(
        fila.querySelectorAll(CONTROLES_DE_FILA),
        (e) => e !== host && e.offsetParent !== null,
      ),
    );
    if (ctrls.length < 2) return false;
    const i = ctrls.indexOf(document.activeElement);
    const j = Math.max(0, Math.min(ctrls.length - 1, (i < 0 ? 0 : i) + paso));
    if (j === i) return false;
    ctrls[j].focus({ preventScroll: true });
    traerAlaVistaEnHorizontal(ctrls[j]);
    return true;
  }

  /**
   * 🔴 050 (V2-G15, sondas f85dc1e): `preventScroll` evita el arrastre VERTICAL
   * que desincroniza la fila reciclada, pero también dejaba sin mover el
   * HORIZONTAL. Medido en el diálogo del gestor de scripts a 1440: la tabla
   * mide 1693 px dentro de un scroller de 1338, y la flecha derecha enfocaba el
   * ⋯ en x=1646, fuera de la ventana y sin anillo visible. La fila ya está a la
   * vista (la flecha se mueve DENTRO de ella), así que acá solo se corre el
   * `scrollLeft` del scroller de la tabla, nunca el `scrollTop`.
   */
  function traerAlaVistaEnHorizontal(el) {
    const scroller = el.closest(".q-table__middle");
    if (!scroller) return;
    const r = el.getBoundingClientRect();
    const rs = scroller.getBoundingClientRect();
    const margen = 8;
    if (r.right > rs.right - margen) {
      scroller.scrollLeft += r.right - rs.right + margen;
    } else if (r.left < rs.left + margen) {
      scroller.scrollLeft -= rs.left + margen - r.left;
    }
  }

  /**
   * Teclas de la rejilla. Se atiende tanto desde la fila como desde el scroller:
   * cuando el foco quedó en el scroller el oyente de la fila no existe.
   */
  function alTecla(ev) {
    const t = ev.target;
    const enFila = !!(t && t.closest && t.closest("tr"));
    if (!esHost(t) && !enElScroller(t) && !enFila) return;
    const ultima = ultimaFila();
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
      if (moverEnLaFila(ev.key === "ArrowRight" ? 1 : -1)) ev.preventDefault();
      return;
    }
    const destino = {
      ArrowDown: ctx.leerFoco() + 1,
      ArrowUp: ctx.leerFoco() - 1,
      Home: 0,
      End: ultima,
    };
    if (!(ev.key in destino)) return;
    ev.preventDefault();
    mover(destino[ev.key]);
  }

  /**
   * 🪤 Si la fila con `tabindex="0"` se sale de la ventana renderizada (el
   * usuario desplazó con la rueda), la tabla se queda SIN parada de tabulador y
   * deja de ser alcanzable. Se la trae al primer índice visible, que es el dato
   * que entrega el propio evento del scroller.
   */
  //
  // 🔴 050 (sondas d9 sobre 05488a2, V2-G15, fork D): y el «primer índice
  // visible» NO es `from`. `from` es el primero RENDERIZADO, que incluye el
  // margen que Quasar dibuja por encima de la vista. Medido en la flota tras
  // 2.500 px de rueda: el TAB dejaba el foco en la fila 38, visible 0 %, sin
  // anillo, 6 de 6 (tres recorridos por tema). El primero a la vista es
  // `index`, el que el scroller calcula para su borde superior; y, ya con el
  // DOM puesto, la primera fila ENTERA dentro del scroller y bajo la cabecera
  // pegajosa. Mientras el foco está DENTRO de la tabla no se afina: ahí manda
  // el teclado.
  function alDesplazarVirtual(det) {
    if (!det || ctx.leerMoviendo()) return;
    const { from, to } = det;
    if (typeof from !== "number" || typeof to !== "number") return;
    const arriba = Math.max(
      from,
      Math.min(to, typeof det.index === "number" ? det.index : from),
    );
    const f = ctx.leerFoco();
    if (f < from || f > to) ctx.fijarFoco(arriba);
    ctx.alSiguienteCuadro(() => afinarParada(arriba, to));
  }

  function focoDentro() {
    const r = raiz();
    const a = document.activeElement;
    return r !== document && !!a && a !== document.body && r.contains(a);
  }

  /** La fila del índice está dibujada y se ve ENTERA (scroller, cabecera, ventana). */
  function filaEntera(idx) {
    if (typeof idx !== "number" || idx < 0) return false;
    const host = buscarHost(idx);
    const fila = host && (host.closest("tr") || host);
    if (!fila) return false;
    const r = fila.getBoundingClientRect();
    if (!r.height) return false;
    let arriba = 0;
    let abajo = window.innerHeight || 0;
    const sc = fila.closest(".q-table__middle");
    if (sc) {
      const rs = sc.getBoundingClientRect();
      arriba = Math.max(arriba, rs.top);
      abajo = Math.min(abajo, rs.bottom);
      const cab = sc.querySelector("thead");
      if (cab) arriba = Math.max(arriba, cab.getBoundingClientRect().bottom);
    }
    return r.top >= arriba - 1 && r.bottom <= abajo + 1;
  }

  function afinarParada(arriba, to) {
    if (ctx.leerMoviendo() || focoDentro()) return;
    if (filaEntera(ctx.leerFoco())) return;
    const tope = Math.min(to, arriba + 6);
    for (let i = arriba; i <= tope; i++) {
      if (filaEntera(i)) {
        ctx.fijarFoco(i);
        return;
      }
    }
  }

  return { mover, enfocar, alEntrarFoco, alTecla, alDesplazarVirtual };
}

/**
 * Mixin para los componentes en Options API, que son la mayoría. El componente
 * declara `rejillaFilas` (computada que devuelve las filas), `rejillaRef`
 * (nombre del `ref` de la `q-table`) y, si cambia el host, `rejillaClaseHost`.
 */
export const mixinRejillaTabla = {
  data() {
    return {
      filaFoco: 0,
      // Hay un movimiento de foco en vuelo: el scroller va a emitir eventos
      // mientras salta y no debe repuntar `filaFoco` a mitad del salto.
      moviendoFoco: false,
    };
  },
  created() {
    this.$_rejilla = crearRejilla({
      filas: () => this.rejillaFilas,
      tabla: () => this.$refs[this.rejillaRef || "tablaRejilla"],
      claseHost: () => this.rejillaClaseHost || "obs-rej__host",
      leerFoco: () => this.filaFoco,
      fijarFoco: (n) => {
        this.filaFoco = n;
      },
      leerMoviendo: () => this.moviendoFoco,
      fijarMoviendo: (b) => {
        this.moviendoFoco = b;
      },
      alSiguienteCuadro: (fn) => this.$nextTick(fn),
    });
  },
  methods: {
    moverFilaFoco(i) {
      this.$_rejilla.mover(i);
    },
    alEntrarFoco(ev) {
      this.$_rejilla.alEntrarFoco(ev);
    },
    alTeclaRejilla(ev) {
      this.$_rejilla.alTecla(ev);
    },
    alDesplazarVirtual(det) {
      this.$_rejilla.alDesplazarVirtual(det);
    },
  },
};

/**
 * Envoltorio para los componentes en `<script setup>`. Mismo núcleo, estado en
 * `ref`s propios.
 *
 * @param {object} o
 * @param {import("vue").Ref} o.refTabla  `ref` de la `q-table`.
 * @param {() => Array} o.filas
 * @param {string} [o.claseHost]
 */
export function usarRejillaTabla(o) {
  const filaFoco = ref(0);
  const moviendoFoco = ref(false);
  const rejilla = crearRejilla({
    filas: o.filas,
    tabla: () => o.refTabla.value,
    claseHost: () => o.claseHost || "obs-rej__host",
    leerFoco: () => filaFoco.value,
    fijarFoco: (n) => {
      filaFoco.value = n;
    },
    leerMoviendo: () => moviendoFoco.value,
    fijarMoviendo: (b) => {
      moviendoFoco.value = b;
    },
    alSiguienteCuadro: (fn) => nextTick(fn),
  });
  return {
    filaFoco,
    moviendoFoco,
    moverFilaFoco: rejilla.mover,
    alEntrarFoco: rejilla.alEntrarFoco,
    alTeclaRejilla: rejilla.alTecla,
    alDesplazarVirtual: rejilla.alDesplazarVirtual,
  };
}
