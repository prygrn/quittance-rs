/** Mois calendaire : `month` va de 1 (janvier) à 12 (décembre). */
export interface CalendarMonth {
  readonly year: number;
  readonly month: number;
}

/** Bornes d'une période au format ISO `YYYY-MM-DD`. */
export interface MonthPeriod {
  readonly periodStart: string;
  readonly periodEnd: string;
}

/**
 * Période allant du premier au dernier jour de `calendarMonth`.
 * Lève une erreur pour un mois ou une année hors calendrier.
 */
export function monthPeriod(calendarMonth: CalendarMonth): MonthPeriod {
  throw new Error(`[UI_NOT_IMPLEMENTED] monthPeriod ${JSON.stringify(calendarMonth)}`);
}
