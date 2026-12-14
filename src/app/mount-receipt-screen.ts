import type {
  BlindCopy,
  CommandErrorCode,
  TenantProfileEntry,
  TenantProfilePayload,
} from "../shared/gateway/api";
import { canRequestPreview } from "./can-request-preview";
import { canSaveTenantProfile } from "./can-save-tenant-profile";
import { createOption } from "../shared/dom/create-option";
import { findReceiptScreenElements } from "./find-receipt-screen-elements";
import { formatAmountInput } from "../shared/domain/format-amount-input";
import { frenchDateToIsoDate } from "../shared/domain/french-date-to-iso-date";
import { isoDateToFrenchDate } from "../shared/domain/iso-date-to-french-date";
import { localCalendarMonth } from "../shared/domain/local-calendar-month";
import { monthPeriod } from "../shared/domain/month-period";
import type { PeriodMode } from "./period-mode";
import {
  type ReceiptFormErrors,
  type ReceiptFormResult,
  type ReceiptFormValues,
  validateReceiptForm,
} from "../shared/domain/receipt-form";
import type { ReceiptGateway } from "./receipt-gateway";
import type { ReceiptScreenModel } from "./receipt-screen-model";
import { readReceiptFormValues } from "./read-receipt-form-values";
import { renderReceiptScreen } from "./render-receipt-screen";
import { showMonthPeriodOptions } from "./show-month-period-options";
import {
  INITIAL_SCREEN_STATE,
  nextScreenState,
  type PreviewRequest,
  type ScreenEvent,
} from "./screen-state";
import type { SendRequest } from "./send-request";
import { validateTenantProfileForm } from "../shared/domain/tenant-profile-form";
import type { TenantProfileGateway } from "../shared/gateway/tenant-profile-gateway";
import type { TenantProfileState } from "./tenant-profile-state";
import { toCommandErrorCode } from "../shared/domain/to-command-error-code";
import type { ValidatedAction } from "./validated-action";

const LOG_CODES = {
  TEMPLATE_LISTING_FAILED: "UI_TEMPLATE_LISTING_FAILED",
  NO_TEMPLATE: "UI_NO_TEMPLATE",
  PREVIEW_FAILED: "UI_PREVIEW_FAILED",
  SEND_FAILED: "UI_SEND_FAILED",
  TENANT_PROFILE_LISTING_FAILED: "UI_TENANT_PROFILE_LISTING_FAILED",
  TENANT_PROFILE_LOADING_FAILED: "UI_TENANT_PROFILE_LOADING_FAILED",
  TENANT_PROFILE_UNKNOWN_TEMPLATE: "UI_TENANT_PROFILE_UNKNOWN_TEMPLATE",
  TENANT_PROFILE_SAVING_FAILED: "UI_TENANT_PROFILE_SAVING_FAILED",
} as const;

const IDLE_TENANT_PROFILE_STATE: TenantProfileState = { status: "idle" };

const NEXT_PERIOD_MODE = {
  month: "manual",
  manual: "month",
} as const satisfies Record<PeriodMode, PeriodMode>;

type PeriodBounds = Pick<ReceiptFormValues, "periodStart" | "periodEnd">;

/**
 * Branche l'écran de quittance sur le balisage de `index.html` présent dans `root`,
 * puis charge la liste des modèles et celle des fiches locataire. La promesse se résout
 * une fois ces listes affichées. `now` fournit l'instant courant, dont le mois local
 * préremplit la période au montage et après l'échec du chargement d'une fiche.
 */
export async function mountReceiptScreen(options: {
  readonly root: ParentNode;
  readonly gateway: ReceiptGateway;
  readonly tenantProfileGateway: TenantProfileGateway;
  readonly now: () => Date;
}): Promise<void> {
  const { gateway, tenantProfileGateway } = options;
  const elements = findReceiptScreenElements(options.root);
  let model: ReceiptScreenModel = {
    screenState: INITIAL_SCREEN_STATE,
    fieldErrors: null,
    validatedAction: "preview",
    isPreviewStale: false,
    templates: [],
    templateLoadError: null,
    tenantProfileState: IDLE_TENANT_PROFILE_STATE,
    periodMode: "month",
    lastSendBlindCopy: "none",
  };
  const showCurrentMonth = (): void => {
    showMonthPeriodOptions({
      monthSelect: elements.periodMonthSelect,
      yearSelect: elements.periodYearSelect,
      currentMonth: localCalendarMonth(options.now()),
    });
  };
  showCurrentMonth();

  // Bornes du mois choisi, au format jj/mm/aaaa des champs de la période.
  const chosenMonthBounds = (): PeriodBounds => {
    const period = monthPeriod({
      year: Number(elements.periodYearSelect.value),
      month: Number(elements.periodMonthSelect.value),
    });
    return {
      periodStart: isoDateToFrenchDate(period.periodStart),
      periodEnd: isoDateToFrenchDate(period.periodEnd),
    };
  };
  const readValues = (): ReceiptFormValues => {
    const values = readReceiptFormValues(elements.fieldInputs);
    return model.periodMode === "month" ? { ...values, ...chosenMonthBounds() } : values;
  };
  const update = (changes: Partial<ReceiptScreenModel>): void => {
    model = { ...model, ...changes };
    renderReceiptScreen({ elements, model, formValues: readValues() });
  };
  const dispatch = (event: ScreenEvent): void => {
    update({ screenState: nextScreenState(model.screenState, event) });
  };
  const focusFirstInvalidField = (): void => {
    elements.form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  };

  const fieldErrorsOf = (action: ValidatedAction): ReceiptFormErrors => {
    const values = readValues();
    const validation =
      action === "preview" ? validateScreenForm(values) : validateTenantProfileForm(values);
    return validation.isValid ? {} : validation.errors;
  };

  // Une saisie clôt la question ou le message en cours sur les fiches, devenus caducs.
  const applyFormEdit = (): void => {
    const { status } = model.tenantProfileState;
    const isTenantProfileBusy = status === "loading" || status === "saving";
    update({
      screenState: nextScreenState(model.screenState, { type: "formEdited" }),
      isPreviewStale: model.screenState.status !== "idle" || model.isPreviewStale,
      fieldErrors: model.fieldErrors === null ? null : fieldErrorsOf(model.validatedAction),
      tenantProfileState: isTenantProfileBusy
        ? model.tenantProfileState
        : IDLE_TENANT_PROFILE_STATE,
    });
  };

  // Choisir une fiche ne modifie pas la saisie : seul son chargement la remplace.
  // La copie cachée ne change pas le PDF : la cocher garde l'aperçu à jour.
  const handleEdit = (event: Event): void => {
    if (
      event.target !== elements.tenantProfileSelect &&
      event.target !== elements.blindCopyOption
    ) {
      applyFormEdit();
    }
  };

  const switchPeriodMode = (): void => {
    if (model.periodMode === "month") {
      const bounds = chosenMonthBounds();
      elements.fieldInputs.periodStart.value = bounds.periodStart;
      elements.fieldInputs.periodEnd.value = bounds.periodEnd;
    }
    model = { ...model, periodMode: NEXT_PERIOD_MODE[model.periodMode] };
    applyFormEdit();
  };

  const requestPreview = (): void => {
    if (!canRequestPreview(model)) {
      return;
    }
    const validation = validateScreenForm(readValues());
    if (!validation.isValid) {
      update({ fieldErrors: validation.errors, validatedAction: "preview", isPreviewStale: false });
      focusFirstInvalidField();
      return;
    }
    const request: PreviewRequest = {
      input: validation.input,
      templateId: elements.templateSelect.value,
    };
    model = { ...model, fieldErrors: null, isPreviewStale: false };
    dispatch({ type: "previewRequested", ...request });
    gateway.renderPreview(request).then(
      (html: string) => dispatch({ type: "previewReceived", ...request, html }),
      (reason: unknown) => {
        console.error(`[${LOG_CODES.PREVIEW_FAILED}] preview command failed`, reason);
        dispatch({ type: "previewFailed", ...request, code: toCommandErrorCode(reason) });
      },
    );
  };

  const requestSend = (): void => {
    const previousState = model.screenState;
    dispatch({ type: "sendRequested" });
    const state = model.screenState;
    if (state === previousState || state.status !== "sending") {
      return;
    }
    const blindCopy: BlindCopy = elements.blindCopyOption.checked ? "landlord" : "none";
    model = { ...model, lastSendBlindCopy: blindCopy };
    const request: SendRequest = { input: state.input, templateId: state.templateId, blindCopy };
    gateway.sendReceipt(request).then(
      () => dispatch({ type: "sendSucceeded" }),
      (reason: unknown) => {
        console.error(`[${LOG_CODES.SEND_FAILED}] send command failed`, reason);
        dispatch({ type: "sendFailed", code: toCommandErrorCode(reason) });
      },
    );
  };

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
    const { fieldInputs } = elements;
    fieldInputs.tenantName.value = profile.tenantName;
    fieldInputs.tenantStreet.value = profile.tenantAddress.street;
    fieldInputs.tenantPostalCode.value = profile.tenantAddress.postalCode;
    fieldInputs.tenantCity.value = profile.tenantAddress.city;
    fieldInputs.tenantEmail.value = profile.tenantEmail;
    fieldInputs.propertyStreet.value = profile.propertyAddress.street;
    fieldInputs.propertyPostalCode.value = profile.propertyAddress.postalCode;
    fieldInputs.propertyCity.value = profile.propertyAddress.city;
    fieldInputs.rentAmount.value = formatAmountInput(profile.rentCents);
    fieldInputs.chargesAmount.value = formatAmountInput(profile.chargesCents);
    elements.templateSelect.value = profile.templateId;
    model = { ...model, tenantProfileState: IDLE_TENANT_PROFILE_STATE };
    applyFormEdit();
  };

  // Une fiche inutilisable ne doit laisser aucune saisie à moitié remplie derrière elle.
  const resetFormAfterLoadingFailure = (code: CommandErrorCode): void => {
    Object.values(elements.fieldInputs).forEach((input) => {
      input.value = "";
    });
    elements.templateSelect.value = model.templates[0]?.id ?? "";
    elements.tenantProfileSelect.value = "";
    showCurrentMonth();
    update({
      screenState: nextScreenState(model.screenState, { type: "formEdited" }),
      fieldErrors: null,
      validatedAction: "preview",
      isPreviewStale: false,
      tenantProfileState: { status: "failed", code },
      periodMode: "month",
    });
  };

  const isLoadingTenantProfile = (id: string): boolean => {
    const state = model.tenantProfileState;
    return state.status === "loading" && state.id === id;
  };

  const loadTenantProfile = (): void => {
    const id = elements.tenantProfileSelect.value;
    if (id === "") {
      update({ tenantProfileState: IDLE_TENANT_PROFILE_STATE });
      return;
    }
    update({ tenantProfileState: { status: "loading", id } });
    tenantProfileGateway.loadTenantProfile(id).then(
      (profile: TenantProfilePayload) => {
        if (!isLoadingTenantProfile(id)) {
          return;
        }
        if (!model.templates.some((template) => template.id === profile.templateId)) {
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
    update({ tenantProfileState });
    const { activeElement, body } = elements.form.ownerDocument;
    if (activeElement === null || activeElement === body) {
      elements.saveTenantProfileButton.focus();
    }
  };

  const showSavedTenantProfile = async (entry: TenantProfileEntry): Promise<void> => {
    try {
      showTenantProfiles(await tenantProfileGateway.listTenantProfiles());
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
    if (!canSaveTenantProfile(model)) {
      return;
    }
    const validation = validateTenantProfileForm(readValues());
    if (!validation.isValid) {
      update({
        fieldErrors: validation.errors,
        validatedAction: "saveTenantProfile",
        tenantProfileState: IDLE_TENANT_PROFILE_STATE,
      });
      focusFirstInvalidField();
      return;
    }
    const profile: TenantProfilePayload = {
      templateId: elements.templateSelect.value,
      ...validation.fields,
    };
    update({
      fieldErrors: model.validatedAction === "saveTenantProfile" ? null : model.fieldErrors,
      tenantProfileState: { status: "saving" },
    });
    tenantProfileGateway.createTenantProfile(profile).then(
      (entry: TenantProfileEntry) => showSavedTenantProfile(entry),
      (reason: unknown) => {
        if (toCommandErrorCode(reason) === "tenantProfileExists") {
          update({ tenantProfileState: { status: "confirmingReplacement", profile } });
          elements.replaceTenantProfileButton.focus();
          return;
        }
        failSavingTenantProfile(reason);
      },
    );
  };

  const replaceTenantProfile = (): void => {
    const state = model.tenantProfileState;
    if (state.status !== "confirmingReplacement") {
      return;
    }
    // Le bouton masqué ne garderait le focus que selon le moteur : il le rend explicitement.
    elements.replaceTenantProfileButton.blur();
    update({ tenantProfileState: { status: "saving" } });
    tenantProfileGateway
      .replaceTenantProfile(state.profile)
      .then((entry: TenantProfileEntry) => showSavedTenantProfile(entry), failSavingTenantProfile);
  };

  const cancelTenantProfileReplacement = (): void => {
    if (model.tenantProfileState.status === "confirmingReplacement") {
      update({ tenantProfileState: IDLE_TENANT_PROFILE_STATE });
      elements.saveTenantProfileButton.focus();
    }
  };

  const listTemplates = async (): Promise<void> => {
    try {
      const templates = await gateway.listTemplates();
      if (templates.length === 0) {
        console.error(`[${LOG_CODES.NO_TEMPLATE}] the backend lists no receipt template`);
        update({ templateLoadError: "template" });
        return;
      }
      const ownerDocument = elements.templateSelect.ownerDocument;
      elements.templateSelect.replaceChildren(
        ...templates.map((template) =>
          createOption({ ownerDocument, value: template.id, label: template.label }),
        ),
      );
      update({ templates });
    } catch (reason: unknown) {
      console.error(
        `[${LOG_CODES.TEMPLATE_LISTING_FAILED}] template listing command failed`,
        reason,
      );
      update({ templateLoadError: toCommandErrorCode(reason) });
    }
  };

  const listTenantProfiles = async (): Promise<void> => {
    try {
      showTenantProfiles(await tenantProfileGateway.listTenantProfiles());
    } catch (reason: unknown) {
      console.error(
        `[${LOG_CODES.TENANT_PROFILE_LISTING_FAILED}] tenant profile listing command failed`,
        reason,
      );
      update({ tenantProfileState: { status: "failed", code: toCommandErrorCode(reason) } });
    }
  };

  // `input` couvre aussi la liste des modèles : un changement de modèle invalide l'aperçu.
  elements.form.addEventListener("input", handleEdit);
  elements.form.addEventListener("submit", (event: SubmitEvent) => {
    event.preventDefault();
    requestPreview();
  });
  elements.periodModeButton.addEventListener("click", switchPeriodMode);
  elements.sendButton.addEventListener("click", requestSend);
  elements.retryButton.addEventListener("click", requestSend);
  elements.tenantProfileSelect.addEventListener("change", loadTenantProfile);
  elements.saveTenantProfileButton.addEventListener("click", saveTenantProfile);
  elements.replaceTenantProfileButton.addEventListener("click", replaceTenantProfile);
  elements.cancelReplaceTenantProfileButton.addEventListener(
    "click",
    cancelTenantProfileReplacement,
  );
  update({});

  await Promise.all([listTemplates(), listTenantProfiles()]);
}

// Les dates se saisissent en jj/mm/aaaa (maquette) ; `validateReceiptForm` attend de l'ISO.
function validateScreenForm(values: ReceiptFormValues): ReceiptFormResult {
  return validateReceiptForm({
    ...values,
    periodStart: frenchDateToIsoDate(values.periodStart),
    periodEnd: frenchDateToIsoDate(values.periodEnd),
    paymentDate: frenchDateToIsoDate(values.paymentDate),
  });
}
