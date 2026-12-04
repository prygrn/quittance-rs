import type { CalendarMonth } from "./month-period";
import { toLocalIsoDate } from "./to-local-iso-date";

const ISO_DATE_PARTS = {
  YEAR_END: 4,
  MONTH_START: 5,
  MONTH_END: 7,
} as const;

/**
 * Mois calendaire local de `date`. Lève une erreur pour une date invalide.
 */
export function localCalendarMonth(date: Date): CalendarMonth {
  const isoDate = toLocalIsoDate(date);
  return {
    year: Number(isoDate.slice(0, ISO_DATE_PARTS.YEAR_END)),
    month: Number(isoDate.slice(ISO_DATE_PARTS.MONTH_START, ISO_DATE_PARTS.MONTH_END)),
  };
}
