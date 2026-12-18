import type { TemplateInfo } from "../../shared/gateway/api";
import type { TenantProfileState } from "./tenant-profile-state";

/** Ce que la zone des fiches locataire affiche, tenu par l'écran. */
export interface TenantProfileView {
  readonly tenantProfileState: TenantProfileState;
  /** Sans modèle listé, aucune fiche ne se charge ni ne s'enregistre. */
  readonly templates: readonly TemplateInfo[];
}
