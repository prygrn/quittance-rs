import type { BlindCopy } from "../../shared/gateway/api";
import { requireElement } from "../../shared/dom/require-element";
import { setText } from "../../shared/dom/set-text";

export interface RecipientLineOptions {
  readonly root: ParentNode;
}

export interface RecipientLineView {
  /** Adresse du destinataire ; `null` masque la ligne. */
  readonly recipient: string | null;
  /** La case de la copie cachée reste inactive pendant l'envoi. */
  readonly isSending: boolean;
}

export interface RecipientLine {
  readonly render: (view: RecipientLineView) => void;
  /** Copie cachée demandée par la case « M'envoyer une copie cachée ». */
  readonly blindCopy: () => BlindCopy;
  /** Vrai quand `target` est la case de la copie cachée, hors des champs de la quittance. */
  readonly isBlindCopyOption: (target: EventTarget | null) => boolean;
}

/** Branche la ligne du destinataire et sa case de copie cachée. */
export function mountRecipientLine(options: RecipientLineOptions): RecipientLine {
  const { root } = options;
  const line = requireElement({ root, selector: "#recipient-line", type: HTMLElement });
  const recipient = requireElement({
    root,
    selector: "#recipient-line .recipient",
    type: HTMLElement,
  });
  const blindCopyOption = requireElement({ root, selector: "#blind-copy", type: HTMLInputElement });

  return {
    render: (view) => {
      line.hidden = view.recipient === null;
      setText({ element: recipient, text: view.recipient ?? "" });
      blindCopyOption.disabled = view.isSending;
    },
    blindCopy: () => (blindCopyOption.checked ? "landlord" : "none"),
    isBlindCopyOption: (target) => target === blindCopyOption,
  };
}
