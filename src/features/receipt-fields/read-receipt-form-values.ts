import type { ReceiptFormField, ReceiptFormValues } from "../../shared/domain/receipt-form";

/** Lit les valeurs brutes des champs, telles que saisies. */
export function readReceiptFormValues(
  fieldInputs: Readonly<Record<ReceiptFormField, HTMLInputElement | HTMLTextAreaElement>>,
): ReceiptFormValues {
  return {
    tenantName: fieldInputs.tenantName.value,
    tenantStreet: fieldInputs.tenantStreet.value,
    tenantPostalCode: fieldInputs.tenantPostalCode.value,
    tenantCity: fieldInputs.tenantCity.value,
    tenantEmail: fieldInputs.tenantEmail.value,
    propertyStreet: fieldInputs.propertyStreet.value,
    propertyPostalCode: fieldInputs.propertyPostalCode.value,
    propertyCity: fieldInputs.propertyCity.value,
    periodStart: fieldInputs.periodStart.value,
    periodEnd: fieldInputs.periodEnd.value,
    rentAmount: fieldInputs.rentAmount.value,
    chargesAmount: fieldInputs.chargesAmount.value,
    paymentDate: fieldInputs.paymentDate.value,
  };
}
