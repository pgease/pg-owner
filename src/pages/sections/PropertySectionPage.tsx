import React from "react";
import { useNavigate } from "react-router-dom";
import { MoreVertical } from "lucide-react";
import { SectionTabs, type SectionTabItem } from "@/components/owner-ui";
import { usePermissions } from "@/context/PermissionContext";
import Structure from "@/pages/Structure";
import PublicListingPage from "@/pages/property/PublicListingPage";
import Complaints from "@/pages/Complaints";
import FoodDiningPage from "@/pages/food/FoodDiningPage";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function PropertySectionPage() {
  const navigate = useNavigate();
  const { can } = usePermissions();

  const tabs: SectionTabItem[] = [
    {
      id: "property-rooms",
      label: "Room",
      route: "/property/rooms",
      hidden: !can("room_view"),
      render: () => <Structure />,
    },
    {
      id: "property-listing",
      label: "Listing",
      route: "/property/listing",
      hidden: !can("room_view"),
      render: () => <PublicListingPage />,
    },
    {
      id: "property-complaints",
      label: "Complaint",
      route: "/property/complaints",
      hidden: !can("complaint_view_all"),
      render: () => <Complaints />,
    },
    {
      id: "property-food",
      label: "Food",
      route: "/property/food",
      hidden: !can("food_view_edit"),
      render: () => <FoodDiningPage />,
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
              aria-label="Property menu"
              className="h-9 w-9 inline-flex items-center justify-center rounded-full hover:bg-[var(--table-row-hover)] text-[var(--gray-600)]"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => navigate("/my-pgs")}>
              PG Details
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/my-pgs/amenities")}>
              Amenities
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/my-pgs/restrictions")}>
              Restrictions
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/my-pgs/wifi")}>
              WiFi Management
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/my-pgs/notices")}>
              Notice Board
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings/inventory")}>
              Inventory &amp; Assets
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );
}
