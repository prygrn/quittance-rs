import { isPreviewPending } from "../shared/domain/is-preview-pending";
import { isWellFormedEmail } from "../shared/domain/email";
import type { ReceiptScreenModel } from "./receipt-screen-model";
import type { ScreenState } from "./screen-state";

/**
 * Adresse à afficher au-dessus des boutons d'envoi ; `null` quand elle est mal formée ou
 * qu'aucun aperçu, même périmé, n'attend d'envoi.
 */
export function displayedRecipient(options: {
  readonly model: ReceiptScreenModel;
  readonly tenantEmail: string;
}): string | null {
  const { model } = options;
  const { screenState } = model;
  const recipient = options.tenantEmail.trim();
  const isIdleWithoutErrors = screenState.status === "idle" && model.fieldErrors === null;
  const hasRecipient =
    isWellFormedEmail(recipient) &&
    (isPreviewAwaitingSend(screenState) || (isIdleWithoutErrors && model.isPreviewStale));
  return hasRecipient ? recipient : null;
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
