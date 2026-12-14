import type { CalendarMonth } from "./month-period";
import { requireValidClockDate } from "../../shared/domain/require-valid-clock-date";

/**
 * Mois calendaire local de `date`. Lève une erreur pour une date invalide.
 */
export function localCalendarMonth(date: Date): CalendarMonth {
  requireValidClockDate(date);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}
