import assert from "node:assert/strict";

import { fillReceiptForm } from "../support/fill-receipt-form";
import { MAILPIT_CLIENT } from "../support/mailpit-client";
import { openReceiptScreen } from "../support/open-receipt-screen";
import { SAMPLE_RECEIPT } from "../support/sample-receipt";
import { TIMEOUTS_MS } from "../support/timeouts-ms";
import { waitForSingleMessage } from "../support/wait-for-single-message";

interface CurrentMonthReceipt {
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly subjectPeriod: string;
  readonly attachmentName: string;
}

// Période attendue pour le mois local du jour, que l'app préremplit : bornes en jj/mm/aaaa,
// mois nommé en français dans l'objet du mail, pièce jointe nommée d'après le mois.
function currentMonthReceipt(today: Date): CurrentMonthReceipt {
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const lastDay = new Date(year, month, 0).getDate();
  const paddedMonth = String(month).padStart(2, "0");
  const monthName = new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(today);
  return {
    periodStart: `01/${paddedMonth}/${year}`,
    periodEnd: `${String(lastDay).padStart(2, "0")}/${paddedMonth}/${year}`,
    subjectPeriod: `${monthName} ${year}`,
    attachmentName: `quittance-${year}-${paddedMonth}.pdf`,
  };
}

describe("sending a receipt for the current month", () => {
  beforeEach(async () => {
    await MAILPIT_CLIENT.deleteAllMessages();
  });

  it("keeps the prefilled current month, then previews and mails the receipt from its first to its last day", async () => {
    const expected = currentMonthReceipt(new Date());
    const {
      tenantName,
      tenantStreet,
      tenantPostalCode,
      tenantCity,
      tenantEmail,
      propertyStreet,
      propertyPostalCode,
      propertyCity,
      rentAmount,
      chargesAmount,
      paymentDate,
    } = SAMPLE_RECEIPT.entries;
    await openReceiptScreen();
    await fillReceiptForm({
      tenantName,
      tenantStreet,
      tenantPostalCode,
      tenantCity,
      tenantEmail,
      propertyStreet,
      propertyPostalCode,
      propertyCity,
      rentAmount,
      chargesAmount,
      paymentDate,
    });

    await $("#preview-button").click();

    await $("#preview-page").waitForDisplayed({ timeout: TIMEOUTS_MS.preview });
    const previewHtml = await $("#preview-frame").getAttribute("srcdoc");
    assert.ok(previewHtml !== null, "the preview frame should hold the receipt HTML");
    [expected.periodStart, expected.periodEnd].forEach((bound) => {
      assert.ok(previewHtml.includes(bound), `the preview should show the period bound ${bound}`);
    });

    const sendButton = $("#send-button");
    await sendButton.waitForEnabled({ timeout: TIMEOUTS_MS.preview });
    await sendButton.click();
    await $("#send-success").waitForDisplayed({ timeout: TIMEOUTS_MS.send });

    const message = await waitForSingleMessage();
    assert.ok(
      message.subject.includes(expected.subjectPeriod),
      `subject names the current month: ${message.subject}`,
    );
    const [attachment] = message.attachments;
    assert.equal(attachment?.fileName, expected.attachmentName);
  });
});
