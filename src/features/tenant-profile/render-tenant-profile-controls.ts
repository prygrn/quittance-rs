import { canSaveTenantProfile } from "./can-save-tenant-profile";
import { COMMAND_ERROR_MESSAGES } from "../../shared/domain/command-error-messages";
import { setText } from "../../shared/dom/set-text";
import { TENANT_PROFILE_FAILURE_MESSAGES } from "./tenant-profile-failure-messages";
import type { TenantProfileState } from "./tenant-profile-state";
import type { TenantProfileView } from "./tenant-profile-view";

type FailureMessage = Readonly<{ title: string; text: string }>;

/** Éléments de `index.html` propres aux fiches locataire. */
export interface TenantProfileElements {
  readonly tenantProfileSelect: HTMLSelectElement;
  /** Option « aucune fiche », conservée quand la liste des fiches est reconstruite. */
  readonly tenantProfileEmptyOption: HTMLOptionElement;
  readonly saveTenantProfileButton: HTMLButtonElement;
  readonly tenantProfileReplacement: HTMLElement;
  readonly tenantProfileReplacementName: HTMLElement;
  readonly replaceTenantProfileButton: HTMLButtonElement;
  readonly cancelReplaceTenantProfileButton: HTMLButtonElement;
  readonly tenantProfileSaved: HTMLElement;
  readonly tenantProfileSavedLabel: HTMLElement;
  readonly tenantProfileFailure: HTMLElement;
  readonly tenantProfileFailureTitle: HTMLElement;
  readonly tenantProfileFailureText: HTMLElement;
}

/** Reporte l'état des fiches locataire sur leur liste, leur bouton et leurs bandeaux. */
export function renderTenantProfileControls(options: {
  readonly elements: TenantProfileElements;
  readonly view: TenantProfileView;
}): void {
  const { elements, view } = options;
  const state = view.tenantProfileState;
  const isSaving = state.status === "saving";

  elements.tenantProfileSelect.disabled = view.templates.length === 0 || isSaving;
  elements.saveTenantProfileButton.disabled = !canSaveTenantProfile(view);
  elements.saveTenantProfileButton.setAttribute("aria-busy", String(isSaving));

  elements.tenantProfileReplacement.hidden = state.status !== "confirmingReplacement";
  setText({
    element: elements.tenantProfileReplacementName,
    text: state.status === "confirmingReplacement" ? state.profile.tenantName : "",
  });
  elements.tenantProfileSaved.hidden = state.status !== "saved";
  setText({
    element: elements.tenantProfileSavedLabel,
    text: state.status === "saved" ? state.entry.label : "",
  });
  const failure = failureMessageOf(state);
  elements.tenantProfileFailure.hidden = failure === null;
  setText({ element: elements.tenantProfileFailureTitle, text: failure?.title ?? "" });
  setText({ element: elements.tenantProfileFailureText, text: failure?.text ?? "" });
}

function failureMessageOf(state: TenantProfileState): FailureMessage | null {
  switch (state.status) {
    case "failed":
      return COMMAND_ERROR_MESSAGES[state.code];
    case "saveRejected":
      return TENANT_PROFILE_FAILURE_MESSAGES.saveRejected;
    case "savedUnlisted":
      return TENANT_PROFILE_FAILURE_MESSAGES.listNotRefreshed;
    default:
      return null;
  }
}
