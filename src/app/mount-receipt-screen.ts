import type { BlindCopy } from "../shared/gateway/api";
import { canRequestPreview } from "../shared/domain/can-request-preview";
import { findReceiptScreenElements } from "./find-receipt-screen-elements";
import { frenchDateToIsoDate } from "../shared/domain/french-date-to-iso-date";
import { IDLE_TENANT_PROFILE_STATE } from "../features/tenant-profile/idle-tenant-profile-state";
import { mountPeriodPicker } from "../features/period-picker/period-picker";
import { mountPreviewPane } from "../features/preview-pane/preview-pane";
import { mountRecipientLine } from "../features/recipient-line/recipient-line";
import { mountSendActions } from "../features/send-actions/send-actions";
import { mountTemplatePicker } from "../features/template-picker/template-picker";
import { mountTenantProfile } from "../features/tenant-profile/tenant-profile";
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
import {
  INITIAL_SCREEN_STATE,
  nextScreenState,
  type PreviewRequest,
  type ScreenEvent,
} from "./screen-state";
import type { SendRequest } from "./send-request";
import {
  type TenantProfileFormField,
  validateTenantProfileForm,
} from "../shared/domain/tenant-profile-form";
import type { TenantProfileGateway } from "../shared/gateway/tenant-profile-gateway";
import { toCommandErrorCode } from "../shared/domain/to-command-error-code";
import type { ValidatedAction } from "./validated-action";

const LOG_CODES = {
  PREVIEW_FAILED: "UI_PREVIEW_FAILED",
  SEND_FAILED: "UI_SEND_FAILED",
} as const;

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
  const periodPicker = mountPeriodPicker({
    root: options.root,
    now: options.now,
    periodMode: () => model.periodMode,
    fillPeriodBounds: (bounds) => {
      elements.fieldInputs.periodStart.value = bounds.periodStart;
      elements.fieldInputs.periodEnd.value = bounds.periodEnd;
    },
    onPeriodModeSwitch: (periodMode) => {
      model = { ...model, periodMode };
      applyFormEdit();
    },
  });

  const templatePicker = mountTemplatePicker({
    root: options.root,
    listTemplates: () => gateway.listTemplates(),
    onTemplatesListed: (templates) => update({ templates }),
    onTemplateListingFailed: (code) => update({ templateLoadError: code }),
  });

  const recipientZone = mountRecipientLine({ root: options.root });
  const previewPane = mountPreviewPane({ root: options.root });

  const readValues = (): ReceiptFormValues => {
    const values = readReceiptFormValues(elements.fieldInputs);
    return model.periodMode === "month"
      ? { ...values, ...periodPicker.chosenMonthBounds() }
      : values;
  };
  const update = (changes: Partial<ReceiptScreenModel>): void => {
    model = { ...model, ...changes };
    renderReceiptScreen({
      elements,
      periodPicker,
      recipientZone,
      tenantProfileZone,
      sendActions,
      previewPane,
      model,
      formValues: readValues(),
    });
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

  const tenantProfileZone = mountTenantProfile({
    root: options.root,
    gateway: tenantProfileGateway,
    view: () => model,
    readFormValues: readValues,
    selectedTemplateId: templatePicker.selectedTemplateId,
    onTenantProfileStateChange: (tenantProfileState) => update({ tenantProfileState }),
    onTenantProfileLoaded: (fill) => {
      (Object.keys(fill.fields) as TenantProfileFormField[]).forEach((field) => {
        elements.fieldInputs[field].value = fill.fields[field];
      });
      templatePicker.selectTemplate(fill.templateId);
      model = { ...model, tenantProfileState: IDLE_TENANT_PROFILE_STATE };
      applyFormEdit();
    },
    onTenantProfileLoadingFailed: (code) => {
      Object.values(elements.fieldInputs).forEach((input) => {
        input.value = "";
      });
      templatePicker.selectTemplate(model.templates[0]?.id ?? "");
      periodPicker.showCurrentMonth();
      update({
        screenState: nextScreenState(model.screenState, { type: "formEdited" }),
        fieldErrors: null,
        validatedAction: "preview",
        isPreviewStale: false,
        tenantProfileState: { status: "failed", code },
        periodMode: "month",
      });
    },
    onTenantProfileFormRejected: (errors) => {
      update({
        fieldErrors: errors,
        validatedAction: "saveTenantProfile",
        tenantProfileState: IDLE_TENANT_PROFILE_STATE,
      });
      focusFirstInvalidField();
    },
    onTenantProfileFormAccepted: () => {
      if (model.validatedAction === "saveTenantProfile") {
        model = { ...model, fieldErrors: null };
      }
    },
  });

  // Choisir une fiche ne modifie pas la saisie : seul son chargement la remplace.
  // La copie cachée ne change pas le PDF : la cocher garde l'aperçu à jour.
  const handleEdit = (event: Event): void => {
    if (
      !tenantProfileZone.isTenantProfileSelect(event.target) &&
      !recipientZone.isBlindCopyOption(event.target)
    ) {
      applyFormEdit();
    }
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
      templateId: templatePicker.selectedTemplateId(),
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
    const blindCopy: BlindCopy = recipientZone.blindCopy();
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

  const sendActions = mountSendActions({
    root: options.root,
    onPreview: requestPreview,
    onSend: requestSend,
    onRetry: requestSend,
  });

  // `input` couvre aussi la liste des modèles : un changement de modèle invalide l'aperçu.
  elements.form.addEventListener("input", handleEdit);
  // Le clic sur « Aperçu » demande déjà l'aperçu : il reste à empêcher le rechargement de la page.
  elements.form.addEventListener("submit", (event: SubmitEvent) => event.preventDefault());
  update({});

  await Promise.all([templatePicker.loadTemplates(), tenantProfileZone.loadProfiles()]);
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
