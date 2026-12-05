//! Format TOML d'un fichier de fiche, montants en euros à la française.

use quittance_core::{Address, AddressInput};
use serde::{Deserialize, Serialize};

use crate::french_amount::{formatted_amount, parsed_amount};
use crate::{
    TenantProfile, TenantProfileError, TenantProfileFields, TenantProfileId,
    TenantProfileStorageError,
};

/// Clés du fichier. Les adresses, des tables TOML, sont écrites après les autres clés.
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct TenantProfileFile {
    template_id: String,
    tenant_name: String,
    tenant_address: AddressTable,
    tenant_email: String,
    property_address: AddressTable,
    rent: String,
    charges: String,
}

/// Table `[tenant_address]` ou `[property_address]` du fichier.
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct AddressTable {
    street: String,
    postal_code: String,
    city: String,
}

impl From<&Address> for AddressTable {
    fn from(address: &Address) -> Self {
        Self {
            street: address.street().to_owned(),
            postal_code: address.postal_code().to_owned(),
            city: address.city().to_owned(),
        }
    }
}

impl From<AddressTable> for AddressInput {
    fn from(table: AddressTable) -> Self {
        Self {
            street: table.street,
            postal_code: table.postal_code,
            city: table.city,
        }
    }
}

/// Contenu du fichier de la fiche.
pub(crate) fn profile_toml(profile: &TenantProfile) -> Result<String, toml::ser::Error> {
    toml::to_string(&TenantProfileFile {
        template_id: profile.template_id().to_owned(),
        tenant_name: profile.tenant().name().to_owned(),
        tenant_address: AddressTable::from(profile.tenant().address()),
        tenant_email: profile.tenant().email().to_owned(),
        property_address: AddressTable::from(profile.property_address()),
        rent: formatted_amount(profile.rent().cents()),
        charges: formatted_amount(profile.charges().cents()),
    })
}

/// Fiche lue depuis le contenu de son fichier, validée comme à l'enregistrement. Le nom du
/// locataire doit donner l'id du fichier, sous lequel la fiche serait de nouveau enregistrée.
pub(crate) fn profile_from_toml(
    id: &TenantProfileId,
    contents: &str,
    known_template_ids: &[&str],
) -> Result<TenantProfile, TenantProfileStorageError> {
    let file: TenantProfileFile =
        toml::from_str(contents).map_err(|source| TenantProfileStorageError::Malformed {
            id: id.to_string(),
            source,
        })?;
    let invalid = |source| TenantProfileStorageError::Invalid {
        id: id.to_string(),
        source,
    };
    let fields = TenantProfileFields {
        rent_cents: parsed_amount("rent", &file.rent).map_err(invalid)?,
        charges_cents: parsed_amount("charges", &file.charges).map_err(invalid)?,
        template_id: file.template_id,
        tenant_name: file.tenant_name,
        tenant_address: AddressInput::from(file.tenant_address),
        tenant_email: file.tenant_email,
        property_address: AddressInput::from(file.property_address),
    };
    let profile = TenantProfile::new(fields, known_template_ids).map_err(invalid)?;
    if profile.id() != id {
        return Err(invalid(TenantProfileError::MismatchedId {
            file_id: id.to_string(),
            derived_id: profile.id().to_string(),
            tenant_name: profile.tenant().name().to_owned(),
        }));
    }
    Ok(profile)
}

#[cfg(test)]
mod tests {
    use quittance_core::{AddressError, PartyError};

    use super::*;
    use crate::TenantProfileError;
    use crate::test_fixtures::{KNOWN_TEMPLATE_IDS, SAMPLE_TOML, sample_profile};

    fn jeanne() -> TenantProfileId {
        TenantProfileId::parse("jeanne-martin").unwrap()
    }

    fn loaded(contents: &str) -> Result<TenantProfile, TenantProfileStorageError> {
        profile_from_toml(&jeanne(), contents, KNOWN_TEMPLATE_IDS)
    }

    #[test]
    fn given_profile_when_writing_file_then_each_field_is_a_key_with_french_amounts() {
        let contents = profile_toml(&sample_profile()).unwrap();

        assert_eq!(contents, SAMPLE_TOML);
    }

    #[test]
    fn given_written_file_when_reading_it_back_then_same_profile_is_returned() {
        let contents = profile_toml(&sample_profile()).unwrap();

        assert_eq!(loaded(&contents).unwrap(), sample_profile());
    }

    #[test]
    fn given_short_french_amounts_when_reading_file_then_cents_are_read() {
        let contents = SAMPLE_TOML
            .replace("\"650,00\"", "\"650\"")
            .replace("\"50,50\"", "\"50,5\"");

        let profile = loaded(&contents).unwrap();

        assert_eq!(profile.rent().cents(), 65_000);
        assert_eq!(profile.charges().cents(), 5_050);
    }

    #[test]
    fn given_file_that_is_not_a_profile_when_reading_then_it_is_malformed() {
        let malformed_contents = [
            ("invalid TOML", "tenant_name = \"Jeanne".to_owned()),
            (
                "unknown key",
                format!("deposit = \"1300,00\"\n{SAMPLE_TOML}"),
            ),
            (
                "unknown address key",
                SAMPLE_TOML.replacen(
                    "city = \"Paris\"\n",
                    "city = \"Paris\"\ncountry = \"France\"\n",
                    1,
                ),
            ),
            (
                "missing key",
                SAMPLE_TOML.replace("charges = \"50,50\"\n", ""),
            ),
            (
                "missing address key",
                SAMPLE_TOML.replacen("postal_code = \"75011\"\n", "", 1),
            ),
            (
                "number instead of text",
                SAMPLE_TOML.replace("\"650,00\"", "650"),
            ),
        ];

        for (case, contents) in malformed_contents {
            let result = loaded(&contents);

            assert!(
                matches!(&result, Err(TenantProfileStorageError::Malformed { id, .. }) if id == "jeanne-martin"),
                "{case}: got {result:?}"
            );
        }
    }

    #[test]
    fn given_file_with_addresses_written_on_one_line_when_reading_then_it_is_malformed() {
        let previous_format = r#"template_id = "standard"
tenant_name = "Jeanne Martin"
tenant_address = "8 rue Victor Hugo, 75011 Paris"
tenant_email = "jeanne.martin@example.fr"
property_address = "12 rue des Lilas, 75012 Paris"
rent = "650,00"
charges = "50,50"
"#;

        let result = loaded(previous_format);

        assert!(
            matches!(&result, Err(TenantProfileStorageError::Malformed { id, .. }) if id == "jeanne-martin"),
            "got {result:?}"
        );
    }

    #[test]
    fn given_invalid_tenant_postal_code_in_file_when_reading_then_value_is_invalid() {
        let contents = SAMPLE_TOML.replace("\"75011\"", "\"7501\"");

        let result = loaded(&contents);

        assert!(
            matches!(
                &result,
                Err(TenantProfileStorageError::Invalid {
                    source: TenantProfileError::InvalidTenant(PartyError::InvalidAddress(
                        AddressError::InvalidPostalCode(postal_code)
                    )),
                    ..
                }) if postal_code == "7501"
            ),
            "got {result:?}"
        );
    }

    #[test]
    fn given_blank_property_street_in_file_when_reading_then_value_is_invalid() {
        let contents = SAMPLE_TOML.replace("\"12 rue des Lilas\"", "\"  \"");

        let result = loaded(&contents);

        assert!(
            matches!(
                result,
                Err(TenantProfileStorageError::Invalid {
                    source: TenantProfileError::InvalidPropertyAddress(AddressError::MissingStreet),
                    ..
                })
            ),
            "got {result:?}"
        );
    }

    #[test]
    fn given_invalid_amount_in_file_when_reading_then_value_is_invalid() {
        let contents = SAMPLE_TOML.replace("\"650,00\"", "\"650.00\"");

        let result = loaded(&contents);

        assert!(
            matches!(
                &result,
                Err(TenantProfileStorageError::Invalid {
                    source: TenantProfileError::InvalidAmount { field: "rent", value },
                    ..
                }) if value == "650.00"
            ),
            "got {result:?}"
        );
    }

    #[test]
    fn given_invalid_tenant_in_file_when_reading_then_value_is_invalid() {
        let contents = SAMPLE_TOML.replace("jeanne.martin@example.fr", "jeanne.martin");

        let result = loaded(&contents);

        assert!(
            matches!(
                result,
                Err(TenantProfileStorageError::Invalid {
                    source: TenantProfileError::InvalidTenant(PartyError::InvalidEmail(_)),
                    ..
                })
            ),
            "got {result:?}"
        );
    }

    #[test]
    fn given_file_named_after_another_id_than_its_tenant_name_when_reading_then_value_is_invalid() {
        let file_id = TenantProfileId::parse("jeanne").unwrap();

        let result = profile_from_toml(&file_id, SAMPLE_TOML, KNOWN_TEMPLATE_IDS);

        assert!(
            matches!(
                &result,
                Err(TenantProfileStorageError::Invalid {
                    id,
                    source: TenantProfileError::MismatchedId { file_id, derived_id, .. },
                }) if id == "jeanne" && file_id == "jeanne" && derived_id == "jeanne-martin"
            ),
            "got {result:?}"
        );
    }

    #[test]
    fn given_unknown_template_in_file_when_reading_then_value_is_invalid() {
        let contents = SAMPLE_TOML.replace("\"standard\"", "\"fancy\"");

        let result = loaded(&contents);

        assert!(
            matches!(
                &result,
                Err(TenantProfileStorageError::Invalid {
                    id,
                    source: TenantProfileError::UnknownTemplate(_),
                }) if id == "jeanne-martin"
            ),
            "got {result:?}"
        );
    }
}
