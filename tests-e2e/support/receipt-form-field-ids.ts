import type { ReceiptFormEntries } from "./fill-receipt-form";

/** Identifiants des champs du formulaire dans index.html, dans l'ordre du formulaire. */
export const RECEIPT_FORM_FIELD_IDS: Readonly<Record<keyof ReceiptFormEntries, string>> = {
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
