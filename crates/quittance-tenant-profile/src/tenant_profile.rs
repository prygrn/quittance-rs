use quittance_core::{Address, AddressInput, Money, Party};

use crate::{TenantProfileError, TenantProfileId};

/// Champs d'une fiche avant validation, montants en centimes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TenantProfileFields {
    pub template_id: String,
    pub tenant_name: String,
    pub tenant_address: AddressInput,
    pub tenant_email: String,
    pub property_address: AddressInput,
    pub rent_cents: u64,
    pub charges_cents: u64,
}

/// Fiche validée : template connu, locataire valide, adresse du logement valide,
/// total `rent + charges` sans débordement, id non vide.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TenantProfile {
    id: TenantProfileId,
    template_id: String,
    tenant: Party,
    property_address: Address,
    rent: Money,
    charges: Money,
}

impl TenantProfile {
    /// `known_template_ids` liste les templates de quittance disponibles : la fiche doit
    /// désigner l'un d'eux.
    pub fn new(
        fields: TenantProfileFields,
        known_template_ids: &[&str],
    ) -> Result<Self, TenantProfileError> {
        if !known_template_ids.contains(&fields.template_id.as_str()) {
            return Err(TenantProfileError::UnknownTemplate(fields.template_id));
        }
        let tenant = Party::new(
            &fields.tenant_name,
            &fields.tenant_address,
            &fields.tenant_email,
        )?;
        let property_address = Address::new(&fields.property_address)
            .map_err(|_| -> TenantProfileError { todo!("report the invalid property address") })?;
        if fields
            .rent_cents
            .checked_add(fields.charges_cents)
            .is_none()
        {
            return Err(TenantProfileError::TotalOverflow {
                rent_cents: fields.rent_cents,
                charges_cents: fields.charges_cents,
            });
        }
        Ok(Self {
            id: TenantProfileId::from_tenant_name(tenant.name())?,
            template_id: fields.template_id,
            tenant,
            property_address,
            rent: Money::from_cents(fields.rent_cents),
            charges: Money::from_cents(fields.charges_cents),
        })
    }

    pub fn id(&self) -> &TenantProfileId {
        &self.id
    }

    pub fn template_id(&self) -> &str {
        &self.template_id
    }

    pub fn tenant(&self) -> &Party {
        &self.tenant
    }

    pub fn property_address(&self) -> &Address {
        &self.property_address
    }

    pub fn rent(&self) -> Money {
        self.rent
    }

    pub fn charges(&self) -> Money {
        self.charges
    }
}

#[cfg(test)]
mod tests {
    use quittance_core::{AddressError, PartyError};

    use super::*;
    use crate::test_fixtures::{
        KNOWN_TEMPLATE_IDS, property_address, sample_fields, tenant_address,
    };

    #[test]
    fn given_valid_fields_when_creating_profile_then_it_exposes_trimmed_values() {
        let fields = TenantProfileFields {
            tenant_name: "  Jeanne Martin ".to_owned(),
            property_address: AddressInput {
                street: " 12 rue des Lilas ".to_owned(),
                ..property_address()
            },
            ..sample_fields()
        };

        let profile = TenantProfile::new(fields, KNOWN_TEMPLATE_IDS).unwrap();

        assert_eq!(profile.id().as_str(), "jeanne-martin");
        assert_eq!(profile.template_id(), "standard");
        assert_eq!(profile.tenant().name(), "Jeanne Martin");
        assert_eq!(
            profile.tenant().address(),
            &Address::new(&tenant_address()).unwrap()
        );
        assert_eq!(profile.tenant().email(), "jeanne.martin@example.fr");
        assert_eq!(
            profile.property_address(),
            &Address::new(&property_address()).unwrap()
        );
        assert_eq!(profile.rent(), Money::from_cents(65_000));
        assert_eq!(profile.charges(), Money::from_cents(5_050));
    }

    #[test]
    fn given_template_outside_the_known_ones_when_creating_profile_then_it_is_rejected() {
        let fields = TenantProfileFields {
            template_id: "fancy".to_owned(),
            ..sample_fields()
        };

        let result = TenantProfile::new(fields, KNOWN_TEMPLATE_IDS);

        assert_eq!(
            result,
            Err(TenantProfileError::UnknownTemplate("fancy".to_owned()))
        );
    }

    #[test]
    fn given_invalid_tenant_when_creating_profile_then_party_error_is_reported() {
        let fields = TenantProfileFields {
            tenant_email: "jeanne.martin".to_owned(),
            ..sample_fields()
        };

        let result = TenantProfile::new(fields, KNOWN_TEMPLATE_IDS);

        assert!(
            matches!(
                result,
                Err(TenantProfileError::InvalidTenant(PartyError::InvalidEmail(
                    _
                )))
            ),
            "got {result:?}"
        );
    }

    #[test]
    fn given_invalid_tenant_address_when_creating_profile_then_party_error_is_reported() {
        let fields = TenantProfileFields {
            tenant_address: AddressInput {
                postal_code: "750110".to_owned(),
                ..tenant_address()
            },
            ..sample_fields()
        };

        let result = TenantProfile::new(fields, KNOWN_TEMPLATE_IDS);

        assert_eq!(
            result,
            Err(TenantProfileError::InvalidTenant(
                PartyError::InvalidAddress(AddressError::InvalidPostalCode("750110".to_owned()))
            ))
        );
    }

    #[test]
    fn given_invalid_property_address_when_creating_profile_then_it_is_rejected() {
        let invalid_addresses = [
            (
                AddressInput {
                    street: "   ".to_owned(),
                    ..property_address()
                },
                AddressError::MissingStreet,
            ),
            (
                AddressInput {
                    postal_code: "75 011".to_owned(),
                    ..property_address()
                },
                AddressError::InvalidPostalCode("75 011".to_owned()),
            ),
            (
                AddressInput {
                    city: String::new(),
                    ..property_address()
                },
                AddressError::MissingCity,
            ),
        ];

        for (invalid_address, expected_error) in invalid_addresses {
            let fields = TenantProfileFields {
                property_address: invalid_address,
                ..sample_fields()
            };

            let result = TenantProfile::new(fields, KNOWN_TEMPLATE_IDS);

            assert_eq!(
                result,
                Err(TenantProfileError::InvalidPropertyAddress(expected_error))
            );
        }
    }

    #[test]
    fn given_rent_and_charges_whose_total_overflows_when_creating_profile_then_it_is_rejected() {
        let fields = TenantProfileFields {
            rent_cents: u64::MAX,
            charges_cents: 1,
            ..sample_fields()
        };

        let result = TenantProfile::new(fields, KNOWN_TEMPLATE_IDS);

        assert_eq!(
            result,
            Err(TenantProfileError::TotalOverflow {
                rent_cents: u64::MAX,
                charges_cents: 1
            })
        );
    }

    #[test]
    fn given_tenant_name_yielding_no_id_when_creating_profile_then_it_is_rejected() {
        let fields = TenantProfileFields {
            tenant_name: "!!!".to_owned(),
            ..sample_fields()
        };

        let result = TenantProfile::new(fields, KNOWN_TEMPLATE_IDS);

        assert!(
            matches!(result, Err(TenantProfileError::EmptyId { .. })),
            "got {result:?}"
        );
    }
}
