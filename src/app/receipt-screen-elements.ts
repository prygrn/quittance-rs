import type { ReceiptFormField } from "../shared/domain/receipt-form";

/** Éléments de `index.html` que l'écran lit ou met à jour. */
export interface ReceiptScreenElements {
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
