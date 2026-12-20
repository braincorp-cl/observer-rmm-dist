// V2-G01 (enmiendas 2026-12-19 c y 2026-12-20): el valor de un campo personalizado, y
// su valor por defecto en la tabla de Ajustes y en el aviso «Valor por defecto: …».
// La familia la decide el TIPO del campo: un número, una fecha con hora o una casilla es
// dato (Mono); un texto o una opción de lista lo escribe una persona (Archivo), y una
// fecha sin hora también va en Archivo.
const FECHA_SOLA = /^\d{4}-\d{2}-\d{2}$/;

export function valorEnMono(tipo: string, valor: unknown): boolean {
  if (tipo === "text" || tipo === "single" || tipo === "multiple") return false;
  return !FECHA_SOLA.test(String(valor ?? "").trim());
}
