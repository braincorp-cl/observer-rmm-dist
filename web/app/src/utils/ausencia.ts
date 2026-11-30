// V2-G01 (enmienda 2026-11-29 C): marcadores con que el agente informa que no
// tiene el dato. No son especificación de hardware (clase 7) y van en Archivo,
// en cualquier ranura (lista del Resumen y cabecera del agente).
const AUSENCIA = ["None", "No Enclosure N/A", "N/A"];

export function esAusente(v: unknown): boolean {
  return AUSENCIA.includes(String(v ?? "").trim());
}
