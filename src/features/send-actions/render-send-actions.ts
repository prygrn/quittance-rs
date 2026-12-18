import type { BlindCopy, CommandErrorCode, TemplateInfo } from "../../shared/gateway/api";
import { canRequestPreview } from "../../shared/domain/can-request-preview";
import { COMMAND_ERROR_MESSAGES } from "../../shared/domain/command-error-messages";
import type { DisplayedScreenState } from "../../shared/domain/displayed-screen-state";
import { isPreviewPending } from "../../shared/domain/is-preview-pending";
import type { ReceiptFormErrors } from "../../shared/domain/receipt-form";
import { setText } from "../../shared/dom/set-text";

// Textes de la zone repris de la maquette ; les messages d'erreur ont leur propre module.
const SEND_TEXTS = {
  SEND: "Envoyer",
  SENDING: "Envoi en cours…",
  BLIND_COPY_SENT: "Une copie cachée vous a été adressée pour vos archives.",
  ANNOUNCE_PREVIEW_PENDING: "Génération de l'aperçu en cours.",
  ANNOUNCE_PREVIEW_READY: "Aperçu prêt. Vous pouvez envoyer la quittance.",
  ANNOUNCE_SENDING: "Envoi en cours.",
  ANNOUNCE_STALE: "Aperçu invalidé : relancez l'aperçu.",
  announceSent: (recipient: string): string => `Quittance envoyée à ${recipient}.`,
} as const;

/** Éléments de `index.html` propres aux boutons d'aperçu et d'envoi et à leurs messages. */
export interface SendActionsElements {
  readonly announcement: HTMLElement;
  readonly staleBanner: HTMLElement;
  readonly sendSuccess: HTMLElement;
  readonly sendSuccessRecipient: HTMLElement;
  /** Mention de la copie cachée, vide quand l'envoi n'en a pas demandé. */
  readonly sendSuccessBlindCopy: HTMLElement;
  readonly sendFailure: HTMLElement;
  readonly sendFailureTitle: HTMLElement;
  readonly sendFailureText: HTMLElement;
  readonly previewButton: HTMLButtonElement;
  readonly sendButton: HTMLButtonElement;
  readonly sendButtonSpinner: HTMLElement;
  readonly sendButtonLabel: HTMLElement;
  readonly retryButton: HTMLButtonElement;
}

/** Ce que la zone des boutons et des bandeaux d'envoi affiche, tenu par l'écran. */
export interface SendActionsView {
  readonly screenState: DisplayedScreenState;
  /** Sans modèle listé, aucun aperçu ne se demande. */
  readonly templates: readonly TemplateInfo[];
  /** Échec du chargement des modèles, annoncé tant qu'aucun aperçu n'est demandé. */
  readonly templateLoadError: CommandErrorCode | null;
  /** Des erreurs de saisie affichées remplacent le rappel d'un aperçu périmé. */
  readonly fieldErrors: ReceiptFormErrors | null;
  /** Vrai quand la saisie a changé après un aperçu. */
  readonly isPreviewStale: boolean;
  readonly lastSendBlindCopy: BlindCopy;
}

/** Reporte l'état de l'écran sur les boutons, les bandeaux d'envoi et l'annonce vocale. */
export function renderSendActions(options: {
  readonly elements: SendActionsElements;
  readonly view: SendActionsView;
}): void {
  const { elements, view } = options;
  const { screenState } = view;
  const isSending = screenState.status === "sending";
  const sendFailure =
    screenState.status === "error" && screenState.sendRetry !== null
      ? COMMAND_ERROR_MESSAGES[screenState.code]
      : null;

  setText({ element: elements.announcement, text: announcementOf(view) });
  elements.staleBanner.hidden = !(
    screenState.status === "idle" &&
    view.fieldErrors === null &&
    view.isPreviewStale
  );
  elements.sendSuccess.hidden = screenState.status !== "sent";
  setText({
    element: elements.sendSuccessRecipient,
    text: screenState.status === "sent" ? screenState.input.tenantEmail : "",
  });
  setText({
    element: elements.sendSuccessBlindCopy,
    text:
      screenState.status === "sent" && view.lastSendBlindCopy === "landlord"
        ? SEND_TEXTS.BLIND_COPY_SENT
        : "",
  });
  elements.sendFailure.hidden = sendFailure === null;
  setText({ element: elements.sendFailureTitle, text: sendFailure?.title ?? "" });
  setText({ element: elements.sendFailureText, text: sendFailure?.text ?? "" });

  elements.previewButton.disabled = !canRequestPreview(view);
  elements.previewButton.setAttribute("aria-busy", String(isPreviewPending(screenState)));
  elements.sendButton.hidden = sendFailure !== null;
  elements.sendButton.disabled = !(
    screenState.status === "previewing" && screenState.previewHtml !== null
  );
  elements.sendButton.setAttribute("aria-busy", String(isSending));
  elements.sendButtonSpinner.hidden = !isSending;
  setText({
    element: elements.sendButtonLabel,
    text: isSending ? SEND_TEXTS.SENDING : SEND_TEXTS.SEND,
  });
  elements.retryButton.hidden = sendFailure === null;
}

function announcementOf(view: SendActionsView): string {
  const { screenState } = view;
  switch (screenState.status) {
    case "previewing":
      return screenState.previewHtml === null
        ? SEND_TEXTS.ANNOUNCE_PREVIEW_PENDING
        : SEND_TEXTS.ANNOUNCE_PREVIEW_READY;
    case "sending":
      return SEND_TEXTS.ANNOUNCE_SENDING;
    case "sent":
      return SEND_TEXTS.announceSent(screenState.input.tenantEmail);
    case "error":
      return failureAnnouncement(screenState.code);
    case "idle":
      if (view.templateLoadError !== null) {
        return failureAnnouncement(view.templateLoadError);
      }
      return view.isPreviewStale && view.fieldErrors === null ? SEND_TEXTS.ANNOUNCE_STALE : "";
  }
}

function failureAnnouncement(code: CommandErrorCode): string {
  const { title, text } = COMMAND_ERROR_MESSAGES[code];
  return `${title}. ${text}`;
}
