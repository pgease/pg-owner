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
import type { IconTone } from "@/mobile/tokens";

export interface OwnerDrawerItem {
  label: string;
  to: string;
  icon: LucideIcon;
  tone: IconTone;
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
      { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard, tone: "teal", permissionKey: "dashboard_access" },
      { label: "Finance", to: "/finance", icon: IndianRupee, tone: "green", permissionKey: "account_view_dues" },
      { label: "Add / Create property", to: "/onboarding", icon: PlusCircle, tone: "emerald", ownerOnly: true },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "My Profile", to: "/settings", icon: User, tone: "blue" },
      { label: "Staff & Roles", to: "/team", icon: UserCog, tone: "indigo", ownerOnly: true },
      { label: "My Property", to: "/my-pgs", icon: Building2, tone: "orange", permissionKey: "room_view" },
      { label: "Bank & UPI", to: "/my-pgs/bank", icon: Landmark, tone: "sky", ownerOnly: true },
      { label: "Plans & Billing", to: "/plans", icon: Crown, tone: "amber", ownerOnly: true },
      { label: "Notifications", to: "/notifications", icon: Bell, tone: "rose" },
      { label: "Refer & Earn", to: "/referrals", icon: Gift, tone: "violet", ownerOnly: true },
    ],
  },
  {
    title: "Help & Support",
    items: [
      { label: "Help & Support", to: "/support", icon: HelpCircle, tone: "sky" },
      { label: "Activity logs", to: "/activity-logs", icon: History, tone: "indigo", featureKey: "audit_logs" },
      { label: "Privacy Policy", to: "/privacy-policy", icon: ShieldCheck, tone: "teal" },
      { label: "Terms & Conditions", to: "/terms-and-conditions", icon: FileText, tone: "emerald" },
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
