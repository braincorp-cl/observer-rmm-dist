// 050 (pasada final, V2-G07): un texto libre de la API puede traer una lista
// pegada por comas, sin espacios. Ejemplo: la IP LAN del aviso de desinstalación
// manual, «172.16.128.73,169.254.222.26,…». Para el navegador esa lista es UNA
// sola palabra, y con `overflow-wrap: break-word` se partía en mitad de un
// número («169.254.84.1|46»).
//
// Se devuelven trozos que terminan en la coma (o en el punto y coma). Quien
// pinta pone un <wbr> entre trozo y trozo, así que la lista pliega solo
// después de un separador y cada IP queda entera. Cada trozo va como texto
// interpolado ({{ }}), que Vue escapa: no hay v-html ni HTML del servidor.
//
// Solo se corta donde el separador va pegado al siguiente carácter: tras
// «, » el espacio ya es oportunidad de corte.
export function trozosTrasComa(texto: unknown): string[] {
  if (texto === null || texto === undefined) return [];
  const s = String(texto);
  if (s === "") return [];
  return s.split(/(?<=[,;])(?=\S)/);
}
