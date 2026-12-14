import type { ReceiptInput } from "./gateway/api";
import type { ReceiptFormValues } from "./domain/receipt-form";

// Données partagées par les tests : une saisie valide, brute puis typée.

export function sampleReceiptFormValues(): ReceiptFormValues {
  return {
    tenantName: "Jeanne Martin",
    tenantStreet: "8 rue Victor Hugo",
    tenantPostalCode: "75011",
    tenantCity: "Paris",
    tenantEmail: "jeanne.martin@example.fr",
    propertyStreet: "12 rue des Lilas",
    propertyPostalCode: "75012",
    propertyCity: "Paris",
    periodStart: "2026-10-01",
    periodEnd: "2026-10-31",
    rentAmount: "650",
    chargesAmount: "50,50",
    paymentDate: "2026-10-05",
  };
}

export function sampleReceiptInput(): ReceiptInput {
  return {
    tenantName: "Jeanne Martin",
    tenantAddress: { street: "8 rue Victor Hugo", postalCode: "75011", city: "Paris" },
    tenantEmail: "jeanne.martin@example.fr",
    propertyAddress: { street: "12 rue des Lilas", postalCode: "75012", city: "Paris" },
    periodStart: "2026-10-01",
    periodEnd: "2026-10-31",
    rentCents: 65_000,
    chargesCents: 5_050,
    paymentDate: "2026-10-05",
  };
}
