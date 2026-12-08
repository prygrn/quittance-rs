import assert from "node:assert/strict";

import { openReceiptScreen } from "../support/open-receipt-screen";

/** Écart toléré entre deux largeurs, pour absorber l'arrondi des pixels. */
const WIDTH_TOLERANCE_PX = 1;

const PERIOD_SELECT_IDS = ["period-month", "period-year"] as const;

/**
 * Largeur que WebKit donne à la liste laissée à sa taille naturelle : celle de sa plus longue
 * option, flèche et marges comprises. Une copie invisible évite de toucher à la vraie liste.
 */
const NATURAL_WIDTH_SCRIPT = `
  const select = document.getElementById(arguments[0]);
  const probe = select.cloneNode(true);
  probe.removeAttribute("id");
  probe.style.cssText = "position: absolute; visibility: hidden; width: auto;";
  select.parentElement.appendChild(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return width;
`;

// Sans le DOM dans ses types, `browser.execute` type mal le résultat d'un script : il est relu ici.
async function naturalWidthOf(id: string): Promise<number> {
  const width: unknown = await browser.execute(NATURAL_WIDTH_SCRIPT, id);
  if (typeof width !== "number") {
    throw new Error(`[E2E_UNEXPECTED_SCRIPT_RESULT] natural width of #${id}: ${String(width)}`);
  }
  return width;
}

describe("laying out the month picker", () => {
  it("shows every month and year name in full", async () => {
    await openReceiptScreen();

    for (const id of PERIOD_SELECT_IDS) {
      const { width } = await $(`#${id}`).getSize();
      const naturalWidth = await naturalWidthOf(id);
      assert.ok(
        width + WIDTH_TOLERANCE_PX >= naturalWidth,
        `#${id} should be wide enough for its longest option: ${JSON.stringify({ width, naturalWidth })}`,
      );
    }
  });
});
