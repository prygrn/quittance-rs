use std::net::Ipv4Addr;

use lettre::message::header::ContentType;
use lettre::message::{Attachment, Mailbox, MultiPart, SinglePart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::transport::smtp::extension::ClientId;
use lettre::{Address, Message, SmtpTransport, Transport};

use crate::config::SmtpSecurity;
use crate::message_id::unique_message_id;
use crate::{EmailContact, MailError, Mailer, ReceiptEmail, SmtpConfig};

/// Nom annoncé à l'EHLO : un littéral d'adresse fixe, pour que le nom de la machine
/// du bailleur n'apparaisse jamais dans les en-têtes `Received` du message reçu.
const NEUTRAL_HELLO_NAME: ClientId = ClientId::Ipv4(Ipv4Addr::LOCALHOST);

/// Envoi réel par SMTP via lettre.
#[derive(Clone)]
pub struct SmtpMailer {
    transport: SmtpTransport,
}

impl SmtpMailer {
    /// Ne se connecte pas : la connexion est ouverte à chaque envoi.
    pub fn new(config: &SmtpConfig) -> Result<Self, MailError> {
        let builder = match config.security {
            SmtpSecurity::StartTls => SmtpTransport::starttls_relay(&config.host),
            SmtpSecurity::ImplicitTls => SmtpTransport::relay(&config.host),
            SmtpSecurity::Unencrypted => Ok(SmtpTransport::builder_dangerous(&config.host)),
        }
        .map_err(|err| MailError::TransportSetup(Box::new(err)))?;
        let builder = builder.port(config.port).hello_name(NEUTRAL_HELLO_NAME);
        // La configuration ne fournit des identifiants qu'avec chiffrement :
        // ils ne circulent jamais en clair.
        let transport = match &config.credentials {
            Some(credentials) => builder.credentials(Credentials::new(
                credentials.username.clone(),
                credentials.password.clone(),
            )),
            None => builder,
        }
        .build();
        Ok(Self { transport })
    }
}

impl Mailer for SmtpMailer {
    fn send(&self, email: &ReceiptEmail) -> Result<(), MailError> {
        let message = to_lettre_message(email)?;
        self.transport
            .send(&message)
            .map_err(|err| MailError::Delivery(Box::new(err)))?;
        Ok(())
    }
}

/// lettre retire l'en-tête Bcc du message transmis et garde la copie cachée
/// dans l'enveloppe SMTP : le locataire ne voit pas la copie.
fn to_lettre_message(email: &ReceiptEmail) -> Result<Message, MailError> {
    let attachment = email.attachment();
    let content_type = ContentType::parse(attachment.content_type())
        .map_err(|err| MailError::InvalidMessage(Box::new(err)))?;
    let sender = to_mailbox(email.sender())?;
    let message_id = unique_message_id(sender.email.domain());
    let builder = Message::builder()
        .message_id(Some(message_id))
        .from(sender)
        .to(to_mailbox(email.recipient())?);
    let builder = match email.blind_copy() {
        Some(blind_copy) => builder.bcc(Mailbox::new(None, parse_address(blind_copy)?)),
        None => builder,
    };
    builder
        .subject(email.subject())
        .multipart(
            MultiPart::mixed()
                .singlepart(SinglePart::plain(email.body().to_owned()))
                .singlepart(
                    Attachment::new(attachment.file_name().to_owned())
                        .body(attachment.content().to_vec(), content_type),
                ),
        )
        .map_err(|err| MailError::InvalidMessage(Box::new(err)))
}

fn to_mailbox(contact: &EmailContact) -> Result<Mailbox, MailError> {
    Ok(Mailbox::new(
        Some(contact.name().to_owned()),
        parse_address(contact.email())?,
    ))
}

fn parse_address(email: &str) -> Result<Address, MailError> {
    email
        .parse()
        .map_err(|err| MailError::InvalidMessage(Box::new(err)))
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;

    use quittance_core::{AddressInput, Party, ReceiptInput, validate_receipt};
    use time::macros::date;

    use super::*;
    use crate::config::variable_names;
    use crate::{BlindCopy, build_receipt_email};

    const LANDLORD_EMAIL: &str = "paul.durand@example.fr";
    const TENANT_EMAIL: &str = "jeanne.martin@example.fr";

    fn sample_email() -> ReceiptEmail {
        sample_email_with(BlindCopy::Landlord)
    }

    fn sample_email_with(blind_copy: BlindCopy) -> ReceiptEmail {
        let landlord = Party::new(
            "Paul Durand",
            &AddressInput {
                street: "3 avenue Foch".to_owned(),
                postal_code: "69006".to_owned(),
                city: "Lyon".to_owned(),
            },
            LANDLORD_EMAIL,
        )
        .unwrap();
        let input = ReceiptInput {
            tenant_name: "Jeanne Martin".to_owned(),
            tenant_address: AddressInput {
                street: "12 rue des Lilas".to_owned(),
                postal_code: "75011".to_owned(),
                city: "Paris".to_owned(),
            },
            tenant_email: TENANT_EMAIL.to_owned(),
            property_address: AddressInput {
                street: "12 rue des Lilas".to_owned(),
                postal_code: "75011".to_owned(),
                city: "Paris".to_owned(),
            },
            period_start: date!(2026 - 10 - 01),
            period_end: date!(2026 - 10 - 31),
            rent_cents: 85_000,
            charges_cents: 5_000,
            payment_date: date!(2026 - 10 - 05),
        };
        let receipt = validate_receipt(landlord, input).unwrap();
        build_receipt_email(&receipt, b"%PDF-1.7 quittance".to_vec(), blind_copy).unwrap()
    }

    fn config_with_security(security: &str) -> SmtpConfig {
        let variables = HashMap::from([
            (variable_names::HOST.to_owned(), "localhost".to_owned()),
            (variable_names::PORT.to_owned(), "587".to_owned()),
            (
                variable_names::USERNAME.to_owned(),
                LANDLORD_EMAIL.to_owned(),
            ),
            (
                variable_names::PASSWORD.to_owned(),
                "placeholder-for-tests".to_owned(),
            ),
            (variable_names::SECURITY.to_owned(), security.to_owned()),
        ]);
        SmtpConfig::from_variables(&variables).unwrap()
    }

    #[test]
    fn given_each_security_mode_when_creating_mailer_then_transport_is_ready() {
        for security in ["starttls", "tls", "none"] {
            let config = config_with_security(security);

            let result = SmtpMailer::new(&config);

            assert!(result.is_ok(), "{security} should yield a mailer");
        }
    }

    #[test]
    fn given_landlord_blind_copy_when_converting_then_envelope_targets_tenant_and_landlord() {
        let email = sample_email_with(BlindCopy::Landlord);

        let message = to_lettre_message(&email).unwrap();

        let recipients: Vec<&str> = message
            .envelope()
            .to()
            .iter()
            .map(|address| address.as_ref())
            .collect();
        assert_eq!(recipients, [TENANT_EMAIL, LANDLORD_EMAIL]);
        assert_eq!(
            message.envelope().from().map(|address| address.as_ref()),
            Some(LANDLORD_EMAIL)
        );
    }

    #[test]
    fn given_no_blind_copy_when_converting_then_envelope_targets_only_tenant() {
        let email = sample_email_with(BlindCopy::Omitted);

        let message = to_lettre_message(&email).unwrap();

        let recipients: Vec<&str> = message
            .envelope()
            .to()
            .iter()
            .map(|address| address.as_ref())
            .collect();
        assert_eq!(recipients, [TENANT_EMAIL]);
    }

    #[test]
    fn given_receipt_email_when_converting_then_blind_copy_is_absent_from_headers() {
        let email = sample_email();

        let message = to_lettre_message(&email).unwrap();

        let formatted = String::from_utf8_lossy(&message.formatted()).to_lowercase();
        assert!(!formatted.contains("bcc:"));
    }

    fn message_id_of(message: &Message) -> String {
        message
            .headers()
            .get_raw("Message-ID")
            .expect("Message-ID header should be set")
            .to_owned()
    }

    #[test]
    fn given_receipt_email_when_converting_then_message_id_is_well_formed() {
        let email = sample_email();

        let message = to_lettre_message(&email).unwrap();

        let message_id = message_id_of(&message);
        let inner = message_id
            .strip_prefix('<')
            .and_then(|rest| rest.strip_suffix('>'))
            .expect("Message-ID should be enclosed in angle brackets");
        let (left_part, _) = inner.split_once('@').unwrap();
        assert!(!left_part.is_empty());
        assert!(
            left_part.split('.').all(|atom| !atom.is_empty()
                && atom
                    .chars()
                    .all(|character| character.is_ascii_alphanumeric())),
            "unexpected left part in {message_id}"
        );
    }

    #[test]
    fn given_receipt_email_when_converting_then_message_id_uses_landlord_domain() {
        let email = sample_email();

        let message = to_lettre_message(&email).unwrap();

        assert!(message_id_of(&message).ends_with("@example.fr>"));
    }

    #[test]
    fn given_two_receipt_emails_when_converting_then_message_ids_differ() {
        let first_email = sample_email();
        let second_email = sample_email();

        let first_message = to_lettre_message(&first_email).unwrap();
        let second_message = to_lettre_message(&second_email).unwrap();

        assert_ne!(
            message_id_of(&first_message),
            message_id_of(&second_message)
        );
    }
}
