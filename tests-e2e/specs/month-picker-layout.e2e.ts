import assert from "node:assert/strict";

import { openReceiptScreen } from "../support/open-receipt-screen";

/** Écart toléré entre deux largeurs, pour absorber l'arrondi des pixels. */
const WIDTH_TOLERANCE_PX = 1;

const PERIOD_SELECT_IDS = ["period-month", "period-year"] as const;

/** Champ texte de référence pour le fond des listes. */
const TEXT_FIELD_ID = "tenant-name";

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

/** Fonds calculés d'une liste et du champ texte quand le formulaire est verrouillé, comme pendant l'envoi. */
const LOCKED_BACKGROUNDS_SCRIPT = `
  const formControls = document.getElementById("form-controls");
  formControls.disabled = true;
  const backgrounds = {
    select: getComputedStyle(document.getElementById(arguments[0])).backgroundColor,
    textField: getComputedStyle(document.getElementById(arguments[1])).backgroundColor,
  };
  formControls.disabled = false;
  return backgrounds;
`;

interface LockedBackgrounds {
  readonly select: string;
  readonly textField: string;
}

// Sans le DOM dans ses types, `browser.execute` type mal le résultat d'un script : il est relu ici.
async function naturalWidthOf(id: string): Promise<number> {
  const width: unknown = await browser.execute(NATURAL_WIDTH_SCRIPT, id);
  if (typeof width !== "number") {
    throw new Error(`[E2E_UNEXPECTED_SCRIPT_RESULT] natural width of #${id}: ${String(width)}`);
  }
  return width;
}

async function lockedBackgroundsOf(id: string): Promise<LockedBackgrounds> {
  const backgrounds: unknown = await browser.execute(LOCKED_BACKGROUNDS_SCRIPT, id, TEXT_FIELD_ID);
  const { select, textField } = (backgrounds ?? {}) as Partial<Record<string, unknown>>;
  if (typeof select !== "string" || typeof textField !== "string") {
    throw new Error(
      `[E2E_UNEXPECTED_SCRIPT_RESULT] locked backgrounds of #${id}: ${JSON.stringify(backgrounds)}`,
    );
  }
  return { select, textField };
}

async function backgroundOf(id: string): Promise<string | undefined> {
  return (await $(`#${id}`).getCSSProperty("background-color")).parsed.hex;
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

  it("paints the month and year lists like the text fields, and greys them only when locked", async () => {
    await openReceiptScreen();

    for (const id of PERIOD_SELECT_IDS) {
      // Un thème natif peint son propre fond gris par-dessus `background-color` : la liste doit
      // renoncer à l'apparence native pour afficher le fond des champs texte.
      assert.equal((await $(`#${id}`).getCSSProperty("appearance")).value, "none", `#${id}`);
      assert.equal(await backgroundOf(id), await backgroundOf(TEXT_FIELD_ID), `#${id}`);
      const locked = await lockedBackgroundsOf(id);
      assert.equal(locked.select, locked.textField, `#${id} when locked`);
    }
  });
});
