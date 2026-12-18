import {
  renderSendActions,
  type SendActionsElements,
  type SendActionsView,
} from "./render-send-actions";
import { type ElementLookup, requireElement } from "../../shared/dom/require-element";

export interface SendActionsOptions {
  readonly root: ParentNode;
  readonly onPreview: () => void;
  readonly onSend: () => void;
  /** Relance un envoi en échec, sans nouvel aperçu. */
  readonly onRetry: () => void;
}

export interface SendActions {
  readonly render: (view: SendActionsView) => void;
}

/** Branche les boutons d'aperçu et d'envoi, leurs bandeaux et l'annonce vocale de l'écran. */
export function mountSendActions(options: SendActionsOptions): SendActions {
  const elements = findSendActionsElements(options.root);

  // Entrée dans un champ passe aussi par ce clic : c'est le bouton par défaut du formulaire.
  elements.previewButton.addEventListener("click", () => options.onPreview());
  elements.sendButton.addEventListener("click", () => options.onSend());
  elements.retryButton.addEventListener("click", () => options.onRetry());

  return { render: (view) => renderSendActions({ elements, view }) };
}

function findSendActionsElements(root: ParentNode): SendActionsElements {
  const find = <T extends Element>(lookup: Omit<ElementLookup<T>, "root">): T =>
    requireElement({ root, ...lookup });
  return {
    announcement: find({ selector: "#announcement", type: HTMLElement }),
    staleBanner: find({ selector: "#stale-banner", type: HTMLElement }),
    sendSuccess: find({ selector: "#send-success", type: HTMLElement }),
    sendSuccessRecipient: find({ selector: "#send-success .banner-recipient", type: HTMLElement }),
    sendSuccessBlindCopy: find({
      selector: "#send-success .banner-blind-copy",
      type: HTMLElement,
    }),
    sendFailure: find({ selector: "#send-failure", type: HTMLElement }),
    sendFailureTitle: find({ selector: "#send-failure .banner-title", type: HTMLElement }),
    sendFailureText: find({ selector: "#send-failure .banner-text", type: HTMLElement }),
    previewButton: find({ selector: "#preview-button", type: HTMLButtonElement }),
    sendButton: find({ selector: "#send-button", type: HTMLButtonElement }),
    sendButtonSpinner: find({ selector: "#send-button .spinner", type: HTMLElement }),
    sendButtonLabel: find({ selector: "#send-button .button-label", type: HTMLElement }),
    retryButton: find({ selector: "#retry-button", type: HTMLButtonElement }),
  };
}
