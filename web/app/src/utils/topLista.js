/**
 * 050 (lote AE, G08): un top-N que NO corta en silencio.
 *
 * Recibe las entradas ya ordenadas (`[[clave, valor], ...]`), el tope `n` y la
 * función que rinde cada entrada. Devuelve la lista corta, la ENTERA y cuántos
 * elementos quedaron fuera, para que la vista diga «+N más» y deje
 * desplegarla. Antes la Actividad mostraba el top 4/5/6/8 como si fuera la
 * lista completa.
 */
export function topLista(entradas, n, texto) {
  const todo = (entradas || []).map(([k, v]) => texto(k, v));
  return {
    corta: todo.slice(0, n).join(", "),
    todo: todo.join(", "),
    resto: Math.max(0, todo.length - n),
  };
}

export default topLista;
