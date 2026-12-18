import { requireValidClockDate } from "../shared/domain/require-valid-clock-date";

/**
 * Date calendaire locale de `date` au format ISO `YYYY-MM-DD`.
 * Lève une erreur pour une date invalide.
 */
export function toLocalIsoDate(date: Date): string {
  requireValidClockDate(date);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
