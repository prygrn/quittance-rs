import { isValidIsoDate } from "../../shared/domain/iso-date";

/**
 * Convertit une date ISO `YYYY-MM-DD` en date `jj/mm/aaaa`, telle qu'on la saisit.
 * Lève une erreur pour une date ISO invalide.
 */
export function isoDateToFrenchDate(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) {
    throw new Error(`[UI_INVALID_ISO_DATE] expected an existing YYYY-MM-DD date, got "${isoDate}"`);
  }
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}
