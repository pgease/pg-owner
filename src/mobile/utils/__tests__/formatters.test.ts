import { describe, expect, it } from "vitest";
import { formatCount, formatDate, formatDateRange, formatINR, formatMonth, relativeTime } from "../formatters";

describe("formatINR", () => {
  it("formats basic integers with Indian grouping", () => {
    expect(formatINR(0)).toBe("₹0");
    expect(formatINR(999)).toBe("₹999");
    expect(formatINR(1000)).toBe("₹1,000");
    expect(formatINR(100000)).toBe("₹1,00,000");
    expect(formatINR(12345)).toBe("₹12,345");
    expect(formatINR(500169)).toBe("₹5,00,169");
    expect(formatINR(50016920)).toBe("₹5,00,16,920");
    expect(formatINR(1e7)).toBe("₹1,00,00,000");
  });

  it("preserves paise only when decimals exist", () => {
    expect(formatINR(50016.9)).toBe("₹50,016.90");
    expect(formatINR(12500.0)).toBe("₹12,500");
  });

  it("handles negative, null, undefined, and string inputs safely", () => {
    expect(formatINR(-1500)).toBe("-₹1,500");
    expect(formatINR(null)).toBe("₹0");
    expect(formatINR(undefined)).toBe("₹0");
    expect(formatINR("500169")).toBe("₹5,00,169");
    expect(formatINR("₹1,23,456")).toBe("₹1,23,456");
    expect(formatINR("not-a-number")).toBe("₹0");
  });

  it("always returns full Indian-grouped amounts even if compact: true is passed (R7-15)", () => {
    expect(formatINR(0, { compact: true })).toBe("₹0");
    expect(formatINR(999, { compact: true })).toBe("₹999");
    expect(formatINR(1000, { compact: true })).toBe("₹1,000");
    expect(formatINR(50016.9, { compact: true })).toBe("₹50,016.90");
    expect(formatINR(50016920, { compact: true })).toBe("₹5,00,16,920");
    expect(formatINR(-500000, { compact: true })).toBe("-₹5,00,000");
  });
});

describe("date helpers (R7-00)", () => {
  it("formats dates and date ranges in IST", () => {
    expect(formatDate("2026-12-16")).toBe("16 Dec 2026");
    expect(formatDate(null)).toBe("—");
    expect(formatDateRange("2026-12-01", "2026-12-31")).toBe("01 Dec – 31 Dec 2026");
    expect(formatDateRange("2026-11-28", "2027-01-05")).toBe("28 Nov 2026 – 05 Jan 2027");
    expect(formatMonth(12, 2026)).toBe("December 2026");
  });

  it("formats relativeTime for activity feeds", () => {
    const now = new Date("2026-12-16T10:00:00Z");
    expect(relativeTime("2026-12-16T09:59:40Z", now)).toBe("just now");
    expect(relativeTime("2026-12-16T08:00:00Z", now)).toBe("2 h ago");
    expect(relativeTime("2026-12-13T10:00:00Z", now)).toBe("3 d ago");
    expect(relativeTime("2026-12-01T10:00:00Z", now)).toBe("01 Dec 2026");
  });
});

describe("formatCount", () => {
  it("formats counts safely", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(123456)).toBe("1,23,456");
    expect(formatCount(null)).toBe("0");
    expect(formatCount("42")).toBe("42");
  });
});
