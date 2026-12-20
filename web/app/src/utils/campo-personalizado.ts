// V2-G01 (enmiendas 2026-12-19 c y 2026-12-20): el valor de un campo personalizado, y
// su valor por defecto en la tabla de Ajustes y en el aviso «Valor por defecto: …».
// La familia la decide el TIPO del campo: un número, una fecha con hora o una casilla es
// dato (Mono); un texto o una opción de lista lo escribe una persona (Archivo), y una
// fecha sin hora también va en Archivo. Una RUTA es clase 5: va en Mono aunque el campo
// sea de texto (regresión de 6ec6e0f, hallada por la sonda de cc87e9b).
const FECHA_SOLA = /^\d{4}-\d{2}-\d{2}$/;

// C:\carpeta, \\servidor\recurso, /opt/x, ~/x, o un token con «\» («Files\app.exe»)
const RUTA =
  /^(?:[A-Za-z]:[\\/]|\\\\[^\\\s]|~?\/[^\s/]+(?:\/|$)|[^\s\\]+\\\S+$)/;

export function esRuta(valor: unknown): boolean {
  return RUTA.test(String(valor ?? "").trim());
}

export function valorEnMono(tipo: string, valor: unknown): boolean {
  if (tipo === "text") return esRuta(valor);
  if (tipo === "single" || tipo === "multiple") return false;
  return !FECHA_SOLA.test(String(valor ?? "").trim());
}
