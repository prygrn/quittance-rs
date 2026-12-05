import { afterEach, describe, expect, it, vi } from "vitest";

import { localCalendarMonth } from "./local-calendar-month";

describe("localCalendarMonth", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads the year and the month of the local date", () => {
    const date = new Date(2026, 8, 15, 12, 0);

    const calendarMonth = localCalendarMonth(date);

    expect(calendarMonth).toEqual({ year: 2026, month: 9 });
  });

  it.each([
    {
      timeZone: "Europe/Paris",
      description: "just after midnight on new year's day",
      instant: "2026-12-31T23:30:00Z",
      expected: { year: 2027, month: 1 },
    },
    {
      timeZone: "America/New_York",
      description: "just before midnight on the last day of the month",
      instant: "2026-11-01T03:30:00Z",
      expected: { year: 2026, month: 10 },
    },
  ])("reads the local month in $timeZone $description", ({ timeZone, instant, expected }) => {
    vi.stubEnv("TZ", timeZone);
    const date = new Date(instant);

    const calendarMonth = localCalendarMonth(date);

    expect(calendarMonth).toEqual(expected);
  });

  it("rejects an invalid date", () => {
    const date = new Date(Number.NaN);

    const read = (): unknown => localCalendarMonth(date);

    expect(read).toThrow("[UI_INVALID_CLOCK_DATE]");
  });
});
