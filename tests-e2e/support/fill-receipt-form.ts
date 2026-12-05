import { RECEIPT_FORM_FIELD_IDS } from "./receipt-form-field-ids";

/** Saisie du formulaire telle qu'un utilisateur la tape : dates en jj/mm/aaaa, montants en euros. */
export interface ReceiptFormEntries {
  readonly tenantName: string;
  readonly tenantStreet: string;
  readonly tenantPostalCode: string;
  readonly tenantCity: string;
  readonly tenantEmail: string;
  readonly propertyStreet: string;
  readonly propertyPostalCode: string;
  readonly propertyCity: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly rentAmount: string;
  readonly chargesAmount: string;
  readonly paymentDate: string;
}

// Les bornes de la période ne s'affichent qu'en sélection manuelle, ouverte par ce bouton.
const MANUAL_PERIOD = {
  FIELDS: ["periodStart", "periodEnd"] as const satisfies readonly (keyof ReceiptFormEntries)[],
  MODE_BUTTON_ID: "period-mode-button",
} as const;

async function typeEntry(entry: {
  readonly field: keyof ReceiptFormEntries;
  readonly value: string;
}): Promise<void> {
  const input = $(`#${RECEIPT_FORM_FIELD_IDS[entry.field]}`);
  const isManualPeriodField = MANUAL_PERIOD.FIELDS.some((field) => field === entry.field);
  if (isManualPeriodField && !(await input.isDisplayed())) {
    await $(`#${MANUAL_PERIOD.MODE_BUTTON_ID}`).click();
  }
  await input.setValue(entry.value);
}

/**
 * Tape chaque valeur fournie dans son champ, dans l'ordre du formulaire, sans toucher aux autres.
 * Une borne de la période fait d'abord passer en sélection manuelle, comme le ferait l'utilisateur.
 */
export async function fillReceiptForm(entries: Partial<ReceiptFormEntries>): Promise<void> {
  const fields = Object.keys(RECEIPT_FORM_FIELD_IDS) as (keyof ReceiptFormEntries)[];
  await fields.reduce((previous: Promise<void>, field) => {
    const value = entries[field];
    return value === undefined ? previous : previous.then(() => typeEntry({ field, value }));
  }, Promise.resolve());
}
