import { parseAmountCents } from "../../shared/domain/amount";
import { FIELD_ERROR_MESSAGES } from "./field-error-messages";
import { formatEuroCents } from "./format-euro-cents";
import type {
  ReceiptFormErrors,
  ReceiptFormField,
  ReceiptFormValues,
} from "../../shared/domain/receipt-form";
import { setText } from "../../shared/dom/set-text";
import type { ValidatedAction } from "./validated-action";

// Textes de la zone repris de la maquette ; les messages d'erreur ont leur propre module.
const FIELDS_TEXTS = {
  MISSING_TOTAL: "—",
  errorSummary: (count: number): string =>
    count === 1
      ? "1 champ est à corriger avant l'aperçu."
      : `${count} champs sont à corriger avant l'aperçu.`,
  tenantProfileErrorSummary: (count: number): string =>
    count === 1
      ? "1 champ est à corriger avant d'enregistrer la fiche."
      : `${count} champs sont à corriger avant d'enregistrer la fiche.`,
} as const;

/** Éléments de `index.html` propres au formulaire, à ses champs et à leurs erreurs. */
export interface ReceiptFieldsElements {
  readonly form: HTMLFormElement;
  /** Regroupe tous les champs et le choix du modèle, désactivés d'un bloc pendant l'envoi. */
  readonly formControls: HTMLFieldSetElement;
  readonly fieldInputs: Readonly<Record<ReceiptFormField, HTMLInputElement | HTMLTextAreaElement>>;
  readonly fieldErrorMessages: Readonly<Record<ReceiptFormField, HTMLElement>>;
  readonly fieldErrorTexts: Readonly<Record<ReceiptFormField, HTMLElement>>;
  readonly total: HTMLOutputElement;
  readonly errorSummary: HTMLElement;
  readonly errorSummaryText: HTMLElement;
}

/** Ce que la zone des champs affiche, tenu par l'écran. */
export interface ReceiptFieldsView {
  /** Saisie courante, dont le total est tiré. */
  readonly formValues: ReceiptFormValues;
  /** Erreurs affichées sous les champs ; `null` quand aucune validation n'a été refusée. */
  readonly fieldErrors: ReceiptFormErrors | null;
  readonly validatedAction: ValidatedAction;
  /** Le formulaire entier est verrouillé pendant l'envoi. */
  readonly isLocked: boolean;
}

/** Reporte le verrouillage, les erreurs de saisie et le total sur le formulaire. */
export function renderReceiptFields(options: {
  readonly elements: ReceiptFieldsElements;
  readonly view: ReceiptFieldsView;
}): void {
  const { elements, view } = options;
  const errorCount = Object.keys(view.fieldErrors ?? {}).length;

  elements.formControls.disabled = view.isLocked;
  elements.form.setAttribute("aria-busy", String(view.isLocked));
  renderFieldErrors({ elements, fieldErrors: view.fieldErrors });
  setText({ element: elements.total, text: totalOf(view.formValues) });
  elements.errorSummary.hidden = errorCount === 0;
  setText({
    element: elements.errorSummaryText,
    text: errorSummaryOf({ count: errorCount, validatedAction: view.validatedAction }),
  });
}

function renderFieldErrors(options: {
  readonly elements: ReceiptFieldsElements;
  readonly fieldErrors: ReceiptFormErrors | null;
}): void {
  const { elements, fieldErrors } = options;
  (Object.keys(elements.fieldInputs) as ReceiptFormField[]).forEach((field) => {
    const error = fieldErrors?.[field];
    const input = elements.fieldInputs[field];
    const message = elements.fieldErrorMessages[field];
    input.setAttribute("aria-invalid", String(error !== undefined));
    if (error === undefined) {
      input.removeAttribute("aria-describedby");
    } else {
      input.setAttribute("aria-describedby", message.id);
    }
    message.hidden = error === undefined;
    setText({
      element: elements.fieldErrorTexts[field],
      text: error === undefined ? "" : FIELD_ERROR_MESSAGES[error],
    });
  });
}

function errorSummaryOf(summary: {
  readonly count: number;
  readonly validatedAction: ValidatedAction;
}): string {
  if (summary.count === 0) {
    return "";
  }
  return summary.validatedAction === "saveTenantProfile"
    ? FIELDS_TEXTS.tenantProfileErrorSummary(summary.count)
    : FIELDS_TEXTS.errorSummary(summary.count);
}

function totalOf(values: ReceiptFormValues): string {
  const rent = parseAmountCents(values.rentAmount);
  const charges = parseAmountCents(values.chargesAmount);
  return rent.isValid && charges.isValid
    ? formatEuroCents(rent.cents + charges.cents)
    : FIELDS_TEXTS.MISSING_TOTAL;
}
