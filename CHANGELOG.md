# Journal des modifications

Toutes les modifications notables de l'application sont consignées dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et l'application respecte le
[versionnage sémantique](https://semver.org/lang/fr/). Chaque version correspond au tag git `vX.Y.Z`.

## [Unreleased]

## [1.2.0] - 2026-12-14

### Changed

- La période se choisit par défaut au mois (mois et année, préremplis avec le mois en cours) et couvre
  le mois entier. Le bouton « Sélection manuelle » donne accès aux dates de début et de fin.
- La copie cachée au bailleur devient facultative : une case « M'envoyer une copie cachée »,
  décochée par défaut, la demande à chaque envoi. Le message de confirmation ne la mentionne que si
  elle a été demandée.
- Les adresses du locataire, du logement et du bailleur se composent du numéro et de la rue, du code
  postal (5 chiffres, France uniquement) et de la ville, saisis dans trois champs distincts. Sur la
  quittance, chaque adresse tient sur deux lignes ; la phrase « pour le logement sis … » reprend
  l'adresse du logement sur une seule ligne.
- `.env` : `LANDLORD_ADDRESS` ne contient plus que le numéro et la rue ; la nouvelle variable
  obligatoire `LANDLORD_POSTAL_CODE` porte le code postal, et `LANDLORD_CITY` sert à la fois de ville
  du bailleur et de lieu du « Fait à … ». Un `.env` existant doit être adapté.
- Fiches locataire : chaque adresse devient une table TOML (`street`, `postal_code`, `city`). Les
  fiches de la version 1.1 sont refusées au chargement et doivent être réécrites.

## [1.1.0] - 2026-11-06

### Added

- Fiches locataire : une fiche enregistre le template, le locataire, l'adresse du logement, le loyer
  et les charges, pour préremplir les quittances suivantes. Un fichier TOML par fiche, dans le
  dossier `fiches/` placé à côté de l'exécutable.

## [1.0.1] - 2026-10-05

### Changed

- Le montant en toutes lettres utilise le crate [`french-amount-words`](https://crates.io/crates/french-amount-words)
  0.1.1 publié sur crates.io, au lieu de sa copie locale dans `crates/french-amount-words`, supprimée.

## [1.0.0] - 2026-10-05

### Added

- Saisie d'une quittance de loyer : locataire, logement, période, loyer, charges, date de paiement.
- Aperçu de la quittance avant envoi, avec la signature protégée contre la copie.
- Envoi par email au locataire, avec le PDF en pièce jointe et le bailleur en copie cachée.
- Configuration du bailleur, de la signature et du serveur SMTP dans un fichier `.env` placé à côté
  de l'exécutable.

[Unreleased]: https://github.com/prygrn/quittance-rs/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/prygrn/quittance-rs/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/prygrn/quittance-rs/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/prygrn/quittance-rs/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/prygrn/quittance-rs/releases/tag/v1.0.0
