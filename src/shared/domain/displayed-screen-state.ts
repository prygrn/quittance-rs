import type { CommandErrorCode } from "../gateway/api";

/**
 * Ce que les zones lisent de l'état de l'écran. La machine à états, dans `app/`, produit un
 * état plus riche, compatible avec ce type.
 */
export type DisplayedScreenState =
  | { readonly status: "idle" }
  /** `previewHtml` vaut `null` tant que l'aperçu demandé n'est pas reçu. */
  | { readonly status: "previewing"; readonly previewHtml: string | null }
  | {
      readonly status: "sending" | "sent";
      readonly input: { readonly tenantEmail: string };
      readonly previewHtml: string;
    }
  /** `sendRetry` garde l'aperçu quand c'est l'envoi qui a échoué ; `null` pour un aperçu en échec. */
  | {
      readonly status: "error";
      readonly code: CommandErrorCode;
      readonly sendRetry: { readonly previewHtml: string } | null;
    };
