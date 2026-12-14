import type { ReceiptFormField } from "../shared/domain/receipt-form";

/** Éléments de `index.html` que l'écran lit ou met à jour. */
export interface ReceiptScreenElements {
  readonly form: HTMLFormElement;
  /** Regroupe tous les champs et le choix du modèle, désactivés d'un bloc pendant l'envoi. */
  readonly formControls: HTMLFieldSetElement;
  readonly templateSelect: HTMLSelectElement;
  readonly tenantProfileSelect: HTMLSelectElement;
  /** Option « aucune fiche », conservée quand la liste des fiches est reconstruite. */
  readonly tenantProfileEmptyOption: HTMLOptionElement;
  readonly saveTenantProfileButton: HTMLButtonElement;
  readonly tenantProfileReplacement: HTMLElement;
  readonly tenantProfileReplacementName: HTMLElement;
  readonly replaceTenantProfileButton: HTMLButtonElement;
  readonly cancelReplaceTenantProfileButton: HTMLButtonElement;
  readonly tenantProfileSaved: HTMLElement;
  readonly tenantProfileSavedLabel: HTMLElement;
  readonly tenantProfileFailure: HTMLElement;
  readonly tenantProfileFailureTitle: HTMLElement;
  readonly tenantProfileFailureText: HTMLElement;
  readonly periodMonthSelect: HTMLSelectElement;
  readonly periodYearSelect: HTMLSelectElement;
  /** Listes du mois et de l'année, affichées quand la période couvre un mois entier. */
  readonly monthPeriodFields: HTMLElement;
  /** Champs des bornes de la période, affichés en sélection manuelle. */
  readonly manualPeriodFields: HTMLElement;
  readonly periodModeButton: HTMLButtonElement;
  readonly fieldInputs: Readonly<Record<ReceiptFormField, HTMLInputElement | HTMLTextAreaElement>>;
  readonly fieldErrorMessages: Readonly<Record<ReceiptFormField, HTMLElement>>;
  readonly fieldErrorTexts: Readonly<Record<ReceiptFormField, HTMLElement>>;
  readonly total: HTMLOutputElement;
  readonly announcement: HTMLElement;
  readonly errorSummary: HTMLElement;
  readonly errorSummaryText: HTMLElement;
  readonly staleBanner: HTMLElement;
  readonly sendSuccess: HTMLElement;
  readonly sendSuccessRecipient: HTMLElement;
  /** Mention de la copie cachée, vide quand l'envoi n'en a pas demandé. */
  readonly sendSuccessBlindCopy: HTMLElement;
  readonly sendFailure: HTMLElement;
  readonly sendFailureTitle: HTMLElement;
  readonly sendFailureText: HTMLElement;
  readonly recipientLine: HTMLElement;
  readonly recipient: HTMLElement;
  /** Case « M'envoyer une copie cachée », hors des champs de la quittance et de la fiche. */
  readonly blindCopyOption: HTMLInputElement;
  readonly previewButton: HTMLButtonElement;
  readonly sendButton: HTMLButtonElement;
  readonly sendButtonSpinner: HTMLElement;
  readonly sendButtonLabel: HTMLElement;
  readonly retryButton: HTMLButtonElement;
  readonly previewStatus: HTMLElement;
  readonly previewStatusLabel: HTMLElement;
  readonly previewPane: HTMLElement;
  readonly previewEmpty: HTMLElement;
  readonly previewEmptyTitle: HTMLElement;
  readonly previewEmptyText: HTMLElement;
  readonly previewLoading: HTMLElement;
  readonly previewFailure: HTMLElement;
  readonly previewFailureTitle: HTMLElement;
  readonly previewFailureText: HTMLElement;
  readonly previewFailureHint: HTMLElement;
  readonly previewPage: HTMLElement;
  readonly previewFrame: HTMLIFrameElement;
}
