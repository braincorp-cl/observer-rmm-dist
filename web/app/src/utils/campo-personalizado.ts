// V2-G01 (enmiendas 2026-12-19 c y 2026-12-20): el valor de un campo personalizado, y
// su valor por defecto en la tabla de Ajustes y en el aviso «Valor por defecto: …».
// La familia la decide el TIPO del campo: un número, una fecha con hora o una casilla es
// dato (Mono); un texto o una opción de lista lo escribe una persona (Archivo), y una
// fecha sin hora también va en Archivo. En un campo de TEXTO decide el valor: una IP,
// MAC, versión, URL o ruta es de la lista cerrada y va en Mono (tanda wf_2adccb51-c98
// sobre 1e65e64); en una frase, solo esos trozos (ValorCampo.vue).
const FECHA_SOLA = /^\d{4}-\d{2}-\d{2}$/;

// El valor ENTERO es una ruta: C:\carpeta, \\servidor\recurso, /opt/x, ~/x, o un token con
// «\» («Files\app.exe»). Una ruta de Windows puede llevar espacios; un archivo seguido de
// palabras («C:\a.xlsx es la ficha») ya es una frase: ahí la ruta se marca token a token.
const RUTA_WIN = /^(?:[A-Za-z]:[\\/]|\\\\[^\\\s])(?!.*\.\w{1,5}\s)/;
const RUTA_TOKEN = /^(?:~?\/[^\s/]+(?:\/\S*)?|[^\s\\]+\\\S+)$/;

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
const FECHA_PUNTOS = /^\d{1,2}\.\d{1,2}\.\d{2,4}$/;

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
    (VERSION.test(v) && !FECHA_PUNTOS.test(v))
  );
}

export interface Trozo {
  s: string;
  esp: boolean;
  mono: boolean;
}

// Trozos de un valor de TEXTO: si el valor entero es de la lista cerrada va todo en
// Mono (una ruta de Windows puede llevar espacios); si es una frase, cada valor de la
// lista que trae va en Mono y el resto en Archivo (puntuación pegada incluida).
export function trozosTexto(valor: unknown): Trozo[] {
  const v = String(valor ?? "");
  const entero = esDedicado(v);
  const out: Trozo[] = [];
  for (const p of v.split(/(\s+)/).filter((x) => x !== "")) {
    if (/^\s+$/.test(p)) out.push({ s: p, esp: true, mono: false });
    else if (entero) out.push({ s: p, esp: false, mono: true });
    else {
      const m = /^([(«"']*)(.*?)([)»"',;:.!?]*)$/.exec(p) as RegExpExecArray;
      const [, a, n, z] = m;
      if (n && esDedicado(n)) {
        if (a) out.push({ s: a, esp: false, mono: false });
        out.push({ s: n, esp: false, mono: true });
        if (z) out.push({ s: z, esp: false, mono: false });
      } else out.push({ s: p, esp: false, mono: false });
    }
  }
  return out;
}

export function valorEnMono(tipo: string, valor: unknown): boolean {
  if (tipo === "text") return esDedicado(valor);
  if (tipo === "single" || tipo === "multiple") return false;
  return !FECHA_SOLA.test(String(valor ?? "").trim());
}
