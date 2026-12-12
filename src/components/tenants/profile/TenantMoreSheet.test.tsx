import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { pointerArmsHover, TenantMoreSheet } from "./TenantMoreSheet";
import type { TenantActionItem } from "./types";

function action(id: string, label: string, tone: TenantActionItem["tone"] = "default"): TenantActionItem {
  return {
    id,
    label,
    subtitle: id === "give_notice" ? "Book a future checkout" : undefined,
    tone,
    visible: true,
    onSelect: vi.fn(),
  };
}

const actions = [
  action("send_agreement_reminder", "Send agreement reminder"),
  action("give_notice", "Schedule leave (Give notice)", "amber"),
  action("mark_left", "Mark as left / Check out", "amber"),
  action("delete_tenant", "Delete tenant", "destructive"),
];

describe("pointerArmsHover", () => {
  it("does not highlight the resting point the sheet opens under", () => {
    const first = pointerArmsHover(false, null, { pointerType: "mouse", clientX: 180, clientY: 420 });
    expect(first.active).toBe(false);
    const still = pointerArmsHover(first.armed, first.origin, { pointerType: "mouse", clientX: 182, clientY: 422 });
    expect(still.active).toBe(false);
  });

  it("highlights only after the pointer travels", () => {
    const first = pointerArmsHover(false, null, { pointerType: "mouse", clientX: 180, clientY: 420 });
    const moved = pointerArmsHover(first.armed, first.origin, { pointerType: "mouse", clientX: 180, clientY: 440 });
    expect(moved.active).toBe(true);
    expect(moved.armed).toBe(true);
  });

  it("never highlights a touch", () => {
    const first = pointerArmsHover(false, null, { pointerType: "touch", clientX: 180, clientY: 420 });
    const moved = pointerArmsHover(true, { x: 10, y: 10 }, { pointerType: "touch", clientX: 40, clientY: 80 });
    expect(first.active).toBe(false);
    expect(moved.active).toBe(false);
    expect(moved.armed).toBe(true);
  });
});

describe("TenantMoreSheet", () => {
  it("opens with no action row highlighted", () => {
    render(
      <TenantMoreSheet open onClose={vi.fn()} tenantName="SShivam" actions={actions} />,
    );

    const rows = screen.getAllByRole("button").filter((button) => button.hasAttribute("data-tenant-more-action"));
    expect(rows.map((row) => row.getAttribute("data-tenant-more-action"))).toEqual([
      "send_agreement_reminder",
      "give_notice",
      "mark_left",
      "delete_tenant",
    ]);
    for (const row of rows) {
      expect(row).toHaveAttribute("data-highlighted", "false");
      expect(row.className).not.toContain("hover:bg-");
    }
  });

  it("highlights Schedule leave only after the pointer moves onto it", () => {
    render(
      <TenantMoreSheet open onClose={vi.fn()} tenantName="SShivam" actions={actions} />,
    );
    const leave = screen.getByRole("button", { name: /Schedule leave/i });

    fireEvent.pointerMove(leave, { pointerType: "mouse", clientX: 180, clientY: 420 });
    expect(leave).toHaveAttribute("data-highlighted", "false");

    fireEvent.pointerMove(leave, { pointerType: "mouse", clientX: 180, clientY: 440 });
    expect(leave).toHaveAttribute("data-highlighted", "true");

    fireEvent.pointerLeave(leave);
    expect(leave).toHaveAttribute("data-highlighted", "false");
  });
});
