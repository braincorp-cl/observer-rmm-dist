// Destruir un mapa de Leaflet sin dejar callbacks colgando.
//
// 🔴 050 (consola de sondas-fbd57fb, 2026-12-14): cerrar el diálogo del mapa
// con una animación de zoom en curso lanzaba
// `TypeError: Cannot read properties of undefined (reading '_leaflet_pos')`.
// En Leaflet 1.9.4, `_animateZoom` agenda `_onZoomTransitionEnd` con un
// `setTimeout(…, 250)`, y `remove()` borra `_mapPane` pero no cancela ese
// temporizador. Cuando se dispara, sigue con `_animatingZoom === true`, llama a
// `_move` → `_getMapPanePos` → `getPosition(undefined)` y revienta.
// `stop()` (y el `_stop()` que hace `remove()`) solo detiene la animación de
// paneo, no la de zoom. Por eso, si hay un zoom animándose, se termina AHORA
// (mientras los paneles existen) y el callback agendado sale en su primera
// línea (`if (!this._animatingZoom) return;`).
export function destruirMapa(map) {
  if (!map) return;
  map.stop();
  if (map._animatingZoom && typeof map._onZoomTransitionEnd === "function") {
    map._onZoomTransitionEnd();
  }
  map.remove();
}
