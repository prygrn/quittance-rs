import { describe, expect, it } from "vitest";

import { isFrenchPostalCode } from "./is-french-postal-code";

describe("isFrenchPostalCode", () => {
  it.each(["75011", "01000", "20000", "97411"])("accepts %j", (postalCode: string) => {
    // Act
    const result = isFrenchPostalCode(postalCode);

    // Assert
    expect(result).toBe(true);
  });

  it.each(["7501", "750111", "75 011", "75O11", "2A004", "-7501", "７５０１１", "٧٥٠١١", ""])(
    "rejects %j",
    (postalCode: string) => {
      // Act
      const result = isFrenchPostalCode(postalCode);

      // Assert
      expect(result).toBe(false);
    },
  );
});
