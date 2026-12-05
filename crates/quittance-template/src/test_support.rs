use quittance_core::{AddressInput, Date, Party, Receipt, ReceiptInput, validate_receipt};
use time::macros::date;

use crate::IssueDetails;

pub(crate) const LANDLORD_NAME: &str = "Paul Durand";
pub(crate) const LANDLORD_STREET: &str = "3 avenue Foch";
pub(crate) const LANDLORD_POSTAL_CODE: &str = "69006";
pub(crate) const LANDLORD_CITY: &str = "Lyon";
pub(crate) const LANDLORD_EMAIL: &str = "paul.durand@example.fr";
pub(crate) const TENANT_NAME: &str = "Jeanne Martin";
pub(crate) const TENANT_STREET: &str = "8 rue Victor Hugo";
pub(crate) const TENANT_POSTAL_CODE: &str = "75011";
pub(crate) const TENANT_CITY: &str = "Paris";
pub(crate) const TENANT_EMAIL: &str = "jeanne.martin@example.fr";
pub(crate) const PROPERTY_STREET: &str = "12 rue des Lilas";
pub(crate) const PROPERTY_POSTAL_CODE: &str = "75012";
pub(crate) const PROPERTY_CITY: &str = "Paris";
pub(crate) const RENT_CENTS: u64 = 65_000;
pub(crate) const CHARGES_CENTS: u64 = 5_050;
pub(crate) const ISSUE_PLACE: &str = "Lyon";
pub(crate) const STANDARD_TEMPLATE_ID: &str = "standard";
/// Data URI d'un PNG d'un pixel, comme celui produit par la signature protégée.
pub(crate) const SIGNATURE_DATA_URI: &str = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGP4DwABAQEAWk1v8QAAAABJRU5ErkJggg==";

pub(crate) fn address(street: &str, postal_code: &str, city: &str) -> AddressInput {
    AddressInput {
        street: street.to_owned(),
        postal_code: postal_code.to_owned(),
        city: city.to_owned(),
    }
}

pub(crate) fn landlord_address() -> AddressInput {
    address(LANDLORD_STREET, LANDLORD_POSTAL_CODE, LANDLORD_CITY)
}

pub(crate) fn tenant_address() -> AddressInput {
    address(TENANT_STREET, TENANT_POSTAL_CODE, TENANT_CITY)
}

pub(crate) fn property_address() -> AddressInput {
    address(PROPERTY_STREET, PROPERTY_POSTAL_CODE, PROPERTY_CITY)
}

pub(crate) fn sample_input() -> ReceiptInput {
    ReceiptInput {
        tenant_name: TENANT_NAME.to_owned(),
        tenant_address: tenant_address(),
        tenant_email: TENANT_EMAIL.to_owned(),
        property_address: property_address(),
        period_start: date!(2026 - 10 - 01),
        period_end: date!(2026 - 10 - 31),
        rent_cents: RENT_CENTS,
        charges_cents: CHARGES_CENTS,
        payment_date: date!(2026 - 10 - 05),
    }
}

pub(crate) fn receipt_from(input: ReceiptInput) -> Receipt {
    let landlord = Party::new(LANDLORD_NAME, &landlord_address(), LANDLORD_EMAIL).unwrap();
    validate_receipt(landlord, input).unwrap()
}

pub(crate) fn receipt_with_landlord(name: &str, address: &AddressInput) -> Receipt {
    let landlord = Party::new(name, address, LANDLORD_EMAIL).unwrap();
    validate_receipt(landlord, sample_input()).unwrap()
}

pub(crate) fn sample_receipt() -> Receipt {
    receipt_from(sample_input())
}

pub(crate) fn receipt_with_amounts(rent_cents: u64, charges_cents: u64) -> Receipt {
    receipt_from(ReceiptInput {
        rent_cents,
        charges_cents,
        ..sample_input()
    })
}

pub(crate) fn issue_on(place: &str, date: Date) -> IssueDetails {
    IssueDetails {
        place: place.to_owned(),
        date,
    }
}

pub(crate) fn sample_issue() -> IssueDetails {
    issue_on(ISSUE_PLACE, date!(2026 - 10 - 06))
}

pub(crate) fn render_standard(receipt: &Receipt) -> String {
    crate::render_html(STANDARD_TEMPLATE_ID, receipt, &sample_issue(), None).unwrap()
}
