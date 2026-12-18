# quittance-rs

[![CI](https://github.com/prygrn/quittance-rs/actions/workflows/ci.yml/badge.svg)](https://github.com/prygrn/quittance-rs/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/v/tag/prygrn/quittance-rs?label=version&sort=semver)](CHANGELOG.md)
[![Licence : MIT](https://img.shields.io/github/license/prygrn/quittance-rs)](LICENSE)
[![MSRV 1.88](https://img.shields.io/badge/MSRV-1.88-blue)](Cargo.toml)

Générateur de quittances de loyer, pour usage personnel (bailleur particulier).

## Fonctionnement

- Écran unique : sélection d'un template de quittance + saisie des champs (locataire, logement, période, montant, etc.)
- Génération du document à partir du template (HTML/CSS → PDF)
- Preview du document avant envoi
- Signature manuscrite protégée contre la copie (voir ci-dessous)
- Envoi automatique au locataire par email (SMTP), avec copie cachée au bailleur s'il coche « M'envoyer une copie cachée » sous le destinataire
- Fiches locataire qui préremplissent les quittances suivantes (voir [Fiches locataire](#fiches-locataire))

La période d'une quittance se choisit par défaut au mois : un mois (de janvier à décembre) et une année (de l'année précédente à la suivante), préremplis avec le mois en cours. Elle couvre alors le mois entier, du 1er au dernier jour. Le bouton « Sélection manuelle » affiche à la place les dates de début et de fin (jj/mm/aaaa), préremplies avec les bornes du mois choisi ; le bouton « Mois entier » revient au choix du mois.

L'outil ne produit que des quittances, c'est-à-dire des attestations de paiement intégral du loyer et des charges d'une période. Un paiement partiel appelle un simple reçu, hors du périmètre de quittance-rs.

## Signature protégée contre la copie

Une quittance porte la signature du bailleur et part chez un tiers. Dans un PDF classique, l'image de signature y est incorporée telle quelle : n'importe qui peut l'extraire en un clic, en pleine résolution et avec sa transparence, puis la coller sur un autre document.

La signature est un fichier image dont le chemin est fixé dans `.env` ; l'écran ne propose pas d'import. quittance-rs ne met jamais l'image d'origine dans le PDF. Avant chaque envoi, la signature est :

- **fusionnée avec une mention propre à la quittance** (période, locataire), écrite en travers de la signature et aplatie dans la même image : une signature extraite reste liée à cette quittance, ce qui rend une réutilisation facile à repérer ;
- **dégradée pour la copie** : résolution limitée au strict nécessaire pour l'impression, fond blanc à la place de la transparence. Elle s'intègre moins bien à un autre document.

Une capture d'écran reste possible ; elle ne donne qu'une image marquée et de qualité réduite.

## Évolutions prévues

- **Signature électronique certifiée (PAdES)** : preuve d'intégrité et d'origine vérifiable. Un certificat scelle le PDF et toute modification devient détectable. Elle remplacera à terme la signature image.

## Stack

- [Tauri](https://tauri.app/) — IHM desktop locale (pas d'hébergement, lancement en localhost uniquement)
- Rust (backend Tauri)
- [agent-kernel](https://github.com/prygrn/agent-kernel) — submodule, en `.agents`

## Architecture

Une feature = un crate (ou un module TS) isolé, testable seul. Les crates de feature ne dépendent que de `quittance-core` ; seule l'app Tauri (`src-tauri/`) les assemble.

| Chemin                            | Rôle                                             |
| --------------------------------- | ------------------------------------------------ |
| `crates/quittance-core`           | Domaine : quittance, parties, période, montants  |
| `crates/quittance-template`       | Sélection du template et rendu HTML              |
| `crates/quittance-signature`      | Chargement et validation de l'image de signature |
| `crates/quittance-pdf`            | Conversion HTML → PDF via Chromium headless      |
| `crates/quittance-mailer`         | Construction et envoi de l'email (SMTP)          |
| `crates/quittance-tenant-profile` | Fiches locataire : validation, fichiers TOML     |
| `src-tauri/`                      | App desktop : configuration, orchestration       |
| `src/`                            | Interface (Vanilla TS + Vite)                    |

`quittance-template` écrit le montant en toutes lettres avec le crate externe [`french-amount-words`](https://crates.io/crates/french-amount-words).

La documentation du comportement, ce sont les tests : chaque crate et chaque module portent leurs tests unitaires.

### Organisation du frontend

`src/` est rangé par zone de l'écran, pour qu'une évolution d'interface touche un seul dossier de zone, plus `index.html`, seul fichier de balisage.

| Chemin                        | Contenu                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                    | Point d'entrée `main.ts`, assemblage de l'écran, état central (`ReceiptScreenModel`, `screen-state.ts`), `receipt-screen.css`                                                                                                                                                                                                                                                 |
| `src/features/<zone>/`        | Une zone de l'écran : `period-picker` (période de la quittance), `template-picker` (liste des modèles), `recipient-line` (destinataire et copie cachée), `tenant-profile` (fiches locataire), `preview-pane` (aperçu et son statut), `send-actions` (boutons d'aperçu et d'envoi, bandeaux d'envoi, annonce vocale) ; les champs de la quittance restent à extraire de `app/` |
| `src/shared/domain/`          | Fonctions pures et types du domaine, sans DOM ni Tauri                                                                                                                                                                                                                                                                                                                        |
| `src/shared/gateway/`         | Passerelles vers les commandes du backend Tauri                                                                                                                                                                                                                                                                                                                               |
| `src/shared/dom/`             | Petits utilitaires DOM                                                                                                                                                                                                                                                                                                                                                        |
| `src/shared/test-fixtures.ts` | Données partagées par les tests                                                                                                                                                                                                                                                                                                                                               |

Sens des dépendances, vérifié par ESLint (`no-restricted-imports`, dans `eslint.config.js`) :

- `app/` importe `features/` et `shared/` ;
- une zone importe seulement `shared/`, jamais `app/` ni une autre zone ;
- `shared/` n'importe ni `app/` ni `features/`.

Patron d'une zone : le dossier `src/features/<zone>/` contient `<zone>.ts`, qui exporte une seule fonction `mount<Zone>(options)` et les types de ses paramètres et de son résultat. `mount<Zone>` trouve ses éléments dans `options.root` par leur id, pose ses écouteurs et renvoie un objet avec, au besoin, `render(…)` et des lectures : `template-picker` n'a pas de `render`. La zone ne garde pas d'état métier : elle affiche ce que `render` lui passe et signale les actions de l'utilisateur par des callbacks d'`options`. L'état, ses transitions et les appels aux passerelles restent dans `app/`, sauf deux exceptions : `template-picker` charge la liste des modèles par une fonction reçue dans `options`, et `tenant-profile` appelle elle-même la passerelle des fiches (`TenantProfileGateway`), reçue dans `options` ; l'état des fiches reste dans `ReceiptScreenModel`, et la zone le fait évoluer par un callback. Les types propres à une zone vivent dans la zone ; `preview-pane` et `send-actions` lisent l'état de l'écran par le même type, `DisplayedScreenState`, dans `shared/domain/`.

Rangement d'un fichier, avec son test :

- importé par une seule zone : dans cette zone ;
- importé par plusieurs zones, ou par `app/` et une zone : dans `shared/` ;
- utilisé seulement par `app/` : dans `app/`.

Un fichier qui importe un module de `app/` reste dans `app/`. C'est le cas des passerelles de quittance (`receipt-gateway.ts`, `tauri-receipt-gateway.ts`) et de `send-request.ts`, qui dépendent du type `PreviewRequest` de `screen-state.ts`.

## Configuration

Copier `.env.example` en `.env` et le compléter : identité du bailleur, chemin de l'image de signature, chemin de Chromium, serveur SMTP. Le bailleur ne reçoit une quittance en copie cachée, à son adresse `LANDLORD_EMAIL`, que s'il coche la case prévue à l'envoi ; sinon, le dossier des messages envoyés de sa boîte mail en garde la trace.

### Emplacement du fichier `.env`

L'application lit le fichier `.env` placé **dans le même dossier que son exécutable** (en développement : `target/debug/` ou `target/release/`). Elle le relit à chaque aperçu et à chaque envoi.

- Une variable déjà définie dans l'environnement au lancement l'emporte sur celle du fichier.
- Un fichier absent n'est pas une erreur : seules les variables manquantes sont signalées.
- L'aperçu n'exige que le bailleur (`LANDLORD_*`) et `SIGNATURE_PATH`. `CHROME_PATH` et `SMTP_*` ne sont exigés qu'à l'envoi.
- L'adresse du bailleur tient en trois variables : `LANDLORD_ADDRESS` (numéro et rue), `LANDLORD_POSTAL_CODE` (code postal français, exactement 5 chiffres) et `LANDLORD_CITY` (ville). `LANDLORD_CITY` est aussi le lieu de la mention « Fait à …, le … ». Une variable absente ou un code postal invalide est une erreur de configuration.
- Une valeur entre guillemets simples est prise littéralement ; entre guillemets doubles ou sans guillemets, `$NOM` est remplacé par une variable et `\` échappe le caractère suivant. Écrire donc `SMTP_PASSWORD` entre guillemets simples (une apostrophe s'y écrit `'\''`).

## Fiches locataire

Une fiche locataire évite de ressaisir chaque mois le même locataire. Elle enregistre tout ce qui préremplit une quittance : template, nom, adresse et email du locataire, adresse du logement, loyer et charges. Chaque adresse se compose du numéro et de la rue, du code postal (5 chiffres) et de la ville. La période et la date de paiement restent à choisir à chaque quittance ; le bailleur reste dans `.env`.

- **Dossier** : `fiches/`, **dans le même dossier que l'exécutable**, comme le `.env` (en développement : `target/debug/fiches/`). Il est créé au premier enregistrement ; tant qu'il n'existe pas, la liste est vide.
- **Nommage** : un fichier `<id>.toml` par fiche. L'id dérive du nom du locataire : minuscules, accents français retirés (`é` → `e`, `ç` → `c`, `œ` → `oe`…), toute autre suite de caractères remplacée par `-`, sans `-` en tête ni en fin. « Hélène Dupont-Durand » devient `helene-dupont-durand.toml`. Au chargement, le nom du locataire doit encore donner le nom du fichier : `jeanne.toml` contenant « Jeanne Martin » est refusé. Pour changer le nom d'un locataire, enregistrer une nouvelle fiche depuis l'application.
- **Collisions** : deux locataires dont les noms donnent le même id (« Jeanne Martin », « JEANNE MARTIN ») partagent la même fiche. L'application le signale à l'enregistrement et propose de remplacer la fiche existante.
- **Format** : clés ci-dessous, toutes obligatoires, toute autre clé refusée. Les montants sont en euros à la française : écrits `"650,00"`, lus aussi sous la forme `"650"` ou `"50,5"`. Chaque adresse est une table (`[tenant_address]`, `[property_address]`) ; une fiche de la version 1.1, à adresse écrite en une seule chaîne, est refusée au chargement et doit être réécrite à ce format.

```toml
template_id = "standard"
tenant_name = "Jeanne Martin"
tenant_email = "jeanne.martin@example.fr"
rent = "650,00"
charges = "50,50"

[tenant_address]
street = "8 rue Victor Hugo"
postal_code = "75011"
city = "Paris"

[property_address]
street = "12 rue des Lilas"
postal_code = "75012"
city = "Paris"
```

- **Validation** : une fiche est vérifiée à l'enregistrement et au chargement, comme une quittance (email, adresses, codes postaux, montants) ; son `template_id` doit désigner un template existant. Une fiche illisible ou invalide reste listée sous son id et son chargement échoue avec un message d'erreur.
- **Liste** : les fiches sont triées par nom du locataire sans tenir compte de la casse ni des accents (« Élodie » avant « Zoé »).
- **Suppression** : l'interface n'en propose pas ; supprimer le fichier à la main.
- **Confidentialité** : les fiches contiennent des données personnelles ; `fiches/` est ignoré par git et ne doit jamais être commité.

## Développement

Prérequis : Rust stable, Node ≥ 22.12, Chromium ou Chrome, Docker (Mailpit pour les tests d'intégration), dépendances système de [Tauri sous Linux](https://tauri.app/start/prerequisites/).

```bash
git submodule update --init
make system-deps  # bibliothèques système de Tauri (Debian, Ubuntu ; sudo)
make setup        # dépendances npm, hooks git (.githooks)
make e2e-deps     # tests e2e : webkit2gtk-driver, xvfb (sudo), tauri-driver (cargo install)
```

Une montée de version d'Ubuntu peut retirer les paquets `-dev` : si l'édition de liens échoue sur `unable to find library -lgtk-3`, relancer `make system-deps`.

Sous Ubuntu 26.04, `webkit2gtk-driver` s'appelle `webkitgtk-webdriver` et `make e2e-deps` échoue ; installer les outils à la main :

```bash
sudo apt-get install -y webkitgtk-webdriver xvfb
cargo install --locked tauri-driver --version 2.1.0
```

| Commande                | Effet                                                           |
| ----------------------- | --------------------------------------------------------------- |
| `make format`           | Formate et corrige automatiquement (rustfmt, prettier, eslint)  |
| `make quality`          | Vérifie format et lint (rustfmt, clippy, prettier, eslint, tsc) |
| `make test-unit`        | Tests unitaires Rust et TS                                      |
| `make test`             | Alias de `make test-unit`, appelé par le hook du kernel         |
| `make test-integration` | Tests d'intégration (Chromium, Mailpit)                         |
| `make test-e2e`         | Tests end-to-end de l'app (tauri-driver, WebdriverIO, Mailpit)  |
| `make msrv-check`       | Compile avec le `rust-version` du `Cargo.toml` (rustup requis)  |
| `make ci`               | Toute la chaîne, comme en CI                                    |

### Lancer l'application

```bash
npx tauri dev                  # front servi par Vite (port 5173), .env dans target/debug/
npx tauri build --no-bundle    # exécutable target/release/quittance-app, .env à côté
```

### Content Security Policy

La CSP de `src-tauri/tauri.conf.json` n'autorise que les scripts et styles de l'app et les appels IPC de Tauri. L'aperçu est une `iframe srcdoc` qui hérite de cette CSP : `style-src` accepte donc les styles inline et `img-src` les images `data:` (signature) du HTML de la quittance. `index.html` ne doit contenir aucune balise `<style>` : Tauri ajouterait un nonce à `style-src`, ce qui désactive `'unsafe-inline'` et casse l'aperçu. La CSP ne s'applique qu'à l'app construite ; avec `tauri dev`, la page vient directement du serveur Vite.

### Tests e2e

`make test-e2e` construit l'app en release (`tauri build --no-bundle`, front embarqué), puis pilote son interface sous `xvfb-run` avec WebdriverIO et tauri-driver (`tests-e2e/`). Aucune fenêtre ne s'ouvre sur le bureau, même sous Wayland. Avant d'ouvrir chaque session, `beforeSession` lance tauri-driver et attend qu'il soit prêt à accepter les connexions. L'app y reçoit sa configuration par l'environnement : bailleur de test, signature `src-tauri/fixtures/signature.png`, envoi en clair vers Mailpit. Il faut donc :

- les outils de `make e2e-deps` ;
- `CHROME_PATH`, chemin de Chromium ou Chrome ;
- un Mailpit local, que chaque scénario vide avant de vérifier le mail reçu :

```bash
docker run -d --rm --name mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit:v1.31.3
CHROME_PATH=/usr/bin/google-chrome make test-e2e
```

### Workflow test-first

Pour chaque feature : API publique en stubs et suite complète de tests unitaires d'abord (commit `test(<scope>): ...`, tests rouges), puis implémentation jusqu'au vert (commit `feat(<scope>): ...`). Les hooks `commit-msg` et `pre-push` de `.githooks/` sont des wrappers suivis par git : ils lancent les hooks du kernel de la worktree courante (`.agents/hooks/`) et bloquent si le submodule est absent. Le hook `commit-msg` vérifie le format du message, lance `make quality` et `make test`, et bloque en cas d'échec ; un commit de type `test` tolère des tests rouges. Le hook `pre-push` refuse tout push sur `main` ou `master`.

### Règles des agents

`AGENTS.md` est généré par `.agents/scripts/compile-agents` à partir des règles du kernel et de `rules/project/` ; `CLAUDE.md` pointe vers lui. Après toute modification de `rules/project/` ou montée de version du kernel, relancer le script et commiter `AGENTS.md` : `make quality` échoue s'il n'est pas à jour.

### CI

GitHub Actions, en deux étages :

1. `quality` : format, lint ;
2. une fois `quality` vert, en parallèle :
   - `unit` : build debug, tests unitaires ;
   - `msrv` : compile le workspace avec le `rust-version` du `Cargo.toml` (`make msrv-check`) ;
   - `release-integration` : build release, tests d'intégration, tests e2e.

Les paquets `.deb` téléchargés par `make system-deps` et `make e2e-deps` sont mis en cache entre deux exécutions de la CI ; apt les réinstalle à chaque fois, sans les retélécharger.

### Publier une version

1. Créer la branche `release/X.Y.Z` depuis `master`.
2. Ouvrir sur cette branche la PR de corrections et la PR de doc. La PR de doc porte la version (`src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `Cargo.lock`) et la section `X.Y.Z` du `CHANGELOG.md`.
3. Ouvrir la PR `release/X.Y.Z` → `master`, mergée par le mainteneur.
4. Une fois la CI verte sur `master`, poser et pousser le tag :

```bash
git tag -a vX.Y.Z -m "quittance-rs vX.Y.Z"
git push quittance-rs vX.Y.Z
```

Le hook `pre-push` ne bloque que les branches `main` et `master` : il laisse passer le push d'un tag.

## Statut

Version 1.2.0 : saisie, aperçu et envoi des quittances, période au mois, adresses en trois champs, copie cachée facultative, signature protégée contre la copie, fiches locataire. Le détail des versions est dans le [CHANGELOG](CHANGELOG.md).
