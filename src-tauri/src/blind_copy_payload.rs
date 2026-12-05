use quittance_mailer::BlindCopy;
use serde::Deserialize;

/// Copie cachée demandée par l'UI à l'envoi (`BlindCopy` de `src/api.ts`) : `"landlord"`
/// ou `"none"`. Toute autre valeur fait rejeter les arguments de la commande par Tauri.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BlindCopyPayload {
    Landlord,
    #[serde(rename = "none")]
    Omitted,
}

impl From<BlindCopyPayload> for BlindCopy {
    fn from(payload: BlindCopyPayload) -> Self {
        match payload {
            BlindCopyPayload::Landlord => BlindCopy::Landlord,
            BlindCopyPayload::Omitted => BlindCopy::Omitted,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::from_ipc_json;

    #[test]
    fn given_each_ui_value_when_deserializing_then_matching_choice_is_read() {
        let ui_values = [
            ("\"landlord\"", BlindCopyPayload::Landlord),
            ("\"none\"", BlindCopyPayload::Omitted),
        ];

        for (json, expected) in ui_values {
            let payload: BlindCopyPayload = from_ipc_json(json).unwrap();

            assert_eq!(payload, expected, "{json}");
        }
    }

    #[test]
    fn given_unexpected_value_when_deserializing_then_payload_is_rejected() {
        for json in ["\"Landlord\"", "\"tenant\"", "\"\"", "true", "null"] {
            let result = from_ipc_json::<BlindCopyPayload>(json);

            assert!(result.is_err(), "{json} should be rejected");
        }
    }

    #[test]
    fn given_each_payload_when_converting_then_mailer_receives_the_same_choice() {
        let choices = [
            (BlindCopyPayload::Landlord, BlindCopy::Landlord),
            (BlindCopyPayload::Omitted, BlindCopy::Omitted),
        ];

        for (payload, expected) in choices {
            assert_eq!(BlindCopy::from(payload), expected, "{payload:?}");
        }
    }
}
