import React from "react";
import { useNavigate } from "react-router-dom";
import { MoreVertical } from "lucide-react";
import { SectionTabs, type SectionTabItem } from "@/components/owner-ui";
import { usePermissions } from "@/context/PermissionContext";
import LeadsPage from "@/pages/tenants/LeadsPage";
import Tenants from "@/pages/Tenants";
import TeamIndex from "@/pages/team/TeamIndex";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function PeopleSectionPage() {
  const navigate = useNavigate();
  const { isOwner, can } = usePermissions();

  const tabs: SectionTabItem[] = [
    {
      id: "people-leads",
      label: "Lead",
      route: "/people/leads",
      hidden: !can("tenant_view"),
      render: () => <LeadsPage />,
    },
    {
      id: "people-tenants",
      label: "Tenant",
      route: "/people/tenants",
      hidden: !can("tenant_view"),
      render: () => <Tenants />,
    },
    {
      id: "people-old-tenants",
      label: "Old Tenant",
      route: "/people/old-tenants",
      hidden: !can("tenant_view"),
      render: () => <Tenants />,
    },
    {
      id: "people-team",
      label: "Team",
      route: "/people/team",
      hidden: !isOwner,
      render: () => <TeamIndex />,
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
              aria-label="People menu"
              className="h-9 w-9 inline-flex items-center justify-center rounded-full hover:bg-[var(--table-row-hover)] text-[var(--gray-600)]"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => navigate("/tenants/kyc")}>
              KYC &amp; Agreements
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/tenants/notice-period")}>
              Notice Period
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/tenants/guests")}>
              Guest Requests
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/nightout")}>
              Night Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );
}
