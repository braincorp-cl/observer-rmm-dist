// 050 (V2-G09, lote BA sobre 11c7bae): la programación de una tarea automatizada.
//
// El backend manda `schedule` como una frase ya armada EN INGLÉS
// (AutomatedTask.schedule: «Daily at 10:00AM», «Every time check fails»), así
// que con la consola en español la columna «Programación» salía en inglés. No
// es un dato libre: es el tipo de tarea (`TaskType`, conjunto cerrado) más
// campos estructurados que la misma respuesta trae (`run_time_date`,
// `daily_interval`, máscaras de días, meses y semanas). La frase se arma acá
// con i18n y la frase del servidor queda como respaldo para lo que no se
// reconozca (un tipo nuevo, un campo que falte).
//
// La hora se lee de `run_time_date` tal como viene, sin pasarla a la zona del
// navegador: es la hora de pared del agente, igual que la muestra el servidor
// y que la edita AutomatedTaskForm (formatDateInputField(…, true)).

// Máscaras de bits de observerrmm/constants.py (WEEK_DAYS, MONTHS, WEEKS).
const DIAS_SEMANA = [
  [0x2, "automatedTask.dowMonday"],
  [0x4, "automatedTask.dowTuesday"],
  [0x8, "automatedTask.dowWednesday"],
  [0x10, "automatedTask.dowThursday"],
  [0x20, "automatedTask.dowFriday"],
  [0x40, "automatedTask.dowSaturday"],
  [0x1, "automatedTask.dowSunday"],
];
const TODOS_LOS_DIAS_SEMANA = 0x7f;

const MESES = [
  [0x1, "automatedTask.monthJanuary"],
  [0x2, "automatedTask.monthFebruary"],
  [0x4, "automatedTask.monthMarch"],
  [0x8, "automatedTask.monthApril"],
  [0x10, "automatedTask.monthMay"],
  [0x20, "automatedTask.monthJune"],
  [0x40, "automatedTask.monthJuly"],
  [0x80, "automatedTask.monthAugust"],
  [0x100, "automatedTask.monthSeptember"],
  [0x200, "automatedTask.monthOctober"],
  [0x400, "automatedTask.monthNovember"],
  [0x800, "automatedTask.monthDecember"],
];
const TODOS_LOS_MESES = 0xfff;

const SEMANAS = [
  [0x1, "automatedTask.weekFirst"],
  [0x2, "automatedTask.weekSecond"],
  [0x4, "automatedTask.weekThird"],
  [0x8, "automatedTask.weekFourth"],
  [0x10, "automatedTask.weekLast"],
];
const TODAS_LAS_SEMANAS = 0x1f;

// MONTH_DAYS: el día d es el bit d-1; «último día» es el bit 31.
const ULTIMO_DIA = 0x80000000;
const TODOS_LOS_DIAS_MES = [2147483647, 4294967295];

// `&` de JS trabaja con 32 bits CON signo y el bit 31 sale negativo: se
// compara por división para no depender del signo.
const tiene = (valor, mascara) => Math.floor(valor / mascara) % 2 === 1;

function lista(t, valor, tabla) {
  return tabla
    .filter(([m]) => tiene(valor, m))
    .map(([, k]) => t(k))
    .join(", ");
}

function diasDeLaSemana(t, valor) {
  if (valor === TODOS_LOS_DIAS_SEMANA) return t("automatedTask.allDays");
  return lista(t, valor, DIAS_SEMANA);
}

function meses(t, valor) {
  if (valor === TODOS_LOS_MESES) return t("automatedTask.allMonths");
  return lista(t, valor, MESES);
}

function semanas(t, valor) {
  if (valor === TODAS_LAS_SEMANAS) return t("scheduleTable.everyWeek");
  return lista(t, valor, SEMANAS);
}

function diasDelMes(t, valor) {
  if (valor === ULTIMO_DIA) return t("automatedTask.lastDay");
  if (TODOS_LOS_DIAS_MES.includes(valor)) return t("automatedTask.allDays");
  const dias = [];
  for (let d = 1; d <= 31; d++) if (tiene(valor, 2 ** (d - 1))) dias.push(d);
  if (tiene(valor, ULTIMO_DIA)) dias.push(t("automatedTask.lastDay"));
  return dias.join(", ");
}

// «2026-12-27T10:00:00Z» → Date en UTC con esa misma hora de pared.
function horaDePared(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(iso ?? ""));
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
}

function hora(fecha, locale) {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(fecha);
}

function fechaYHora(fecha, locale) {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(fecha);
}

/**
 * Programación legible de una tarea (`TaskSerializer`), en el idioma `locale`.
 * Devuelve la frase del servidor (`tarea.schedule`) si no puede armarla.
 */
export function describirProgramacion(t, tarea, locale) {
  if (!tarea) return "";
  const respaldo = tarea.schedule ?? "";
  try {
    const f = horaDePared(tarea.run_time_date);
    switch (tarea.task_type) {
      case "manual":
        return t("automatedTask.typeManual");
      case "checkfailure":
        return t("automatedTask.typeCheckfailure");
      case "onboarding":
        return t("taskScheduleCommon.onboarding");
      case "runonce":
        if (!f) return respaldo;
        return t("taskScheduleCommon.runOnce", { datetime: fechaYHora(f, locale) });
      case "daily": {
        if (!f) return respaldo;
        const n = tarea.daily_interval ?? 1;
        return n === 1
          ? t("taskScheduleCommon.daily", { time: hora(f, locale) })
          : t("taskScheduleCommon.everyNDays", { n, time: hora(f, locale) });
      }
      case "weekly": {
        if (!f || tarea.run_time_bit_weekdays == null) return respaldo;
        const days = diasDeLaSemana(t, tarea.run_time_bit_weekdays);
        const n = tarea.weekly_interval ?? 1;
        return n === 1
          ? t("taskScheduleCommon.weekly", { days, time: hora(f, locale) })
          : t("taskScheduleCommon.weeklyEveryN", { days, n, time: hora(f, locale) });
      }
      case "monthly":
        if (
          !f ||
          tarea.monthly_months_of_year == null ||
          tarea.monthly_days_of_month == null
        )
          return respaldo;
        return t("taskScheduleCommon.monthly", {
          months: meses(t, tarea.monthly_months_of_year),
          days: diasDelMes(t, tarea.monthly_days_of_month),
          time: hora(f, locale),
        });
      case "monthlydow":
        if (
          !f ||
          tarea.monthly_months_of_year == null ||
          tarea.monthly_weeks_of_month == null ||
          tarea.run_time_bit_weekdays == null
        )
          return respaldo;
        return t("taskScheduleCommon.monthlyDow", {
          months: meses(t, tarea.monthly_months_of_year),
          weeks: semanas(t, tarea.monthly_weeks_of_month),
          days: diasDeLaSemana(t, tarea.run_time_bit_weekdays),
          time: hora(f, locale),
        });
      default:
        return respaldo;
    }
  } catch {
    // Un locale inválido o un dato inesperado no deja la celda vacía.
    return respaldo;
  }
}
