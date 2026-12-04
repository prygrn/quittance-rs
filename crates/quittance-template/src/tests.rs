use french_amount_words::{MAX_VALUE, euro_amount_to_words};
use quittance_core::{AddressInput, Receipt, ReceiptInput};
use time::macros::date;

use crate::test_support::{
    CHARGES_CENTS, ISSUE_PLACE, LANDLORD_CITY, LANDLORD_EMAIL, LANDLORD_NAME, LANDLORD_POSTAL_CODE,
    LANDLORD_STREET, PROPERTY_CITY, PROPERTY_POSTAL_CODE, PROPERTY_STREET, RENT_CENTS,
    SIGNATURE_DATA_URI, STANDARD_TEMPLATE_ID, TENANT_CITY, TENANT_EMAIL, TENANT_NAME,
    TENANT_POSTAL_CODE, TENANT_STREET, address, issue_on, landlord_address, property_address,
    receipt_from, receipt_with_amounts, receipt_with_landlord, render_standard, sample_input,
    sample_issue, sample_receipt, tenant_address,
};
use crate::{IssueDetails, TemplateError, TemplateInfo, list_templates, render_html};

type TemplateListing = fn() -> Vec<TemplateInfo>;
type HtmlRendering =
    fn(&str, &Receipt, &IssueDetails, Option<&str>) -> Result<String, TemplateError>;

const STANDARD_TEMPLATE_LABEL: &str = "Quittance standard";
const CENTS_PER_EURO: u64 = 100;
/// Formats attendus avec l'espace fine insécable (U+202F) entre milliers
/// et l'espace insécable (U+00A0) avant le symbole euro.
const FORMATTED_RENT: &str = "650,00\u{a0}€";
const FORMATTED_CHARGES: &str = "50,50\u{a0}€";
const FORMATTED_TOTAL: &str = "700,50\u{a0}€";

/// Mention légale de pied de quittance, texte exact décidé par le produit.
const LEGAL_NOTICE: &str = "En cas de congé précédemment donné, cette quittance représenterait l'indemnité d'occupation et ne saurait être considérée comme un titre de location. Cette quittance annule tous les reçus qui auraient pu être donnés pour acompte versé sur le présent terme, même si ces reçus portent une date postérieure à la date ci-contre. Le paiement de la présente quittance n'emporte pas présomption de paiement des termes antérieurs.";
/// Ouvertures des règles CSS de la page imprimée et de l'affichage à l'écran ;
/// l'accolade évite de confondre la règle avec sa mention dans un commentaire.
const PAGE_RULE: &str = "@page {";
const SCREEN_RULE: &str = "@media screen {";
/// Tentatives de sortie du contexte texte, y compris depuis le bloc `<style>`.
const MARKUP_INJECTIONS: [&str; 2] = [
    "\"><script>alert(1)</script>",
    "</style><script>alert(1)</script>",
];

fn assert_is_std_error<ErrorType: std::error::Error + Send + Sync + 'static>() {}

fn render_with_signature(signature_data_uri: &str) -> Result<String, TemplateError> {
    render_html(
        STANDARD_TEMPLATE_ID,
        &sample_receipt(),
        &sample_issue(),
        Some(signature_data_uri),
    )
}

/// Texte d'une règle CSS, de son sélecteur à la première accolade fermante.
fn css_rule<'html>(html: &'html str, selector: &str) -> &'html str {
    let start = html
        .find(selector)
        .unwrap_or_else(|| panic!("missing CSS rule `{selector}`"));
    let length = html[start..]
        .find('}')
        .unwrap_or_else(|| panic!("unclosed CSS rule `{selector}`"));
    &html[start..start + length]
}

/// Marges haute et basse déclarées par le raccourci `margin` d'une règle CSS.
fn vertical_margins<'html>(rule: &'html str, selector: &str) -> (&'html str, &'html str) {
    let value_start = rule
        .find("margin:")
        .unwrap_or_else(|| panic!("`{selector}` must set a margin"))
        + "margin:".len();
    let value_length = rule[value_start..]
        .find(';')
        .unwrap_or_else(|| panic!("`{selector}` margin must end with a semicolon"));
    let values: Vec<&str> = rule[value_start..value_start + value_length]
        .split_whitespace()
        .collect();
    match values.as_slice() {
        [all] => (all, all),
        [vertical, _] => (vertical, vertical),
        [top, _, bottom] | [top, _, bottom, _] => (top, bottom),
        _ => panic!("`{selector}` margin has an invalid value count: {values:?}"),
    }
}

fn assert_each_signature_is_invalid(results: &[Result<String, TemplateError>]) {
    for result in results {
        assert!(
            matches!(result, Err(TemplateError::InvalidSignature)),
            "signature should be rejected, got {result:?}"
        );
    }
}

#[test]
fn given_crate_when_inspecting_public_api_then_exposes_listing_rendering_and_error() {
    // Arrange
    let listing: TemplateListing = list_templates;
    let rendering: HtmlRendering = render_html;

    // Act
    assert_is_std_error::<TemplateError>();

    // Assert
    let _ = (listing, rendering);
}

#[test]
fn given_catalog_when_listing_templates_then_only_standard_template_is_listed() {
    // Arrange
    let expected_templates = vec![TemplateInfo {
        id: STANDARD_TEMPLATE_ID,
        label: STANDARD_TEMPLATE_LABEL,
    }];

    // Act
    let templates = list_templates();

    // Assert
    assert_eq!(templates, expected_templates);
}

#[test]
fn given_catalog_when_listing_templates_twice_then_both_listings_are_identical() {
    // Arrange
    let first_listing = list_templates();

    // Act
    let second_listing = list_templates();

    // Assert
    assert_eq!(first_listing, second_listing);
}

#[test]
fn given_each_listed_template_when_rendering_then_rendering_succeeds() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let results: Vec<_> = list_templates()
        .into_iter()
        .map(|template| render_html(template.id, &receipt, &sample_issue(), None))
        .collect();

    // Assert
    assert!(results.iter().all(Result::is_ok), "{results:?}");
}

#[test]
fn given_receipt_when_rendering_standard_then_parties_appear() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    for expected in [LANDLORD_NAME, TENANT_NAME] {
        assert!(html.contains(expected), "missing `{expected}`");
    }
}

#[test]
fn given_receipt_when_rendering_standard_then_each_address_shows_its_street_above_postal_code_and_city()
 {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    for (street, postal_code, city) in [
        (LANDLORD_STREET, LANDLORD_POSTAL_CODE, LANDLORD_CITY),
        (TENANT_STREET, TENANT_POSTAL_CODE, TENANT_CITY),
        (PROPERTY_STREET, PROPERTY_POSTAL_CODE, PROPERTY_CITY),
    ] {
        let expected = format!("{street}<br>{postal_code} {city}");
        assert!(html.contains(&expected), "missing `{expected}`");
    }
}

#[test]
fn given_receipt_when_rendering_standard_then_statement_writes_property_address_on_one_line() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    let expected =
        format!("pour le logement sis {PROPERTY_STREET}, {PROPERTY_POSTAL_CODE} {PROPERTY_CITY},");
    assert!(html.contains(&expected), "missing `{expected}`");
}

#[test]
fn given_receipt_when_rendering_standard_then_tenant_email_is_visible() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains(TENANT_EMAIL));
}

#[test]
fn given_receipt_when_rendering_standard_then_period_and_payment_dates_appear() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    for expected in ["01/10/2026", "31/10/2026", "05/10/2026"] {
        assert!(html.contains(expected), "missing `{expected}`");
    }
}

#[test]
fn given_receipt_when_rendering_standard_then_rent_charges_and_total_appear() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    for expected in [FORMATTED_RENT, FORMATTED_CHARGES, FORMATTED_TOTAL] {
        assert!(html.contains(expected), "missing `{expected}`");
    }
}

#[test]
fn given_receipt_when_rendering_standard_then_total_in_words_appears() {
    // Arrange
    let receipt = sample_receipt();
    let total_in_words = euro_amount_to_words(RENT_CENTS + CHARGES_CENTS).unwrap();

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains(&total_in_words), "missing `{total_in_words}`");
}

#[test]
fn given_receipt_when_rendering_standard_then_receipt_formula_appears() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    for expected in [
        "déclare avoir reçu de la part de",
        "au titre du loyer et des charges",
        "pour le logement sis",
        "en donne quittance, sous réserve de tous ses droits",
    ] {
        assert!(html.contains(expected), "missing `{expected}`");
    }
}

#[test]
fn given_markup_in_user_input_when_rendering_then_it_is_escaped() {
    // Arrange
    let receipt = receipt_from(ReceiptInput {
        tenant_name: "<script>alert(1)</script>".to_owned(),
        property_address: address(
            "<b>12 rue des Lilas</b>",
            PROPERTY_POSTAL_CODE,
            PROPERTY_CITY,
        ),
        ..sample_input()
    });

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(!html.contains("<script>"));
    assert!(!html.contains("<b>"));
    assert!(html.contains("&lt;script&gt;"));
    assert!(html.contains("&lt;b&gt;"));
}

#[test]
fn given_unknown_template_id_when_rendering_then_template_is_unknown() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let result = render_html("inconnu", &receipt, &sample_issue(), None);

    // Assert
    assert!(matches!(result, Err(TemplateError::UnknownTemplate(_))));
}

#[test]
fn given_signature_data_uri_when_rendering_then_signature_image_is_embedded() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_html(
        STANDARD_TEMPLATE_ID,
        &receipt,
        &sample_issue(),
        Some(SIGNATURE_DATA_URI),
    )
    .unwrap();

    // Assert
    assert_eq!(html.matches("<img").count(), 1);
    assert!(html.contains("src=\"data:image"));
}

#[test]
fn given_no_signature_when_rendering_then_no_image_is_rendered() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(!html.contains("<img"));
}

#[test]
fn given_signature_pointing_to_remote_url_when_rendering_then_signature_is_invalid() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let result = render_html(
        STANDARD_TEMPLATE_ID,
        &receipt,
        &sample_issue(),
        Some("https://example.fr/signature.png"),
    );

    // Assert
    assert!(matches!(result, Err(TemplateError::InvalidSignature)));
}

#[test]
fn given_zero_amounts_when_rendering_then_amounts_read_zero_euros() {
    // Arrange
    let receipt = receipt_with_amounts(0, 0);

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains("0,00\u{a0}€"));
}

#[test]
fn given_amount_below_one_euro_when_rendering_then_cents_are_zero_padded() {
    // Arrange
    let receipt = receipt_with_amounts(5, 0);

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains("0,05\u{a0}€"));
}

#[test]
fn given_amount_above_one_thousand_euros_when_rendering_then_thousands_are_grouped() {
    // Arrange
    let receipt = receipt_with_amounts(123_456, 0);

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains("1\u{202f}234,56\u{a0}€"));
}

#[test]
fn given_amount_above_one_million_euros_when_rendering_then_every_group_is_separated() {
    // Arrange
    let receipt = receipt_with_amounts(123_456_789, 0);

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains("1\u{202f}234\u{202f}567,89\u{a0}€"));
}

#[test]
fn given_round_thousand_when_rendering_then_trailing_groups_keep_their_zeros() {
    // Arrange
    let receipt = receipt_with_amounts(100_000, 0);

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains("1\u{202f}000,00\u{a0}€"));
}

#[test]
fn given_single_digit_days_and_months_when_rendering_then_dates_are_zero_padded() {
    // Arrange
    let receipt = receipt_from(ReceiptInput {
        period_start: date!(2026 - 02 - 01),
        period_end: date!(2026 - 02 - 09),
        payment_date: date!(2026 - 03 - 05),
        ..sample_input()
    });

    // Act
    let html = render_standard(&receipt);

    // Assert
    for expected in ["01/02/2026", "09/02/2026", "05/03/2026"] {
        assert!(html.contains(expected), "missing `{expected}`");
    }
}

#[test]
fn given_total_beyond_words_limit_when_rendering_then_amount_in_words_fails() {
    // Arrange
    let receipt = receipt_with_amounts((MAX_VALUE + 1) * CENTS_PER_EURO, 0);

    // Act
    let result = render_html(STANDARD_TEMPLATE_ID, &receipt, &sample_issue(), None);

    // Assert
    assert!(matches!(result, Err(TemplateError::AmountInWords(_))));
}

#[test]
fn given_signed_receipt_when_rendering_then_html_loads_no_script_nor_external_resource() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_html(
        STANDARD_TEMPLATE_ID,
        &receipt,
        &sample_issue(),
        Some(SIGNATURE_DATA_URI),
    )
    .unwrap();

    // Assert
    for forbidden in [
        "<script", "<link", "href=", "url(", "@import", "http:", "https:",
    ] {
        assert!(!html.contains(forbidden), "found `{forbidden}`");
    }
    assert_eq!(
        html.matches("src=").count(),
        html.matches("src=\"data:").count()
    );
}

#[test]
fn given_receipt_when_rendering_then_document_is_a_standalone_a4_page() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.starts_with("<!DOCTYPE html>"));
    assert!(html.contains("<meta charset=\"utf-8\">"));
    assert!(html.contains("<style>"));
    assert!(html.contains("size: A4"));
}

#[test]
fn given_receipt_when_rendering_standard_then_landlord_email_is_visible() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains(LANDLORD_EMAIL));
}

#[test]
fn given_receipt_when_rendering_standard_then_charges_are_labelled_as_flat_rate() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains("Forfait de charges"));
}

#[test]
fn given_receipt_when_rendering_standard_then_legal_notice_appears() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    assert!(html.contains(LEGAL_NOTICE));
}

#[test]
fn given_markup_in_each_text_field_when_rendering_then_no_script_is_injected() {
    // Arrange
    let mut receipts = Vec::new();
    for injection in MARKUP_INJECTIONS {
        let injected_street = |address: AddressInput| AddressInput {
            street: injection.to_owned(),
            ..address
        };
        let injected_city = |address: AddressInput| AddressInput {
            city: injection.to_owned(),
            ..address
        };
        receipts.push(receipt_with_landlord(injection, &landlord_address()));
        receipts.push(receipt_with_landlord(
            LANDLORD_NAME,
            &injected_street(landlord_address()),
        ));
        receipts.push(receipt_with_landlord(
            LANDLORD_NAME,
            &injected_city(landlord_address()),
        ));
        receipts.push(receipt_from(ReceiptInput {
            tenant_name: injection.to_owned(),
            ..sample_input()
        }));
        for tenant_address in [
            injected_street(tenant_address()),
            injected_city(tenant_address()),
        ] {
            receipts.push(receipt_from(ReceiptInput {
                tenant_address,
                ..sample_input()
            }));
        }
        for property_address in [
            injected_street(property_address()),
            injected_city(property_address()),
        ] {
            receipts.push(receipt_from(ReceiptInput {
                property_address,
                ..sample_input()
            }));
        }
    }

    // Act
    let documents: Vec<String> = receipts.iter().map(render_standard).collect();

    // Assert
    for html in documents {
        assert!(!html.contains("<script"), "markup leaked into {html}");
    }
}

#[test]
fn given_signature_breaking_out_of_its_attribute_when_rendering_then_signature_is_invalid() {
    // Arrange
    let signature_data_uri = "data:image/png;base64,AAAA\" onerror=\"alert(1)";

    // Act
    let result = render_with_signature(signature_data_uri);

    // Assert
    assert!(matches!(result, Err(TemplateError::InvalidSignature)));
}

#[test]
fn given_svg_signature_when_rendering_then_signature_is_invalid() {
    // Arrange
    let signature_data_uri = "data:image/svg+xml,<svg onload=\"alert(1)\"></svg>";

    // Act
    let result = render_with_signature(signature_data_uri);

    // Assert
    assert!(matches!(result, Err(TemplateError::InvalidSignature)));
}

#[test]
fn given_png_signature_without_payload_when_rendering_then_signature_is_invalid() {
    // Arrange
    let signature_data_uri = "data:image/png;base64,";

    // Act
    let result = render_with_signature(signature_data_uri);

    // Assert
    assert!(matches!(result, Err(TemplateError::InvalidSignature)));
}

#[test]
fn given_png_signature_with_non_base64_payload_when_rendering_then_signature_is_invalid() {
    // Arrange
    let malformed_payloads = ["iVBO R0==", "iVBO-_w=", "AAA", "A=AA", "AA===", "éèàç"];

    // Act
    let results: Vec<_> = malformed_payloads
        .iter()
        .map(|payload| render_with_signature(&format!("data:image/png;base64,{payload}")))
        .collect();

    // Assert
    assert_each_signature_is_invalid(&results);
}

#[test]
fn given_non_image_uris_when_rendering_then_each_signature_is_invalid() {
    // Arrange
    let non_image_uris = [
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "data:image/jpeg;base64,AAAA",
    ];

    // Act
    let results: Vec<_> = non_image_uris
        .iter()
        .map(|uri| render_with_signature(uri))
        .collect();

    // Assert
    assert_each_signature_is_invalid(&results);
}

#[test]
fn given_padded_png_payloads_when_rendering_then_each_signature_is_accepted() {
    // Arrange
    let payloads = ["AAAA", "AAA=", "AA==", "ab+/Zz09"];

    // Act
    let results: Vec<_> = payloads
        .iter()
        .map(|payload| render_with_signature(&format!("data:image/png;base64,{payload}")))
        .collect();

    // Assert
    assert!(results.iter().all(Result::is_ok), "{results:?}");
}

#[test]
fn given_issue_details_when_rendering_then_place_and_date_appear() {
    // Arrange
    let receipt = sample_receipt();

    // Act
    let html = render_standard(&receipt);

    // Assert
    let expected = format!("Fait à {ISSUE_PLACE}, le 06/10/2026");
    assert!(html.contains(&expected), "missing `{expected}`");
}

#[test]
fn given_markup_in_issue_place_when_rendering_then_it_is_escaped() {
    // Arrange
    let receipt = sample_receipt();
    let issue = issue_on("<b>Lyon</b>", date!(2026 - 10 - 06));

    // Act
    let html = render_html(STANDARD_TEMPLATE_ID, &receipt, &issue, None).unwrap();

    // Assert
    assert!(!html.contains("<b>"));
    assert!(html.contains("Fait à &lt;b&gt;Lyon"));
}

#[test]
fn given_single_digit_issue_day_and_month_when_rendering_then_issue_date_is_zero_padded() {
    // Arrange
    let receipt = sample_receipt();
    let issue = issue_on(ISSUE_PLACE, date!(2026 - 03 - 05));

    // Act
    let html = render_html(STANDARD_TEMPLATE_ID, &receipt, &issue, None).unwrap();

    // Assert
    assert!(html.contains(", le 05/03/2026"));
}

#[test]
fn given_receipt_when_rendering_then_screen_display_keeps_the_printed_page_margin() {
    let receipt = sample_receipt();

    let html = render_standard(&receipt);

    let page_margins = vertical_margins(css_rule(&html, PAGE_RULE), PAGE_RULE);
    let screen_margins = vertical_margins(css_rule(&html, SCREEN_RULE), SCREEN_RULE);
    assert_eq!(screen_margins, page_margins);
}
