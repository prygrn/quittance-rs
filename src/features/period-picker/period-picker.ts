import { isoDateToFrenchDate } from "./iso-date-to-french-date";
import { localCalendarMonth } from "./local-calendar-month";
import { monthPeriod } from "./month-period";
import type { PeriodMode } from "./period-mode";
import type { ReceiptFormValues } from "../../shared/domain/receipt-form";
import { requireElement } from "../../shared/dom/require-element";
import { setText } from "../../shared/dom/set-text";
import { showMonthPeriodOptions } from "./show-month-period-options";

// Le bouton annonce le mode vers lequel il bascule.
const PERIOD_MODE_BUTTON_LABELS = {
  month: "Sélection manuelle",
  manual: "Mois entier",
} as const satisfies Record<PeriodMode, string>;

const NEXT_PERIOD_MODE = {
  month: "manual",
  manual: "month",
} as const satisfies Record<PeriodMode, PeriodMode>;

/** Bornes de la période, au format jj/mm/aaaa des champs de la quittance. */
export type PeriodBounds = Pick<ReceiptFormValues, "periodStart" | "periodEnd">;

export interface PeriodPickerOptions {
  readonly root: ParentNode;
  /** Instant courant, dont le mois local est proposé dans les listes. */
  readonly now: () => Date;
  /** Mode de saisie courant, tenu par l'écran. */
  readonly periodMode: () => PeriodMode;
  /** Remplit les champs de la période quand l'utilisateur quitte le mois entier. */
  readonly fillPeriodBounds: (bounds: PeriodBounds) => void;
  /** Signale le mode demandé par le bouton de bascule. */
  readonly onPeriodModeSwitch: (periodMode: PeriodMode) => void;
}

export interface PeriodPickerView {
  /** Affiche les listes du mois en mode `month`, les champs de la période en mode `manual`. */
  readonly periodMode: PeriodMode;
}

export interface PeriodPicker {
  readonly render: (view: PeriodPickerView) => void;
  /** Remplit les listes du mois et de l'année, puis y sélectionne le mois courant. */
  readonly showCurrentMonth: () => void;
  readonly chosenMonthBounds: () => PeriodBounds;
}

/**
 * Branche la zone de la période : les listes du mois et de l'année, et le bouton qui
 * bascule vers la saisie manuelle des bornes. Les listes proposent d'emblée le mois courant.
 */
export function mountPeriodPicker(options: PeriodPickerOptions): PeriodPicker {
  const { root } = options;
  const periodMonthSelect = requireElement({
    root,
    selector: "#period-month",
    type: HTMLSelectElement,
  });
  const periodYearSelect = requireElement({
    root,
    selector: "#period-year",
    type: HTMLSelectElement,
  });
  const monthPeriodFields = requireElement({ root, selector: "#month-period", type: HTMLElement });
  const manualPeriodFields = requireElement({
    root,
    selector: "#manual-period",
    type: HTMLElement,
  });
  const periodModeButton = requireElement({
    root,
    selector: "#period-mode-button",
    type: HTMLButtonElement,
  });

  const showCurrentMonth = (): void => {
    showMonthPeriodOptions({
      monthSelect: periodMonthSelect,
      yearSelect: periodYearSelect,
      currentMonth: localCalendarMonth(options.now()),
    });
  };

  const chosenMonthBounds = (): PeriodBounds => {
    const period = monthPeriod({
      year: Number(periodYearSelect.value),
      month: Number(periodMonthSelect.value),
    });
    return {
      periodStart: isoDateToFrenchDate(period.periodStart),
      periodEnd: isoDateToFrenchDate(period.periodEnd),
    };
  };

  const switchPeriodMode = (): void => {
    const periodMode = options.periodMode();
    if (periodMode === "month") {
      options.fillPeriodBounds(chosenMonthBounds());
    }
    options.onPeriodModeSwitch(NEXT_PERIOD_MODE[periodMode]);
  };

  const render = (view: PeriodPickerView): void => {
    monthPeriodFields.hidden = view.periodMode !== "month";
    manualPeriodFields.hidden = view.periodMode !== "manual";
    setText({ element: periodModeButton, text: PERIOD_MODE_BUTTON_LABELS[view.periodMode] });
  };

  showCurrentMonth();
  periodModeButton.addEventListener("click", switchPeriodMode);
  return { render, showCurrentMonth, chosenMonthBounds };
}
