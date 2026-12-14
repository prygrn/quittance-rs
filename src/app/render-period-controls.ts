import type { PeriodMode } from "./period-mode";
import type { ReceiptScreenElements } from "./receipt-screen-elements";
import type { ReceiptScreenModel } from "./receipt-screen-model";
import { setText } from "../shared/dom/set-text";

// Le bouton annonce le mode vers lequel il bascule.
const PERIOD_MODE_BUTTON_LABELS = {
  month: "Sélection manuelle",
  manual: "Mois entier",
} as const satisfies Record<PeriodMode, string>;

/** Affiche les listes du mois ou les champs de la période selon le mode de saisie. */
export function renderPeriodControls(options: {
  readonly elements: ReceiptScreenElements;
  readonly model: ReceiptScreenModel;
}): void {
  const { elements, model } = options;
  elements.monthPeriodFields.hidden = model.periodMode !== "month";
  elements.manualPeriodFields.hidden = model.periodMode !== "manual";
  setText({
    element: elements.periodModeButton,
    text: PERIOD_MODE_BUTTON_LABELS[model.periodMode],
  });
}
