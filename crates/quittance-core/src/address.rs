use crate::AddressError;

/// Saisie brute d'une adresse postale, avant validation par [`Address::new`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AddressInput {
    pub street: String,
    pub postal_code: String,
    pub city: String,
}

/// Adresse postale en France, validée : numéro et rue, code postal à 5 chiffres, ville.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Address {
    street: String,
    postal_code: String,
    city: String,
}

impl Address {
    pub fn new(input: &AddressInput) -> Result<Self, AddressError> {
        let street = input.street.trim();
        let postal_code = input.postal_code.trim();
        let city = input.city.trim();
        if street.is_empty() {
            return Err(AddressError::MissingStreet);
        }
        if postal_code.is_empty() {
            return Err(AddressError::MissingPostalCode);
        }
        if !is_french_postal_code(postal_code) {
            return Err(AddressError::InvalidPostalCode(postal_code.to_owned()));
        }
        if city.is_empty() {
            return Err(AddressError::MissingCity);
        }
        Ok(Self {
            street: street.to_owned(),
            postal_code: postal_code.to_owned(),
            city: city.to_owned(),
        })
    }

    pub fn street(&self) -> &str {
        &self.street
    }

    pub fn postal_code(&self) -> &str {
        &self.postal_code
    }

    pub fn city(&self) -> &str {
        &self.city
    }
}

const POSTAL_CODE_LENGTH: usize = 5;

/// Code postal français : la Corse (`2A`, `2B`) n'a de lettres que dans son code
/// départemental, ses codes postaux restent numériques.
fn is_french_postal_code(postal_code: &str) -> bool {
    postal_code.len() == POSTAL_CODE_LENGTH
        && postal_code
            .bytes()
            .all(|character| character.is_ascii_digit())
}

#[cfg(test)]
mod tests {
    use super::*;

    const STREET: &str = "12 rue des Lilas";
    const POSTAL_CODE: &str = "75011";
    const CITY: &str = "Paris";

    fn sample_input() -> AddressInput {
        AddressInput {
            street: STREET.to_owned(),
            postal_code: POSTAL_CODE.to_owned(),
            city: CITY.to_owned(),
        }
    }

    #[test]
    fn given_valid_fields_when_creating_address_then_it_exposes_them() {
        let address = Address::new(&sample_input()).unwrap();

        assert_eq!(address.street(), STREET);
        assert_eq!(address.postal_code(), POSTAL_CODE);
        assert_eq!(address.city(), CITY);
    }

    #[test]
    fn given_fields_surrounded_by_spaces_when_creating_address_then_they_are_trimmed() {
        let input = AddressInput {
            street: "  12 rue des Lilas\t".to_owned(),
            postal_code: " 75011\n".to_owned(),
            city: "\tParis ".to_owned(),
        };

        let address = Address::new(&input).unwrap();

        assert_eq!(address.street(), STREET);
        assert_eq!(address.postal_code(), POSTAL_CODE);
        assert_eq!(address.city(), CITY);
    }

    #[test]
    fn given_blank_street_when_creating_address_then_street_is_missing() {
        let input = AddressInput {
            street: "   ".to_owned(),
            ..sample_input()
        };

        let result = Address::new(&input);

        assert_eq!(result, Err(AddressError::MissingStreet));
    }

    #[test]
    fn given_blank_postal_code_when_creating_address_then_postal_code_is_missing() {
        let input = AddressInput {
            postal_code: " ".to_owned(),
            ..sample_input()
        };

        let result = Address::new(&input);

        assert_eq!(result, Err(AddressError::MissingPostalCode));
    }

    #[test]
    fn given_blank_city_when_creating_address_then_city_is_missing() {
        let input = AddressInput {
            city: String::new(),
            ..sample_input()
        };

        let result = Address::new(&input);

        assert_eq!(result, Err(AddressError::MissingCity));
    }

    #[test]
    fn given_postal_codes_other_than_five_ascii_digits_when_creating_address_then_each_is_invalid()
    {
        let invalid_postal_codes = [
            "7501",
            "750111",
            "75 011",
            "75O11",
            "2A004",
            "-7501",
            "７５０１１",
            "٧٥٠١١",
        ];

        for postal_code in invalid_postal_codes {
            let input = AddressInput {
                postal_code: postal_code.to_owned(),
                ..sample_input()
            };

            let result = Address::new(&input);

            assert_eq!(
                result,
                Err(AddressError::InvalidPostalCode(postal_code.to_owned())),
                "{postal_code} should be rejected"
            );
        }
    }

    #[test]
    fn given_postal_codes_of_five_digits_when_creating_address_then_each_is_accepted() {
        for postal_code in ["01000", "20000", "97411", "75011"] {
            let input = AddressInput {
                postal_code: postal_code.to_owned(),
                ..sample_input()
            };

            let result = Address::new(&input);

            assert!(
                result.is_ok(),
                "{postal_code} should be accepted, got {result:?}"
            );
        }
    }
}
