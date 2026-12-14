import { createOption } from "../shared/dom/create-option";
import { FRENCH_MONTH_NAMES } from "../shared/domain/french-month-names";
import type { CalendarMonth } from "../shared/domain/month-period";

// Années proposées, relatives à l'année courante.
const YEAR_OFFSETS = [-1, 0, 1] as const;

/**
 * Remplit les listes du mois (1 à 12, nommés en français) et de l'année (de l'année
 * précédente à la suivante), puis y sélectionne `currentMonth`.
 */
export function showMonthPeriodOptions(options: {
  readonly monthSelect: HTMLSelectElement;
  readonly yearSelect: HTMLSelectElement;
  readonly currentMonth: CalendarMonth;
}): void {
  const { monthSelect, yearSelect, currentMonth } = options;
  const { ownerDocument } = monthSelect;
  monthSelect.replaceChildren(
    ...FRENCH_MONTH_NAMES.map((label, index) =>
      createOption({ ownerDocument, value: String(index + 1), label }),
    ),
  );
  yearSelect.replaceChildren(
    ...YEAR_OFFSETS.map((offset) => {
      const year = String(currentMonth.year + offset);
      return createOption({ ownerDocument, value: year, label: year });
    }),
  );
  monthSelect.value = String(currentMonth.month);
  yearSelect.value = String(currentMonth.year);
}
