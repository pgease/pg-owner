import {
  Bell,
  Building2,
  Crown,
  FileText,
  Gift,
  HelpCircle,
  History,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  PlusCircle,
  ShieldCheck,
  User,
  UserCog,
  type LucideIcon,
} from "lucide-react";
import { isAppShell } from "@/lib/appShell";

export interface OwnerDrawerItem {
  label: string;
  to: string;
  icon: LucideIcon;
  permissionKey?: string;
  featureKey?: string;
  ownerOnly?: boolean;
}

export interface OwnerDrawerGroup {
  title: string;
  items: OwnerDrawerItem[];
}

export const OWNER_DRAWER_GROUPS: OwnerDrawerGroup[] = [
  {
    title: "Dashboard",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard, permissionKey: "dashboard_access" },
      { label: "Finance", to: "/finance", icon: IndianRupee, permissionKey: "account_view_dues" },
      { label: "Add / Create property", to: "/onboarding", icon: PlusCircle, ownerOnly: true },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "My Profile", to: "/settings", icon: User },
      { label: "Staff & Roles", to: "/team", icon: UserCog, ownerOnly: true },
      { label: "My Property", to: "/my-pgs", icon: Building2, permissionKey: "room_view" },
      { label: "Bank & UPI", to: "/my-pgs/bank", icon: Landmark, ownerOnly: true },
      { label: "Plans & Billing", to: "/plans", icon: Crown, ownerOnly: true },
      { label: "Notifications", to: "/notifications", icon: Bell },
      { label: "Refer & Earn", to: "/referrals", icon: Gift, ownerOnly: true },
    ],
  },
  {
    title: "Help & Support",
    items: [
      { label: "Help & Support", to: "/support", icon: HelpCircle },
      { label: "Activity logs", to: "/activity-logs", icon: History, featureKey: "audit_logs" },
      { label: "Privacy Policy", to: "/privacy-policy", icon: ShieldCheck },
      { label: "Terms & Conditions", to: "/terms-and-conditions", icon: FileText },
    ],
  },
];

export interface FilterOwnerDrawerOptions {
  isOwner: boolean;
  can: (permissionKey: string) => boolean;
  canUseFeature: (featureKey: string) => boolean;
}

export function filterOwnerDrawerGroups(
  groups: OwnerDrawerGroup[],
  { isOwner, can, canUseFeature }: FilterOwnerDrawerOptions,
): OwnerDrawerGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.ownerOnly && !isOwner) return false;
        if (item.permissionKey && !isOwner && !can(item.permissionKey)) return false;
        if (item.featureKey && !canUseFeature(item.featureKey)) return false;
        if (isAppShell() && item.to === "/activity-logs") return false;
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}
