// V2-G01 (enmiendas 2026-12-19 c y 2026-12-20): el valor de un campo personalizado, y
// su valor por defecto en la tabla de Ajustes y en el aviso «Valor por defecto: …».
// La familia la decide el TIPO del campo: un número o una fecha con hora es dato (Mono);
// un texto o una opción de lista lo escribe una persona (Archivo), y una fecha sin hora
// y la casilla («Sí»/«No», enmienda 2026-12-20; lote BB sobre fc50d47) también van en
// Archivo. En un campo de TEXTO decide el valor: una IP,
// MAC, versión, URL o ruta es de la lista cerrada y va en Mono (tanda wf_2adccb51-c98
// sobre 1e65e64); en una frase, solo esos trozos (ValorCampo.vue).
const FECHA_SOLA = /^\d{4}-\d{2}-\d{2}$/;

// El valor ENTERO es una ruta: C:\carpeta, \\servidor\recurso, /opt/x, ~/x, %VAR%\x, o un
// token con «\» que termina en un archivo con extensión («Files\app.exe»). Una ruta de
// Windows puede llevar espacios; un archivo seguido de palabras («C:\a.xlsx es la ficha») ya
// es una frase: ahí la ruta se marca token a token.
// 050 (lote BC sobre 2f82ace, V2-G01): «cualquier token con \» tomaba por ruta un usuario
// de dominio («CORP\jperez», «.\Administrador»), que es un nombre y va en Archivo
// (enmienda 2026-11-20 B). Sin raíz, la ruta relativa tiene que terminar en extensión.
const RUTA_WIN = /^(?:[A-Za-z]:[\\/]|\\\\[^\\\s])(?!.*\.\w{1,5}\s)/;
const RUTA_TOKEN =
  /^(?:~?\/[^\s/]+(?:\/\S*)?|%\w+%\\\S*|[^\s\\]+(?:\\[^\s\\]+)*\\[^\s\\]*\.\w{1,5})$/;

export function esRuta(valor: unknown): boolean {
  const v = String(valor ?? "").trim();
  return RUTA_WIN.test(v) || RUTA_TOKEN.test(v);
}

// Valores de la lista cerrada que una persona puede escribir en un campo de TEXTO:
// IP (clase 1), MAC, versión (clase 2), URL (clase 15) y ruta (clase 5).
const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?(?::\d{1,5})?$/;
const IPV6 = /^(?=(?:[^:]*:){3}|.*::)[0-9A-Fa-f:]{2,39}(?:\/\d{1,3})?$/;
const MAC = /^(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/;
const URL = /^[A-Za-z][A-Za-z0-9+.-]*:\/\/\S+$/;
const VERSION = /^v?\d+(?:\.\d+){1,3}(?:[-+][0-9A-Za-z.-]+)?$/;
// Una fecha con puntos se distingue de una versión solo por la forma: año de 4 cifras
// (20.12.2026, 1.4.2026) o día y mes con dos cifras cada uno (24.12.26), con día y mes
// posibles. 🔴 V2-G01 (tanda dirigida sobre 7803e8b): la regla anterior, d.m.aa con una o
// dos cifras, tomaba por fecha la versión del propio agente («1.4.44») y la dejaba en
// Archivo en la tabla de Ajustes y en el aviso «Valor por defecto: …», mientras la
// cabecera y el almacén la muestran en Mono.
const FECHA_PUNTOS = /^(?:(\d{1,2})\.(\d{1,2})\.\d{4}|(\d{2})\.(\d{2})\.\d{2})$/;

function esFechaPuntos(v: string): boolean {
  const m = FECHA_PUNTOS.exec(v);
  if (!m) return false;
  const dia = Number(m[1] ?? m[3]);
  const mes = Number(m[2] ?? m[4]);
  return dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12;
}

export function esDedicado(valor: unknown): boolean {
  const v = String(valor ?? "").trim();
  if (!v) return false;
  if (esRuta(v)) return true;
  if (/\s/.test(v)) return false;
  return (
    IPV4.test(v) ||
    IPV6.test(v) ||
    MAC.test(v) ||
    URL.test(v) ||
    (VERSION.test(v) && !esFechaPuntos(v))
  );
}

export interface Trozo {
  s: string;
  esp: boolean;
  mono: boolean;
}

// Trozos de un valor de TEXTO. Si el valor entero es de la lista cerrada va todo en
// Mono (una ruta de Windows puede llevar espacios). Si es una frase, va entera en
// Archivo aunque traiga una IP o una ruta adentro: la vara de V2-G01 pone «las
// frases con números» en Archivo, y así la celda, el aviso y el Resumen coinciden
// con los inputs, que no pueden mezclar familias (tanda wf_e5c0f4b6-f20 sobre 30a4e2e).
// Los trozos se conservan para que «entero» deje cada palabra en .obs-token-entero.
export function trozosTexto(valor: unknown): Trozo[] {
  const v = String(valor ?? "");
  const entero = esDedicado(v);
  return v
    .split(/(\s+)/)
    .filter((x) => x !== "")
    .map((p) =>
      /^\s+$/.test(p)
        ? { s: p, esp: true, mono: false }
        : { s: p, esp: false, mono: entero },
    );
}

export function valorEnMono(tipo: string, valor: unknown): boolean {
  if (tipo === "text") return esDedicado(valor);
  if (tipo === "single" || tipo === "multiple" || tipo === "checkbox") return false;
  return !FECHA_SOLA.test(String(valor ?? "").trim());
}
