import { describe, expect, it } from "vitest";

import { isoDateToFrenchDate } from "./iso-date-to-french-date";

describe("isoDateToFrenchDate", () => {
  it("writes the day, the month and the year as typed in the form", () => {
    const frenchDate = isoDateToFrenchDate("2026-02-05");

    expect(frenchDate).toBe("05/02/2026");
  });

  it.each(["2026-02-30", "05/02/2026", ""])("rejects the invalid ISO date %j", (isoDate) => {
    const convert = (): string => isoDateToFrenchDate(isoDate);

    expect(convert).toThrow("[UI_INVALID_ISO_DATE]");
  });
});
