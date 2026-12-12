import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { lateStatusForDue, rentbookDetailLine } from "@/lib/rentbookLate";
import { RentbookDuesList, type RentbookDueRow } from "@/components/tenants/RentbookDuesList";

const today = new Date(2026, 11, 12);

describe("rentbook late status", () => {
  it("counts days from the due date when daysOverdue is missing", () => {
    const late = lateStatusForDue({ isOverdue: true, daysOverdue: undefined, dueDate: "2026-12-01" }, today);
    expect(late.label).toBe("Late by 11 days");
    expect(late.days).toBe(11);
    expect(late.label).not.toMatch(/undefined/);
    expect(
      lateStatusForDue({ isOverdue: true, dueDate: "2026-12-01T18:30:00.000Z" }, today).label,
    ).toBe("Late by 11 days");
  });

  it("does not print undefined when the due is flagged late without a date or count", () => {
    const late = lateStatusForDue({ isOverdue: true, daysOverdue: undefined, dueDate: null }, today);
    expect(late.label).toBe("Overdue");
    expect(late.label).not.toMatch(/undefined|NaN/);
  });

  it("keeps on-schedule dues off the late label", () => {
    expect(lateStatusForDue({ isOverdue: false, daysOverdue: undefined }, today).label).toBe("On schedule");
  });

  it("prefers an explicit day count, including a singular day", () => {
    expect(lateStatusForDue({ isOverdue: true, daysOverdue: 4, dueDate: "2026-12-01" }, today).label).toBe(
      "Late by 4 days",
    );
    expect(lateStatusForDue({ isOverdue: true, daysOverdue: 1 }, today).label).toBe("Late by 1 day");
  });

  it("uses the billing-cycle fallback only when the line has no count and no date", () => {
    expect(lateStatusForDue({ isOverdue: true, fallbackDays: 6 }, today).label).toBe("Late by 6 days");
  });

  it("drops broken generated subtitles", () => {
    expect(rentbookDetailLine("Late by undefined days")).toBe("");
    expect(rentbookDetailLine("On schedule")).toBe("");
    expect(rentbookDetailLine("Due on 1 Dec")).toBe("");
    expect(rentbookDetailLine("One-time refundable deposit")).toBe("One-time refundable deposit");
  });
});

describe("RentbookDuesList", () => {
  const row: RentbookDueRow = {
    id: "rent-2026-12",
    amount: 100,
    formattedAmount: "₹100",
    category: "December 2026 Rent",
    subtitle: "",
    dueDate: "01 Dec 2026",
    addedBy: "Owner",
    isOverdue: true,
    lateLabel: "Late by 11 days",
    canDelete: false,
  };

  it("renders a stacked card with one late label and no table", () => {
    const { container } = render(
      <RentbookDuesList rows={[row]} onShare={() => {}} onWhatsApp={() => {}} onRecord={() => {}} onDelete={() => {}} />,
    );
    expect(screen.getByText("December 2026 Rent")).toBeInTheDocument();
    expect(screen.getByText("Late by 11 days")).toBeInTheDocument();
    expect(screen.getByText(/Due 01 Dec 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).toBeNull();
    expect(container.querySelector("table")).toBeNull();
    expect(container.querySelector(".overflow-x-auto")).toBeNull();
  });
});
