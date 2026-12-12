import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PermissionsMatrixPage from "@/pages/team/PermissionsMatrixPage";

describe("Permissions page (R5-16)", () => {
  it("shows the staff roles guide and leaves plan pricing off this page", () => {
    render(
      <MemoryRouter>
        <PermissionsMatrixPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Staff roles" })).toBeInTheDocument();
    expect(screen.getAllByText("Cleaner").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Caretaker").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Manager").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Warden").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Can see who paid rent and pending dues/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Add staff/i })).toHaveAttribute("href", "/team/add-staff");

    expect(screen.queryByText(/Plan & Pricing/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/₹29/)).not.toBeInTheDocument();
    expect(screen.queryByText(/PG Ease Plan/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/View Pricing/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Separate credits/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/bed\s*\/\s*mo/i)).not.toBeInTheDocument();
  });
});
