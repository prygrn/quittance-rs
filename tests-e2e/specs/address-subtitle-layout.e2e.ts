import assert from "node:assert/strict";

import { openReceiptScreen } from "../support/open-receipt-screen";

/** Sous-titre de chaque adresse et son premier champ. */
const ADDRESS_GROUPS = [
  { subtitle: "Adresse du locataire", streetId: "tenant-street" },
  { subtitle: "Adresse du logement", streetId: "property-street" },
] as const;

/** Champ placé juste au-dessus du groupe de l'adresse du locataire. */
const FIELD_ABOVE_TENANT_ADDRESS_ID = "tenant-name";

async function fontSizePx(selector: string): Promise<number> {
  const { parsed } = await $(selector).getCSSProperty("font-size");
  if (parsed.value === undefined) {
    throw new Error(`[E2E_MISSING_FONT_SIZE] ${selector} has no computed font size`);
  }
  return parsed.value;
}

async function bottomOf(selector: string): Promise<number> {
  const element = $(selector);
  const { y } = await element.getLocation();
  const { height } = await element.getSize();
  return y + height;
}

describe("laying out the address subtitles", () => {
  it("writes each address subtitle larger than its field labels", async () => {
    await openReceiptScreen();

    for (const group of ADDRESS_GROUPS) {
      const legend = `legend=${group.subtitle}`;
      const subtitleSize = await fontSizePx(legend);
      const labelSize = await fontSizePx(`label[for="${group.streetId}"]`);

      assert.ok(
        subtitleSize > labelSize,
        `"${group.subtitle}" (${subtitleSize}px) should be larger than its labels (${labelSize}px)`,
      );
    }
  });

  it("detaches the tenant address subtitle from the field above more than from its own fields", async () => {
    await openReceiptScreen();
    const [tenantGroup] = ADDRESS_GROUPS;
    const legend = $(`legend=${tenantGroup.subtitle}`);
    const legendTop = (await legend.getLocation()).y;
    const legendBottom = await bottomOf(`legend=${tenantGroup.subtitle}`);
    const spaceAbove = legendTop - (await bottomOf(`#${FIELD_ABOVE_TENANT_ADDRESS_ID}`));
    const spaceBelow =
      (await $(`label[for="${tenantGroup.streetId}"]`).getLocation()).y - legendBottom;

    assert.ok(
      spaceAbove > spaceBelow,
      `the subtitle should sit closer to its fields (${spaceBelow}px) than to the field above (${spaceAbove}px)`,
    );
  });
});
