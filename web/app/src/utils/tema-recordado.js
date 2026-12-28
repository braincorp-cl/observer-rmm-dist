// 050 (pasada final, V2-P09): el tema que el usuario tiene guardado, recordado en
// este navegador cada vez que la consola lo conoce (getDashInfo al montar
// MainLayout y cada refresco, y el conmutador de la barra superior). Lo leen las
// vistas de reportería, que así aplican el tema sin pedir /core/dashinfo/: la v1
// no hace esa petición al ver un reporte y la vara pide las mismas peticiones.
// No es un dato sensible (un booleano y el nombre de un color).
export const CLAVE_TEMA_RECORDADO = "obs-tema-usuario";

export function leerTemaRecordado() {
  try {
    const t = JSON.parse(localStorage.getItem(CLAVE_TEMA_RECORDADO) || "null");
    return t && typeof t.dark_mode === "boolean" ? t : null;
  } catch {
    return null;
  }
}

/** Recuerda lo que llegue (`dark_mode`, `loading_bar_color`) sobre lo ya guardado. */
export function recordarTemaDelUsuario({ dark_mode, loading_bar_color } = {}) {
  if (typeof dark_mode !== "boolean") return;
  try {
    const previo = leerTemaRecordado() || {};
    localStorage.setItem(
      CLAVE_TEMA_RECORDADO,
      JSON.stringify({
        dark_mode,
        loading_bar_color:
          loading_bar_color !== undefined
            ? loading_bar_color
            : previo.loading_bar_color,
      }),
    );
  } catch {
    // Sin almacenamiento (modo privado estricto): la vista queda en el tema por
    // defecto, como en la v1.
  }
}
