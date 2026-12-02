import React from "react";
import { useNavigate } from "react-router-dom";
import { MoreVertical } from "lucide-react";
import { SectionTabs, type SectionTabItem } from "@/components/owner-ui";
import { usePermissions } from "@/context/PermissionContext";
import RentPayments from "@/pages/RentPayments";
import Expenses from "@/pages/Expenses";
import Reports from "@/pages/Reports";
import BankAccountPage from "@/pages/property/BankAccountPage";
import MoneyDuesTab from "./MoneyDuesTab";
import MoneyPackagesTab from "./MoneyPackagesTab";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function MoneySectionPage() {
  const navigate = useNavigate();
  const { isOwner, can } = usePermissions();

  const tabs: SectionTabItem[] = [
    {
      id: "money-packages",
      label: "Dues Package",
      route: "/money/packages",
      hidden: !can("account_view_dues"),
      render: () => <MoneyPackagesTab />,
    },
    {
      id: "money-dues",
      label: "Dues",
      route: "/money/dues",
      hidden: !can("account_view_dues"),
      render: () => <MoneyDuesTab />,
    },
    {
      id: "money-collection",
      label: "Collection",
      route: "/money/collection",
      hidden: !can("account_view_dues"),
      render: () => <RentPayments />,
    },
    {
      id: "money-expenses",
      label: "Expense",
      route: "/money/expenses",
      hidden: !can("expense_view"),
      render: () => <Expenses />,
    },
    {
      id: "money-reports",
      label: "Report",
      route: "/money/reports",
      hidden: !can("account_view_reports"),
      render: () => <Reports />,
    },
    {
      id: "money-bank",
      label: "Bank",
      route: "/money/bank",
      hidden: !isOwner,
      render: () => <BankAccountPage />,
    },
  ];

  return (
    <SectionTabs
      tabs={tabs}
      rightSlot={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Money menu"
              className="h-9 w-9 inline-flex items-center justify-center rounded-full hover:bg-[var(--table-row-hover)] text-[var(--gray-600)]"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => navigate("/rent-payments/reminders")}>
              Send Rent Reminders
            </DropdownMenuItem>
            {isOwner && (
              <DropdownMenuItem onClick={() => navigate("/plans")}>
                Plans &amp; Billing
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );
}
