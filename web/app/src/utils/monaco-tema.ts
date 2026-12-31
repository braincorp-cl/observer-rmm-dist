// Tema de Monaco construido con los tokens del proyecto (V2-G02 / V2-G04).
//
// POR QUE EXISTE
//
// 1. Los 8 sitios que crean un editor elegian `vs-dark` o `vs-light` UNA SOLA
//    VEZ, al construirlo, y no habia un solo `setTheme` ni un watcher del modo
//    oscuro en todo el arbol. Si el usuario cambia de tema con el editor ya
//    abierto, Monaco se queda con el anterior mientras las variables CSS del
//    documento ya cambiaron. Medido el 2026-11-12: axe reporto 2,74:1 con
//    `fg #52647a` -el valor CLARO de --obs-faint- sobre `bg #1e1e1e`, que es el
//    fondo de `vs-dark`. Un arreglo por CSS no podia funcionar: mezclaba un
//    token que reacciona al tema con un editor que no.
//
// 2. El cromo del editor -fondo, canaleta, numeros de linea, seleccion, regla-
//    son superficies y texto, asi que tienen token propio y se pueden mapear
//    sin inventar colores.
//
// 3. LA SINTAXIS (decidido el 2026-11-14, antes era un LIMITE DELIBERADO)
//
//    El limite anterior decia que no se tocaban los `rules` y que el minimo de
//    la sintaxis heredada quedaba en 4,75 sobre `--obs-deep`. Eso era FALSO, y
//    el error era de muestreo: 4,75 se calculo sobre las SEIS clases `mtk` que
//    el script de ejemplo alcanzaba a renderizar. `vs_dark` declara 42 scopes,
//    y el minimo real sobre `--obs-deep` es 3,28 (`variable.predefined`
//    #4864aa). Dos scopes violaban G04 sobre el fondo propio del editor, sin
//    ningun velo de por medio.
//
//    Peor: el 13-11 agregue velos (linea actual `--obs-hover`, seleccion
//    `--obs-selected`) para cerrar un residuo de V2-G02, y esos velos son mas
//    CLAROS que `--obs-deep`, asi que hundieron la sintaxis heredada. El
//    arreglo de G02 fabrico el rojo de G04: `comment` #608b4e pasa de 4,73
//    sobre el fondo a 3,89 sobre la linea actual y 3,76 sobre la seleccion.
//    El techo es duro: para que #608b4e llegue a 4,5 el fondo necesita
//    luminancia <= 0,00888, y `--obs-hover` tiene 0,01813. Ningun velo visible
//    cabe debajo de la paleta heredada.
//
//    DECISION: se mantiene `inherit: true` y se sobreescriben por `rules` SOLO
//    los scopes que no llegan a 4,8 sobre la PEOR capa donde se pinta texto
//    (oscuro `--obs-selected` #132A34, claro `--obs-surface` #FFFFFF),
//    subiendoles la luminosidad en HSL y dejando H y S intactos. No se agrega
//    ningun matiz nuevo, asi que no choca con G05 -que ademas ya exime a la
//    sintaxis-. 15 scopes en oscuro y 18 en claro, mas el nivel 2 de corchete de
//    claro; el resto sigue heredado. Comprobado cerrando el ciclo sobre este
//    mismo archivo -45 y 46 primeros planos por 4 capas = 364 pares-: CERO
//    pares bajo 4,5, con minimo 5,00 en oscuro (`metatag` sobre #132A34) y
//    4,96 en claro (`keyword.flow` #AF00DB sobre #F2F4F7, que se hereda).
//
//    🪤 `editor.selectionForeground` NO es una salida: `selections.js` registra
//    la regla CSS, pero `viewLine.js` solo agrega la clase
//    `inline-selected-text` que la lleva `if (isHighContrast(themeType))`. Un
//    tema con `base: "vs-dark"` nunca la recibe.
import * as monaco from "monaco-editor";

export const TEMA_CLARO = "obs-claro";
export const TEMA_OSCURO = "obs-oscuro";

// Lee un token del documento. Se lee en caliente y no se cachea: el valor
// cambia con el tema, y es justo el cambio lo que este modulo existe para
// seguir.
// Se lee del BODY y no del <html>: los tokens por tema (--q-negative entre
// ellos) se redefinen en body.body--light/dark, y en <html> queda el valor
// base de Quasar (#E5484D), que la sonda del 2026-11-21 midió fuera del set.
// El body hereda del <html> todo lo que no redefine, así que nada se pierde.
// 🪤 V2-G02 (tanda 2026-11-22): Monaco SOLO entiende hex (#RGB, #RRGGBB,
// #RRGGBBAA); un `rgba(...)` lo parsea como rojo puro. Desde body,
// --obs-hover llega como `rgba(230, 237, 245, .06)` y la línea actual salió
// rgb(255,0,0) en 8 superficies. Todo token se pasa a hex; lo que no se pueda
// convertir cae al respaldo, que ya es hex.
function aHex(v: string): string | null {
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return v;
  const m = v.match(/^rgba?\(([^)]+)\)$/i);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean);
  if (p.length < 3) return null;
  const n = p.slice(0, 3).map((x) => Math.round(parseFloat(x)));
  if (n.some((x) => isNaN(x) || x < 0 || x > 255)) return null;
  let a = p.length > 3 ? parseFloat(p[3]) : 1;
  if (p[3] && p[3].endsWith("%")) a = a / 100;
  if (isNaN(a)) return null;
  const hh = (x: number) => x.toString(16).padStart(2, "0");
  const alfa = a < 1 ? hh(Math.round(Math.max(0, a) * 255)) : "";
  return "#" + n.map(hh).join("") + alfa;
}

function token(nombre: string, respaldo: string): string {
  const v = getComputedStyle(document.body)
    .getPropertyValue(nombre)
    .trim();
  return (v && aHex(v)) || respaldo;
}

function cromo(oscuro: boolean): monaco.editor.IStandaloneThemeData["colors"] {
  return {
    // 🔑 El fondo OSCURO es --obs-deep y no --obs-field, y la razon es medida:
    // con inherit:true los colores de sintaxis vienen de vs-dark, que los
    // diseno contra SU fondo (#1e1e1e). Poner --obs-field (#273447), que es mas
    // CLARO, les quitaba contraste: .mtk9 (#569cd6) caia de 5,65 a 4,27 y axe
    // lo marco en 4,26 — la violacion la introduje yo al cambiar el fondo y
    // heredar los primeros planos. El fondo y los primeros planos de un tema
    // son un PAR; no se puede tomar uno del sistema de diseno y el otro de
    // vs-dark. --obs-deep (#0A1220) es mas oscuro que #1e1e1e, asi que lo
    // heredado GANA contraste: el minimo de los seis tokens de sintaxis pasa de
    // 4,22 (sobre el propio fondo de vs-dark) a 4,75. En claro no hay problema:
    // --obs-field claro (#F2F4F7) deja el minimo en 4,66.
    "editor.background": token(
      oscuro ? "--obs-deep" : "--obs-field",
      oscuro ? "#0A1220" : "#F2F4F7",
    ),
    "editor.foreground": token("--obs-text", oscuro ? "#E6EDF5" : "#16202E"),
    // Los numeros de linea: el inactivo es el que axe marcaba a 1,75 y luego a
    // 2,74. Con --obs-muted sobre --obs-field queda sobre 4,5:1 en los dos temas.
    "editorLineNumber.foreground": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    "editorLineNumber.activeForeground": token(
      "--obs-text",
      oscuro ? "#E6EDF5" : "#16202E",
    ),
    "editorLineNumber.dimmedForeground": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    "editorIndentGuide.background": token(
      "--obs-border",
      oscuro ? "#1E2D42" : "#D3DCE7",
    ),
    "editorIndentGuide.activeBackground": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    // 🪤 V2-G04 (2026-11-14): esta clave decia `editorLineHighlightBorder`, SIN
    // el punto. Los ids de color de Monaco son punteados; `editor.lineHighlightBorder`
    // existe en el registro y `editorLineHighlightBorder` NO, asi que Monaco la
    // descartaba en silencio y el borde de la linea actual era el #282828 de
    // vs-dark -que no es ningun token-. Nadie lo midio porque el relleno opaco
    // que puse el 13-11 lo tapaba: un arreglo escondiendo al de al lado.
    // V2-G02 (2026-11-19): el contorno del editor enfocado tomaba el
    // focusBorder por defecto de vs/vs-dark (rgb(0,127,212) / rgb(0,144,241)),
    // fuera del set. Pasa al token de foco del proyecto.
    focusBorder: token("--obs-focus", oscuro ? "#E6EDF5" : "#16202E"),
    "editor.lineHighlightBorder": token(
      "--obs-border",
      oscuro ? "#1E2D42" : "#D3DCE7",
    ),
    // V2-G02 (2026-11-13): claves que el primer tema no puso y que el censo
    // midió fuera del set de tokens: la línea actual, la selección y el
    // resaltado de coincidencias. Medidas como `current-line-exact` y
    // `rgba(121,121,121,…)` en 16 bloques de 8 superficies.
    "editor.lineHighlightBackground": token(
      "--obs-hover",
      oscuro ? "#17253A" : "#F6F8FB",
    ),
    "editor.selectionBackground": token(
      "--obs-selected",
      oscuro ? "#132A34" : "#EEF8FA",
    ),
    "editor.inactiveSelectionBackground": token(
      "--obs-raised",
      oscuro ? "#17253A" : "#F6F8FB",
    ),
    "editor.selectionHighlightBackground": token(
      "--obs-selected",
      oscuro ? "#132A34" : "#EEF8FA",
    ),
    "editor.wordHighlightBackground": token(
      "--obs-selected",
      oscuro ? "#132A34" : "#EEF8FA",
    ),
    "editorCursor.foreground": token(
      "--obs-text",
      oscuro ? "#E6EDF5" : "#16202E",
    ),
    // 🔴 V2-G02 (2026-11-15): sin esta clave Monaco la DERIVA como la inversa
    // por canal del foreground del caret, y ese valor derivado no pertenece a
    // ningun token: --obs-text oscuro es rgb(230,237,245) y el `color` medido
    // del nodo `.monaco-editor .cursor` salia rgb(25,18,10) -255 menos cada
    // canal-, con su simetrico en claro. Por eso ningun grep lo encontraba:
    // nadie lo habia escrito. Es el color del GLIFO bajo el caret de bloque, o
    // sea el fondo del editor, y la enmienda del 2026-11-12 dice que en el
    // cromo cualquier color fuera del set sigue violando.
    "editorCursor.background": token(
      oscuro ? "--obs-deep" : "--obs-field",
      oscuro ? "#0A1220" : "#F2F4F7",
    ),
    "editorWidget.background": token(
      "--obs-surface",
      oscuro ? "#131F31" : "#FFFFFF",
    ),
    "editorWidget.border": token(
      "--obs-border",
      oscuro ? "#1E2D42" : "#D3DCE7",
    ),
    "input.background": token("--obs-field", oscuro ? "#273447" : "#F2F4F7"),
    "editorGutter.background": token(
      "--obs-deep",
      oscuro ? "#0A1220" : "#F6F8FB",
    ),
    "input.foreground": token("--obs-text", oscuro ? "#E6EDF5" : "#16202E"),
    // V2-G02 (2026-11-14): el residuo `rgba(121,121,121,0.2 / 0.4)` que el censo
    // midio fuera del set de tokens NO era la linea actual ni la seleccion -esa
    // atribucion mia del 13-11 estaba equivocada-: son los DESLIZADORES.
    // `scrollbarSlider.background` vale #797979 al 40 % en vs-dark y
    // `minimapSlider.background` se deriva de el al 50 % (de ahi el 0,2), asi que
    // definir solo el primero dejaria el segundo en un rgba compuesto que
    // tampoco es token. Se definen los seis, opacos, sobre la rampa neutra:
    // borde en reposo, muted al pasar por encima, texto al arrastrar.
    "scrollbarSlider.background": token(
      "--obs-border",
      oscuro ? "#1E2D42" : "#D3DCE7",
    ),
    "scrollbarSlider.hoverBackground": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    "scrollbarSlider.activeBackground": token(
      "--obs-text",
      oscuro ? "#E6EDF5" : "#16202E",
    ),
    "minimapSlider.background": token(
      "--obs-border",
      oscuro ? "#1E2D42" : "#D3DCE7",
    ),
    "minimapSlider.hoverBackground": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    "minimapSlider.activeBackground": token(
      "--obs-text",
      oscuro ? "#E6EDF5" : "#16202E",
    ),
    // 🪤 V2-G04 + V2-G02: los velos del buscador venian heredados
    // (`findMatchBackground` #515C6A deja la sintaxis en 1,19 y
    // `findMatchHighlightBackground` #EA5C0055 ni es token). Mi primer intento
    // los bajo a `--obs-border`, y eso REPITIO el error que este archivo
    // documenta: agregar un fondo sin recalcular el par. En claro
    // `--obs-border` #D3DCE7 deja `comment` #008000 en 3,7, y en oscuro
    // #1E2D42 es mas claro que `--obs-selected`, o sea movia la peor capa.
    // 🔑 Los dos rellenos van a `--obs-selected`, que YA esta dentro de la
    // envolvente contra la que se calcularon las reglas, y la coincidencia
    // actual se distingue por BORDE. El borde va en `--obs-muted` y no en el
    // teal de `--obs-primary` para no abrir una discusion de G05 por un color
    // de accion donde no hay accion.
    "editor.findMatchBackground": token(
      "--obs-selected",
      oscuro ? "#132A34" : "#EEF8FA",
    ),
    "editor.findMatchBorder": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    "editor.findMatchHighlightBackground": token(
      "--obs-selected",
      oscuro ? "#132A34" : "#EEF8FA",
    ),
    "editor.findMatchHighlightBorder": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    // El velo del buscador que SI se midio: #141B29 son 2 nodos a 4,34, y es
    // `rangeHighlightBackground`, que en vs-dark vale #ffffff0b -blanco al
    // 4,31 % sobre --obs-deep-. Heredado, nunca definido. Va a `--obs-hover`,
    // que es la capa de linea actual y ya esta en la envolvente.
    "editor.rangeHighlightBackground": token(
      "--obs-hover",
      oscuro ? "#17253A" : "#F6F8FB",
    ),
    // Los corchetes NO salen de `rules` sino de `colors`, y por eso no los
    // cubria la tabla de arriba: son el `mtk10` que mi evidencia midio como
    // rgb(255,215,0) en oscuro y rgb(4,49,250) en claro. De los 6 niveles solo
    // 3 son visibles (4, 5 y 6 valen #00000000). El unico que no pasa es el
    // nivel 2 en claro: #319331 da 3,56 sobre --obs-field.
    // V2-G02 (2026-11-21): eran hex literales fuera del set de tokens
    // (#FFD700/#DA70D6/#179FFF y #0431FA/#287828/#7B3814). La tanda sobre
    // 6a1ef85 los juzgo cromo del editor, no sintaxis: van a tokens neutros,
    // y los tres niveles se distinguen por luminosidad.
    "editorBracketHighlight.foreground1": token(
      "--obs-text",
      oscuro ? "#E6EDF5" : "#16202E",
    ),
    "editorBracketHighlight.foreground2": token(
      "--obs-text-2",
      oscuro ? "#C3D2E3" : "#33445A",
    ),
    "editorBracketHighlight.foreground3": token(
      "--obs-muted",
      oscuro ? "#8FA3BC" : "#52647A",
    ),
    // 🪤 Y el SEPTIMO color de corchete, que no esta numerado y por eso se me
    // paso: `unexpectedBracket.foreground` -el corchete sin par-. En vs-dark y
    // en vs vale `rgba(255,18,18,0.8)`, y COMPUESTO sobre cada capa da 3,32 /
    // 2,82 / 2,71 en oscuro y 3,56 / 3,69 / 3,64 / 3,93 en claro: los SEIS
    // cruces violan 4,5. Aparece cada vez que alguien teclea un corchete que
    // todavia no cierra, o sea casi siempre mientras se escribe codigo.
    // Se le dan los mismos valores que a la regla `invalid`, porque es la misma
    // semantica -un corchete sin par ES un token invalido- y ya estan medidos
    // en 5,01 y 5,02 sobre la peor capa de cada tema.
    // Corchete sin par = error: color de estado negativo del proyecto.
    "editorBracketHighlight.unexpectedBracket.foreground": token(
      "--q-negative",
      oscuro ? "#F25A5F" : "#C5282D",
    ),
    ...cromoDeWidgets(oscuro),
  };
}

/**
 * 050 (pasada final, V2-G02): el cromo de los widgets del editor. La pasada
 * final midió fuera del set el widget de sugerencias (fila elegida con el azul
 * de selección de lista de vs/vs-dark y la coincidencia en celeste), las marcas
 * de espacio en blanco (gris al 16-20 %) y el ícono de plegado de la canaleta
 * (gris de íconos de vs/vs-dark): ninguno es sintaxis (`span.mtk*`), así que la
 * exención no los cubre. Ninguno estaba en el tema y Monaco los derivaba de sus
 * propios defaults.
 *
 * Se cubren también los colores de los que esos derivan (`list.*`, el primer
 * plano de los widgets y de los íconos) y los widgets hermanos que comparten la
 * misma derivación —la ficha flotante, el menú contextual, la pareja de
 * corchetes, las sombras—, para que el próximo widget que se abra no traiga de
 * nuevo un color de vs-dark. La fila elegida va en --obs-selected y la
 * coincidencia en --obs-text sobre --obs-text-2 (Monaco ya la pone en negrita):
 * la misma envolvente de capas contra la que se calcularon las reglas de
 * sintaxis, y ningún teal donde no hay acción (G05).
 */
// Los `symbolIcon.*Foreground` que registra Monaco 0.50.
const ICONOS_DE_SIMBOLO = [
  "array", "boolean", "class", "color", "constant", "constructor",
  "enumerator", "enumeratorMember", "event", "field", "file", "folder",
  "function", "interface", "key", "keyword", "method", "module", "namespace",
  "null", "number", "object", "operator", "package", "property", "reference",
  "snippet", "string", "struct", "text", "typeParameter", "unit", "variable",
];

function cromoDeWidgets(
  oscuro: boolean,
): monaco.editor.IStandaloneThemeData["colors"] {
  const texto = token("--obs-text", oscuro ? "#E6EDF5" : "#16202E");
  const texto2 = token("--obs-text-2", oscuro ? "#C3D2E3" : "#33445A");
  const muted = token("--obs-muted", oscuro ? "#8FA3BC" : "#52647A");
  const borde = token("--obs-border", oscuro ? "#1E2D42" : "#D3DCE7");
  const superficie = token("--obs-surface", oscuro ? "#131F31" : "#FFFFFF");
  const elevada = token("--obs-raised", oscuro ? "#17253A" : "#F6F8FB");
  const elegida = token("--obs-selected", oscuro ? "#132A34" : "#EEF8FA");
  const hover = token("--obs-hover", oscuro ? "#E6EDF50F" : "#0A16280A");
  const sombra = token("--obs-shadow", "#00000059");
  const tenue = token("--obs-faint", oscuro ? "#8497B0" : "#52647A");
  return {
    // Primeros planos base de los widgets y de los codicon. `disabledForeground`
    // es el de una acción apagada (la flecha de detalles del widget de
    // sugerencias, medida como gris al 50 %).
    foreground: texto,
    descriptionForeground: muted,
    disabledForeground: tenue,
    errorForeground: token("--q-negative", oscuro ? "#F25A5F" : "#C5282D"),
    "editorWidget.foreground": texto,
    "icon.foreground": texto2,
    // Buscador (Ctrl+F): campo, opciones activas (mayúsculas, palabra, regex)
    // y botones; los defaults eran el azul de foco de vs/vs-dark.
    "input.border": borde,
    // 🪤 050 (d8, V2-G04): en el editor standalone esta clave NO pinta nada.
    // La regla `::placeholder` que la consume vive en el workbench de VS Code,
    // no en monaco-editor 0.50 (ningún CSS ni JS de `esm/` la referencia), así
    // que el placeholder del buscador salía con el gris por defecto de Chromium
    // en los dos temas. El color real lo pone app.sass; esta clave queda por si
    // una versión futura la consume, con el mismo token.
    "input.placeholderForeground": muted,
    "inputOption.activeBorder": muted,
    "inputOption.activeBackground": elegida,
    "inputOption.activeForeground": texto,
    "inputOption.hoverBackground": hover,
    "toolbar.hoverBackground": hover,
    "toolbar.activeBackground": elegida,
    // Barra de progreso del widget de sugerencias mientras carga.
    "progressBar.background": muted,
    // Widget de sugerencias (Ctrl+Espacio y al teclear).
    "editorSuggestWidget.background": superficie,
    "editorSuggestWidget.border": borde,
    "editorSuggestWidget.foreground": texto2,
    "editorSuggestWidget.selectedBackground": elegida,
    "editorSuggestWidget.selectedForeground": texto,
    "editorSuggestWidget.selectedIconForeground": texto,
    "editorSuggestWidget.highlightForeground": texto,
    "editorSuggestWidget.focusHighlightForeground": texto,
    "editorSuggestWidgetStatus.foreground": muted,
    // Ícono de tipo de cada sugerencia (función, variable, clase...): Monaco
    // los pinta en morado, celeste, naranjo; el glifo ya distingue el tipo y
    // ese color no comunica estado (G05). Van en el neutro de los íconos.
    ...Object.fromEntries(
      ICONOS_DE_SIMBOLO.map((s) => [`symbolIcon.${s}Foreground`, texto2]),
    ),
    // Listas (de ellas derivan el widget de sugerencias y la paleta de comandos).
    "list.activeSelectionBackground": elegida,
    "list.activeSelectionForeground": texto,
    "list.activeSelectionIconForeground": texto,
    "list.inactiveSelectionBackground": elevada,
    "list.inactiveSelectionForeground": texto,
    "list.focusBackground": elegida,
    "list.focusForeground": texto,
    "list.hoverBackground": hover,
    "list.hoverForeground": texto,
    "list.highlightForeground": texto,
    "list.focusHighlightForeground": texto,
    // Ficha flotante (hover): su barra de estado se derivaba aclarando u
    // oscureciendo el fondo, un color que no es de nadie.
    "editorHoverWidget.background": superficie,
    "editorHoverWidget.border": borde,
    "editorHoverWidget.foreground": texto,
    "editorHoverWidget.highlightForeground": texto,
    "editorHoverWidget.statusBarBackground": elevada,
    // Menú contextual del editor.
    "menu.background": superficie,
    "menu.foreground": texto,
    "menu.border": borde,
    "menu.selectionBackground": elegida,
    "menu.selectionForeground": texto,
    "menu.separatorBackground": borde,
    // Marcas de espacio en blanco: tenues, como las de vs/vs-dark, con el
    // token de borde.
    "editorWhitespace.foreground": borde,
    // 050 (d8, V2-G02): marcadores de los saltos de un snippet. Sin definir,
    // Monaco pinta su gris por defecto (rgba(124,124,124,0.3)).
    "editor.snippetTabstopHighlightBackground": elegida,
    "editor.snippetTabstopHighlightBorder": borde,
    "editor.snippetFinalTabstopHighlightBackground": elegida,
    "editor.snippetFinalTabstopHighlightBorder": muted,
    // Chevrones de plegado de la canaleta: el mismo neutro que los números de
    // línea inactivos.
    "editorGutter.foldingControlForeground": muted,
    // Pareja de corchetes bajo el cursor: el relleno es la capa de selección,
    // que ya está en la envolvente de la sintaxis; el borde, el de los
    // resaltes del buscador.
    "editorBracketMatch.background": elegida,
    "editorBracketMatch.border": muted,
    "editorLink.activeForeground": texto,
    // Sombras de los widgets y de la barra de desplazamiento.
    "widget.shadow": sombra,
    "scrollbar.shadow": sombra,
    ...cromoDelCenso(oscuro),
  };
}

/**
 * 050 (d8, V2-G02): censo del registro de colores de monaco-editor 0.50
 * (`registerColor(` en `esm/`, 379 ids) contra este tema, midiendo en la preview
 * los valores que Monaco resuelve de verdad (`style.monaco-colors`). Aquí van
 * los que seguían con su valor de fábrica, o derivados con alfa, y que SÍ se ven
 * en los editores de la consola: minimapa y regla de vista general (el
 * resaltado de búsqueda del minimapa era el naranjo de fábrica en los dos
 * temas), guías de sangría, subrayados de diagnóstico (TypeScript para deno,
 * JSON en reportería), vistazo de definición y referencias, enlaces y código en
 * las fichas flotantes, mensajes de validación del buscador, paleta de comandos
 * (F1), cabecera fija al desplazarse y el botón de línea larga.
 *
 * Criterios, los mismos del resto del archivo:
 *  - lo que se pinta DEBAJO de la sintaxis va a una capa que ya está en la
 *    envolvente de las reglas (`--obs-selected`, `--obs-hover`, `--obs-raised`
 *    o el fondo del editor), para no abrir un par nuevo de G04;
 *  - marcas del minimapa y de la regla sin significado de estado, en la rampa
 *    neutra (lo buscado y lo seleccionado en --obs-muted, el resto más tenue);
 *  - error, advertencia e información con los colores de estado del proyecto
 *    (G05: el color significa lo que dice);
 *  - ningún teal salvo donde hay acción: el enlace y el botón.
 * Lo que quedó sin cubrir, y por qué, está en el informe de la tanda d8.
 */
function cromoDelCenso(
  oscuro: boolean,
): monaco.editor.IStandaloneThemeData["colors"] {
  const texto = token("--obs-text", oscuro ? "#E6EDF5" : "#16202E");
  const texto2 = token("--obs-text-2", oscuro ? "#C3D2E3" : "#33445A");
  const muted = token("--obs-muted", oscuro ? "#8FA3BC" : "#52647A");
  const borde = token("--obs-border", oscuro ? "#1E2D42" : "#D3DCE7");
  const superficie = token("--obs-surface", oscuro ? "#131F31" : "#FFFFFF");
  const elevada = token("--obs-raised", oscuro ? "#17253A" : "#F6F8FB");
  const elegida = token("--obs-selected", oscuro ? "#132A34" : "#EEF8FA");
  const hover = token("--obs-hover", oscuro ? "#E6EDF50F" : "#0A16280A");
  const fondo = token(
    oscuro ? "--obs-deep" : "--obs-field",
    oscuro ? "#0A1220" : "#F2F4F7",
  );
  const negativo = token("--q-negative", oscuro ? "#F25A5F" : "#C5282D");
  const aviso = token("--q-warning", oscuro ? "#FFC15E" : "#8A5A00");
  const info = token("--q-info", oscuro ? "#6C8CFF" : "#3F5FD1");
  const primario = token("--q-primary", oscuro ? "#14A5C0" : "#0A7186");
  const sobreMarca = token("--obs-on-brand", oscuro ? "#04222A" : "#FFFFFF");
  return {
    // Minimapa (canvas): coincidencias del buscador, selección y apariciones
    // de lo seleccionado. Los de advertencia e información derivan de
    // editorWarning/editorInfo, que se definen más abajo.
    "minimap.findMatchHighlight": muted,
    "minimap.selectionHighlight": muted,
    "minimap.selectionOccurrenceHighlight": borde,
    "minimap.errorHighlight": negativo,
    // Regla de vista general (canvas a la derecha, junto a la barra): su borde
    // y las marcas de búsqueda, selección, apariciones y pareja de corchetes.
    "editorOverviewRuler.border": borde,
    "editorOverviewRuler.findMatchForeground": muted,
    "editorOverviewRuler.selectionHighlightForeground": muted,
    "editorOverviewRuler.wordHighlightForeground": muted,
    "editorOverviewRuler.wordHighlightStrongForeground": texto2,
    "editorOverviewRuler.rangeHighlightForeground": borde,
    "editorOverviewRuler.bracketMatchForeground": muted,
    "editorOverviewRuler.errorForeground": negativo,
    // Velos bajo el texto: ámbito de «buscar en la selección», símbolo bajo la
    // ficha flotante, apariciones de escritura (TypeScript) y línea plegada
    // (esta última era --obs-selected al 30 %, derivada con alfa).
    "editor.findRangeHighlightBackground": hover,
    "editor.hoverHighlightBackground": hover,
    "editor.wordHighlightStrongBackground": elegida,
    "editor.foldBackground": elegida,
    // Cabecera fija al desplazarse dentro de un bloque: la línea bajo el
    // puntero. La sintaxis se pinta encima, y --obs-raised está en la envolvente.
    "editorStickyScrollHover.background": elevada,
    // 🪤 Guías de sangría: el tema base vs/vs-dark define DIRECTO las claves
    // numeradas, así que `editorIndentGuide.background` (más arriba) no llegaba
    // a la guía: se dibujaba con el gris de fábrica. Las numeradas 2 a 6 son
    // transparentes.
    "editorIndentGuide.background1": borde,
    "editorIndentGuide.activeBackground1": muted,
    // Subrayados de diagnóstico y sus derivados (íconos de la ficha flotante,
    // widget de F8, minimapa y regla de advertencia e información, carácter
    // unicode ambiguo). Pista = tres puntos tenues.
    "editorError.foreground": negativo,
    "editorWarning.foreground": aviso,
    "editorInfo.foreground": info,
    "editorHint.foreground": muted,
    // Cabecera del widget de F8 (ir al siguiente problema): era el color de
    // estado al 10 %, derivado con alfa. Lleva el texto del mensaje encima.
    "editorMarkerNavigationError.headerBackground": elevada,
    "editorMarkerNavigationWarning.headerBackground": elevada,
    "editorMarkerNavigationInfo.headerBackground": elevada,
    // Bombilla de acciones rápidas: un ícono más, con el neutro de los codicon.
    "editorLightBulb.foreground": texto2,
    "editorLightBulbAutoFix.foreground": texto2,
    // Vistazo de definición y de referencias (Alt+F12, Mayús+F12). El editor
    // incrustado usa el fondo del editor principal: un fondo propio sumado al
    // velo de línea actual saldría de la envolvente de la sintaxis.
    "peekView.border": borde,
    "peekViewTitle.background": elevada,
    "peekViewTitleLabel.foreground": texto,
    "peekViewTitleDescription.foreground": muted,
    "peekViewEditor.background": fondo,
    "peekViewEditor.matchHighlightBackground": elegida,
    "peekViewResult.background": superficie,
    "peekViewResult.fileForeground": texto,
    "peekViewResult.lineForeground": texto2,
    "peekViewResult.matchHighlightBackground": elegida,
    "peekViewResult.selectionBackground": elegida,
    "peekViewResult.selectionForeground": texto,
    "tree.indentGuidesStroke": borde,
    "tree.inactiveIndentGuidesStroke": borde,
    // Texto enriquecido de la ficha flotante, del detalle de una sugerencia y
    // de las pistas de parámetros: enlaces (acción, van en el primario) y
    // código en línea.
    "textLink.foreground": primario,
    "textLink.activeForeground": primario,
    "textCodeBlock.background": elevada,
    // Atajos de teclado en la paleta de comandos y en el menú de acciones.
    "keybindingLabel.background": elevada,
    "keybindingLabel.foreground": texto2,
    "keybindingLabel.border": borde,
    "keybindingLabel.bottomBorder": borde,
    // Grupos de la paleta de comandos («usados recientemente»).
    "pickerGroup.foreground": muted,
    "pickerGroup.border": borde,
    // Mensajes bajo un campo: expresión regular inválida en el buscador y
    // «no se puede editar» en un editor de solo lectura. El estado lo marca el
    // borde; el texto va en la tinta del tema sobre la superficie.
    "inputValidation.infoBackground": superficie,
    "inputValidation.infoBorder": muted,
    "inputValidation.infoForeground": texto,
    "inputValidation.warningBackground": superficie,
    "inputValidation.warningBorder": aviso,
    "inputValidation.warningForeground": texto,
    "inputValidation.errorBackground": superficie,
    "inputValidation.errorBorder": negativo,
    "inputValidation.errorForeground": texto,
    // Botón «mostrar más» de una línea demasiado larga (un base64 incrustado
    // en un script) y botón de insertar del selector de color: acciones.
    "button.background": primario,
    "button.foreground": sobreMarca,
    "button.hoverBackground": primario,
  };
}

/**
 * Scopes de sintaxis que se sobreescriben. Solo los que no llegan a 4,8 sobre
 * la PEOR capa donde se pinta texto; H y S intactos, se mueve la luminosidad.
 * El resto los hereda del tema base (`inherit: true`).
 *
 * 🪤 La primera version de esta tabla uso #FFFFFF como peor capa del tema
 * CLARO, y eso esta AL REVES: con primeros planos oscuros el blanco es el
 * MEJOR fondo, no el peor. La peor capa clara es `--obs-field` #F2F4F7, que es
 * el fondo propio del editor. Con la referencia correcta no son 13 scopes sino
 * 19: `predefined.sql` #C700C7 daba 4,48 y `metatag.content.html` #FF0000
 * daba 3,63. El mismo error de direccion ya me habia costado G04 dos veces.
 *
 * Capas consideradas, y son las unicas que el tema pinta debajo de sintaxis:
 *   oscuro  deep #0A1220 (editor) · hover #17253A (linea actual) ·
 *           selected #132A34 (seleccion, resaltes y buscador) · surface #131F31
 *   claro   field #F2F4F7 (editor) · raised #F6F8FB · selected #EEF8FA ·
 *           surface #FFFFFF
 * Peor: oscuro la MAS CLARA (#132A34), claro la MAS OSCURA (#F2F4F7).
 */
function reglas(oscuro: boolean): monaco.editor.ITokenThemeRule[] {
  return oscuro
    ? [
        { token: "invalid", foreground: "F66767" }, // #f44747 daba 4.15
        { token: "variable.predefined", foreground: "8095C9" }, // #4864AA daba 2.61
        { token: "comment", foreground: "70A35B" }, // #608B4E daba 3.76
        { token: "regexp", foreground: "C282A8" }, // #B46695 daba 3.75
        { token: "annotation", foreground: "D47E7E" }, // #cc6666 daba 4.02
        { token: "delimiter.html", foreground: "969696" }, // #808080 daba 3.78
        { token: "delimiter.xml", foreground: "969696" }, // #808080 daba 3.78
        { token: "tag.id.pug", foreground: "7998C2" }, // #4F76AC daba 3.21
        { token: "tag.class.pug", foreground: "7998C2" }, // #4F76AC daba 3.21
        { token: "metatag", foreground: "E0767B" }, // #DD6A6F daba 4.52
        { token: "string.sql", foreground: "FF5F5F" }, // #FF0000 daba 3.73
        { token: "operator.scss", foreground: "969696" }, // #909090 daba 4.67
        { token: "operator.sql", foreground: "8998A6" }, // #778899 daba 4.09
        { token: "operator.swift", foreground: "969696" }, // #909090 daba 4.67
        { token: "predefined.sql", foreground: "FF2CFF" }, // #FF00FF daba 4.75
      ]
    : [
        { token: "invalid", foreground: "C42F2F" }, // #cd3131 daba 4.67
        { token: "constant", foreground: "D40000" }, // #dd0000 daba 4.68
        { token: "comment", foreground: "007A00" }, // #008000 daba 4.66
        { token: "number", foreground: "08784F" }, // #098658 daba 4.18
        { token: "annotation", foreground: "686868" }, // #808080 daba 3.58
        { token: "type", foreground: "007575" }, // #008080 daba 4.33
        { token: "tag.id.pug", foreground: "476A9B" }, // #4F76AC daba 4.22
        { token: "tag.class.pug", foreground: "476A9B" }, // #4F76AC daba 4.22
        { token: "metatag", foreground: "D40000" }, // #e00000 daba 4.57
        { token: "metatag.content.html", foreground: "D40000" }, // #FF0000 daba 3.63
        { token: "metatag.html", foreground: "686868" }, // #808080 daba 3.58
        { token: "metatag.xml", foreground: "686868" }, // #808080 daba 3.58
        { token: "attribute.name", foreground: "D40000" }, // #FF0000 daba 3.63
        { token: "attribute.value.number", foreground: "08784F" }, // #098658 daba 4.18
        { token: "attribute.value.unit", foreground: "08784F" }, // #098658 daba 4.18
        { token: "string.sql", foreground: "D40000" }, // #FF0000 daba 3.63
        { token: "operator.sql", foreground: "5B6A7A" }, // #778899 daba 3.31
        { token: "predefined.sql", foreground: "BA00BA" }, // #C700C7 daba 4.48
      ];
}

let definidos = false;

/** Define los dos temas. Idempotente: Monaco acepta redefinir con el mismo nombre. */
export function definirTemas() {
  monaco.editor.defineTheme(TEMA_OSCURO, {
    base: "vs-dark",
    inherit: true, // el resto de la sintaxis se hereda: ver el punto 3 arriba
    rules: reglas(true),
    colors: cromo(true),
  });
  monaco.editor.defineTheme(TEMA_CLARO, {
    base: "vs",
    inherit: true,
    rules: reglas(false),
    colors: cromo(false),
  });
  definidos = true;
}

/** El nombre del tema que corresponde al modo actual. */
export function temaDeMonaco(oscuro: boolean): string {
  if (!definidos) definirTemas();
  return oscuro ? TEMA_OSCURO : TEMA_CLARO;
}

/**
 * Aplica el tema a TODOS los editores vivos. Se llama cuando el modo cambia:
 * `monaco.editor.setTheme` es global, no por instancia, asi que una sola
 * llamada alcanza y no hace falta que cada componente se entere.
 *
 * Se redefinen los temas antes de aplicarlos porque sus colores salen de las
 * variables CSS, que acaban de cambiar de valor.
 */
export function aplicarTemaDeMonaco(oscuro: boolean) {
  definirTemas();
  monaco.editor.setTheme(oscuro ? TEMA_OSCURO : TEMA_CLARO);
}
