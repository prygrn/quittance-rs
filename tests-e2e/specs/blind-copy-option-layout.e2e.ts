import assert from "node:assert/strict";

import { fillReceiptForm } from "../support/fill-receipt-form";
import { openReceiptScreen } from "../support/open-receipt-screen";
import { SAMPLE_RECEIPT } from "../support/sample-receipt";
import { TIMEOUTS_MS } from "../support/timeouts-ms";

/** Écart toléré entre deux bords censés coïncider, pour absorber l'arrondi des pixels. */
const ALIGNMENT_TOLERANCE_PX = 1;

/** Une case native reste petite ; étirée par une règle de champ texte, elle occuperait la ligne. */
const MAXIMUM_CHECKBOX_WIDTH_PX = 24;

/** Une ligne de texte tient sous ce multiple de la hauteur de « À : … » ; deux lignes le dépassent. */
const SINGLE_LINE_HEIGHT_RATIO = 1.8;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

/** Boîte de l'élément telle que WebKit l'a mise en page. */
async function boxOf(selector: string): Promise<Box> {
  const element = $(selector);
  const { x, y } = await element.getLocation();
  const { width, height } = await element.getSize();
  return { left: x, top: y, right: x + width, bottom: y + height, width, height };
}

describe("laying out the blind copy option", () => {
  it("shows the checkbox then its label on one line under the recipient, left-aligned with it", async () => {
    await openReceiptScreen();
    await fillReceiptForm(SAMPLE_RECEIPT.entries);

    await $("#preview-button").click();

    await $("#recipient-line").waitForDisplayed({ timeout: TIMEOUTS_MS.preview });
    const line = await boxOf("#recipient-line");
    const recipient = await boxOf("#recipient-line > span");
    const option = await boxOf(".blind-copy-option");
    const checkbox = await boxOf("#blind-copy");

    assert.ok(
      option.top >= recipient.bottom - ALIGNMENT_TOLERANCE_PX,
      `the option should sit under the recipient: ${JSON.stringify({ option, recipient })}`,
    );
    assert.ok(
      Math.abs(option.left - recipient.left) <= ALIGNMENT_TOLERANCE_PX &&
        Math.abs(checkbox.left - option.left) <= ALIGNMENT_TOLERANCE_PX,
      `the checkbox should start the option, left-aligned with the recipient: ${JSON.stringify({ checkbox, option, recipient })}`,
    );
    assert.ok(
      checkbox.width <= MAXIMUM_CHECKBOX_WIDTH_PX,
      `the checkbox should keep its native size: ${JSON.stringify(checkbox)}`,
    );
    assert.ok(
      option.height < recipient.height * SINGLE_LINE_HEIGHT_RATIO,
      `the option should hold on one line: ${JSON.stringify({ option, recipient })}`,
    );
    assert.ok(
      option.left >= line.left - ALIGNMENT_TOLERANCE_PX &&
        option.right <= line.right + ALIGNMENT_TOLERANCE_PX,
      `the option should stay within the recipient line: ${JSON.stringify({ option, line })}`,
    );
  });
});
