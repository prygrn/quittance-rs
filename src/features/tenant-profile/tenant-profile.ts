import type {
  CommandErrorCode,
  TenantProfileEntry,
  TenantProfilePayload,
} from "../../shared/gateway/api";
import { canSaveTenantProfile } from "./can-save-tenant-profile";
import { createOption } from "../../shared/dom/create-option";
import { formatAmountInput } from "./format-amount-input";
import { IDLE_TENANT_PROFILE_STATE } from "./idle-tenant-profile-state";
import type { ReceiptFormValues } from "../../shared/domain/receipt-form";
import {
  renderTenantProfileControls,
  type TenantProfileElements,
} from "./render-tenant-profile-controls";
import { type ElementLookup, requireElement } from "../../shared/dom/require-element";
import {
  type TenantProfileFormErrors,
  type TenantProfileFormValues,
  validateTenantProfileForm,
} from "../../shared/domain/tenant-profile-form";
import type { TenantProfileGateway } from "../../shared/gateway/tenant-profile-gateway";
import type { TenantProfileState } from "./tenant-profile-state";
import type { TenantProfileView } from "./tenant-profile-view";
import { toCommandErrorCode } from "../../shared/domain/to-command-error-code";

const LOG_CODES = {
  TENANT_PROFILE_LISTING_FAILED: "UI_TENANT_PROFILE_LISTING_FAILED",
  TENANT_PROFILE_LOADING_FAILED: "UI_TENANT_PROFILE_LOADING_FAILED",
  TENANT_PROFILE_UNKNOWN_TEMPLATE: "UI_TENANT_PROFILE_UNKNOWN_TEMPLATE",
  TENANT_PROFILE_SAVING_FAILED: "UI_TENANT_PROFILE_SAVING_FAILED",
} as const;

/** Saisie que remplit une fiche chargée : ses champs de la quittance et son modèle. */
export interface TenantProfileFill {
  readonly fields: TenantProfileFormValues;
  readonly templateId: string;
}

export interface TenantProfileOptions {
  readonly root: ParentNode;
  /** Passerelle des fiches, que la zone appelle elle-même. */
  readonly gateway: TenantProfileGateway;
  /** Vue courante, tenue par l'écran, que les actions de l'utilisateur relisent. */
  readonly view: () => TenantProfileView;
  /** Saisie courante de la quittance, dont l'enregistrement tire la fiche. */
  readonly readFormValues: () => ReceiptFormValues;
  readonly selectedTemplateId: () => string;
  /** Fait passer les fiches dans l'état donné, que l'écran affiche. */
  readonly onTenantProfileStateChange: (tenantProfileState: TenantProfileState) => void;
  /** Remplit la quittance avec la fiche chargée ; cette saisie remet les fiches à `idle`. */
  readonly onTenantProfileLoaded: (fill: TenantProfileFill) => void;
  /**
   * Vide la quittance, qu'une fiche inutilisable ne doit pas laisser à moitié remplie, puis
   * affiche l'échec de son chargement.
   */
  readonly onTenantProfileLoadingFailed: (code: CommandErrorCode) => void;
  /** Affiche les erreurs qui empêchent d'enregistrer la fiche et remet les fiches à `idle`. */
  readonly onTenantProfileFormRejected: (errors: TenantProfileFormErrors) => void;
  /**
   * Retire les erreurs d'une tentative d'enregistrement précédente, sans redessiner l'écran :
   * le passage à `saving`, qui suit aussitôt, le redessine.
   */
  readonly onTenantProfileFormAccepted: () => void;
}

export interface TenantProfile {
  readonly render: (view: TenantProfileView) => void;
  /** Charge la liste des fiches et l'affiche ; la promesse se résout une fois l'issue affichée. */
  readonly loadProfiles: () => Promise<void>;
  /** Vrai quand `target` est la liste des fiches, dont le choix ne modifie pas la saisie. */
  readonly isTenantProfileSelect: (target: EventTarget | null) => boolean;
}

/**
 * Branche la zone des fiches locataire : leur liste, qui charge la fiche choisie dans la
 * quittance, le bouton qui enregistre la saisie comme fiche, et leurs bandeaux.
 */
export function mountTenantProfile(options: TenantProfileOptions): TenantProfile {
  const { gateway } = options;
  const elements = findTenantProfileElements(options.root);

  const showTenantProfiles = (entries: readonly TenantProfileEntry[]): void => {
    const ownerDocument = elements.tenantProfileSelect.ownerDocument;
    elements.tenantProfileSelect.replaceChildren(
      elements.tenantProfileEmptyOption,
      ...entries.map((entry) =>
        createOption({ ownerDocument, value: entry.id, label: entry.label }),
      ),
    );
  };

  const fillTenantProfile = (profile: TenantProfilePayload): void => {
    options.onTenantProfileLoaded({
      fields: {
        tenantName: profile.tenantName,
        tenantStreet: profile.tenantAddress.street,
        tenantPostalCode: profile.tenantAddress.postalCode,
        tenantCity: profile.tenantAddress.city,
        tenantEmail: profile.tenantEmail,
        propertyStreet: profile.propertyAddress.street,
        propertyPostalCode: profile.propertyAddress.postalCode,
        propertyCity: profile.propertyAddress.city,
        rentAmount: formatAmountInput(profile.rentCents),
        chargesAmount: formatAmountInput(profile.chargesCents),
      },
      templateId: profile.templateId,
    });
  };

  const resetFormAfterLoadingFailure = (code: CommandErrorCode): void => {
    elements.tenantProfileSelect.value = "";
    options.onTenantProfileLoadingFailed(code);
  };

  const isLoadingTenantProfile = (id: string): boolean => {
    const state = options.view().tenantProfileState;
    return state.status === "loading" && state.id === id;
  };

  const loadTenantProfile = (): void => {
    const id = elements.tenantProfileSelect.value;
    if (id === "") {
      options.onTenantProfileStateChange(IDLE_TENANT_PROFILE_STATE);
      return;
    }
    options.onTenantProfileStateChange({ status: "loading", id });
    gateway.loadTenantProfile(id).then(
      (profile: TenantProfilePayload) => {
        if (!isLoadingTenantProfile(id)) {
          return;
        }
        if (!options.view().templates.some((template) => template.id === profile.templateId)) {
          console.error(
            `[${LOG_CODES.TENANT_PROFILE_UNKNOWN_TEMPLATE}] the loaded tenant profile names the unlisted template ${profile.templateId}`,
          );
          resetFormAfterLoadingFailure("tenantProfile");
          return;
        }
        fillTenantProfile(profile);
      },
      (reason: unknown) => {
        if (!isLoadingTenantProfile(id)) {
          return;
        }
        console.error(
          `[${LOG_CODES.TENANT_PROFILE_LOADING_FAILED}] tenant profile loading command failed`,
          reason,
        );
        resetFormAfterLoadingFailure(toCommandErrorCode(reason));
      },
    );
  };

  // Le bouton, désactivé pendant l'enregistrement, perd le focus : il le retrouve ensuite,
  // sauf si l'utilisateur l'a placé ailleurs entre-temps, pour ne pas interrompre sa saisie.
  const finishSavingTenantProfile = (tenantProfileState: TenantProfileState): void => {
    options.onTenantProfileStateChange(tenantProfileState);
    const { activeElement, body } = elements.saveTenantProfileButton.ownerDocument;
    if (activeElement === null || activeElement === body) {
      elements.saveTenantProfileButton.focus();
    }
  };

  const showSavedTenantProfile = async (entry: TenantProfileEntry): Promise<void> => {
    try {
      showTenantProfiles(await gateway.listTenantProfiles());
    } catch (reason: unknown) {
      console.error(
        `[${LOG_CODES.TENANT_PROFILE_LISTING_FAILED}] tenant profile listing command failed after saving`,
        reason,
      );
      finishSavingTenantProfile({ status: "savedUnlisted", entry });
      return;
    }
    elements.tenantProfileSelect.value = entry.id;
    finishSavingTenantProfile({ status: "saved", entry });
  };

  const failSavingTenantProfile = (reason: unknown): void => {
    console.error(
      `[${LOG_CODES.TENANT_PROFILE_SAVING_FAILED}] tenant profile saving command failed`,
      reason,
    );
    const code = toCommandErrorCode(reason);
    finishSavingTenantProfile(
      code === "validation" ? { status: "saveRejected" } : { status: "failed", code },
    );
  };

  const saveTenantProfile = (): void => {
    if (!canSaveTenantProfile(options.view())) {
      return;
    }
    const validation = validateTenantProfileForm(options.readFormValues());
    if (!validation.isValid) {
      options.onTenantProfileFormRejected(validation.errors);
      return;
    }
    const profile: TenantProfilePayload = {
      templateId: options.selectedTemplateId(),
      ...validation.fields,
    };
    options.onTenantProfileFormAccepted();
    options.onTenantProfileStateChange({ status: "saving" });
    gateway.createTenantProfile(profile).then(
      (entry: TenantProfileEntry) => showSavedTenantProfile(entry),
      (reason: unknown) => {
        if (toCommandErrorCode(reason) === "tenantProfileExists") {
          options.onTenantProfileStateChange({ status: "confirmingReplacement", profile });
          elements.replaceTenantProfileButton.focus();
          return;
        }
        failSavingTenantProfile(reason);
      },
    );
  };

  const replaceTenantProfile = (): void => {
    const state = options.view().tenantProfileState;
    if (state.status !== "confirmingReplacement") {
      return;
    }
    // Le bouton masqué ne garderait le focus que selon le moteur : il le rend explicitement.
    elements.replaceTenantProfileButton.blur();
    options.onTenantProfileStateChange({ status: "saving" });
    gateway
      .replaceTenantProfile(state.profile)
      .then((entry: TenantProfileEntry) => showSavedTenantProfile(entry), failSavingTenantProfile);
  };

  const cancelTenantProfileReplacement = (): void => {
    if (options.view().tenantProfileState.status === "confirmingReplacement") {
      options.onTenantProfileStateChange(IDLE_TENANT_PROFILE_STATE);
      elements.saveTenantProfileButton.focus();
    }
  };

  const listTenantProfiles = async (): Promise<void> => {
    try {
      showTenantProfiles(await gateway.listTenantProfiles());
    } catch (reason: unknown) {
      console.error(
        `[${LOG_CODES.TENANT_PROFILE_LISTING_FAILED}] tenant profile listing command failed`,
        reason,
      );
      options.onTenantProfileStateChange({
        status: "failed",
        code: toCommandErrorCode(reason),
      });
    }
  };

  elements.tenantProfileSelect.addEventListener("change", loadTenantProfile);
  elements.saveTenantProfileButton.addEventListener("click", saveTenantProfile);
  elements.replaceTenantProfileButton.addEventListener("click", replaceTenantProfile);
  elements.cancelReplaceTenantProfileButton.addEventListener(
    "click",
    cancelTenantProfileReplacement,
  );
  return {
    render: (view) => renderTenantProfileControls({ elements, view }),
    loadProfiles: listTenantProfiles,
    isTenantProfileSelect: (target) => target === elements.tenantProfileSelect,
  };
}

function findTenantProfileElements(root: ParentNode): TenantProfileElements {
  const find = <T extends Element>(lookup: Omit<ElementLookup<T>, "root">): T =>
    requireElement({ root, ...lookup });
  return {
    tenantProfileSelect: find({ selector: "#tenant-profile", type: HTMLSelectElement }),
    tenantProfileEmptyOption: find({
      selector: '#tenant-profile option[value=""]',
      type: HTMLOptionElement,
    }),
    saveTenantProfileButton: find({
      selector: "#save-tenant-profile-button",
      type: HTMLButtonElement,
    }),
    tenantProfileReplacement: find({ selector: "#tenant-profile-replace", type: HTMLElement }),
    tenantProfileReplacementName: find({
      selector: "#tenant-profile-replace .banner-name",
      type: HTMLElement,
    }),
    replaceTenantProfileButton: find({
      selector: "#replace-tenant-profile-button",
      type: HTMLButtonElement,
    }),
    cancelReplaceTenantProfileButton: find({
      selector: "#cancel-replace-tenant-profile-button",
      type: HTMLButtonElement,
    }),
    tenantProfileSaved: find({ selector: "#tenant-profile-saved", type: HTMLElement }),
    tenantProfileSavedLabel: find({
      selector: "#tenant-profile-saved .banner-label",
      type: HTMLElement,
    }),
    tenantProfileFailure: find({ selector: "#tenant-profile-failure", type: HTMLElement }),
    tenantProfileFailureTitle: find({
      selector: "#tenant-profile-failure .banner-title",
      type: HTMLElement,
    }),
    tenantProfileFailureText: find({
      selector: "#tenant-profile-failure .banner-text",
      type: HTMLElement,
    }),
  };
}
