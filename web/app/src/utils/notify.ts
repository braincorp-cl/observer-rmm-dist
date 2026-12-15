import { Notify } from "quasar";

export function notifySuccess(msg: string, timeout = 2000) {
  Notify.create({
    type: "positive",
    message: msg,
    timeout: timeout,
  });
}

// 🔴 050 V2-G01 clase 10 (decisión del usuario 2026-12-15, lote AH sobre
// 6ef1f7d): un aviso que informa un id generado («Certificado emitido»,
// «Ingreso registrado») lleva el id en la leyenda (caption) con la clase
// `obs-notify-id`, que la pone en Mono (app.sass). Sin `html: true`: el id
// viene de la API y se pinta como texto.
export function notifySuccessConId(
  msg: string,
  id: string | number,
  timeout = 2000,
) {
  Notify.create({
    type: "positive",
    message: msg,
    caption: String(id),
    classes: "obs-notify-id",
    timeout: timeout,
  });
}

export function notifyError(msg: string, timeout = 2000) {
  Notify.create({
    type: "negative",
    message: msg,
    timeout: timeout,
  });
}

export function notifyWarning(msg: string, timeout = 2000) {
  Notify.create({
    type: "warning",
    message: msg,
    timeout: timeout,
  });
}

export function notifyInfo(msg: string, timeout = 2000) {
  Notify.create({
    type: "info",
    message: msg,
    timeout: timeout,
  });
}
