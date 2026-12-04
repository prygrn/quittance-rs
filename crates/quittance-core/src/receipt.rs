use time::Date;

use crate::{Address, AddressInput, Money, Party, ReceiptError, RentPeriod};

/// Saisie du formulaire, déjà typée par l'UI (centimes, dates).
/// Le core en vérifie la cohérence avant de produire un [`Receipt`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReceiptInput {
    pub tenant_name: String,
    pub tenant_address: AddressInput,
    pub tenant_email: String,
    pub property_address: AddressInput,
    pub period_start: Date,
    pub period_end: Date,
    pub rent_cents: u64,
    pub charges_cents: u64,
    pub payment_date: Date,
}

/// Quittance validée. Le total `rent + charges` est garanti sans débordement.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Receipt {
    landlord: Party,
    tenant: Party,
    property_address: Address,
    period: RentPeriod,
    rent: Money,
    charges: Money,
    payment_date: Date,
}

impl Receipt {
    pub fn landlord(&self) -> &Party {
        &self.landlord
    }

    pub fn tenant(&self) -> &Party {
        &self.tenant
    }

    pub fn property_address(&self) -> &Address {
        &self.property_address
    }

    pub fn period(&self) -> RentPeriod {
        self.period
    }

    pub fn rent(&self) -> Money {
        self.rent
    }

    pub fn charges(&self) -> Money {
        self.charges
    }

    pub fn payment_date(&self) -> Date {
        self.payment_date
    }

    pub fn total(&self) -> Money {
        Money::from_cents(self.rent.cents() + self.charges.cents())
    }
}

/// Le bailleur provient de la configuration, déjà validé via [`Party::new`].
pub fn validate_receipt(landlord: Party, input: ReceiptInput) -> Result<Receipt, ReceiptError> {
    let tenant = Party::new(
        &input.tenant_name,
        &input.tenant_address,
        &input.tenant_email,
    )?;
    let property_address = Address::new(&input.property_address)
        .map_err(|_| -> ReceiptError { todo!("report the invalid property address") })?;
    let period = RentPeriod::new(input.period_start, input.period_end)?;
    if input.rent_cents.checked_add(input.charges_cents).is_none() {
        return Err(ReceiptError::TotalOverflow {
            rent_cents: input.rent_cents,
            charges_cents: input.charges_cents,
        });
    }
    Ok(Receipt {
        landlord,
        tenant,
        property_address,
        period,
        rent: Money::from_cents(input.rent_cents),
        charges: Money::from_cents(input.charges_cents),
        payment_date: input.payment_date,
    })
}

#[cfg(test)]
mod tests {
    use time::macros::date;

    use super::*;
    use crate::{AddressError, PartyError};

    fn address(street: &str, postal_code: &str, city: &str) -> AddressInput {
        AddressInput {
            street: street.to_owned(),
            postal_code: postal_code.to_owned(),
            city: city.to_owned(),
        }
    }

    fn tenant_address() -> AddressInput {
        address("8 rue Victor Hugo", "75011", "Paris")
    }

    fn property_address() -> AddressInput {
        address("12 rue des Lilas", "75011", "Paris")
    }

    fn sample_landlord() -> Party {
        Party::new(
            "Paul Durand",
            &address("3 avenue Foch", "69006", "Lyon"),
            "paul.durand@example.fr",
        )
        .unwrap()
    }

    fn sample_input() -> ReceiptInput {
        ReceiptInput {
            tenant_name: "Jeanne Martin".to_owned(),
            tenant_address: tenant_address(),
            tenant_email: "jeanne.martin@example.fr".to_owned(),
            property_address: property_address(),
            period_start: date!(2026 - 10 - 01),
            period_end: date!(2026 - 10 - 31),
            rent_cents: 65_000,
            charges_cents: 5_050,
            payment_date: date!(2026 - 10 - 05),
        }
    }

    #[test]
    fn given_valid_input_when_validating_then_receipt_carries_every_field() {
        let landlord = sample_landlord();

        let receipt = validate_receipt(landlord.clone(), sample_input()).unwrap();

        assert_eq!(receipt.landlord(), &landlord);
        assert_eq!(receipt.tenant().name(), "Jeanne Martin");
        assert_eq!(
            receipt.tenant().address(),
            &Address::new(&tenant_address()).unwrap()
        );
        assert_eq!(receipt.tenant().email(), "jeanne.martin@example.fr");
        assert_eq!(
            receipt.property_address(),
            &Address::new(&property_address()).unwrap()
        );
        assert_eq!(receipt.period().start(), date!(2026 - 10 - 01));
        assert_eq!(receipt.period().end(), date!(2026 - 10 - 31));
        assert_eq!(receipt.rent(), Money::from_cents(65_000));
        assert_eq!(receipt.charges(), Money::from_cents(5_050));
        assert_eq!(receipt.payment_date(), date!(2026 - 10 - 05));
    }

    #[test]
    fn given_rent_and_charges_when_validating_then_total_is_their_sum() {
        let receipt = validate_receipt(sample_landlord(), sample_input()).unwrap();

        assert_eq!(receipt.total(), Money::from_cents(70_050));
    }

    #[test]
    fn given_text_fields_surrounded_by_spaces_when_validating_then_they_are_trimmed() {
        let input = ReceiptInput {
            tenant_name: "  Jeanne Martin ".to_owned(),
            tenant_email: " jeanne.martin@example.fr\n".to_owned(),
            property_address: address("\t12 rue des Lilas  ", " 75011", "Paris\n"),
            ..sample_input()
        };

        let receipt = validate_receipt(sample_landlord(), input).unwrap();

        assert_eq!(receipt.tenant().name(), "Jeanne Martin");
        assert_eq!(receipt.tenant().email(), "jeanne.martin@example.fr");
        assert_eq!(
            receipt.property_address(),
            &Address::new(&property_address()).unwrap()
        );
    }

    #[test]
    fn given_zero_amounts_when_validating_then_receipt_has_zero_total() {
        let input = ReceiptInput {
            rent_cents: 0,
            charges_cents: 0,
            ..sample_input()
        };

        let receipt = validate_receipt(sample_landlord(), input).unwrap();

        assert_eq!(receipt.total(), Money::from_cents(0));
    }

    #[test]
    fn given_largest_representable_total_when_validating_then_receipt_is_accepted() {
        let input = ReceiptInput {
            rent_cents: u64::MAX - 1,
            charges_cents: 1,
            ..sample_input()
        };

        let receipt = validate_receipt(sample_landlord(), input).unwrap();

        assert_eq!(receipt.total(), Money::from_cents(u64::MAX));
    }

    #[test]
    fn given_total_beyond_largest_amount_when_validating_then_total_overflows() {
        let input = ReceiptInput {
            rent_cents: u64::MAX,
            charges_cents: 1,
            ..sample_input()
        };

        let result = validate_receipt(sample_landlord(), input);

        assert!(matches!(result, Err(ReceiptError::TotalOverflow { .. })));
    }

    #[test]
    fn given_one_day_period_when_validating_then_receipt_is_accepted() {
        let input = ReceiptInput {
            period_start: date!(2026 - 10 - 15),
            period_end: date!(2026 - 10 - 15),
            ..sample_input()
        };

        let result = validate_receipt(sample_landlord(), input);

        assert!(result.is_ok());
    }

    #[test]
    fn given_period_ending_before_it_starts_when_validating_then_period_is_inverted() {
        let input = ReceiptInput {
            period_start: date!(2026 - 10 - 31),
            period_end: date!(2026 - 10 - 01),
            ..sample_input()
        };

        let result = validate_receipt(sample_landlord(), input);

        assert!(matches!(result, Err(ReceiptError::InvertedPeriod { .. })));
    }

    #[test]
    fn given_invalid_property_address_when_validating_then_property_address_is_invalid() {
        let invalid_addresses = [
            (address("  ", "75011", "Paris"), AddressError::MissingStreet),
            (
                address("12 rue des Lilas", "750", "Paris"),
                AddressError::InvalidPostalCode("750".to_owned()),
            ),
            (
                address("12 rue des Lilas", "75011", ""),
                AddressError::MissingCity,
            ),
        ];

        for (invalid_address, expected_error) in invalid_addresses {
            let input = ReceiptInput {
                property_address: invalid_address,
                ..sample_input()
            };

            let result = validate_receipt(sample_landlord(), input);

            assert_eq!(
                result,
                Err(ReceiptError::InvalidPropertyAddress(expected_error))
            );
        }
    }

    #[test]
    fn given_blank_tenant_name_when_validating_then_tenant_name_is_missing() {
        let input = ReceiptInput {
            tenant_name: String::new(),
            ..sample_input()
        };

        let result = validate_receipt(sample_landlord(), input);

        assert_eq!(
            result,
            Err(ReceiptError::InvalidTenant(PartyError::MissingName))
        );
    }

    #[test]
    fn given_invalid_tenant_address_when_validating_then_tenant_address_is_invalid() {
        let input = ReceiptInput {
            tenant_address: address("8 rue Victor Hugo", "75011", " "),
            ..sample_input()
        };

        let result = validate_receipt(sample_landlord(), input);

        assert_eq!(
            result,
            Err(ReceiptError::InvalidTenant(PartyError::InvalidAddress(
                AddressError::MissingCity
            )))
        );
    }

    #[test]
    fn given_no_tenant_email_when_validating_then_tenant_email_is_missing() {
        let input = ReceiptInput {
            tenant_email: String::new(),
            ..sample_input()
        };

        let result = validate_receipt(sample_landlord(), input);

        assert_eq!(
            result,
            Err(ReceiptError::InvalidTenant(PartyError::MissingEmail))
        );
    }

    #[test]
    fn given_malformed_tenant_email_when_validating_then_tenant_email_is_invalid() {
        let input = ReceiptInput {
            tenant_email: "jeanne.martin".to_owned(),
            ..sample_input()
        };

        let result = validate_receipt(sample_landlord(), input);

        assert!(matches!(
            result,
            Err(ReceiptError::InvalidTenant(PartyError::InvalidEmail(_)))
        ));
    }
}
