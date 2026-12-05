use std::collections::HashMap;
use std::error::Error;
use std::fmt;
use std::io;
use std::path::{Path, PathBuf};

use quittance_core::{AddressError, AddressInput, Party, PartyError};
use quittance_mailer::{MailError, SmtpConfig};

/// Noms des variables de configuration propres à l'application ; celles du serveur SMTP
/// sont lues par `quittance-mailer`.
pub(crate) mod variable_names {
    pub const LANDLORD_NAME: &str = "LANDLORD_NAME";
    /// Numéro et rue du bailleur.
    pub const LANDLORD_ADDRESS: &str = "LANDLORD_ADDRESS";
    pub const LANDLORD_POSTAL_CODE: &str = "LANDLORD_POSTAL_CODE";
    pub const LANDLORD_EMAIL: &str = "LANDLORD_EMAIL";
    /// Ville du bailleur, qui est aussi le lieu de la mention « Fait à …, le … ».
    pub const LANDLORD_CITY: &str = "LANDLORD_CITY";
    pub const SIGNATURE_PATH: &str = "SIGNATURE_PATH";
    pub const CHROME_PATH: &str = "CHROME_PATH";
}

/// Configuration absente, illisible ou invalide.
#[derive(Debug)]
pub enum ConfigError {
    MissingVariable(&'static str),
    InvalidLandlord(PartyError),
    InvalidSmtp(MailError),
    /// Le dossier de l'exécutable, où chercher le fichier `.env`, est introuvable.
    UnknownExecutableLocation(io::Error),
    /// Fichier `.env` présent mais illisible ou mal formé.
    UnreadableEnvFile {
        path: PathBuf,
        problem: EnvFileProblem,
    },
}

/// Cause d'un fichier `.env` illisible. Elle ne reprend jamais le contenu du fichier, qui
/// peut contenir le mot de passe SMTP : le message part vers l'UI et les traces.
#[derive(Debug)]
pub enum EnvFileProblem {
    Io(io::Error),
    MalformedEntry { valid_entries_before: usize },
}

impl fmt::Display for EnvFileProblem {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Io(source) => write!(formatter, "{source}"),
            Self::MalformedEntry {
                valid_entries_before,
            } => write!(
                formatter,
                "the entry following {valid_entries_before} valid entries is malformed \
                 (content withheld to keep secrets out of reports)"
            ),
        }
    }
}

impl fmt::Display for ConfigError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::MissingVariable(name) => {
                write!(
                    formatter,
                    "environment variable `{name}` is missing or blank"
                )
            }
            Self::InvalidLandlord(source) => write!(
                formatter,
                "landlord configuration is invalid in `{}`: {source}",
                landlord_variable_name(source)
            ),
            Self::InvalidSmtp(source) => {
                write!(formatter, "SMTP configuration is invalid: {source}")
            }
            Self::UnknownExecutableLocation(source) => write!(
                formatter,
                "executable directory holding the .env file cannot be found: {source}"
            ),
            Self::UnreadableEnvFile { path, problem } => write!(
                formatter,
                "env file `{}` cannot be read: {problem}",
                path.display()
            ),
        }
    }
}

impl Error for ConfigError {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        match self {
            Self::MissingVariable(_) => None,
            Self::InvalidLandlord(source) => Some(source),
            Self::InvalidSmtp(source) => Some(source),
            Self::UnknownExecutableLocation(source) => Some(source),
            Self::UnreadableEnvFile { problem, .. } => match problem {
                EnvFileProblem::Io(source) => Some(source),
                EnvFileProblem::MalformedEntry { .. } => None,
            },
        }
    }
}

/// Variable de configuration qui porte la valeur du bailleur refusée.
fn landlord_variable_name(error: &PartyError) -> &'static str {
    match error {
        PartyError::MissingName => variable_names::LANDLORD_NAME,
        PartyError::InvalidAddress(AddressError::MissingStreet) => variable_names::LANDLORD_ADDRESS,
        PartyError::InvalidAddress(
            AddressError::MissingPostalCode | AddressError::InvalidPostalCode(_),
        ) => variable_names::LANDLORD_POSTAL_CODE,
        PartyError::InvalidAddress(AddressError::MissingCity) => variable_names::LANDLORD_CITY,
        PartyError::MissingEmail | PartyError::InvalidEmail(_) => variable_names::LANDLORD_EMAIL,
    }
}

/// Configuration nécessaire pour établir une quittance, donc pour l'aperçu : bailleur,
/// dont la ville est le lieu d'émission, et signature.
#[derive(Debug, Clone)]
pub struct ReceiptConfig {
    landlord: Party,
    signature_path: PathBuf,
}

impl ReceiptConfig {
    /// Lit la configuration depuis une table de variables, sans accéder elle-même à
    /// l'environnement du processus. Les valeurs sont trimées ; une valeur vide est absente.
    pub fn from_variables(variables: &HashMap<String, String>) -> Result<Self, ConfigError> {
        let landlord_address = AddressInput {
            street: required_value(variables, variable_names::LANDLORD_ADDRESS)?.to_owned(),
            postal_code: required_value(variables, variable_names::LANDLORD_POSTAL_CODE)?
                .to_owned(),
            city: required_value(variables, variable_names::LANDLORD_CITY)?.to_owned(),
        };
        let landlord = Party::new(
            required_value(variables, variable_names::LANDLORD_NAME)?,
            &landlord_address,
            required_value(variables, variable_names::LANDLORD_EMAIL)?,
        )
        .map_err(ConfigError::InvalidLandlord)?;
        Ok(Self {
            landlord,
            signature_path: PathBuf::from(required_value(
                variables,
                variable_names::SIGNATURE_PATH,
            )?),
        })
    }

    /// Bailleur, émetteur de la quittance et destinataire de sa copie cachée quand il la demande.
    pub fn landlord(&self) -> &Party {
        &self.landlord
    }

    /// Lieu de la mention « Fait à …, le … » : la ville du bailleur (`LANDLORD_CITY`).
    pub fn issue_place(&self) -> &str {
        self.landlord.address().city()
    }

    pub fn signature_path(&self) -> &Path {
        &self.signature_path
    }
}

/// Configuration exigée seulement à l'envoi : Chromium pour le PDF, serveur SMTP.
#[derive(Debug, Clone)]
pub struct DeliveryConfig {
    chrome_path: PathBuf,
    smtp: SmtpConfig,
}

impl DeliveryConfig {
    /// Mêmes règles de lecture que [`ReceiptConfig::from_variables`].
    pub fn from_variables(variables: &HashMap<String, String>) -> Result<Self, ConfigError> {
        Ok(Self {
            chrome_path: PathBuf::from(required_value(variables, variable_names::CHROME_PATH)?),
            smtp: SmtpConfig::from_variables(variables).map_err(ConfigError::InvalidSmtp)?,
        })
    }

    pub fn chrome_path(&self) -> &Path {
        &self.chrome_path
    }

    pub fn smtp(&self) -> &SmtpConfig {
        &self.smtp
    }
}

/// Valeur trimée ; une variable vide équivaut à une variable absente.
fn required_value<'map>(
    variables: &'map HashMap<String, String>,
    name: &'static str,
) -> Result<&'map str, ConfigError> {
    variables
        .get(name)
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .ok_or(ConfigError::MissingVariable(name))
}

#[cfg(test)]
mod tests {
    use quittance_core::{Address, AddressError};

    use super::*;
    use crate::test_support::{complete_variables, landlord_address_input, signature_fixture_path};

    const DELIVERY_VARIABLES: [&str; 6] = [
        variable_names::CHROME_PATH,
        "SMTP_HOST",
        "SMTP_PORT",
        "SMTP_USERNAME",
        "SMTP_PASSWORD",
        "SMTP_SECURITY",
    ];

    fn variables_with(name: &str, value: &str) -> HashMap<String, String> {
        let mut variables = complete_variables();
        variables.insert(name.to_owned(), value.to_owned());
        variables
    }

    fn variables_without(name: &str) -> HashMap<String, String> {
        let mut variables = complete_variables();
        variables.remove(name);
        variables
    }

    fn receipt_variables_only() -> HashMap<String, String> {
        let mut variables = complete_variables();
        for name in DELIVERY_VARIABLES {
            variables.remove(name);
        }
        variables
    }

    // Configuration de la quittance

    #[test]
    fn given_complete_variables_when_loading_receipt_config_then_it_carries_every_value() {
        let config = ReceiptConfig::from_variables(&complete_variables()).unwrap();

        assert_eq!(config.landlord().name(), "Paul Durand");
        assert_eq!(
            config.landlord().address(),
            &Address::new(&landlord_address_input()).unwrap()
        );
        assert_eq!(config.landlord().email(), "paul.durand@example.fr");
        assert_eq!(config.issue_place(), "Lyon");
        assert_eq!(config.signature_path(), signature_fixture_path());
    }

    #[test]
    fn given_no_chrome_nor_smtp_variables_when_loading_receipt_config_then_it_is_loaded() {
        let result = ReceiptConfig::from_variables(&receipt_variables_only());

        assert!(result.is_ok(), "got {result:?}");
    }

    #[test]
    fn given_values_surrounded_by_spaces_when_loading_receipt_config_then_they_are_trimmed() {
        let config = ReceiptConfig::from_variables(&variables_with(
            variable_names::LANDLORD_CITY,
            "  Lyon\t",
        ))
        .unwrap();

        assert_eq!(config.issue_place(), "Lyon");
    }

    #[test]
    fn given_landlord_city_when_loading_receipt_config_then_it_is_also_the_issue_place() {
        let config = ReceiptConfig::from_variables(&variables_with(
            variable_names::LANDLORD_CITY,
            "Villeurbanne",
        ))
        .unwrap();

        assert_eq!(config.landlord().address().city(), "Villeurbanne");
        assert_eq!(config.issue_place(), "Villeurbanne");
    }

    #[test]
    fn given_each_receipt_variable_absent_when_loading_receipt_config_then_it_is_missing() {
        let required_variables = [
            variable_names::LANDLORD_NAME,
            variable_names::LANDLORD_ADDRESS,
            variable_names::LANDLORD_POSTAL_CODE,
            variable_names::LANDLORD_EMAIL,
            variable_names::LANDLORD_CITY,
            variable_names::SIGNATURE_PATH,
        ];

        for required_variable in required_variables {
            let result = ReceiptConfig::from_variables(&variables_without(required_variable));

            assert!(
                matches!(result, Err(ConfigError::MissingVariable(name)) if name == required_variable),
                "{required_variable} should be missing, got {result:?}"
            );
        }
    }

    #[test]
    fn given_blank_required_variable_when_loading_receipt_config_then_it_is_missing() {
        let result =
            ReceiptConfig::from_variables(&variables_with(variable_names::LANDLORD_CITY, " "));

        assert!(matches!(
            result,
            Err(ConfigError::MissingVariable(variable_names::LANDLORD_CITY))
        ));
    }

    #[test]
    fn given_malformed_landlord_email_when_loading_receipt_config_then_landlord_is_invalid() {
        let result =
            ReceiptConfig::from_variables(&variables_with(variable_names::LANDLORD_EMAIL, "paul"));

        assert!(matches!(
            result,
            Err(ConfigError::InvalidLandlord(PartyError::InvalidEmail(_)))
        ));
    }

    #[test]
    fn given_malformed_landlord_postal_code_when_loading_receipt_config_then_landlord_is_invalid() {
        let result = ReceiptConfig::from_variables(&variables_with(
            variable_names::LANDLORD_POSTAL_CODE,
            "6900",
        ));

        assert!(
            matches!(
                &result,
                Err(ConfigError::InvalidLandlord(PartyError::InvalidAddress(
                    AddressError::InvalidPostalCode(postal_code)
                ))) if postal_code == "6900"
            ),
            "got {result:?}"
        );
    }

    #[test]
    fn given_each_invalid_landlord_value_when_loading_receipt_config_then_error_names_its_variable()
    {
        let invalid_values = [
            (variable_names::LANDLORD_POSTAL_CODE, "6900"),
            (variable_names::LANDLORD_EMAIL, "paul"),
        ];

        for (name, invalid_value) in invalid_values {
            let error =
                ReceiptConfig::from_variables(&variables_with(name, invalid_value)).unwrap_err();

            assert!(
                error.to_string().contains(name),
                "{name} should be named in `{error}`"
            );
        }
    }

    #[test]
    fn given_each_landlord_error_when_displaying_config_error_then_it_names_its_variable() {
        let errors = [
            (PartyError::MissingName, variable_names::LANDLORD_NAME),
            (
                PartyError::InvalidAddress(AddressError::MissingStreet),
                variable_names::LANDLORD_ADDRESS,
            ),
            (
                PartyError::InvalidAddress(AddressError::MissingPostalCode),
                variable_names::LANDLORD_POSTAL_CODE,
            ),
            (
                PartyError::InvalidAddress(AddressError::InvalidPostalCode("6900".to_owned())),
                variable_names::LANDLORD_POSTAL_CODE,
            ),
            (
                PartyError::InvalidAddress(AddressError::MissingCity),
                variable_names::LANDLORD_CITY,
            ),
            (PartyError::MissingEmail, variable_names::LANDLORD_EMAIL),
            (
                PartyError::InvalidEmail("paul".to_owned()),
                variable_names::LANDLORD_EMAIL,
            ),
        ];

        for (error, expected_name) in errors {
            let message = ConfigError::InvalidLandlord(error).to_string();

            assert!(
                message.contains(expected_name),
                "{expected_name} should be named in `{message}`"
            );
        }
    }

    // Configuration de l'envoi

    #[test]
    fn given_complete_variables_when_loading_delivery_config_then_it_carries_every_value() {
        let config = DeliveryConfig::from_variables(&complete_variables()).unwrap();

        assert_eq!(config.chrome_path(), Path::new("/opt/chromium/chrome"));
        assert_eq!(
            config.smtp(),
            &SmtpConfig::from_variables(&complete_variables()).unwrap()
        );
    }

    #[test]
    fn given_chrome_path_surrounded_by_spaces_when_loading_delivery_config_then_it_is_trimmed() {
        let config = DeliveryConfig::from_variables(&variables_with(
            variable_names::CHROME_PATH,
            " /opt/chromium/chrome\n",
        ))
        .unwrap();

        assert_eq!(config.chrome_path(), Path::new("/opt/chromium/chrome"));
    }

    #[test]
    fn given_no_chrome_path_when_loading_delivery_config_then_it_is_missing() {
        let result =
            DeliveryConfig::from_variables(&variables_without(variable_names::CHROME_PATH));

        assert!(matches!(
            result,
            Err(ConfigError::MissingVariable(variable_names::CHROME_PATH))
        ));
    }

    #[test]
    fn given_only_delivery_variables_when_loading_delivery_config_then_it_is_loaded() {
        let variables: HashMap<String, String> = complete_variables()
            .into_iter()
            .filter(|(name, _)| DELIVERY_VARIABLES.contains(&name.as_str()))
            .collect();

        let result = DeliveryConfig::from_variables(&variables);

        assert!(result.is_ok(), "got {result:?}");
    }

    #[test]
    fn given_invalid_smtp_variables_when_loading_delivery_config_then_smtp_is_invalid() {
        let result = DeliveryConfig::from_variables(&variables_with("SMTP_PORT", "smtp"));

        assert!(matches!(
            result,
            Err(ConfigError::InvalidSmtp(MailError::InvalidPort(_)))
        ));
    }

    #[test]
    fn given_missing_smtp_variable_when_loading_delivery_config_then_smtp_is_invalid() {
        let result = DeliveryConfig::from_variables(&variables_without("SMTP_HOST"));

        assert!(matches!(
            result,
            Err(ConfigError::InvalidSmtp(MailError::MissingVariable(
                "SMTP_HOST"
            )))
        ));
    }
}
