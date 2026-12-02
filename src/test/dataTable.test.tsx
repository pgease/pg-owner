import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DataTable, type Column } from "@/components/common/DataTable";

interface Row {
  id: string;
  name: string;
  amount: number;
}

const columns: Column<Row>[] = [
  { key: "name", header: "Tenant Name", minWidth: 160, sortable: true },
  { key: "amount", header: "Replacement Value (₹)", align: "right", sortable: true },
];

const sample: Row[] = [
  { id: "1", name: "Aarav", amount: 5000 },
  { id: "2", name: "Meera", amount: 7500 },
];

describe("DataTable v2 (Phase 1)", () => {
  it("renders non-truncated sticky th with scope=col and aria-sort", () => {
    const onSort = vi.fn();
    const { container } = render(
      <DataTable
        columns={columns}
        data={sample}
        keyExtractor={(r) => r.id}
        sortColumn="name"
        sortDirection="asc"
        onSort={onSort}
        stickyOffset={48}
        ariaLabel="Rent table"
      />,
    );

    const headers = container.querySelectorAll("th");
    expect(headers.length).toBe(2);
    headers.forEach((th) => {
      expect(th.getAttribute("scope")).toBe("col");
      expect(th.className).toContain("whitespace-nowrap");
      expect(th.className).not.toContain("truncate");
      expect(th.className).toContain("sticky");
    });

    expect(headers[0].getAttribute("aria-sort")).toBe("ascending");
    expect(headers[1].getAttribute("aria-sort")).toBe("none");

    const sortBtn = screen.getByRole("button", { name: /Tenant Name/i });
    fireEvent.click(sortBtn);
    expect(onSort).toHaveBeenCalledWith("name");

    const region = screen.getByRole("region", { name: "Rent table" });
    expect(region.style.getPropertyValue("--table-sticky-top")).toBe("48px");
  });

  it("supports responsive=cards without throwing", () => {
    render(
      <DataTable
        columns={columns}
        data={sample}
        keyExtractor={(r) => r.id}
        responsive="cards"
      />,
    );
    expect(screen.getAllByText("Aarav").length).toBeGreaterThanOrEqual(1);
  });
});
