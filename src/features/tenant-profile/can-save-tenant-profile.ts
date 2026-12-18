import type { TenantProfileView } from "./tenant-profile-view";

/** Une fiche s'enregistre dès qu'un modèle existe, hors chargement, enregistrement ou question en cours. */
export function canSaveTenantProfile(view: TenantProfileView): boolean {
  const { status } = view.tenantProfileState;
  return (
    view.templates.length > 0 &&
    status !== "loading" &&
    status !== "saving" &&
    status !== "confirmingReplacement"
  );
}
