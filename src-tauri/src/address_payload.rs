use quittance_core::{Address, AddressInput};
use serde::{Deserialize, Serialize};

/// Adresse postale telle que l'UI l'envoie et la reçoit (`Address` de `src/api.ts`) :
/// champs en camelCase, validés ensuite par `quittance-core`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AddressPayload {
    pub street: String,
    pub postal_code: String,
    pub city: String,
}

impl AddressPayload {
    /// Saisie brute de l'adresse, que `quittance-core` valide ensuite.
    pub fn into_address_input(self) -> AddressInput {
        AddressInput {
            street: self.street,
            postal_code: self.postal_code,
            city: self.city,
        }
    }
}

impl From<&Address> for AddressPayload {
    fn from(address: &Address) -> Self {
        Self {
            street: address.street().to_owned(),
            postal_code: address.postal_code().to_owned(),
            city: address.city().to_owned(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::{from_ipc_json, sample_property_address_payload, to_ipc_json};

    const SAMPLE_JSON: &str = r#"{
        "street": "12 rue des Lilas",
        "postalCode": "75012",
        "city": "Paris"
    }"#;

    #[test]
    fn given_ui_json_when_deserializing_then_every_camel_case_field_is_read() {
        let payload: AddressPayload = from_ipc_json(SAMPLE_JSON).unwrap();

        assert_eq!(payload, sample_property_address_payload());
    }

    #[test]
    fn given_snake_case_missing_or_unknown_field_when_deserializing_then_payload_is_rejected() {
        let invalid_jsons = [
            SAMPLE_JSON.replace("postalCode", "postal_code"),
            SAMPLE_JSON.replace("\"city\": \"Paris\"", "\"town\": \"Paris\""),
            SAMPLE_JSON.replace("\"city\"", "\"country\": \"France\", \"city\""),
            "\"12 rue des Lilas, 75012 Paris\"".to_owned(),
        ];

        for json in invalid_jsons {
            let result = from_ipc_json::<AddressPayload>(&json);

            assert!(result.is_err(), "{json}");
        }
    }

    #[test]
    fn given_payload_when_converting_then_address_input_carries_every_field() {
        let input = sample_property_address_payload().into_address_input();

        assert_eq!(
            input,
            AddressInput {
                street: "12 rue des Lilas".to_owned(),
                postal_code: "75012".to_owned(),
                city: "Paris".to_owned(),
            }
        );
    }

    #[test]
    fn given_validated_address_when_converting_then_ui_receives_its_camel_case_fields() {
        let address =
            Address::new(&sample_property_address_payload().into_address_input()).unwrap();

        let json = to_ipc_json(AddressPayload::from(&address));

        let received: AddressPayload = from_ipc_json(&json).unwrap();
        assert_eq!(received, sample_property_address_payload());
        assert!(json.contains("\"postalCode\""), "{json}");
    }
}
