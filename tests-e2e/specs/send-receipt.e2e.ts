import assert from "node:assert/strict";

import { fillReceiptForm } from "../support/fill-receipt-form";
import { MAILPIT_CLIENT } from "../support/mailpit-client";
import { openReceiptScreen } from "../support/open-receipt-screen";
import { SAMPLE_RECEIPT } from "../support/sample-receipt";
import { TEST_LANDLORD } from "../support/test-landlord";
import { TIMEOUTS_MS } from "../support/timeouts-ms";
import { waitForSingleMessage } from "../support/wait-for-single-message";

const PDF_SIGNATURE = "%PDF-";
const BLIND_COPY_OPTION_SELECTOR = "#blind-copy";
const BLIND_COPY_NOTICE = "Une copie cachée vous a été adressée pour vos archives.";

describe("sending a receipt", () => {
  beforeEach(async () => {
    await MAILPIT_CLIENT.deleteAllMessages();
  });

  it("previews the entered receipt, then mails it as a PDF to the tenant only, without Bcc by default", async () => {
    const { entries } = SAMPLE_RECEIPT;
    await openReceiptScreen();
    await fillReceiptForm(entries);

    await $("#preview-button").click();

    const previewFrame = $("#preview-frame");
    await $("#preview-page").waitForDisplayed({ timeout: TIMEOUTS_MS.preview });
    const previewHtml = await previewFrame.getAttribute("srcdoc");
    assert.ok(previewHtml !== null, "the preview frame should hold the receipt HTML");
    [
      entries.tenantName,
      `${entries.tenantStreet}<br>${entries.tenantPostalCode} ${entries.tenantCity}`,
      entries.tenantEmail,
      `${entries.propertyStreet}<br>${entries.propertyPostalCode} ${entries.propertyCity}`,
      `sis ${entries.propertyStreet}, ${entries.propertyPostalCode} ${entries.propertyCity},`,
      entries.periodStart,
      entries.periodEnd,
      entries.paymentDate,
      SAMPLE_RECEIPT.expectedRent,
      SAMPLE_RECEIPT.expectedCharges,
      SAMPLE_RECEIPT.expectedTotal,
      TEST_LANDLORD.name,
      `${TEST_LANDLORD.street}<br>${TEST_LANDLORD.postalCode} ${TEST_LANDLORD.city}`,
    ].forEach((expected) => {
      assert.ok(previewHtml.includes(expected), `the preview should show ${expected}`);
    });

    const sendButton = $("#send-button");
    await sendButton.waitForEnabled({ timeout: TIMEOUTS_MS.preview });
    await sendButton.click();
    const sendSuccess = $("#send-success");
    await sendSuccess.waitForDisplayed({ timeout: TIMEOUTS_MS.send });
    assert.ok(
      !(await sendSuccess.getText()).includes(BLIND_COPY_NOTICE),
      "the success banner should not mention a blind copy",
    );

    const message = await waitForSingleMessage();
    assert.deepEqual(message.toAddresses, [entries.tenantEmail]);
    assert.deepEqual(message.bccAddresses, []);
    assert.equal(message.fromAddress, TEST_LANDLORD.email);
    assert.ok(
      message.subject.includes("octobre 2026"),
      `subject names the period: ${message.subject}`,
    );

    assert.equal(message.attachments.length, 1, "the receipt should be the only attachment");
    const [attachment] = message.attachments;
    assert.ok(attachment !== undefined);
    assert.equal(attachment.fileName, SAMPLE_RECEIPT.expectedAttachmentName);
    assert.equal(attachment.contentType, "application/pdf");
    assert.ok(attachment.size > 0, "the PDF attachment should not be empty");
    const pdf = await MAILPIT_CLIENT.getAttachmentContent({
      messageId: message.id,
      partId: attachment.partId,
    });
    assert.equal(
      new TextDecoder().decode(pdf.subarray(0, PDF_SIGNATURE.length)),
      PDF_SIGNATURE,
      "the attachment should be a PDF document",
    );
  });

  it("mails the receipt with the landlord in Bcc when the blind copy option is checked", async () => {
    const { entries } = SAMPLE_RECEIPT;
    await openReceiptScreen();
    await fillReceiptForm(entries);
    await $("#preview-button").click();
    const sendButton = $("#send-button");
    await sendButton.waitForEnabled({ timeout: TIMEOUTS_MS.preview });

    await $(BLIND_COPY_OPTION_SELECTOR).click();
    await sendButton.click();

    const sendSuccess = $("#send-success");
    await sendSuccess.waitForDisplayed({ timeout: TIMEOUTS_MS.send });
    assert.ok(
      (await sendSuccess.getText()).includes(BLIND_COPY_NOTICE),
      "the success banner should mention the blind copy",
    );
    const message = await waitForSingleMessage();
    assert.deepEqual(message.toAddresses, [entries.tenantEmail]);
    assert.deepEqual(message.bccAddresses, [TEST_LANDLORD.email]);
  });
});
