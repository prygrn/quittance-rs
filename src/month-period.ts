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

const CALENDAR = {
  // Février compte 28 jours hors année bissextile.
  DAYS_IN_MONTH: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
  FEBRUARY: 2,
  LEAP_DAY: 29,
  LAST_MONTH: 12,
  FIRST_YEAR: 1,
  LAST_YEAR: 9999,
  YEAR_DIGIT_COUNT: 4,
  MONTH_DAY_DIGIT_COUNT: 2,
} as const;

/**
 * Période allant du premier au dernier jour de `calendarMonth`.
 * Lève une erreur pour un mois ou une année hors calendrier.
 */
export function monthPeriod(calendarMonth: CalendarMonth): MonthPeriod {
  const { year, month } = calendarMonth;
  const isValidYear =
    Number.isInteger(year) && year >= CALENDAR.FIRST_YEAR && year <= CALENDAR.LAST_YEAR;
  const isValidMonth = Number.isInteger(month) && month >= 1 && month <= CALENDAR.LAST_MONTH;
  if (!isValidYear || !isValidMonth) {
    throw new Error(
      `[UI_INVALID_CALENDAR_MONTH] expected a month from 1 to 12 of a year from 1 to 9999, got month ${month} of year ${year}`,
    );
  }
  const lastDay =
    month === CALENDAR.FEBRUARY && isLeapYear(year)
      ? CALENDAR.LEAP_DAY
      : (CALENDAR.DAYS_IN_MONTH[month - 1] ?? 0);
  const yearMonth = `${String(year).padStart(CALENDAR.YEAR_DIGIT_COUNT, "0")}-${pad(month)}`;
  return { periodStart: `${yearMonth}-${pad(1)}`, periodEnd: `${yearMonth}-${pad(lastDay)}` };
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function pad(part: number): string {
  return String(part).padStart(CALENDAR.MONTH_DAY_DIGIT_COUNT, "0");
}
