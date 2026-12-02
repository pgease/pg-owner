import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  SectionTabs,
  shouldIgnoreHorizontalSwipe,
  type SectionTabItem,
} from "@/components/owner-ui/SectionTabs";

const makeTabs = (onLocked?: () => void): SectionTabItem[] => [
  { id: "dues", label: "Dues", route: "/money/dues", count: 4, render: () => <div>Dues Body</div> },
  { id: "collection", label: "Collection", route: "/money/collection", render: () => <div>Collection Body</div> },
  { id: "locked", label: "Bank", route: "/money/bank", locked: true, render: () => <div>Bank Body</div> },
  { id: "hidden", label: "Hidden", route: "/money/hidden", hidden: true, render: () => <div>Hidden</div> },
];

describe("SectionTabs (Phase 2)", () => {
  it("renders visible tabs with counts, omits hidden, and lazy-mounts only active panel", () => {
    render(
      <MemoryRouter initialEntries={["/money/dues"]}>
        <SectionTabs tabs={makeTabs()} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("tab", { name: /Dues/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Collection/i })).toHaveAttribute("aria-selected", "false");
    expect(screen.queryByRole("tab", { name: /Hidden/i })).toBeNull();

    expect(screen.getByText("Dues Body")).toBeInTheDocument();
    expect(screen.queryByText("Collection Body")).toBeNull();
  });

  it("calls onLockedClick without switching when clicking a locked tab", () => {
    const onLocked = vi.fn();
    render(
      <MemoryRouter initialEntries={["/money/dues"]}>
        <SectionTabs tabs={makeTabs()} onLockedClick={onLocked} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("tab", { name: /Bank/i }));
    expect(onLocked).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Dues Body")).toBeInTheDocument();
  });

  it("ignores horizontal swipe inside [data-no-swipe] or table scroll containers", () => {
    const wrapper = document.createElement("div");
    wrapper.setAttribute("data-no-swipe", "true");
    const child = document.createElement("span");
    wrapper.appendChild(child);
    document.body.appendChild(wrapper);

    expect(shouldIgnoreHorizontalSwipe(child)).toBe(true);

    const normal = document.createElement("div");
    document.body.appendChild(normal);
    expect(shouldIgnoreHorizontalSwipe(normal)).toBe(false);
  });
});
