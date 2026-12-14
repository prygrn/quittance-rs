import type { TemplateInfo } from "../shared/gateway/api";
import type { PreviewRequest } from "./screen-state";
import type { SendRequest } from "./send-request";

/**
 * Accès aux commandes du backend, injecté dans l'écran pour le tester avec des fakes.
 * Une commande en échec rejette sa promesse avec une valeur portant `code` (un
 * `CommandErrorCode`) ; toute autre valeur de rejet est traitée comme `unknown`.
 */
export interface ReceiptGateway {
  /** Modèles de quittance disponibles, dans l'ordre d'affichage. */
  listTemplates(): Promise<readonly TemplateInfo[]>;
  /** HTML complet de la quittance, affiché dans une `iframe srcdoc`. */
  renderPreview(request: PreviewRequest): Promise<string>;
  /** Génère le PDF et l'envoie au locataire, avec la copie cachée demandée. */
  sendReceipt(request: SendRequest): Promise<void>;
}
