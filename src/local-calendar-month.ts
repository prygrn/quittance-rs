import type { CalendarMonth } from "./month-period";

/**
 * Mois calendaire local de `date`. Lève une erreur pour une date invalide.
 */
export function localCalendarMonth(date: Date): CalendarMonth {
  throw new Error(`[UI_NOT_IMPLEMENTED] localCalendarMonth ${String(date)}`);
}
