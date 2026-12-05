// Classe explicite plutôt que `\d`, pour n'accepter que les chiffres ASCII comme le backend.
const FRENCH_POSTAL_CODE = /^[0-9]{5}$/;

/** Vrai pour un code postal français : exactement 5 chiffres ASCII, comme l'exige le backend. */
export function isFrenchPostalCode(postalCode: string): boolean {
  return FRENCH_POSTAL_CODE.test(postalCode);
}
