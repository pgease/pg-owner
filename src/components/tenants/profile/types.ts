export type TenantStayLifecycle = "ACTIVE" | "UNDER_NOTICE" | "MOVED_OUT";

export type TenantActionTone = "default" | "teal" | "amber" | "destructive";

export interface TenantActionItem {
  id: string;
  label: string;
  subtitle?: string;
  badge?: string;
  tone: TenantActionTone;
  visible: boolean;
  onSelect: () => void;
}
