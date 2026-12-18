import { afterEach, describe, expect, it, vi } from "vitest";
import { resetInstanceConfig } from "../src/lib/instance-config";
import { getTimezoneOffset, isDST, toUTC, toZonedDateTime } from "../src/lib/timezone";

afterEach(() => {
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

describe("timezone utilities", () => {
  it("returns CET offset in winter", () => {
    const date = new Date("2024-01-15T12:00:00Z");
    expect(getTimezoneOffset(date)).toBe(60);
    expect(isDST(date)).toBe(false);
  });

  it("returns CEST offset in summer", () => {
    const date = new Date("2024-07-15T12:00:00Z");
    expect(getTimezoneOffset(date)).toBe(120);
    expect(isDST(date)).toBe(true);
  });

  it("formats Europe/Madrid display with offset", () => {
    const date = new Date("2024-01-15T09:15:00Z");
    const formatted = toZonedDateTime(date);
    expect(formatted).toContain("2024-01-15");
    expect(formatted).toContain("10:15:00");
    expect(formatted).toContain("CET");
    expect(formatted).toContain("(+01:00)");
  });

  it("round-trips local time through UTC storage", () => {
    const localDate = new Date("2024-01-15T10:15:00+01:00");
    const stored = toUTC(localDate);
    const formatted = toZonedDateTime(stored);
    expect(formatted).toContain("10:15:00");
    expect(formatted).toContain("CET");
  });

  it("handles invalid dates safely", () => {
    const invalid = new Date("invalid");
    expect(Number.isNaN(toUTC(invalid).getTime())).toBe(true);
    expect(toZonedDateTime(invalid)).toBe("Invalid date");
  });

  it("formats Atlantic/Canary with its own offset and DST rules", () => {
    const winter = new Date("2024-01-15T09:15:00Z");
    const summer = new Date("2024-07-15T09:15:00Z");

    expect(getTimezoneOffset(winter, "Atlantic/Canary")).toBe(0);
    expect(getTimezoneOffset(summer, "Atlantic/Canary")).toBe(60);
    expect(isDST(winter, "Atlantic/Canary")).toBe(false);
    expect(isDST(summer, "Atlantic/Canary")).toBe(true);

    const formatted = toZonedDateTime(winter, "Atlantic/Canary");
    expect(formatted).toContain("2024-01-15");
    expect(formatted).toContain("09:15:00");
    expect(formatted).toContain("WET");
    expect(formatted).toContain("(+00:00)");
  });

  it("formats a non-ES timezone and reflects the configured instance timezone", () => {
    const winter = new Date("2024-01-15T09:15:00Z");
    const summer = new Date("2024-07-15T09:15:00Z");

    expect(getTimezoneOffset(winter, "America/New_York")).toBe(-300);
    expect(getTimezoneOffset(summer, "America/New_York")).toBe(-240);
    expect(toZonedDateTime(winter, "America/New_York")).toContain("04:15:00");

    vi.stubEnv("CITY", "las_palmas");
    vi.stubEnv("TIMEZONE", "Atlantic/Canary");
    resetInstanceConfig();
    expect(toZonedDateTime(winter)).toContain("09:15:00");

    vi.stubEnv("TIMEZONE", "America/New_York");
    resetInstanceConfig();
    expect(toZonedDateTime(winter)).toContain("04:15:00");
  });
});
