import type { BlindCopy, CommandErrorCode, TemplateInfo } from "../shared/gateway/api";
import type { PeriodMode } from "../features/period-picker/period-mode";
import type { ReceiptFormErrors } from "../shared/domain/receipt-form";
import type { ScreenState } from "./screen-state";
import type { TenantProfileState } from "../features/tenant-profile/tenant-profile-state";
import type { ValidatedAction } from "../features/receipt-fields/validated-action";

/** État complet de l'écran : la machine `ScreenState` et ce que seule l'UI doit retenir. */
export interface ReceiptScreenModel {
  readonly screenState: ScreenState;
  /**
   * Erreurs affichées sous les champs ; `null` hors d'une tentative refusée d'aperçu ou
   * d'enregistrement de fiche, et après une remise à zéro du formulaire.
   */
  readonly fieldErrors: ReceiptFormErrors | null;
  /** Les erreurs d'une fiche ignorent la période et la date de paiement. */
  readonly validatedAction: ValidatedAction;
  /** Vrai quand la saisie a changé après un aperçu : `idle` n'en garde pas la trace. */
  readonly isPreviewStale: boolean;
  readonly templates: readonly TemplateInfo[];
  /** Échec du chargement des modèles, qui rend tout aperçu impossible. */
  readonly templateLoadError: CommandErrorCode | null;
  readonly tenantProfileState: TenantProfileState;
  readonly periodMode: PeriodMode;
  /** Copie cachée demandée au dernier envoi, que mentionne son bandeau de succès. */
  readonly lastSendBlindCopy: BlindCopy;
}
