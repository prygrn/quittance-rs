/// Destinataire de la copie cachée de l'email de quittance, choisi à chaque envoi.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BlindCopy {
    /// Copie cachée au bailleur, qui la garde pour ses archives.
    Landlord,
    /// Aucune copie cachée : le dossier des envois du bailleur suffit à l'archivage.
    Omitted,
}
