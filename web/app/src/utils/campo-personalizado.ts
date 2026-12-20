// V2-G01 (tanda wf_1cd2b637-25a sobre 518b384, enmienda 2026-12-19 c): el valor por
// defecto de un campo personalizado es un valor de configuración y va en Mono, tanto
// en la celda de Ajustes como en el aviso «Valor por defecto: …». Excepciones que ya
// regían en la celda: una opción de lista (la escribe una persona) y una fecha sin hora.
const FECHA_SOLA = /^\d{4}-\d{2}-\d{2}$/;

// El valor que una persona escribió en un campo de texto es texto libre (Archivo);
// el de un número, una fecha con hora o una casilla es dato (Mono).
export function valorEnMono(tipo: string, valor: unknown): boolean {
  return tipo !== "text" && valorPorDefectoEnMono(tipo, valor);
}

export function valorPorDefectoEnMono(tipo: string, valor: unknown): boolean {
  if (tipo === "single" || tipo === "multiple") return false;
  return !FECHA_SOLA.test(String(valor ?? "").trim());
}
