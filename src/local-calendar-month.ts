import type { CalendarMonth } from "./month-period";

/**
 * Mois calendaire local de `date`. Lève une erreur pour une date invalide.
 */
export function localCalendarMonth(date: Date): CalendarMonth {
  if (Number.isNaN(date.getTime())) {
    throw new Error("[UI_INVALID_CLOCK_DATE] the clock returned an invalid date");
  }
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}
