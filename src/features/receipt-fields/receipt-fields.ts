import type { ReceiptFormField, ReceiptFormValues } from "../../shared/domain/receipt-form";
import { readReceiptFormValues } from "./read-receipt-form-values";
import {
  type ReceiptFieldsElements,
  type ReceiptFieldsView,
  renderReceiptFields,
} from "./render-receipt-fields";
import { type ElementLookup, requireElement } from "../../shared/dom/require-element";

// Identifiants stables du balisage, repris par les tests et les futurs tests e2e.
const RECEIPT_FIELD_IDS: Readonly<Record<ReceiptFormField, string>> = {
  tenantName: "tenant-name",
  tenantStreet: "tenant-street",
  tenantPostalCode: "tenant-postal-code",
  tenantCity: "tenant-city",
  tenantEmail: "tenant-email",
  propertyStreet: "property-street",
  propertyPostalCode: "property-postal-code",
  propertyCity: "property-city",
  periodStart: "period-start",
  periodEnd: "period-end",
  rentAmount: "rent-amount",
  chargesAmount: "charges-amount",
  paymentDate: "payment-date",
};

const FIELD_ERROR_ID_SUFFIX = "-error";

export interface ReceiptFieldsOptions {
  readonly root: ParentNode;
  /** Signale toute saisie dans le formulaire, y compris dans les contrôles des autres zones. */
  readonly onInput: (target: EventTarget | null) => void;
  /** Sans `preventDefault`, l'envoi natif du formulaire recharge la page. */
  readonly onSubmit: (event: SubmitEvent) => void;
}

export interface ReceiptFields {
  readonly render: (view: ReceiptFieldsView) => void;
  /** Valeurs brutes des champs, telles que saisies. */
  readonly readValues: () => ReceiptFormValues;
  /** Remplace la saisie des champs présents dans `values` et garde celle des autres. */
  readonly fillFields: (values: Readonly<Partial<ReceiptFormValues>>) => void;
  readonly clearFields: () => void;
  readonly focusFirstInvalidField: () => void;
}

/** Branche le formulaire de la quittance : ses champs, leurs erreurs et le total. */
export function mountReceiptFields(options: ReceiptFieldsOptions): ReceiptFields {
  const elements = findReceiptFieldsElements(options.root);
  const { form, fieldInputs } = elements;

  // `input` couvre aussi la liste des modèles : un changement de modèle invalide l'aperçu.
  form.addEventListener("input", (event: Event) => options.onInput(event.target));
  form.addEventListener("submit", (event: SubmitEvent) => options.onSubmit(event));

  return {
    render: (view) => renderReceiptFields({ elements, view }),
    readValues: () => readReceiptFormValues(fieldInputs),
    fillFields: (values) => {
      (Object.entries(values) as [ReceiptFormField, string][]).forEach(([field, value]) => {
        fieldInputs[field].value = value;
      });
    },
    clearFields: () => {
      Object.values(fieldInputs).forEach((input) => {
        input.value = "";
      });
    },
    focusFirstInvalidField: () => {
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    },
  };
}

function findReceiptFieldsElements(root: ParentNode): ReceiptFieldsElements {
  const find = <T extends Element>(lookup: Omit<ElementLookup<T>, "root">): T =>
    requireElement({ root, ...lookup });
  const byField = <T extends Element>(lookup: {
    readonly selectorOf: (id: string) => string;
    readonly type: new () => T;
  }): Record<ReceiptFormField, T> =>
    mapFields((field) =>
      find({ selector: lookup.selectorOf(RECEIPT_FIELD_IDS[field]), type: lookup.type }),
    );

  return {
    form: find({ selector: "#receipt-form", type: HTMLFormElement }),
    formControls: find({ selector: "#form-controls", type: HTMLFieldSetElement }),
    fieldInputs: mapFields((field) => requireTextField({ root, id: RECEIPT_FIELD_IDS[field] })),
    fieldErrorMessages: byField({
      selectorOf: (id) => `#${id}${FIELD_ERROR_ID_SUFFIX}`,
      type: HTMLElement,
    }),
    fieldErrorTexts: byField({
      selectorOf: (id) => `#${id}${FIELD_ERROR_ID_SUFFIX} .field-error-text`,
      type: HTMLElement,
    }),
    total: find({ selector: "#total", type: HTMLOutputElement }),
    errorSummary: find({ selector: "#error-summary", type: HTMLElement }),
    errorSummaryText: find({ selector: "#error-summary .banner-text", type: HTMLElement }),
  };
}

function mapFields<T>(valueOf: (field: ReceiptFormField) => T): Record<ReceiptFormField, T> {
  const fields = Object.keys(RECEIPT_FIELD_IDS) as ReceiptFormField[];
  return Object.fromEntries(fields.map((field) => [field, valueOf(field)])) as Record<
    ReceiptFormField,
    T
  >;
}

function requireTextField(options: {
  readonly root: ParentNode;
  readonly id: string;
}): HTMLInputElement | HTMLTextAreaElement {
  const element = requireElement({
    root: options.root,
    selector: `#${options.id}`,
    type: HTMLElement,
  });
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
    throw new Error(
      `[UI_MARKUP_MISMATCH] receipt screen expects #${options.id} to be an input or a textarea, found ${element.tagName}`,
    );
  }
  return element;
}
