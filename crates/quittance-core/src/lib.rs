//! Types du domaine partagés par toutes les features : quittance, parties, adresses, période,
//! montants.
//!
//! Un [`Receipt`] n'existe que validé : il se construit uniquement via [`validate_receipt`].

mod address;
mod error;
mod money;
mod party;
mod period;
mod receipt;

pub use address::{Address, AddressInput};
pub use error::{AddressError, PartyError, ReceiptError};
pub use money::Money;
pub use party::Party;
pub use period::RentPeriod;
pub use receipt::{Receipt, ReceiptInput, validate_receipt};
pub use time::Date;
