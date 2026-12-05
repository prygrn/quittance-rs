/** Lève une erreur si l'horloge a renvoyé une date invalide. */
export function requireValidClockDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new Error("[UI_INVALID_CLOCK_DATE] the clock returned an invalid date");
  }
}
