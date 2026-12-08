import assert from "node:assert/strict";

import { openReceiptScreen } from "../support/open-receipt-screen";

const SELECT_IDS = ["tenant-profile", "template", "period-month", "period-year"] as const;

/** Champ texte de référence pour le fond des listes. */
const TEXT_FIELD_ID = "tenant-name";

/**
 * Fond calculé d'une liste et du champ texte, et image de fond (la flèche) de la liste, quand
 * le formulaire est verrouillé, comme pendant l'envoi.
 */
const LOCKED_STYLE_SCRIPT = `
  const formControls = document.getElementById("form-controls");
  formControls.disabled = true;
  const select = getComputedStyle(document.getElementById(arguments[0]));
  const style = {
    selectBackground: select.backgroundColor,
    selectArrow: select.backgroundImage,
    textFieldBackground: getComputedStyle(document.getElementById(arguments[1])).backgroundColor,
  };
  formControls.disabled = false;
  return style;
`;

interface LockedStyle {
  readonly selectBackground: string;
  readonly selectArrow: string;
  readonly textFieldBackground: string;
}

// Sans le DOM dans ses types, `browser.execute` type mal le résultat d'un script : il est relu ici.
async function lockedStyleOf(id: string): Promise<LockedStyle> {
  const style: unknown = await browser.execute(LOCKED_STYLE_SCRIPT, id, TEXT_FIELD_ID);
  const { selectBackground, selectArrow, textFieldBackground } = (style ?? {}) as Partial<
    Record<string, unknown>
  >;
  if (
    typeof selectBackground !== "string" ||
    typeof selectArrow !== "string" ||
    typeof textFieldBackground !== "string"
  ) {
    throw new Error(
      `[E2E_UNEXPECTED_SCRIPT_RESULT] locked style of #${id}: ${JSON.stringify(style)}`,
    );
  }
  return { selectBackground, selectArrow, textFieldBackground };
}

async function backgroundOf(id: string): Promise<string | undefined> {
  return (await $(`#${id}`).getCSSProperty("background-color")).parsed.hex;
}

async function arrowOf(id: string): Promise<string> {
  return String((await $(`#${id}`).getCSSProperty("background-image")).value);
}

describe("styling the select lists", () => {
  it("paints every list like the text fields with its own arrow, and greys it only when locked", async () => {
    await openReceiptScreen();

    for (const id of SELECT_IDS) {
      // Un thème natif peint son propre fond gris par-dessus `background-color` : la liste doit
      // renoncer à l'apparence native pour afficher le fond des champs texte.
      assert.equal((await $(`#${id}`).getCSSProperty("appearance")).value, "none", `#${id}`);
      assert.equal(await backgroundOf(id), await backgroundOf(TEXT_FIELD_ID), `#${id}`);
      assert.notEqual(await arrowOf(id), "none", `#${id} arrow`);
      const locked = await lockedStyleOf(id);
      assert.equal(locked.selectBackground, locked.textFieldBackground, `#${id} when locked`);
      assert.notEqual(locked.selectArrow, "none", `#${id} arrow when locked`);
    }
  });
});
