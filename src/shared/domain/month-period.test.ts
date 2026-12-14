import { describe, expect, it } from "vitest";

import { type CalendarMonth, monthPeriod } from "./month-period";

describe("monthPeriod", () => {
  it.each([
    { name: "a 31-day month", year: 2026, month: 12, periodEnd: "2026-12-31" },
    { name: "a 30-day month", year: 2026, month: 9, periodEnd: "2026-09-30" },
    { name: "february of a common year", year: 2027, month: 2, periodEnd: "2027-02-28" },
    { name: "february of a leap year", year: 2028, month: 2, periodEnd: "2028-02-29" },
    { name: "february of a century year", year: 2100, month: 2, periodEnd: "2100-02-28" },
    { name: "february of a 400-year leap year", year: 2000, month: 2, periodEnd: "2000-02-29" },
  ])("spans $name from its first to its last day", ({ year, month, periodEnd }) => {
    const calendarMonth: CalendarMonth = { year, month };

    const period = monthPeriod(calendarMonth);

    const paddedMonth = String(month).padStart(2, "0");
    expect(period).toEqual({ periodStart: `${year}-${paddedMonth}-01`, periodEnd });
  });

  it.each([
    { name: "a month before january", year: 2026, month: 0 },
    { name: "a month after december", year: 2026, month: 13 },
    { name: "a fractional month", year: 2026, month: 1.5 },
    { name: "a missing month", year: 2026, month: Number.NaN },
    { name: "a missing year", year: Number.NaN, month: 1 },
    { name: "a year beyond four digits", year: 10_000, month: 1 },
  ])("rejects $name", ({ year, month }) => {
    const compute = (): unknown => monthPeriod({ year, month });

    expect(compute).toThrow("[UI_INVALID_CALENDAR_MONTH]");
  });
});
