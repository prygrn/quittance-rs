import { parseAmountCents } from "../shared/domain/amount";
import type { CommandErrorCode } from "../shared/gateway/api";
import { canRequestPreview } from "../shared/domain/can-request-preview";
import { COMMAND_ERROR_MESSAGES } from "../shared/domain/command-error-messages";
import { isWellFormedEmail } from "../shared/domain/email";
import { isPreviewPending } from "../shared/domain/is-preview-pending";
import { FIELD_ERROR_MESSAGES } from "../shared/domain/field-error-messages";
import { formatEuroCents } from "../shared/domain/format-euro-cents";
import type { PeriodPicker } from "../features/period-picker/period-picker";
import type { PreviewPane } from "../features/preview-pane/preview-pane";
import type { ReceiptFormField, ReceiptFormValues } from "../shared/domain/receipt-form";
import type { RecipientLine } from "../features/recipient-line/recipient-line";
import type { ReceiptScreenElements } from "./receipt-screen-elements";
import type { ReceiptScreenModel } from "./receipt-screen-model";
import type { ScreenState } from "./screen-state";
import { setText } from "../shared/dom/set-text";
import type { TenantProfile } from "../features/tenant-profile/tenant-profile";

// Textes de l'écran repris de la maquette ; les messages d'erreur ont leurs propres modules.
const SCREEN_TEXTS = {
  MISSING_TOTAL: "—",
  SEND: "Envoyer",
  SENDING: "Envoi en cours…",
  BLIND_COPY_SENT: "Une copie cachée vous a été adressée pour vos archives.",
  ANNOUNCE_PREVIEW_PENDING: "Génération de l'aperçu en cours.",
  ANNOUNCE_PREVIEW_READY: "Aperçu prêt. Vous pouvez envoyer la quittance.",
  ANNOUNCE_SENDING: "Envoi en cours.",
  ANNOUNCE_STALE: "Aperçu invalidé : relancez l'aperçu.",
  announceSent: (recipient: string): string => `Quittance envoyée à ${recipient}.`,
  errorSummary: (count: number): string =>
    count === 1
      ? "1 champ est à corriger avant l'aperçu."
      : `${count} champs sont à corriger avant l'aperçu.`,
  tenantProfileErrorSummary: (count: number): string =>
    count === 1
      ? "1 champ est à corriger avant d'enregistrer la fiche."
      : `${count} champs sont à corriger avant d'enregistrer la fiche.`,
} as const;

/** Reporte le modèle de l'écran et la saisie courante sur le DOM. */
export function renderReceiptScreen(options: {
  readonly elements: ReceiptScreenElements;
  readonly periodPicker: PeriodPicker;
  readonly recipientZone: RecipientLine;
  readonly tenantProfileZone: TenantProfile;
  readonly previewPane: PreviewPane;
  readonly model: ReceiptScreenModel;
  readonly formValues: ReceiptFormValues;
}): void {
  const {
    elements,
    periodPicker,
    recipientZone,
    tenantProfileZone,
    previewPane,
    model,
    formValues,
  } = options;
  const { screenState } = model;
  const isSending = screenState.status === "sending";
  const isWaitingForPreview = isPreviewPending(screenState);
  const isIdleWithoutErrors = screenState.status === "idle" && model.fieldErrors === null;
  const sendFailureCode =
    screenState.status === "error" && screenState.sendRetry !== null ? screenState.code : null;
  const recipient = formValues.tenantEmail.trim();

  elements.formControls.disabled = isSending;
  elements.form.setAttribute("aria-busy", String(isSending));
  renderFieldErrors({ elements, model });
  tenantProfileZone.render({
    tenantProfileState: model.tenantProfileState,
    templates: model.templates,
  });
  periodPicker.render({ periodMode: model.periodMode });
  setText({ element: elements.total, text: totalOf(formValues) });
  setText({ element: elements.announcement, text: announcementOf(model) });

  const errorCount = Object.keys(model.fieldErrors ?? {}).length;
  elements.errorSummary.hidden = errorCount === 0;
  setText({
    element: elements.errorSummaryText,
    text: errorSummaryOf({ count: errorCount, model }),
  });
  elements.staleBanner.hidden = !(isIdleWithoutErrors && model.isPreviewStale);
  elements.sendSuccess.hidden = screenState.status !== "sent";
  setText({
    element: elements.sendSuccessRecipient,
    text: screenState.status === "sent" ? screenState.input.tenantEmail : "",
  });
  setText({
    element: elements.sendSuccessBlindCopy,
    text:
      screenState.status === "sent" && model.lastSendBlindCopy === "landlord"
        ? SCREEN_TEXTS.BLIND_COPY_SENT
        : "",
  });
  elements.sendFailure.hidden = sendFailureCode === null;
  setText({ element: elements.sendFailureTitle, text: failureTitle(sendFailureCode) });
  setText({ element: elements.sendFailureText, text: failureText(sendFailureCode) });

  const hasRecipient =
    isWellFormedEmail(recipient) &&
    (isPreviewAwaitingSend(screenState) || (isIdleWithoutErrors && model.isPreviewStale));
  recipientZone.render({ recipient: hasRecipient ? recipient : null, isSending });

  elements.previewButton.disabled = !canRequestPreview(model);
  elements.previewButton.setAttribute("aria-busy", String(isWaitingForPreview));
  elements.sendButton.hidden = sendFailureCode !== null;
  elements.sendButton.disabled = !(screenState.status === "previewing" && !isWaitingForPreview);
  elements.sendButton.setAttribute("aria-busy", String(isSending));
  elements.sendButtonSpinner.hidden = !isSending;
  setText({
    element: elements.sendButtonLabel,
    text: isSending ? SCREEN_TEXTS.SENDING : SCREEN_TEXTS.SEND,
  });
  elements.retryButton.hidden = sendFailureCode === null;

  previewPane.render(model);
}

function renderFieldErrors(options: {
  readonly elements: ReceiptScreenElements;
  readonly model: ReceiptScreenModel;
}): void {
  const { elements, model } = options;
  (Object.keys(elements.fieldInputs) as ReceiptFormField[]).forEach((field) => {
    const error = model.fieldErrors?.[field];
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

/** Vrai entre la réception d'un aperçu et l'envoi réussi de la quittance. */
function isPreviewAwaitingSend(state: ScreenState): boolean {
  switch (state.status) {
    case "previewing":
      return !isPreviewPending(state);
    case "sending":
      return true;
    case "error":
      return state.sendRetry !== null;
    case "idle":
    case "sent":
      return false;
  }
}

function errorSummaryOf(summary: {
  readonly count: number;
  readonly model: ReceiptScreenModel;
}): string {
  if (summary.count === 0) {
    return "";
  }
  return summary.model.validatedAction === "saveTenantProfile"
    ? SCREEN_TEXTS.tenantProfileErrorSummary(summary.count)
    : SCREEN_TEXTS.errorSummary(summary.count);
}

function totalOf(values: ReceiptFormValues): string {
  const rent = parseAmountCents(values.rentAmount);
  const charges = parseAmountCents(values.chargesAmount);
  return rent.isValid && charges.isValid
    ? formatEuroCents(rent.cents + charges.cents)
    : SCREEN_TEXTS.MISSING_TOTAL;
}

function announcementOf(model: ReceiptScreenModel): string {
  const { screenState } = model;
  switch (screenState.status) {
    case "previewing":
      return screenState.previewHtml === null
        ? SCREEN_TEXTS.ANNOUNCE_PREVIEW_PENDING
        : SCREEN_TEXTS.ANNOUNCE_PREVIEW_READY;
    case "sending":
      return SCREEN_TEXTS.ANNOUNCE_SENDING;
    case "sent":
      return SCREEN_TEXTS.announceSent(screenState.input.tenantEmail);
    case "error":
      return failureAnnouncement(screenState.code);
    case "idle":
      if (model.templateLoadError !== null) {
        return failureAnnouncement(model.templateLoadError);
      }
      return model.isPreviewStale && model.fieldErrors === null ? SCREEN_TEXTS.ANNOUNCE_STALE : "";
  }
}

function failureTitle(code: CommandErrorCode | null): string {
  return code === null ? "" : COMMAND_ERROR_MESSAGES[code].title;
}

function failureText(code: CommandErrorCode | null): string {
  return code === null ? "" : COMMAND_ERROR_MESSAGES[code].text;
}

function failureAnnouncement(code: CommandErrorCode): string {
  return `${failureTitle(code)}. ${failureText(code)}`;
}
