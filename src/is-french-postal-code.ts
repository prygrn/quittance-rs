/** Vrai pour un code postal français : exactement 5 chiffres ASCII, comme l'exige le backend. */
export function isFrenchPostalCode(postalCode: string): boolean {
  throw new Error(`[UI_NOT_IMPLEMENTED] postal code ${postalCode} cannot be checked yet`);
}
