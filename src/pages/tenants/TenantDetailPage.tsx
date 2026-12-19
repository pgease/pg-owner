import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { buildCsvString, saveAndShareFile } from "@/lib/fileExport";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Phone,
  MessageCircle,
  Lock,
  IndianRupee,
  ClipboardList,
  ChevronDown,
  ShieldCheck,
  Zap,
  Clock,
  Calendar,
  Send,
  Plus,
  Trash2,
  CheckCircle2,
  FileCheck,
  FileText,
  AlertCircle,
  Download,
  MoreVertical,
  Building2,
  ArrowRightLeft,
  History,
  MessageSquare,
  UserMinus,
  Link2,
  Camera,
  Package,
  CreditCard,
  QrCode,
  Check,
  Copy,
  ExternalLink,
  Route,
  User,
} from "lucide-react";
import { authStorage } from "@/api/http";
import { TenantActivityLogsDrawer } from "@/components/tenants/TenantActivityLogsDrawer";
import { SharePaymentLinkDialog } from "@/components/tenants/SharePaymentLinkDialog";
import { AddDuesDrawer } from "@/components/tenants/AddDuesDrawer";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatOrdinalDay, formatHumanEnum, formatINR } from "@/lib/formatters";
import { formatDate, formatDateRange } from "@/mobile/utils/formatters";
import { invalidateMoney } from "@/lib/queryInvalidation";
import { isAppShell } from "@/lib/appShell";
import { DatePill } from "@/mobile/components/ui/Primitives";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { RentbookDuesList } from "@/components/tenants/RentbookDuesList";
import { lateStatusForDue, rentbookDetailLine } from "@/lib/rentbookLate";
import { toast } from "@/components/ui/use-toast";
import type { PropertyTenant, SettlementBankAccountItem } from "@/api/propertyOwner";
import {
  updatePropertyTenant,
  sendWhatsAppRentReminder,
  sendWhatsAppKycReminder,
  sendWhatsAppAgreementReminder,
  getSettlementBankAccounts,
} from "@/api/propertyOwner";
import { CanAccess, CanAccessPage } from "@/components/PermissionGuard";
import {
  tenantBedNo,
  tenantBlock,
  tenantDisplayName,
  tenantFloor,
  tenantInitials,
  tenantPhone,
  tenantRentAmount,
  tenantRentDueLabel,
  tenantMonthlyRentValue,
  tenantSecurityDepositValue,
  tenantJoiningFeeValue,
  formatMoneyOrDash,
  tenantRoomNo,
  tenantVerificationLabel,
  tenantStayStatus,
  tenantStatusDisplay,
  tenantCode,
  tenantMoveOutDate,
  tenantPhotoUrl,
} from "@/lib/tenantDisplay";
import { useApp } from "@/context/AppContext";
import {
  queryKeys,
  usePropertyTenantDetail,
  usePropertyTenants,
  useRequestTenantKycMutation,
  usePostManualRentMutation,
  usePropertyAgreements,
  useCreateAgreementMutation,
  useSendAgreementEsignMutation,
  useElectricityDues,
  useAddElectricityDuesMutation,
  useDeleteElectricityDuesMutation,
  useSetTenantNoticeMutation,
  useClearTenantNoticeMutation,
  useCancelTenantNoticeMutation,
  useMoveOutTenantMutation,
  useMoveTenantMutation,
  useRoomsList,
  useTenantAllDuesQuery,
  useDeleteTenantDueMutation,
  useTenantMessagingCapabilities,
} from "@/hooks/usePropertyOwnerQueries";
import { usePermissions } from "@/context/PermissionContext";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";
import { ProfileHeroCard } from "@/components/tenants/profile/ProfileHeroCard";
import { ProfileQuickActions } from "@/components/tenants/profile/ProfileQuickActions";
import { OnboardingMissingBanner } from "@/components/tenants/profile/OnboardingMissingBanner";
import { CurrentBillCard } from "@/components/tenants/profile/CurrentBillCard";
import { RentalDetailsCard } from "@/components/tenants/profile/RentalDetailsCard";
import {
  MobileMoreActionList,
  TenantMoreSheet,
  getTenantActionMeta,
} from "@/components/tenants/profile/TenantMoreSheet";
import { SendTenantWhatsAppSheet } from "@/components/tenants/profile/SendTenantWhatsAppSheet";
import { SendTenantPushSheet } from "@/components/tenants/profile/SendTenantPushSheet";
import { SendTenantNoticeSheet } from "@/components/tenants/profile/SendTenantNoticeSheet";
import { useTenantActions } from "@/components/tenants/profile/useTenantActions";
import { IconTile } from "@/mobile/components/ui/Primitives";
import { TrialExpiredGateModal } from "@/components/common/TrialExpiredGateModal";
import { CheckoutInventoryCheckModal } from "@/components/inventory/CheckoutInventoryCheckModal";
import { resolveTenantSecurityDeposit } from "@/lib/depositSettlement";
import { getRoomInventory, type RoomInventoryResponse } from "@/api/inventoryApi";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

function waLink(phone: string): string | null {
  const d = phoneDigits(phone);
  if (d.length < 10) return null;
  const n = d.length === 10 ? `91${d}` : d;
  return `https://wa.me/${n}`;
}

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969s-4.453-10-9.969-10zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.016-1.297-4.984-4.344-5.141-4.547-.141-.203-1.219-1.625-1.219-3.094 0-1.469.766-2.188 1.047-2.484.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.328.016.531-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.141-.313.297-.141.594.172.297.781 1.281 1.672 2.078 1.156 1.031 2.125 1.359 2.422 1.5.297.141.469.125.641-.078.172-.203.734-.859.938-1.156.203-.297.406-.25.672-.141.281.094 1.75.828 2.047.984.297.156.5.219.578.344.078.125.078.734-.172 1.438z" />
    </svg>
  );
}

export function parseFlexibleDate(dateVal?: string | Date | null): Date | null {
  if (!dateVal) return null;
  if (dateVal instanceof Date) return isNaN(dateVal.getTime()) ? null : dateVal;
  if (typeof dateVal !== "string") return null;
  const trimmed = dateVal.trim();
  if (!trimmed || trimmed === "—" || trimmed === "-" || trimmed.toLowerCase() === "null") return null;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const parsed = new Date(Number(y), Number(m) - 1, Number(d));
    if (!isNaN(parsed.getTime())) return parsed;
  }

  // YYYY-MM-DD
  const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymdMatch) {
    const [, y, m, d] = ymdMatch;
    const parsed = new Date(Number(y), Number(m) - 1, Number(d));
    if (!isNaN(parsed.getTime())) return parsed;
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

export function formatDateText(dateVal?: string | Date | null): string {
  if (!dateVal) return "—";
  const d = parseFlexibleDate(dateVal);
  if (!d) return typeof dateVal === "string" ? dateVal : "—";
  const day = d.getDate().toString().padStart(2, "0");
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = monthNames[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function safeDateInputString(dateVal?: string | Date | null): string {
  if (!dateVal) return "";
  const d = parseFlexibleDate(dateVal);
  if (!d) return "";
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getStayDurationText(
  joiningDate?: string | Date | null,
  moveOutDate?: string | Date | null,
  isOnNotice?: boolean,
  expectedMoveOutDate?: string | Date | null
): { label: string; text: string; isPast: boolean } {
  if (!joiningDate) {
    return { label: "Staying Since", text: "—", isPast: false };
  }
  const start = new Date(joiningDate);
  if (isNaN(start.getTime())) {
    return { label: "Staying Since", text: "—", isPast: false };
  }

  const now = new Date();

  // If tenant has already moved out
  if (moveOutDate) {
    const end = new Date(moveOutDate);
    if (!isNaN(end.getTime()) && end <= now) {
      const diffMs = end.getTime() - start.getTime();
      const diffDays = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      let durationStr = `${diffDays} days`;
      if (diffDays >= 30) {
        const months = Math.floor(diffDays / 30);
        durationStr = `${months} month${months > 1 ? "s" : ""}`;
      } else if (diffDays >= 7) {
        const weeks = Math.floor(diffDays / 7);
        durationStr = `${weeks} week${weeks > 1 ? "s" : ""}`;
      }
      return {
        label: "Stayed For",
        text: `${durationStr} (Left on ${formatDateText(end)})`,
        isPast: true,
      };
    }
  }

  // Future move-in
  if (start > now) {
    const diffDays = Math.ceil((start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return {
      label: "Move-in In",
      text: `${diffDays} day${diffDays > 1 ? "s" : ""}`,
      isPast: false,
    };
  }

  // Currently active tenant
  const diffMs = now.getTime() - start.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let stayText = "";
  if (diffDays < 7) {
    stayText = `${diffDays} day${diffDays === 1 ? "" : "s"}`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    const remDays = diffDays % 7;
    stayText = remDays > 0 ? `${weeks} wk${weeks > 1 ? "s" : ""} ${remDays}d` : `${weeks} week${weeks > 1 ? "s" : ""}`;
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    stayText = `${months} month${months > 1 ? "s" : ""}`;
  } else {
    const years = Math.floor(diffDays / 365);
    const remMonths = Math.floor((diffDays % 365) / 30);
    stayText = remMonths > 0 ? `${years} yr${years > 1 ? "s" : ""} ${remMonths} mo` : `${years} year${years > 1 ? "s" : ""}`;
  }

  if (isOnNotice && expectedMoveOutDate) {
    const vacate = new Date(expectedMoveOutDate);
    const daysLeft = Math.ceil((vacate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft > 0) {
      return {
        label: "On Notice",
        text: `${stayText} (Leaving in ${daysLeft} days)`,
        isPast: false,
      };
    } else {
      return {
        label: "Notice Expired",
        text: `${stayText} (Vacate was due ${formatDateText(vacate)})`,
        isPast: true,
      };
    }
  }

  return { label: "Staying Since", text: stayText, isPast: false };
}

function safeFormatValue(val: unknown): React.ReactNode {
  if (val === null || val === undefined) return "—";
  if (React.isValidElement(val)) return val;
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if ("permanent" in obj || "current" in obj || "city" in obj || "state" in obj || "zipCode" in obj) {
      const parts = [
        obj.permanent || obj.current || obj.street,
        obj.city,
        obj.state,
        obj.zipCode || obj.pincode,
        obj.country,
      ].filter((x) => typeof x === "string" && (x as string).trim().length > 0);
      return parts.join(", ") || "—";
    }
    if ("name" in obj || "phone" in obj || "relation" in obj) {
      const parts = [
        obj.name,
        obj.relation ? `(${obj.relation})` : null,
        obj.phone,
      ].filter((x) => typeof x === "string" && (x as string).trim().length > 0);
      return parts.join(" - ") || "—";
    }
    try {
      return JSON.stringify(val);
    } catch {
      return "—";
    }
  }
  return String(val);
}

function safeAddressString(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    const parts = [
      obj.permanent || obj.current || obj.street,
      obj.city,
      obj.state,
      obj.zipCode || obj.pincode,
      obj.country,
    ].filter((x) => typeof x === "string" && (x as string).trim().length > 0);
    return parts.join(", ");
  }
  return String(val);
}

function safeContactString(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    const parts = [
      obj.name,
      obj.relation ? `(${obj.relation})` : null,
      obj.phone,
    ].filter((x) => typeof x === "string" && (x as string).trim().length > 0);
    return parts.join(" - ");
  }
  return String(val);
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-4 border-b border-border/60 py-2.5 last:border-0 items-center">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="text-xs font-medium text-foreground sm:text-right break-words">{safeFormatValue(value)}</span>
    </div>
  );
}

function EditField({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`space-y-1 py-1.5 border-b border-border/40 last:border-0 ${className}`}>
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function safeDateIso(val: unknown): string {
  if (!val) return "";
  try {
    const d = new Date(val as string);
    if (isNaN(d.getTime())) return "";
    return d.toISOString().split("T")[0];
  } catch {
    return "";
  }
}

function tenantRoomLabel(t: any): string {
  if (!t) return "—";
  const room = t.roomNumber || t.room?.roomNumber || t.roomInfo?.roomNumber || "—";
  const bed = t.bedNumber || t.bed?.bedNumber || t.bedNumberOnAssignment;
  return bed ? `Room ${room} (Bed ${bed})` : `Room ${room}`;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class TenantProfileErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("TenantProfile crashed:", error?.message || error, errorInfo?.componentStack || errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="h-12 w-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground">Couldn't load this profile</h2>
            <p className="text-sm text-muted-foreground max-w-sm">
              We encountered an issue displaying this tenant profile. Please try going back to the tenants list.
            </p>
            {this.state.error?.message && (
              <p className="text-xs font-mono text-red-600 bg-red-50 p-2 rounded max-w-md mx-auto border border-red-200 mt-2">
                {this.state.error.message}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (window.history.length > 1) {
                  window.history.back();
                } else {
                  window.location.href = "/tenants";
                }
              }}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Tenants
            </Button>
            <Button
              variant="default"
              className="bg-teal-600 hover:bg-teal-700 text-white"
              onClick={() => this.setState({ hasError: false, error: undefined })}
            >
              Try Again
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function TenantDetailContent() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const navigate = useNavigate();
  const { selectedPgId: currentPropertyId } = useApp();
  const queryClient = useQueryClient();
  const subAccess = useSubscriptionAccess();
  const { can } = usePermissions();

  const [activeTab, setActiveTab] = useState<"profile" | "rentbook" | "documents" | "activity">("profile");
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [waMessageSheetOpen, setWaMessageSheetOpen] = useState(false);
  const [pushSheetOpen, setPushSheetOpen] = useState(false);
  const [noticeSheetOpen, setNoticeSheetOpen] = useState(false);

  useEffect(() => {
    setMoreSheetOpen(false);
    setWaMessageSheetOpen(false);
    setPushSheetOpen(false);
    setNoticeSheetOpen(false);
  }, [currentPropertyId, tenantId]);

  const { data: tenant, isLoading, isError, refetch: refetchTenant } = usePropertyTenantDetail(currentPropertyId, tenantId);
  const { data: allPropertyTenants } = usePropertyTenants(currentPropertyId);

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const photoInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPhotoError(false);
  }, [tenant]);

  const roomTenantId = tenant?.roomTenant?.id ?? (tenant as any)?.roomTenantId ?? tenant?.id ?? "";

  // Manual payment collection state
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amountPaid: 0,
    paymentMethod: "upi",
    periodMonth: new Date().getMonth() + 1,
    periodYear: new Date().getFullYear(),
    reference: "",
    notes: "Manual rent collection",
  });
  const postManualRentMut = usePostManualRentMutation(currentPropertyId);

  // React Query Mutations & Sub-resource hooks
  const requestKycMut = useRequestTenantKycMutation();
  const { data: agreementsData, refetch: refetchAgreements } = usePropertyAgreements(currentPropertyId);
  const createAgreementMut = useCreateAgreementMutation(currentPropertyId);
  const sendEsignMut = useSendAgreementEsignMutation(currentPropertyId ?? undefined);

  const { data: electricityData, isLoading: isElectricityLoading } = useElectricityDues(
    currentPropertyId,
    roomTenantId
  );
  const addElectricityMut = useAddElectricityDuesMutation(currentPropertyId, roomTenantId);
  const deleteElectricityMut = useDeleteElectricityDuesMutation(currentPropertyId, roomTenantId);

  const tenantDuesQuery = useTenantAllDuesQuery(
    roomTenantId || tenantId,
    currentPropertyId
  );
  const capabilitiesQuery = useTenantMessagingCapabilities(
    currentPropertyId,
    roomTenantId,
    Boolean(tenant && roomTenantId && currentPropertyId && tenantStayStatus(tenant) !== "MOVED_OUT"),
  );
  const deleteTenantDueMut = useDeleteTenantDueMutation(
    roomTenantId || tenantId,
    currentPropertyId
  );

  const setNoticeMut = useSetTenantNoticeMutation(currentPropertyId);
  const clearNoticeMut = useClearTenantNoticeMutation(currentPropertyId);
  const cancelNoticeMut = useCancelTenantNoticeMutation(currentPropertyId);
  const moveOutMut = useMoveOutTenantMutation(currentPropertyId);

  // Move-Out State
  const [moveOutModalOpen, setMoveOutModalOpen] = useState(false);
  const [moveOutDate, setMoveOutDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [moveOutReason, setMoveOutReason] = useState<string>("Tenancy completed smoothly");
  const [moveOutRemarks, setMoveOutRemarks] = useState<string>("");

  // Direct Delete / Move-Out Dialog State
  const [deleteTenantDialogOpen, setDeleteTenantDialogOpen] = useState(false);
  const [isDeletingTenant, setIsDeletingTenant] = useState(false);

  const handleDirectDeleteTenant = async () => {
    const effectiveRtId = roomTenantId || (tenant as any)?.roomTenant?.id || tenant?.id;
    if (!currentPropertyId || !effectiveRtId) {
      toast({ title: "Stay assignment not found", variant: "destructive" });
      return;
    }
    const today = new Date().toISOString().split("T")[0];
    setIsDeletingTenant(true);
    try {
      await moveOutMut.mutateAsync({
        roomTenantId: effectiveRtId,
        body: {
          moveOutDate: today,
          reason: "Deleted by owner (Direct move-out)",
          remarks: `Tenant deleted / moved out on ${today}. Bed freed immediately.`,
        },
      });
      toast({
        title: "Tenant Deleted Successfully 🗑️",
        description: `${tenantDisplayName(tenant)} has been removed. The bed is now vacant and rent billing stopped.`,
      });
      setDeleteTenantDialogOpen(false);
      invalidateMoney(queryClient, currentPropertyId, { tenantId });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
    } catch (e: any) {
      toast({
        title: "Failed to delete tenant",
        description: e?.message || "Unable to remove tenant",
        variant: "destructive",
      });
    } finally {
      setIsDeletingTenant(false);
    }
  };

  const handleOpenMoveOutModal = () => {
    setMoveOutDate(new Date().toISOString().split("T")[0]);
    setMoveOutReason("Tenancy completed smoothly");
    setMoveOutRemarks("");
    setMoveOutModalOpen(true);
  };

  const handleConfirmMoveOut = async (settlementData?: {
    moveOutDate: string;
    reason: string;
    remarks?: string;
    inventoryDeduction: number;
    netSettlementAmount: number;
    isBalanceDue: boolean;
  }) => {
    const effectiveRtId = roomTenantId || (tenant as any)?.roomTenant?.id || tenant?.id;
    if (!currentPropertyId || !effectiveRtId) {
      toast({ title: "Stay assignment not found", variant: "destructive" });
      return;
    }
    const finalDate = settlementData?.moveOutDate || moveOutDate || new Date().toISOString().split("T")[0];
    const finalReason = settlementData?.reason || moveOutReason.trim() || "Tenancy completed smoothly";
    const settlementNote = settlementData
      ? ` | Inventory deduction: ₹${settlementData.inventoryDeduction}, Settlement: ₹${settlementData.netSettlementAmount} ${settlementData.isBalanceDue ? "(Balance due from tenant)" : "(Refund to tenant)"}`
      : "";
    const finalRemarks = `${settlementData?.remarks || moveOutRemarks.trim() || ""}${settlementNote}`.trim() || undefined;

    try {
      await moveOutMut.mutateAsync({
        roomTenantId: effectiveRtId,
        body: {
          moveOutDate: finalDate,
          reason: finalReason,
          remarks: finalRemarks,
        },
      });
      toast({
        title: "Tenant Move-Out Completed 🚪",
        description: `${tenantDisplayName(tenant)} has moved out. Inventory check saved and bed is now freed.`,
      });
      setMoveOutModalOpen(false);
      invalidateMoney(queryClient, currentPropertyId, { tenantId });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
    } catch (e: any) {
      toast({
        title: "Failed to complete move-out",
        description: e?.message || "Unable to process move-out",
        variant: "destructive",
      });
    }
  };

  const handleConfirmCancelNotice = async () => {
    const effectiveRtId = roomTenantId || (tenant as any)?.roomTenant?.id || tenant?.id;
    if (!effectiveRtId) return;
    try {
      await cancelNoticeMut.mutateAsync(effectiveRtId);
      toast({
        title: "Notice Cancelled Successfully",
        description: `${tenantDisplayName(tenant)} has been restored to active stay.`,
      });
      invalidateMoney(queryClient, currentPropertyId, { tenantId });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
    } catch (e: any) {
      toast({
        title: "Failed to cancel notice",
        description: e?.message || "Unable to cancel notice",
        variant: "destructive",
      });
    }
  };

  // Move Tenant State
  const { properties } = useApp();
  const propertyList = Array.isArray(properties) ? properties : [];
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [gateModalOpen, setGateModalOpen] = useState(false);
  const [gateFeature, setGateFeature] = useState("Notice Period Tracking");
  const [targetPropertyId, setTargetPropertyId] = useState<string>("");
  const [targetRoomId, setTargetRoomId] = useState<string>("");
  const [targetBedNumber, setTargetBedNumber] = useState<number>(1);
  const [transferDate, setTransferDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [newRent, setNewRent] = useState<string>("");
  const [newDeposit, setNewDeposit] = useState<string>("");
  const [transferDeposit, setTransferDeposit] = useState<boolean>(true);
  const [moveRemarks, setMoveRemarks] = useState<string>("");

  const moveMutation = useMoveTenantMutation(currentPropertyId);

  const effectiveTargetPropertyId = targetPropertyId || currentPropertyId || "";
  const targetRoomsQuery = useRoomsList(effectiveTargetPropertyId, undefined, undefined, { requireBlockAndFloor: false });
  const rawRoomsData = targetRoomsQuery.data;
  const targetRooms: any[] = useMemo(
    () =>
      Array.isArray(rawRoomsData)
        ? rawRoomsData
        : Array.isArray((rawRoomsData as any)?.rooms)
          ? (rawRoomsData as any).rooms
          : Array.isArray((rawRoomsData as any)?.data)
            ? (rawRoomsData as any).data
            : [],
    [rawRoomsData],
  );

  const handleConfirmMove = async () => {
    if (!tenant || !targetRoomId) {
      toast({ title: "Please select target room", variant: "destructive" });
      return;
    }
    const effectiveRtId = (tenant as any)?.roomTenantId || (tenant as any)?.roomTenant?.id || roomTenantId || tenant?.id;
    try {
      await moveMutation.mutateAsync({
        roomTenantId: effectiveRtId,
        targetPropertyId: effectiveTargetPropertyId,
        targetRoomId,
        targetBedNumber: Number(targetBedNumber) || 1,
        transferDate: transferDate || new Date().toISOString().split("T")[0],
        newMonthlyRent: newRent ? Number(newRent) : undefined,
        newSecurityDeposit: newDeposit ? Number(newDeposit) : undefined,
        transferSecurityDeposit: transferDeposit,
        remarks: moveRemarks.trim() || undefined,
      });
      toast({
        title: "Tenant Relocated Successfully! 🚚",
        description: `${tenantDisplayName(tenant)} has been moved to room.`,
      });
      setMoveModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
      if (tenantId) queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
    } catch (e: any) {
      toast({ title: "Could not move tenant", description: e?.message, variant: "destructive" });
    }
  };

  // Edit state (Inline edit directly on the page, no modal)
  const [editing, setEditing] = useState(false);
  const [showAllRenting, setShowAllRenting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activityDrawerOpen, setActivityDrawerOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    noticeGivenAt: new Date().toISOString().split("T")[0],
    expectedMoveOutDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    reason: "Job relocation / End of stay",
  });

  const [electricityOpen, setElectricityOpen] = useState(false);
  const [electricityError, setElectricityError] = useState<string | null>(null);
  const [electricityForm, setElectricityForm] = useState(() => {
    const now = new Date();
    const m = now.getMonth() + 1;
    const y = now.getFullYear();
    const start = `${y}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const end = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return {
      periodMode: "month" as "month" | "custom",
      previousReading: 0,
      currentReading: 0,
      ratePerUnit: "" as number | string,
      billingMonth: m,
      billingYear: y,
      periodStart: start,
      periodEnd: end,
      dueDate: "",
      notes: "",
    };
  });

  const [agreementOpen, setAgreementOpen] = useState(false);
  const [agreementInventory, setAgreementInventory] = useState<RoomInventoryResponse | null>(null);
  const [loadingAgreementInv, setLoadingAgreementInv] = useState(false);
  const lastFetchedAgreementRoomRef = useRef<string | null>(null);

  useEffect(() => {
    if (!agreementOpen) {
      lastFetchedAgreementRoomRef.current = null;
      return;
    }
    if (!currentPropertyId) return;

    const directRoomId =
      tenant?.roomId ||
      (tenant as any)?.room?.id ||
      (tenant as any)?.currentStay?.roomId ||
      (tenant as any)?.roomTenant?.roomId ||
      "";

    let matchedRoomId = "";
    if (!directRoomId && tenant) {
      const roomNoStr = String(tenantRoomNo(tenant) || "").trim();
      if (roomNoStr && roomNoStr !== "—") {
        const roomNoMatches = targetRooms.filter(
          (r: any) => String(r.roomNumber || "").trim() === roomNoStr,
        );
        if (roomNoMatches.length === 1) {
          matchedRoomId = roomNoMatches[0].id;
        } else if (roomNoMatches.length > 1) {
          const tenantBlock = String((tenant as any).blockName || (tenant as any).block?.name || "").trim().toLowerCase();
          const tenantFloor = String((tenant as any).floorName || (tenant as any).floor?.name || "").trim().toLowerCase();
          const narrowed = roomNoMatches.filter((r: any) => {
            const b = String(r.blockName || r.block?.name || "").trim().toLowerCase();
            const f = String(r.floorName || r.floor?.name || "").trim().toLowerCase();
            if (tenantBlock && b && b !== tenantBlock) return false;
            if (tenantFloor && f && f !== tenantFloor) return false;
            return Boolean(tenantBlock || tenantFloor);
          });
          if (narrowed.length === 1) {
            matchedRoomId = narrowed[0].id;
          }
        }
      }
    }

    const targetRoom = directRoomId || matchedRoomId;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      String(targetRoom),
    );
    if (!isUuid) {
      setAgreementInventory(null);
      return;
    }
    if (lastFetchedAgreementRoomRef.current === String(targetRoom)) {
      return;
    }
    lastFetchedAgreementRoomRef.current = String(targetRoom);
    setLoadingAgreementInv(true);
    getRoomInventory(currentPropertyId, String(targetRoom))
      .then((inv) => setAgreementInventory(inv))
      .catch(() => {})
      .finally(() => setLoadingAgreementInv(false));
  }, [agreementOpen, currentPropertyId, tenant, targetRooms]);

  const [agreementForm, setAgreementForm] = useState({
    monthlyRent: 0,
    securityDeposit: 0,
    noticePeriodDays: 30,
    lockInPeriodMonths: 3,
    agreementStartDate: new Date().toISOString().split("T")[0],
    houseRules: "1. No loud music after 10 PM.\n2. Guests allowed until 8 PM.\n3. Keep common areas clean.",
  });

  // OW-17: Dynamically sync agreement form with real tenancy numbers
  useEffect(() => {
    if (tenant) {
      setAgreementForm((prev) => ({
        ...prev,
        monthlyRent: tenantMonthlyRentValue(tenant) || 0,
        securityDeposit: tenantSecurityDepositValue(tenant) || 0,
        noticePeriodDays: Number(tenant.noticePeriodDays || 30),
        agreementStartDate: tenant.joiningDate ? safeDateInputString(tenant.joiningDate) : prev.agreementStartDate,
      }));
    }
  }, [tenant, agreementOpen]);

  const [ownerSigningLoading, setOwnerSigningLoading] = useState(false);

  const tenantPhoneStr = tenant ? tenantPhone(tenant) : "";
  const matchingAgreement = useMemo(() => {
    return (agreementsData?.agreements || []).find(
      (a: any) =>
        (roomTenantId && (a.roomTenantId === roomTenantId || a.room_tenant_id === roomTenantId)) ||
        (tenantPhoneStr && (a.tenantPhone === tenantPhoneStr || a.tenant_phone === tenantPhoneStr))
    );
  }, [agreementsData, roomTenantId, tenantPhoneStr]);

  const handleOwnerDigioSign = useCallback(() => {
    if (!matchingAgreement?.signingDirectUrl) return;

    const linkParts = matchingAgreement.signingDirectUrl.split("/");
    const documentId = matchingAgreement.digioDocumentId || linkParts.find((p: string) => p.startsWith("DID"));
    const tokenId = linkParts.find((p: string) => p.startsWith("GWT"));
    const identifier = linkParts[linkParts.length - 1] || "";

    const DigioWindow = (window as any).Digio;
    if (!documentId || !DigioWindow) {
      window.open(matchingAgreement.signingDirectUrl, "_blank");
      return;
    }

    setOwnerSigningLoading(true);
    if (typeof document !== "undefined") {
      document.body.classList.add("sheet-open");
    }

    const cleanupDigioOverlay = () => {
      setOwnerSigningLoading(false);
      if (typeof document !== "undefined") {
        document.body.classList.remove("sheet-open");
      }
    };

    const options = {
      environment: "production",
      callback: (response: any) => {
        cleanupDigioOverlay();
        if (response?.error_code) {
          if (
            response?.message &&
            !response.message.toLowerCase().includes("cancel") &&
            response?.error_code !== "cancel"
          ) {
            toast({
              title: "Aadhaar eSign Error",
              description: response.message || "Please try again",
              variant: "destructive",
            });
          }
        } else {
          toast({
            title: "Agreement Signed Successfully!",
            description: "Your digital rental agreement is now fully signed and legally binding.",
          });
          refetchAgreements();
        }
      },
      logo: "https://pgease.com/favicon.png",
      theme: {
        primaryColor: "#008080",
        secondaryColor: "#0f172a",
      },
      is_iframe: true,
    };

    try {
      const digio = new DigioWindow(options);
      digio.init();
      if (tokenId) {
        digio.submit(documentId, identifier, tokenId);
      } else {
        digio.submit(documentId, identifier);
      }
    } catch (err: any) {
      cleanupDigioOverlay();
      console.error("Digio owner sign error:", err);
      window.open(matchingAgreement.signingDirectUrl, "_blank");
    }
  }, [matchingAgreement, refetchAgreements]);

  const [paymentLinkOpen, setPaymentLinkOpen] = useState(false);
  const [addDuesDrawerOpen, setAddDuesDrawerOpen] = useState(false);

  // Linked settlement accounts for bank assignment
  const [ownerBankAccounts, setOwnerBankAccounts] = useState<SettlementBankAccountItem[]>([]);

  useEffect(() => {
    if (!currentPropertyId) {
      setOwnerBankAccounts([]);
      return;
    }
    let isMounted = true;
    getSettlementBankAccounts(currentPropertyId)
      .then((res: any) => {
        if (!isMounted) return;
        const accounts = Array.isArray(res?.accounts)
          ? res.accounts
          : Array.isArray(res?.data?.accounts)
          ? res.data.accounts
          : [];
        setOwnerBankAccounts(accounts);
      })
      .catch((e) => console.warn("Could not load this PG's bank accounts:", e));
    return () => {
      isMounted = false;
    };
  }, [currentPropertyId]);

  // Edit Profile form matching RentOk comprehensive fields
  const [form, setForm] = useState({
    // Renting Details
    name: "",
    monthlyRent: "",
    securityDeposit: "",
    rentDueDate: "1",
    rentalFrequency: "Monthly",
    stayType: "Long Stay",
    lockinPeriodMonths: "0",
    noticePeriodDays: "30",
    agreementPeriodMonths: "0",
    joiningDate: "",
    expectedMoveOutDate: "",
    billingStartDate: "",
    gracePeriodDays: "0",
    rentDisabled: false,
    referredBy: "",
    bookedBy: "",
    checkinTime: "",
    checkoutTime: "",
    lastMeterReading: "",
    lastReadingDate: "",
    rentingType: "Bed",
    collectOnlinePayments: true,
    gstApplicable: false,
    gstPercentage: "18",

    // Personal Details
    mobileNumber: "",
    alternatePhone: "",
    email: "",
    dob: "",
    gender: "",
    tenantType: "Student",
    bloodGroup: "",
    permanentAddress: "",
    currentAddress: "",
    permHouseNumber: "",
    permStreet: "",
    permLocality: "",
    permCity: "",
    permDistrict: "",
    permState: "",
    permCountry: "India",
    permPincode: "",
    currHouseNumber: "",
    currStreet: "",
    currLocality: "",
    currCity: "",
    currDistrict: "",
    currState: "",
    currCountry: "India",
    currPincode: "",
    nationality: "Indian",
    govtIdNumber: "",
    foodPreference: "",
    remarks: "",
    emergencyContact: "",
    workAddress: "",

    // Guardian Details
    fatherName: "",
    fatherPhone: "",
    fatherOccupation: "",
    motherName: "",
    motherPhone: "",
    motherOccupation: "",
    guardianName: "",
    guardianPhone: "",
    guardianAddress: "",

    // GST Details
    gstNumber: "",
    panNumber: "",
    companyName: "",
    companyAddress: "",
    businessOwnerName: "",

    // Bank Details
    bankAccountId: "",
    bankName: "",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    upiId: "",
  });

  const duplicateEditPhoneTenant = useMemo(() => {
    if (!form.mobileNumber) return null;
    const digits = form.mobileNumber.replace(/\D/g, "");
    const ten = digits.length >= 10 ? digits.slice(-10) : "";
    if (ten.length !== 10 || !Array.isArray(allPropertyTenants)) return null;
    return (
      allPropertyTenants.find((t: any) => {
        if (t.id === tenantId || (t as any).roomTenantId === roomTenantId || (t as any).roomTenant?.id === roomTenantId) {
          return false;
        }
        if (tenantStayStatus(t) === "MOVED_OUT") return false;
        const otherPhone = String(t.phone || t.mobileNumber || t.contactNumber || "");
        const otherDigits = otherPhone.replace(/\D/g, "");
        const otherTen = otherDigits.length >= 10 ? otherDigits.slice(-10) : "";
        return otherTen === ten;
      }) || null
    );
  }, [form.mobileNumber, allPropertyTenants, tenantId, roomTenantId]);

  useEffect(() => {
    if (tenant) {
      const rt = (tenant as any).roomTenant || (tenant as any).currentStay || {};
      const tObj = (tenant as any).tenant || {};
      const pd = (tenant as any).personalDetails || tObj.personalDetails || {};
      const gd = (tenant as any).guardianDetails || tObj.guardianDetails || {};
      const gstd = (tenant as any).gstDetails || tObj.gstDetails || {};
      const bd = (tenant as any).bankDetails || tObj.bankDetails || {};
      const emergencyFromPd = [pd.emergencyContactName, pd.emergencyContactPhone, pd.emergencyContactRelation]
        .filter(Boolean)
        .join(" · ");

      setForm({
        // Renting Details
        name: tenant.name ?? tObj.name ?? "",
        monthlyRent: String(tenantMonthlyRentValue(tenant) ?? ""),
        securityDeposit: String(tenantSecurityDepositValue(tenant) ?? ""),
        rentDueDate: String(tenant.rentDueDate ?? rt.rentDueDate ?? (tenant as any).rentDueDate ?? "1"),
        rentalFrequency: rt.rentalFrequency ?? (tenant as any).rentalFrequency ?? "Monthly",
        stayType: rt.stayType ?? (tenant as any).stayType ?? "Long Stay",
        lockinPeriodMonths: String(rt.lockinPeriodMonths ?? (tenant as any).lockinPeriodMonths ?? "0"),
        noticePeriodDays: String(rt.noticePeriodDays ?? (tenant as any).noticePeriodDays ?? "30"),
        agreementPeriodMonths: String(rt.agreementPeriodMonths ?? (tenant as any).agreementPeriodMonths ?? "0"),
        joiningDate: safeDateInputString(
          tenant.joiningDate ||
          tenant.moveInDate ||
          rt.startDate ||
          (tenant as any).startDate ||
          (tenant as any).moveInDate
        ),
        expectedMoveOutDate: safeDateInputString(
          tenant.expectedMoveOutDate ||
          rt.vacateOn ||
          rt.endDate ||
          (tenant as any).notice?.vacateOn
        ),
        billingStartDate: safeDateInputString(
          (tenant as any).billingStartDate ||
          rt.billingStartDate ||
          tenant.joiningDate ||
          tenant.moveInDate ||
          rt.startDate
        ),
        gracePeriodDays: String(rt.gracePeriodDays ?? (tenant as any).gracePeriodDays ?? "0"),
        rentDisabled: Boolean(rt.rentDisabled ?? (tenant as any).rentDisabled ?? false),
        referredBy: rt.referredBy ?? (tenant as any).referredBy ?? "",
        bookedBy: rt.bookedBy ?? (tenant as any).bookedBy ?? "",
        checkinTime: rt.checkinTime ?? (tenant as any).checkinTime ?? "",
        checkoutTime: rt.checkoutTime ?? (tenant as any).checkoutTime ?? "",
        lastMeterReading: String(rt.lastMeterReading ?? (tenant as any).lastMeterReading ?? ""),
        lastReadingDate: safeDateIso(rt.lastReadingDate) || safeDateIso((tenant as any).lastReadingDate) || "",
        rentingType: rt.rentingType ?? (tenant as any).rentingType ?? "Bed",
        collectOnlinePayments: rt.collectOnlinePayments !== undefined ? Boolean(rt.collectOnlinePayments) : true,
        gstApplicable: rt.gstApplicable !== undefined ? Boolean(rt.gstApplicable) : false,
        gstPercentage: String(rt.gstPercentage ?? (tenant as any).gstPercentage ?? "18"),

        // Personal Details
        email: tenant.email ?? tObj.email ?? "",
        mobileNumber: tenant.mobileNumber ?? tenant.phone ?? tObj.phone ?? "",
        alternatePhone: (tenant as any).alternatePhone ?? (tenant as any).alternateNumber ?? pd.alternatePhone ?? tObj.alternatePhone ?? "",
        dob: safeDateInputString(
          pd.dob ||
          (tenant as any).dob ||
          tObj.dob ||
          (tenant as any).dateOfBirth ||
          tObj.dateOfBirth ||
          (tenant as any).kycInfo?.dob ||
          tObj.kycInfo?.dob ||
          (tenant as any).kyc?.dob
        ),
        gender: (tenant as any).gender ?? pd.gender ?? tObj.gender ?? "",
        tenantType: (tenant as any).tenantType ?? pd.tenantType ?? tObj.tenantType ?? "Student",
        bloodGroup: (tenant as any).bloodGroup ?? pd.bloodGroup ?? tObj.bloodGroup ?? "",
        permanentAddress: safeAddressString(
          pd.permanentAddress ||
          pd.permAddress ||
          (tenant as any).permanentAddress ||
          tObj.permanentAddress ||
          (tenant as any).address ||
          tObj.address ||
          pd.address
        ),
        currentAddress: safeAddressString((tenant as any).currentAddress || pd.currentAddress || pd.currAddress || tObj.currentAddress),
        permHouseNumber: (tenant as any).permHouseNumber ?? pd.permHouseNumber ?? "",
        permStreet: (tenant as any).permStreet ?? pd.permStreet ?? "",
        permLocality: (tenant as any).permLocality ?? pd.permLocality ?? "",
        permCity: (tenant as any).permCity ?? pd.permCity ?? pd.city ?? "",
        permDistrict: (tenant as any).permDistrict ?? pd.permDistrict ?? "",
        permState: (tenant as any).permState ?? pd.permState ?? pd.state ?? "",
        permCountry: (tenant as any).permCountry ?? pd.permCountry ?? pd.country ?? "India",
        permPincode: (tenant as any).permPincode ?? pd.permPincode ?? pd.zipCode ?? "",
        currHouseNumber: (tenant as any).currHouseNumber ?? pd.currHouseNumber ?? "",
        currStreet: (tenant as any).currStreet ?? pd.currStreet ?? "",
        currLocality: (tenant as any).currLocality ?? pd.currLocality ?? "",
        currCity: (tenant as any).currCity ?? pd.currCity ?? "",
        currDistrict: (tenant as any).currDistrict ?? pd.currDistrict ?? "",
        currState: (tenant as any).currState ?? pd.currState ?? "",
        currCountry: (tenant as any).currCountry ?? pd.currCountry ?? "India",
        currPincode: (tenant as any).currPincode ?? pd.currPincode ?? "",
        nationality: (tenant as any).nationality ?? pd.nationality ?? tObj.nationality ?? "Indian",
        govtIdNumber: (tenant as any).govtIdNumber ?? pd.govtIdNumber ?? (tenant as any).govtId ?? (tenant as any).aadhaarNumber ?? tObj.govtIdNumber ?? "",
        foodPreference: (tenant as any).foodPreference ?? (tenant as any).foodPreferences ?? pd.foodPreferences ?? tObj.foodPreferences ?? "",
        remarks: (tenant as any).remarks ?? pd.remarks ?? tObj.remarks ?? "",
        emergencyContact: safeContactString(tenant.emergencyContact) || emergencyFromPd,
        workAddress: tenant.workAddress ?? pd.officeOrCollegeName ?? tObj.workAddress ?? "",

        // GST Details
        gstNumber: (tenant as any).gstNumber ?? (tenant as any).gstin ?? gstd.gstNumber ?? tObj.gstNumber ?? "",
        panNumber: (tenant as any).panNumber ?? gstd.panNumber ?? tObj.panNumber ?? "",
        companyName: (tenant as any).companyName ?? gstd.companyName ?? tObj.companyName ?? "",
        companyAddress: (tenant as any).companyAddress ?? gstd.companyAddress ?? tObj.companyAddress ?? "",
        businessOwnerName: (tenant as any).businessOwnerName ?? gstd.businessOwnerName ?? tObj.businessOwnerName ?? "",

        // Guardian Details
        fatherName: (tenant as any).fatherName ?? gd.fatherName ?? tObj.fatherName ?? "",
        fatherPhone: (tenant as any).fatherPhone ?? (tenant as any).fatherContact ?? gd.fatherPhone ?? tObj.fatherPhone ?? "",
        fatherOccupation: (tenant as any).fatherOccupation ?? gd.fatherOccupation ?? tObj.fatherOccupation ?? "",
        motherName: (tenant as any).motherName ?? gd.motherName ?? tObj.motherName ?? "",
        motherPhone: (tenant as any).motherPhone ?? (tenant as any).motherContact ?? gd.motherPhone ?? tObj.motherPhone ?? "",
        motherOccupation: (tenant as any).motherOccupation ?? gd.motherOccupation ?? tObj.motherOccupation ?? "",
        guardianName: (tenant as any).guardianName ?? gd.localGuardianName ?? gd.guardianName ?? tObj.guardianName ?? "",
        guardianPhone: (tenant as any).guardianPhone ?? (tenant as any).guardianContact ?? gd.localGuardianPhone ?? gd.guardianPhone ?? tObj.guardianPhone ?? "",
        guardianAddress: (tenant as any).guardianAddress ?? (tenant as any).localGuardianAddress ?? gd.localGuardianAddress ?? gd.guardianAddress ?? tObj.localGuardianAddress ?? "",

        // Bank Details
        bankAccountId: (tenant as any).bankAccountId ?? bd.bankAccountId ?? tObj.bankAccountId ?? "",
        bankName: (tenant as any).bankName ?? bd.bankName ?? (tenant as any).bank?.bankName ?? tObj.bankName ?? "",
        accountHolderName: (tenant as any).accountHolderName ?? (tenant as any).bankAccountHolderName ?? bd.bankAccountHolderName ?? bd.accountHolderName ?? tObj.bankAccountHolderName ?? "",
        accountNumber: (tenant as any).accountNumber ?? (tenant as any).bankAccountNumber ?? bd.bankAccountNumber ?? bd.accountNumber ?? tObj.bankAccountNumber ?? "",
        ifscCode: (tenant as any).ifscCode ?? (tenant as any).bankIfscCode ?? bd.bankIfscCode ?? bd.ifscCode ?? tObj.bankIfscCode ?? "",
        upiId: (tenant as any).upiId ?? (tenant as any).bankUpiId ?? bd.bankUpiId ?? bd.upiId ?? tObj.bankUpiId ?? "",
      });
      if (tenant.monthlyRent) {
        setAgreementForm((prev) => ({
          ...prev,
          monthlyRent: Number(tenant.monthlyRent),
          securityDeposit: resolveTenantSecurityDeposit(tenant as any),
        }));
      }
    }
  }, [tenant]);

  const earlyStayStatus = tenant ? tenantStayStatus(tenant) : "ACTIVE";
  const earlyPhoneStr = tenant ? tenantPhone(tenant) : "";
  const earlyHasPhone = Boolean(
    earlyPhoneStr &&
      earlyPhoneStr !== "—" &&
      earlyPhoneStr.replace(/\D/g, "").length >= 10,
  );
  const earlyIsKycDone = Boolean(
    tenant?.isKycVerified ||
      (tenant as any)?.is_kyc_verified ||
      tenant?.kycInfo?.isVerified ||
      tenant?.kycInfo?.status === "completed" ||
      tenant?.kycInfo?.status === "verified" ||
      tenant?.kycInfo?.verified ||
      tenant?.kycStatus === "completed" ||
      tenant?.kycStatus === "verified",
  );
  const earlyHasAgreement = Boolean(matchingAgreement);
  const earlyHasSignedAgreement = Boolean(matchingAgreement?.status === "signed");

  const tenantActions = useTenantActions({
    tenantId: String(tenantId || ""),
    stayStatus: earlyStayStatus,
    hasPhone: earlyHasPhone,
    isKycDone: earlyIsKycDone,
    hasAgreement: earlyHasAgreement,
    hasSignedAgreement: earlyHasSignedAgreement,
    canManageRent: can("manual_rent_add"),
    canSendNotice: can("multi_pg"),
    canEditTenant: can("tenant_update"),
    canDeleteOrMoveOut: can("tenant_delete"),
    canMoveRoom: can("tenant_move"),
    capabilities: capabilitiesQuery.data,
    onOpenJourney: () => navigate(`/tenants/${tenantId}/journey`),
    onSendRentReminder: () => handleSendWhatsAppReminder("rent"),
    onSendKycReminder: () => handleSendWhatsAppReminder("kyc"),
    onSendAgreementReminder: () => handleSendWhatsAppReminder("agreement"),
    onSharePaymentLink: () => setPaymentLinkOpen(true),
    onOpenWhatsAppMessage: () => setWaMessageSheetOpen(true),
    onOpenPushNotification: () => setPushSheetOpen(true),
    onOpenSendNotice: () => setNoticeSheetOpen(true),
    onAddDues: () => setAddDuesDrawerOpen(true),
    onAddElectricity: () => {
      if (earlyStayStatus !== "MOVED_OUT") setElectricityOpen(true);
    },
    onOpenIdProofKyc: () => setActiveTab("documents"),
    onPreviewAgreement: () => setActiveTab("documents"),
    onShiftRoom: () => {
      if (!subAccess.canPerformOperations) {
        setGateFeature("Tenant Relocation");
        setGateModalOpen(true);
      } else {
        setMoveModalOpen(true);
      }
    },
    onGiveNotice: () => {
      if (!subAccess.canTrackNotice) {
        setGateFeature("Notice Period Tracking");
        setGateModalOpen(true);
      } else {
        setNoticeOpen(true);
      }
    },
    onEditTenant: () => {
      setActiveTab("profile");
      setEditing(true);
    },
    onOpenActivityLog: () => setActivityDrawerOpen(true),
    onCheckOut: () => handleOpenMoveOutModal(),
    onDeleteTenant: () => setDeleteTenantDialogOpen(true),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 pb-20 max-w-7xl mx-auto p-4 sm:p-6 animate-pulse">
        <div className="h-8 w-40 bg-muted/70 rounded-xl" />
        <div className="h-44 bg-muted/60 rounded-3xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-64 bg-muted/50 rounded-3xl" />
          <div className="h-64 bg-muted/50 rounded-3xl" />
          <div className="h-64 bg-muted/50 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (isError || !tenant) {
    return (
      <div className="space-y-4 text-center py-20 max-w-md mx-auto p-6">
        <div className="h-16 w-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Couldn't Load This Profile</h2>
        <p className="text-sm text-muted-foreground">
          The requested tenant could not be retrieved. Please check your network or try again.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button variant="outline" asChild>
            <Link to="/tenants">Back to Tenants</Link>
          </Button>
          <Button onClick={() => refetchTenant()} className="bg-primary">
            Retry Loading
          </Button>
        </div>
      </div>
    );
  }

  const phone = tenantPhone(tenant);
  const name = tenantDisplayName(tenant);
  const initials = tenantInitials(tenant);
  const stayStatus = tenantStayStatus(tenant);
  const stayDuration = getStayDurationText(tenant.joiningDate, tenant.moveOutDate || (tenant as any).moveOutDate, Boolean((tenant as any).isOnNotice), tenant.expectedMoveOutDate);
  const currentPropertyName =
    (tenant as any)?.propertyName ||
    (tenant as any)?.currentStay?.propertyName ||
    propertyList.find((p) => p.id === currentPropertyId)?.name ||
    "—";
  const photo = tenantPhotoUrl(tenant);

  const handleOwnerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentPropertyId || !tenantId) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please select an image file (JPG, PNG, WebP)", variant: "destructive" });
      return;
    }
    setIsUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const res = await fetch(`/api/property-owners/properties/${currentPropertyId}/tenants/${tenantId}/photo`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authStorage.getAccessToken()}`,
        },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to upload photo");
      setPhotoError(false);
      refetchTenant();
      toast({ title: "Tenant photo updated successfully! 📸" });
    } catch (err: any) {
      toast({ title: "Photo upload failed", description: err.message, variant: "destructive" });
    } finally {
      setIsUploadingPhoto(false);
      if (e.target) e.target.value = "";
    }
  };
  const statusInfo = tenantStatusDisplay(tenant);
  const rawRoomNo = tenantRoomNo(tenant);
  const rawBedNo = tenantBedNo(tenant);
  const rawFloor = tenantFloor(tenant);
  const rent = tenantRentAmount(tenant);
  const duesLabel = tenantRentDueLabel(tenant);
  const rentValue = tenantMonthlyRentValue(tenant);
  const depositValue = tenantSecurityDepositValue(tenant);
  const joiningFeeValue = tenantJoiningFeeValue(tenant);

  const matchingRoomFromList = (targetRooms || []).find(
    (r: any) =>
      r.id === tenant.roomId ||
      r.id === (tenant as any).currentStay?.roomId ||
      r.id === (tenant as any).roomTenant?.roomId
  );

  const effectiveRoomNo =
    rawRoomNo !== "—"
      ? rawRoomNo
      : (tenant as any).roomNumber ||
        (tenant as any).roomNo ||
        (tenant as any).currentStay?.roomNumber ||
        (tenant as any).roomTenant?.roomNumber ||
        (tenant as any).room?.roomNumber ||
        (tenant as any).room?.name ||
        matchingRoomFromList?.roomNumber ||
        "—";

  const effectiveBedNo =
    rawBedNo !== "—"
      ? rawBedNo
      : (tenant as any).bedNumber ||
        (tenant as any).bedNo ||
        (tenant as any).currentStay?.bedNumber ||
        (tenant as any).roomTenant?.bedNumber ||
        (tenant as any).bed?.bedNumber ||
        "—";

  const effectiveFloor =
    rawFloor !== "—"
      ? rawFloor
      : (tenant as any).floor?.name ||
        (tenant as any).floor ||
        (tenant as any).currentStay?.floor ||
        (tenant as any).roomTenant?.floor ||
        (matchingRoomFromList as any)?.floorName ||
        "—";

  const effectiveBlock =
    tenantBlock(tenant) !== "—"
      ? tenantBlock(tenant)
      : (tenant as any)?.block?.name ||
        (tenant as any)?.block ||
        (tenant as any)?.room?.block ||
        (tenant as any)?.roomTenant?.block ||
        (tenant as any)?.currentStay?.block ||
        "—";

  const roomNo = effectiveRoomNo;
  const bedNo = effectiveBedNo;
  const floor = effectiveFloor;
  const block = effectiveBlock;
  const isKycDone = Boolean(
    tenant.isKycVerified ||
    (tenant as any).is_kyc_verified ||
    tenant.kycInfo?.isVerified ||
    tenant.kycInfo?.status === "completed" ||
    tenant.kycInfo?.status === "verified" ||
    tenant.kycInfo?.verified ||
    tenant.kycStatus === "completed" ||
    tenant.kycStatus === "verified"
  );
  const isKycRequested = Boolean(
    (tenant as any).isKycRequested ||
    tenant.kycInfo?.status === "requested" ||
    tenant.kycInfo?.status === "pending_verification" ||
    tenant.kycStatus === "requested" ||
    tenant.kycInfo?.requestedAt
  );

  const handleRecordManualPayment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentPropertyId || !roomTenantId) {
      toast({ title: "Tenant stay assignment missing", variant: "destructive" });
      return;
    }
    const amt = Number(paymentForm.amountPaid);
    if (!amt || amt <= 0) {
      toast({ title: "Please enter a valid amount", variant: "destructive" });
      return;
    }
    try {
      await postManualRentMut.mutateAsync({
        roomTenantId,
        tenantId: tenant.id,
        amountPaid: amt,
        paymentMethod: paymentForm.paymentMethod,
        periodMonth: Number(paymentForm.periodMonth),
        periodYear: Number(paymentForm.periodYear),
        reference: paymentForm.reference.trim() || undefined,
        notes: paymentForm.notes.trim() || undefined,
        status: "paid",
      });

      toast({
        title: "Payment Recorded Successfully! 🎉",
        description: `₹${amt.toLocaleString("en-IN")} recorded for ${name}.`,
      });
      setRecordPaymentOpen(false);
      invalidateMoney(queryClient, currentPropertyId, { tenantId });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
      queryClient.invalidateQueries({ queryKey: ["rent-collections", currentPropertyId] });
      queryClient.invalidateQueries({ queryKey: ["propertyTenants"] });
    } catch (err: any) {
      toast({
        title: "Failed to record payment",
        description: err?.message || "Please check details and try again.",
        variant: "destructive",
      });
    }
  };

  const rawElecDues = electricityData?.dues || (electricityData as any)?.data?.dues;
  const electricityDuesList: any[] = Array.isArray(rawElecDues) ? rawElecDues : [];
  const hasActiveNotice = Boolean(
    (tenant as any).isOnNotice ||
    (tenant as any).is_on_notice ||
    (tenant as any).currentStay?.notice?.isOnNotice ||
    tenant.noticeGivenAt ||
    (tenant as any).notice?.noticeStartedAt ||
    tenant.expectedMoveOutDate ||
    (tenant as any).notice?.vacateOn ||
    (tenant as any).currentStay?.vacateOn
  );
  const noticeStartDate = tenant.noticeGivenAt || (tenant as any).notice?.noticeStartedAt || (tenant as any).currentStay?.notice?.noticeStartedAt || "Recently";
  const noticeVacateDate = tenant.expectedMoveOutDate || (tenant as any).notice?.vacateOn || (tenant as any).currentStay?.notice?.vacateOn || (tenant as any).currentStay?.vacateOn;

  const duesSummary = tenantDuesQuery.data?.data?.summary;
  const rawItemized = tenantDuesQuery.data?.data?.itemizedDues || (tenantDuesQuery.data as any)?.itemizedDues;
  const itemizedDues: any[] = Array.isArray(rawItemized) ? rawItemized : [];
  const effectiveRent =
    rentValue ??
    (Number(duesSummary?.monthlyRent) > 0 ? Number(duesSummary?.monthlyRent) : null);
  const effectiveDeposit =
    depositValue ??
    (Number(duesSummary?.securityDepositTotal) > 0 ? Number(duesSummary?.securityDepositTotal) : null);
  const outstandingTotal = Number(duesSummary?.grandTotalOutstanding || 0);

  const billingCycleDays = (
    tenantDuesQuery.data?.data as { billingCycle?: { daysOverdue?: unknown } } | undefined
  )?.billingCycle?.daysOverdue;

  const passbookRows = (() => {
    type Seed = {
      id: string;
      amount: number;
      formattedAmount: string;
      category: string;
      subtitle: string;
      dueDate: string;
      dueDateForLate?: unknown;
      daysOverdue?: unknown;
      isOverdue?: unknown;
      fallbackDays?: unknown;
      addedBy: string;
      status: string;
      canDelete: boolean;
    };

    const toRow = (seed: Seed) => {
      const late = lateStatusForDue({
        isOverdue: seed.isOverdue,
        daysOverdue: seed.daysOverdue,
        dueDate: seed.dueDateForLate !== undefined ? seed.dueDateForLate : seed.dueDate,
        fallbackDays: seed.fallbackDays,
      });
      return {
        id: seed.id,
        amount: seed.amount,
        formattedAmount: seed.formattedAmount,
        category: seed.category,
        subtitle: rentbookDetailLine(seed.subtitle),
        dueDate: seed.dueDate,
        daysOverdue: late.days ?? 0,
        isOverdue: late.isOverdue,
        lateLabel: late.label,
        addedBy: seed.addedBy,
        status: seed.status,
        canDelete: seed.canDelete,
      };
    };

    if (Array.isArray(itemizedDues) && itemizedDues.length > 0) {
      return itemizedDues.map((d, idx) => {
        const isCurrentRent = d.category === "rent" || d.type === "rent";
        const amount = Number(d.amount);
        return toRow({
          id: String(d.id ?? `due-${idx}`),
          amount: Number.isFinite(amount) ? amount : 0,
          formattedAmount: d.formattedAmount || formatINR(d.amount),
          category: d.title || d.type || "Due",
          subtitle: typeof d.subtitle === "string" ? d.subtitle : "",
          dueDate: d.dueDate ? formatDateText(d.dueDate) : "—",
          dueDateForLate: d.dueDate,
          daysOverdue: d.daysOverdue,
          isOverdue: d.isOverdue,
          fallbackDays: isCurrentRent ? billingCycleDays : undefined,
          addedBy: d.type === "rent" ? "Rent Manager" : "Owner",
          status: d.status || "",
          canDelete: d.type !== "rent",
        });
      });
    }

    const rows: Seed[] = [];

    const rentAmt = Number(effectiveRent || 0);
    const secAmt = Number(effectiveDeposit || 0);

    const now = new Date();
    const MONTH_NAMES_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const currMonth = MONTH_NAMES_SHORT[now.getMonth()];
    const currYear = now.getFullYear();

    if (rentAmt > 0) {
      rows.push({
        id: "due-rent-current",
        amount: rentAmt,
        formattedAmount: formatINR(rentAmt),
        category: `${currMonth} Rent`,
        subtitle: `Billing period: 01 ${currMonth} - ${new Date(currYear, now.getMonth() + 1, 0).getDate()} ${currMonth}`,
        dueDate: `05 ${currMonth} ${currYear}`,
        daysOverdue: Math.max(0, now.getDate() - 5),
        isOverdue: now.getDate() > 5,
        addedBy: "Rent Manager",
        status: "unpaid",
        canDelete: false,
      });
    }

    if (secAmt > 0) {
      rows.push({
        id: "due-security-deposit",
        amount: secAmt,
        formattedAmount: formatINR(secAmt),
        category: "Security Deposit",
        subtitle: "One-time refundable security deposit",
        dueDate: formatDateText(tenant?.joiningDate || now),
        daysOverdue: 0,
        isOverdue: false,
        addedBy: "Owner",
        status: (tenant as any)?.isSecurityDepositPaid ? "paid" : "unpaid",
        canDelete: false,
      });
    }

    (electricityDuesList || []).forEach((e: any, idx: number) => {
      const amt = Number(e.totalAmount || e.amount || 0);
      rows.push({
        id: String(e.id || `elec-${idx}`),
        amount: amt,
        formattedAmount: formatINR(amt),
        category: "Electricity Bill",
        subtitle: `${e.unitsConsumed || 0} units (${e.previousReading || 0} → ${e.currentReading || 0})`,
        dueDate: formatDateText(e.createdAt || now),
        daysOverdue: 0,
        isOverdue: false,
        addedBy: "Owner",
        status: e.status || "unpaid",
        canDelete: true,
      });
    });

    return rows.map((row) => toRow(row));
  })();

  const handleDeleteDue = async (dueId: string, dueTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${dueTitle}"?`)) return;
    try {
      await deleteTenantDueMut.mutateAsync(dueId);
      toast({
        title: "Due Deleted",
        description: `Removed "${dueTitle}" from tenant passbook.`,
      });
    } catch (err: any) {
      toast({
        title: "Could not delete due",
        description: err?.message || "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleExportLedgerPDF = () => {
    const headers = ["Amount", "Category", "Due Date", "Status", "Added By"];
    const csvRows = buildCsvString(
      headers,
      passbookRows.map((r) => [r.amount, r.category, r.dueDate, r.status, r.addedBy]),
    );
    void saveAndShareFile({
      filename: `Tenant_Passbook_${(form.name || tenant?.name || "Tenant").replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv`,
      mime: "text/csv;charset=utf-8;",
      data: csvRows,
    });
  };

  const handleCancelEditing = () => {
    if (tenant) {
      const rt = (tenant as any).roomTenant || (tenant as any).currentStay || {};
      setForm((prev) => ({
        ...prev,
        name: tenant.name ?? "",
        monthlyRent: String(tenantMonthlyRentValue(tenant) ?? ""),
        securityDeposit: String(tenantSecurityDepositValue(tenant) ?? ""),
        rentDueDate: String(tenant.rentDueDate ?? rt.rentDueDate ?? (tenant as any).rentDueDate ?? "1"),
        rentalFrequency: rt.rentalFrequency ?? (tenant as any).rentalFrequency ?? "Monthly",
        stayType: rt.stayType ?? (tenant as any).stayType ?? "Long Stay",
        lockinPeriodMonths: String(rt.lockinPeriodMonths ?? (tenant as any).lockinPeriodMonths ?? "0"),
        noticePeriodDays: String(rt.noticePeriodDays ?? (tenant as any).noticePeriodDays ?? "30"),
        agreementPeriodMonths: String(rt.agreementPeriodMonths ?? (tenant as any).agreementPeriodMonths ?? "0"),
        joiningDate: safeDateInputString(
          tenant.joiningDate ||
          tenant.moveInDate ||
          rt.startDate ||
          (tenant as any).startDate ||
          (tenant as any).moveInDate
        ),
        expectedMoveOutDate: safeDateInputString(
          tenant.expectedMoveOutDate ||
          rt.vacateOn ||
          (tenant as any).notice?.vacateOn
        ),
        referredBy: rt.referredBy ?? (tenant as any).referredBy ?? "",
        bookedBy: rt.bookedBy ?? (tenant as any).bookedBy ?? "",
        checkinTime: rt.checkinTime ?? (tenant as any).checkinTime ?? "",
        checkoutTime: rt.checkoutTime ?? (tenant as any).checkoutTime ?? "",
        lastMeterReading: String(rt.lastMeterReading ?? (tenant as any).lastMeterReading ?? ""),
        lastReadingDate: safeDateIso(rt.lastReadingDate) || "",
        rentingType: rt.rentingType ?? (tenant as any).rentingType ?? "Bed",
        collectOnlinePayments: rt.collectOnlinePayments !== undefined ? Boolean(rt.collectOnlinePayments) : true,
        gstApplicable: rt.gstApplicable !== undefined ? Boolean(rt.gstApplicable) : false,
        gstPercentage: String(rt.gstPercentage ?? (tenant as any).gstPercentage ?? "18"),
        mobileNumber: tenant.mobileNumber ?? tenant.phone ?? "",
        alternatePhone: (tenant as any).alternatePhone ?? (tenant as any).alternateNumber ?? "",
        email: tenant.email ?? "",
        dob: safeDateInputString(
          (tenant as any).personalDetails?.dob ||
          (tenant as any).tenant?.personalDetails?.dob ||
          (tenant as any).dob ||
          (tenant as any).tenant?.dob ||
          (tenant as any).dateOfBirth ||
          (tenant as any).tenant?.dateOfBirth ||
          (tenant as any).kycInfo?.dob ||
          (tenant as any).kyc?.dob
        ),
        gender: (tenant as any).gender ?? (tenant as any).personalDetails?.gender ?? (tenant as any).tenant?.gender ?? "",
        tenantType: (tenant as any).tenantType ?? (tenant as any).personalDetails?.tenantType ?? (tenant as any).tenant?.tenantType ?? "Student",
        bloodGroup: (tenant as any).bloodGroup ?? (tenant as any).personalDetails?.bloodGroup ?? (tenant as any).tenant?.bloodGroup ?? "",
        permanentAddress: safeAddressString(
          (tenant as any).personalDetails?.permanentAddress ||
          (tenant as any).tenant?.personalDetails?.permanentAddress ||
          (tenant as any).permanentAddress ||
          (tenant as any).tenant?.permanentAddress ||
          (tenant as any).address ||
          (tenant as any).tenant?.address ||
          (tenant as any).personalDetails?.address
        ),
        currentAddress: safeAddressString((tenant as any).currentAddress),
        nationality: (tenant as any).nationality ?? "Indian",
        govtIdNumber: (tenant as any).govtIdNumber ?? (tenant as any).govtId ?? (tenant as any).aadhaarNumber ?? "",
        foodPreference: (tenant as any).foodPreference ?? (tenant as any).foodPreferences ?? "",
        remarks: (tenant as any).remarks ?? "",
        emergencyContact: safeContactString(tenant.emergencyContact),
        workAddress: tenant.workAddress ?? "",
        gstNumber: (tenant as any).gstNumber ?? "",
        panNumber: (tenant as any).panNumber ?? "",
        companyName: (tenant as any).companyName ?? "",
        companyAddress: (tenant as any).companyAddress ?? "",
        businessOwnerName: (tenant as any).businessOwnerName ?? "",
        fatherName: (tenant as any).fatherName ?? "",
        fatherPhone: (tenant as any).fatherPhone ?? (tenant as any).fatherContact ?? "",
        fatherOccupation: (tenant as any).fatherOccupation ?? "",
        motherName: (tenant as any).motherName ?? "",
        motherPhone: (tenant as any).motherPhone ?? (tenant as any).motherContact ?? "",
        motherOccupation: (tenant as any).motherOccupation ?? "",
        guardianName: (tenant as any).guardianName ?? "",
        guardianPhone: (tenant as any).guardianPhone ?? (tenant as any).guardianContact ?? "",
        guardianAddress: (tenant as any).guardianAddress ?? "",
        accountHolderName: (tenant as any).accountHolderName ?? "",
        accountNumber: (tenant as any).accountNumber ?? "",
        ifscCode: (tenant as any).ifscCode ?? "",
        upiId: (tenant as any).upiId ?? "",
      }));
    }
    setEditing(false);
  };

  const handleSaveProfile = async () => {
    if (!currentPropertyId || !tenantId) return;
    setIsSaving(true);
    const rt = (tenant as any)?.roomTenant || (tenant as any)?.currentStay || {};
    const matchingRoom = (targetRooms || []).find(
      (r: any) =>
        r.id === tenant.roomId ||
        r.id === rt.roomId ||
        (roomNo && String(r.roomNumber) === String(roomNo)) ||
        (tenant.roomNumber && String(r.roomNumber) === String(tenant.roomNumber))
    );
    const resolvedRoomId =
      tenant.roomId ||
      rt.roomId ||
      (tenant as any).room?.id ||
      matchingRoom?.id ||
      (targetRooms && targetRooms.length > 0 ? targetRooms[0].id : "");

    const resolvedBedNumber = Number(
      bedNo ||
      tenant.bedNo ||
      tenant.bedNumber ||
      rt.bedNumber ||
      (tenant as any).bed?.bedNumber ||
      1
    );

    const resolvedElectricityBill = Number(
      (tenant as any).electricityBill ||
      rt.electricityBill ||
      (tenant as any).room?.electricityBill ||
      matchingRoom?.electricityBill ||
      0
    );

    const resolvedJoiningDate =
      form.joiningDate ||
      tenant.joiningDate ||
      tenant.moveInDate ||
      rt.startDate ||
      (tenant as any).startDate ||
      new Date().toISOString().split("T")[0];

    if (!resolvedRoomId) {
      toast({
        title: "Room information missing",
        description: "Could not identify tenant's assigned room. Please verify room allocation.",
        variant: "destructive",
      });
      setIsSaving(false);
      return;
    }

    if (duplicateEditPhoneTenant) {
      const rNum = duplicateEditPhoneTenant.roomNumber || duplicateEditPhoneTenant.room?.roomNumber || "assigned room";
      const bNum = duplicateEditPhoneTenant.bedNumber || duplicateEditPhoneTenant.bed?.bedNumber || duplicateEditPhoneTenant.roomTenant?.bedNumberOnAssignment;
      const bLabel = bNum ? ` (Bed ${bNum})` : "";
      toast({
        title: "Duplicate Contact Number",
        description: `Contact number ${form.mobileNumber} is already assigned to active tenant "${duplicateEditPhoneTenant.name || "Tenant"}" in Room ${rNum}${bLabel}. Same contact number cannot be assigned to two active tenants in the same PG.`,
        variant: "destructive",
      });
      setIsSaving(false);
      return;
    }

    try {
      await updatePropertyTenant(currentPropertyId, roomTenantId || tenantId, {
        // Required fields by backend AddTenantDto
        name: form.name.trim() || tenant.name || "",
        phone: form.mobileNumber.trim() || tenant.phone || "",
        roomId: resolvedRoomId,
        bedNumber: resolvedBedNumber,
        rentDueDate: form.rentDueDate ? Number(form.rentDueDate) : Number(tenant.rentDueDate || rt.rentDueDate || 1),
        monthlyRent: form.monthlyRent ? Number(form.monthlyRent) : Number(tenant.monthlyRent || rt.rentAmount || 0),
        joiningDate: resolvedJoiningDate,
        electricityBill: resolvedElectricityBill,
        securityDeposit: form.securityDeposit ? Number(form.securityDeposit) : Number(tenant.securityDeposit || rt.securityDeposit || 0),

        // Stay & Agreement Settings
        rentalFrequency: form.rentalFrequency || undefined,
        stayType: form.stayType || undefined,
        lockinPeriodMonths: form.lockinPeriodMonths ? Number(form.lockinPeriodMonths) : 0,
        noticePeriodDays: form.noticePeriodDays ? Number(form.noticePeriodDays) : 30,
        agreementPeriodMonths: form.agreementPeriodMonths ? Number(form.agreementPeriodMonths) : 0,
        referredBy: form.referredBy.trim() || undefined,
        bookedBy: form.bookedBy.trim() || undefined,
        checkinTime: form.checkinTime.trim() || undefined,
        checkoutTime: form.checkoutTime.trim() || undefined,
        rentingType: form.rentingType || undefined,
        collectOnlinePayments: Boolean(form.collectOnlinePayments),
        gstApplicable: Boolean(form.gstApplicable),
        gstPercentage: form.gstApplicable && form.gstPercentage ? Number(form.gstPercentage) : undefined,
        lastMeterReading: form.lastMeterReading.trim() || undefined,
        lastReadingDate: form.lastReadingDate || undefined,

        // Rent Engine Invoicing Rules
        billingStartDate: form.billingStartDate || undefined,
        gracePeriodDays: form.gracePeriodDays ? Number(form.gracePeriodDays) : 0,
        rentDisabled: Boolean(form.rentDisabled),

        // Discrete Address Parts
        permHouseNumber: form.permHouseNumber.trim() || undefined,
        permStreet: form.permStreet.trim() || undefined,
        permLocality: form.permLocality.trim() || undefined,
        permCity: form.permCity.trim() || undefined,
        permDistrict: form.permDistrict.trim() || undefined,
        permState: form.permState.trim() || undefined,
        permCountry: form.permCountry.trim() || undefined,
        permPincode: form.permPincode.trim() || undefined,
        currHouseNumber: form.currHouseNumber.trim() || undefined,
        currStreet: form.currStreet.trim() || undefined,
        currLocality: form.currLocality.trim() || undefined,
        currCity: form.currCity.trim() || undefined,
        currDistrict: form.currDistrict.trim() || undefined,
        currState: form.currState.trim() || undefined,
        currCountry: form.currCountry.trim() || undefined,
        currPincode: form.currPincode.trim() || undefined,

        // Personal Details (Whitelisted property names)
        email: form.email.trim() || undefined,
        remarks: form.remarks.trim() || undefined,
        alternatePhone: form.alternatePhone.trim() || undefined,
        alternateNumber: form.alternatePhone.trim() || undefined,
        foodPreferences: form.foodPreference.trim() || undefined,
        dob: form.dob || undefined,
        gender: form.gender || undefined,
        tenantType: form.tenantType || undefined,
        bloodGroup: form.bloodGroup.trim() || undefined,
        currentAddress: form.currentAddress.trim() || undefined,
        permanentAddress: form.permanentAddress.trim() || undefined,
        address: form.permanentAddress.trim() || undefined,
        nationality: form.nationality.trim() || undefined,
        govtIdNumber: form.govtIdNumber.trim() || undefined,
        officeOrCollegeName: form.workAddress.trim() || undefined,

        // GST Details
        gstNumber: form.gstNumber.trim() || undefined,
        gstin: form.gstNumber.trim() || undefined,
        panNumber: form.panNumber.trim() || undefined,
        companyName: form.companyName.trim() || undefined,
        companyAddress: form.companyAddress.trim() || undefined,
        businessOwnerName: form.businessOwnerName.trim() || undefined,

        // Guardian Details
        fatherName: form.fatherName.trim() || undefined,
        fatherPhone: form.fatherPhone.trim() || undefined,
        fatherContact: form.fatherPhone.trim() || undefined,
        fatherOccupation: form.fatherOccupation.trim() || undefined,
        motherName: form.motherName.trim() || undefined,
        motherPhone: form.motherPhone.trim() || undefined,
        motherContact: form.motherPhone.trim() || undefined,
        motherOccupation: form.motherOccupation.trim() || undefined,
        guardianName: form.guardianName.trim() || undefined,
        guardianPhone: form.guardianPhone.trim() || undefined,
        guardianContact: form.guardianPhone.trim() || undefined,
        guardianAddress: form.guardianAddress.trim() || undefined,
        localGuardianAddress: form.guardianAddress.trim() || undefined,

        // Bank Details
        bankAccountId: form.bankAccountId || undefined,
        bankName: form.bankName.trim() || undefined,
        bankAccountHolderName: form.accountHolderName.trim() || undefined,
        bankAccountNumber: form.accountNumber.trim() || undefined,
        bankIfscCode: form.ifscCode.trim() || undefined,
        bankUpiId: form.upiId.trim() || undefined,
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      toast({ title: "Profile updated successfully! 🎉" });
      setEditing(false);
    } catch (e: any) {
      const errMsg =
        Array.isArray(e?.response?.data?.message)
          ? e.response.data.message.join(", ")
          : Array.isArray(e?.message)
          ? e.message.join(", ")
          : e?.message || "Could not save details";
      toast({ title: "Update failed", description: errMsg, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssignBank = async (accId: string) => {
    if (!currentPropertyId || !tenant || !tenantId) return;
    const matched = accId === "custom" ? null : ownerBankAccounts.find((a) => a.id === accId);
    setForm((prev) => ({
      ...prev,
      bankAccountId: matched ? accId : "",
      bankName: matched?.bankName || prev.bankName,
      accountHolderName: matched?.accountHolderName || prev.accountHolderName,
      accountNumber: matched?.accountNumber || prev.accountNumber,
      ifscCode: matched?.ifscCode || prev.ifscCode,
      upiId: matched?.upiId || prev.upiId,
    }));
    const rt = (tenant as any)?.roomTenant || (tenant as any)?.currentStay || {};
    const roomId = tenant.roomId || rt.roomId || (tenant as any).room?.id;
    if (!roomId) {
      toast({
        title: "Room is missing on this stay",
        description: "The account is selected. Save the profile once the room is on file.",
        variant: "destructive",
      });
      return;
    }
    setIsSaving(true);
    try {
      await updatePropertyTenant(currentPropertyId, roomTenantId || tenantId, {
        name: form.name.trim() || tenant.name || "",
        phone: form.mobileNumber.trim() || tenant.phone || "",
        roomId,
        bedNumber: Number(rt.bedNumber || tenant.bedNumber || 1),
        monthlyRent: Number(form.monthlyRent || tenant.monthlyRent || rt.rentAmount || 0),
        rentDueDate: Number(form.rentDueDate || tenant.rentDueDate || rt.rentDueDate || 1),
        joiningDate: form.joiningDate || tenant.joiningDate || rt.startDate,
        bankAccountId: matched ? accId : undefined,
        bankName: matched?.bankName || undefined,
        bankAccountHolderName: matched?.accountHolderName || undefined,
        bankAccountNumber: matched?.accountNumber || undefined,
        bankIfscCode: matched?.ifscCode || undefined,
        bankUpiId: matched?.upiId || undefined,
      });
      toast({ title: "Collection account saved for this tenant" });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
    } catch (e: any) {
      toast({ title: "Could not save the account", description: e?.message, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestKyc = async () => {
    if (!roomTenantId) {
      toast({ title: "Room tenant ID missing", variant: "destructive" });
      return;
    }
    try {
      await requestKycMut.mutateAsync(roomTenantId);
      toast({
        title: "DigiLocker KYC Dispatched! 📲",
        description: `Aadhaar verification link sent to ${phone} via WhatsApp.`,
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
      queryClient.invalidateQueries({ queryKey: ["kycApplications"] });
    } catch (e: any) {
      toast({ title: "KYC Request failed", description: e?.message, variant: "destructive" });
    }
  };

  const handleCreateAgreement = async () => {
    try {
      const rules = agreementForm.houseRules.split("\n").map((r) => r.trim()).filter(Boolean);
      await createAgreementMut.mutateAsync({
        roomTenantId,
        monthlyRent: Number(agreementForm.monthlyRent),
        securityDeposit: Number(agreementForm.securityDeposit),
        noticePeriodDays: Number(agreementForm.noticePeriodDays),
        lockInPeriodMonths: Number(agreementForm.lockInPeriodMonths) || undefined,
        moveInDate: agreementForm.agreementStartDate,
        customRules: rules,
      });
      toast({
        title: "Agreement Created & Dispatched! 📝",
        description: "Digio eSign link sent to tenant via WhatsApp.",
      });
      setAgreementOpen(false);
      refetchAgreements();
    } catch (e: any) {
      toast({ title: "Agreement creation failed", description: e?.message, variant: "destructive" });
    }
  };

  const openElectricitySheet = () => {
    const latestPrev = Number((electricityDuesList?.[0] as any)?.finalReading ?? (tenant as any)?.roomTenant?.lastMeterReading ?? 0);
    const defaultRateRaw = (tenant as any)?.room?.electricityRatePerUnit ?? (tenant as any)?.property?.electricityRatePerUnit;
    const defaultRate = defaultRateRaw !== undefined && defaultRateRaw !== null ? Number(defaultRateRaw) : NaN;
    const now = new Date();
    const m = now.getMonth() + 1;
    const y = now.getFullYear();
    const start = `${y}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const end = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    setElectricityError(null);
    setElectricityForm({
      periodMode: "month",
      previousReading: Number.isFinite(latestPrev) ? latestPrev : 0,
      currentReading: Number.isFinite(latestPrev) ? latestPrev : 0,
      ratePerUnit: Number.isFinite(defaultRate) && defaultRate > 0 ? defaultRate : "",
      billingMonth: m,
      billingYear: y,
      periodStart: start,
      periodEnd: end,
      dueDate: "",
      notes: "",
    });
    setElectricityOpen(true);
  };

  const handleAddElectricity = async () => {
    setElectricityError(null);
    const prev = Number(electricityForm.previousReading);
    const curr = Number(electricityForm.currentReading);
    const rate = Number(electricityForm.ratePerUnit);
    if (!Number.isFinite(prev) || prev < 0 || !Number.isFinite(curr) || curr < prev) {
      setElectricityError("Current reading must be greater than or equal to previous reading.");
      return;
    }
    if (!electricityForm.ratePerUnit || !Number.isFinite(rate) || rate <= 0) {
      setElectricityError("Please enter a valid rate per unit (₹ > 0).");
      return;
    }
    if (electricityForm.periodEnd < electricityForm.periodStart) {
      setElectricityError("Period end date must be on or after start date.");
      return;
    }
    try {
      await addElectricityMut.mutateAsync({
        previousReading: prev,
        currentReading: curr,
        ratePerUnit: rate,
        billingMonth: electricityForm.periodMode === "month" ? Number(electricityForm.billingMonth) : undefined,
        billingYear: electricityForm.periodMode === "month" ? Number(electricityForm.billingYear) : undefined,
        periodStart: electricityForm.periodStart,
        periodEnd: electricityForm.periodEnd,
        dueDate: electricityForm.dueDate || undefined,
        notes: electricityForm.notes.trim() || undefined,
      });
      const total = Math.max(0, (curr - prev) * rate);
      const monthName = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(
        new Date(electricityForm.billingYear, electricityForm.billingMonth - 1, 15),
      );
      toast({
        title: `Electricity due of ₹${total.toLocaleString("en-IN")} added for ${monthName}`,
        description: `${Math.max(0, curr - prev)} units × ₹${rate}/unit`,
      });
      setElectricityOpen(false);
    } catch (e: any) {
      const status = e?.status ?? e?.response?.status;
      const msg =
        status && status >= 400 && status < 500
          ? (e?.message || "Invalid meter reading details.")
          : "Couldn't save the reading. Please try again.";
      setElectricityError(msg);
      toast({ title: "Failed to add reading", description: msg, variant: "destructive" });
    }
  };

  const handleSetNotice = async () => {
    if (!subAccess.canTrackNotice) {
      setGateFeature("Notice Period Tracking");
      setGateModalOpen(true);
      return;
    }
    if (!roomTenantId) {
      toast({ title: "Room tenant assignment missing", variant: "destructive" });
      return;
    }
    const vacate = noticeForm.expectedMoveOutDate || noticeForm.noticeGivenAt;
    if (!vacate) {
      toast({ title: "Please select an expected move-out date", variant: "destructive" });
      return;
    }
    try {
      await setNoticeMut.mutateAsync({
        roomTenantId,
        body: {
          noticeGivenAt: noticeForm.noticeGivenAt,
          expectedMoveOutDate: vacate,
          reason: noticeForm.reason,
        },
      });
      toast({
        title: "Notice Period Initiated 🚪",
        description: `Move-out scheduled for ${vacate}.`,
      });
      setNoticeOpen(false);
      invalidateMoney(queryClient, currentPropertyId, { tenantId });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
    } catch (e: any) {
      toast({ title: "Failed to set notice", description: e?.message, variant: "destructive" });
    }
  };

  const handleClearNotice = async () => {
    if (!subAccess.canTrackNotice) {
      setGateFeature("Notice Period Tracking");
      setGateModalOpen(true);
      return;
    }
    if (!roomTenantId) {
      toast({ title: "Room tenant assignment missing", variant: "destructive" });
      return;
    }
    try {
      await clearNoticeMut.mutateAsync(roomTenantId);
      toast({ title: "Notice Period Cancelled", description: "Tenant status reset to active residency." });
      invalidateMoney(queryClient, currentPropertyId, { tenantId });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantDetail(currentPropertyId, tenantId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tenants(currentPropertyId) });
    } catch (e: any) {
      toast({ title: "Failed to clear notice", description: e?.message, variant: "destructive" });
    }
  };

  const handleSendWhatsAppReminder = async (type: "rent" | "kyc" | "agreement") => {
    if (!currentPropertyId || !roomTenantId) {
      toast({ title: "Tenant room assignment required", variant: "destructive" });
      return;
    }
    try {
      if (type === "rent") {
        const res = await sendWhatsAppRentReminder(currentPropertyId, roomTenantId);
        toast({ title: "WhatsApp Rent Reminder Sent 💬", description: res.message || "Reminder sent on WhatsApp" });
      } else if (type === "kyc") {
        const res = await sendWhatsAppKycReminder(currentPropertyId, roomTenantId);
        toast({ title: "WhatsApp KYC Reminder Sent 🛡️", description: res.message });
      } else if (type === "agreement") {
        const res = await sendWhatsAppAgreementReminder(currentPropertyId, roomTenantId);
        toast({ title: "WhatsApp Agreement Link Sent 📄", description: res.message });
      }
    } catch (err: any) {
      const isRateLimited =
        err?.status === 429 ||
        err?.message?.toLowerCase().includes("rate limit") ||
        err?.message?.toLowerCase().includes("already reminded");

      if (isRateLimited) {
        toast({
          title: "Already Reminded",
          description: err?.message || "Already reminded — next reminder allowed in 12 hours.",
          variant: "default",
        });
      } else {
        toast({
          title: "Failed to send WhatsApp reminder",
          description: err?.message || "Could not dispatch WhatsApp message.",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <CanAccessPage permission="tenant_view">
      <div className="space-y-6 pb-20 animate-fade-in">
        {/* Top bar with back button & Dropdown Options */}
        <div className="hidden md:flex items-center justify-between gap-2 border-b pb-3">
          <Button variant="ghost" size="sm" asChild className="hidden gap-1.5 text-muted-foreground -ml-2 md:inline-flex">
            <Link to="/tenants">
              <ArrowLeft className="h-4 w-4" /> Back to Tenants
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {editing ? (
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleCancelEditing}
                  disabled={isSaving}
                  className="h-9 px-3 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveProfile}
                  disabled={isSaving}
                  className="h-9 px-4 text-xs font-semibold gap-1.5"
                >
                  {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Save Changes
                </Button>
              </div>
            ) : (
              <>
                {stayStatus !== "MOVED_OUT" && can("manual_rent_add") && (
                  <Button
                    size="sm"
                    className="gap-1.5 font-medium"
                    onClick={() => setRecordPaymentOpen(true)}
                  >
                    <IndianRupee className="h-4 w-4" /> Record payment
                  </Button>
                )}

                {phone && phone !== "—" && (
                  <Button variant="outline" size="sm" asChild className="gap-1.5 font-medium">
                    <a href={`tel:${phoneDigits(phone)}`}>
                      <Phone className="h-3.5 w-3.5" /> Call
                    </a>
                  </Button>
                )}

                {waLink(phone || "") && (
                  <Button variant="outline" size="sm" asChild className="gap-1.5 font-medium border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300">
                    <a href={waLink(phone || "")!} target="_blank" rel="noreferrer">
                      <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" /> WhatsApp
                    </a>
                  </Button>
                )}

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="secondary" size="sm" className="h-9 px-3 gap-1.5" aria-label="More actions">
                      <MoreVertical className="h-4 w-4 text-[var(--gray-600)]" /> More
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64 max-h-[75vh] overflow-y-auto">
                    {tenantActions.map((item) => {
                      const { icon, tileTone } = getTenantActionMeta(item.id);
                      const isDestructive = item.tone === "destructive";
                      return (
                        <DropdownMenuItem
                          key={item.id}
                          onClick={item.onSelect}
                          className={cn(
                            "cursor-pointer gap-2.5 py-2",
                            isDestructive && "font-semibold text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40",
                          )}
                        >
                          <IconTile icon={icon} tone={tileTone} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">{item.label}</p>
                            {item.subtitle && (
                              <p className="truncate text-[10.5px] text-muted-foreground">{item.subtitle}</p>
                            )}
                          </div>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </div>
        </div>

        {/* UNDER_NOTICE LIFECYCLE BANNER */}
        {stayStatus === "UNDER_NOTICE" && (
          <div className="p-4 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                  Tenant On Move-Out Notice
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  Notice served on <strong>{noticeStartDate ? formatDateText(noticeStartDate) : "Recently"}</strong>. Scheduled to vacate on{" "}
                  <strong className="underline">{noticeVacateDate ? formatDateText(noticeVacateDate) : "Scheduled date"}</strong>. Room bed remains occupied until move-out.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                className="h-8 border-amber-400 text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/40 text-xs font-semibold"
                onClick={handleConfirmCancelNotice}
                disabled={cancelNoticeMut.isPending}
              >
                {cancelNoticeMut.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                Cancel Notice
              </Button>
              <Button
                size="sm"
                className="h-8 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold gap-1.5 shadow-xs"
                onClick={handleOpenMoveOutModal}
              >
                <UserMinus className="h-3.5 w-3.5" /> Complete Move-Out
              </Button>
            </div>
          </div>
        )}

        {/* MOVED_OUT LIFECYCLE BANNER */}
        {stayStatus === "MOVED_OUT" && (
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 dark:bg-slate-900/40 flex items-center gap-3 shadow-xs">
            <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Tenant Stay Completed (Moved Out)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Tenant moved out on <strong>{tenantMoveOutDate(tenant) ? formatDateText(tenantMoveOutDate(tenant)) : "Recorded Date"}</strong>. Bed allocation has been released and recurring rent stopped.
              </p>
            </div>
          </div>
        )}

        <ProfileHeroCard
          name={name}
          initials={initials}
          phone={phone && phone !== "—" ? phone : null}
          photo={photo}
          photoError={photoError}
          onPhotoError={() => setPhotoError(true)}
          isUploadingPhoto={isUploadingPhoto}
          onTriggerPhotoUpload={() => photoInputRef.current?.click()}
          photoInputRef={photoInputRef}
          onPhotoFileChange={handleOwnerPhotoUpload}
          roomNo={effectiveRoomNo}
          bedNo={effectiveBedNo}
          propertyName={currentPropertyName}
          stayStatus={stayStatus}
          stayType={(tenant as any).stayType || (tenant as any).currentStay?.stayType || null}
          owesNow={outstandingTotal}
          paidThisMonth={Number(duesSummary?.currentMonthRentPaid ?? 0)}
          billedThisMonth={
            Number(duesSummary?.currentMonthRentDue ?? 0) +
            Number(duesSummary?.currentMonthRentPaid ?? 0)
          }
          monthlyRent={effectiveRent}
          depositHeld={effectiveDeposit}
          nextDueLabel={duesLabel}
          onOpenJourney={() => navigate(`/tenants/${tenantId}/journey`)}
          canEdit={can("tenant_update")}
          onEdit={() => {
            setActiveTab("profile");
            setEditing(true);
          }}
        />

        {editing ? (
          <div className="flex gap-2 md:hidden">
            <Button variant="secondary" className="flex-1 h-11 rounded-full" onClick={handleCancelEditing} disabled={isSaving}>
              Cancel
            </Button>
            <Button className="flex-[2] h-11 rounded-full bg-[#008080] hover:bg-[#006666] text-white" onClick={handleSaveProfile} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
            </Button>
          </div>
        ) : (
          <>
          <ProfileQuickActions
            phone={phone && phone !== "—" ? phone : null}
            stayStatus={stayStatus}
            canRecordPayment={can("manual_rent_add")}
            onRecordPayment={() => {
              setPaymentForm((p) => ({
                ...p,
                amountPaid: Number(effectiveRent || 0),
              }));
              setRecordPaymentOpen(true);
            }}
            onOpenMore={() => setMoreSheetOpen(true)}
            onWhatsAppQuickMessage={
              can("manual_rent_add") ? () => setWaMessageSheetOpen(true) : undefined
            }
          />
          <button
            type="button"
            onClick={() => navigate(`/tenants/${tenantId}/journey`)}
            className="w-full rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] px-4 py-3 flex items-center justify-between text-left active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-8 w-8 rounded-xl bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] flex items-center justify-center shrink-0">
                <Route className="h-4 w-4" />
              </span>
              <span className="text-[13.5px] font-semibold text-[var(--ms-ink)] truncate">
                Journey · Stay & payment timeline
              </span>
            </div>
            <ChevronRight className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
          </button>
          </>
        )}

        <OnboardingMissingBanner
          tenant={tenant}
          tenantName={name}
          phone={phone && phone !== "—" ? phone : null}
          propertyName={currentPropertyName}
          stayStatus={stayStatus}
          isKycDone={isKycDone}
          hasSignedAgreement={Boolean(matchingAgreement?.status === "signed")}
          hasAgreement={Boolean(matchingAgreement)}
          onRemindKyc={() => handleSendWhatsAppReminder("kyc")}
          onRemindAgreement={() => handleSendWhatsAppReminder("agreement")}
        />

        {/* Tabbed Sections: Profile · Rentbook · Documents · Activity */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
          <div className="sticky top-0 z-20 -mx-1 px-1 py-2 bg-[var(--ms-page)]/95 backdrop-blur-sm">
            <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-1.5 shadow-xs">
              {[
                { value: "profile", label: "Profile", icon: User },
                { value: "rentbook", label: "Rentbook", icon: IndianRupee },
                { value: "documents", label: "Documents", icon: ShieldCheck },
                { value: "activity", label: "Activity", icon: History },
              ].map((sec) => {
                const TabIcon = sec.icon;
                return (
                  <TabsTrigger
                    key={sec.value}
                    value={sec.value}
                    className="flex-1 min-w-[84px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ms-ink-2)] transition-all data-[state=active]:bg-[var(--brand-600)] data-[state=active]:text-white data-[state=active]:font-semibold data-[state=active]:shadow-xs"
                  >
                    <TabIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{sec.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          {/* TAB 1: PROFILE */}
          <TabsContent value="profile" className="mt-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CurrentBillCard
                duesSummary={duesSummary}
                itemizedDues={itemizedDues}
                nextDueLabel={duesLabel}
                onViewAllDues={() => setActiveTab("rentbook")}
                onOpenJourney={() => navigate(`/tenants/${tenantId}/journey`)}
              />
              <RentalDetailsCard
                tenant={tenant}
                propertyName={currentPropertyName}
                roomNo={effectiveRoomNo}
                bedNo={effectiveBedNo}
                stayDuration={typeof stayDuration === "string" ? stayDuration : stayDuration?.text || "—"}
                monthlyRent={effectiveRent}
                securityDeposit={effectiveDeposit}
              />
            </div>

            <div className="md:hidden">
              <MobileMoreActionList actions={tenantActions} />
            </div>
            <div className="grid gap-6 grid-cols-1 lg:grid-cols-12 items-start">
              
              {/* Left Column — rent cycle + recent payments */}
              <div className="lg:col-span-4 space-y-4">

                {/* Next Rent Cycle & Dues Card */}
                <Card className="border-border/60 shadow-sm overflow-hidden">
                  <CardHeader className="pb-3 border-b bg-muted/15 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2">
                      <IndianRupee className="h-4 w-4 text-primary" />
                      <CardTitle className="text-xs font-bold uppercase tracking-wider">Next Rent Cycle</CardTitle>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-xs text-teal-600 hover:text-teal-700 hover:bg-teal-50"
                      onClick={() => {
                        setPaymentForm((p) => ({
                          ...p,
                          amountPaid: Number(effectiveRent || 0),
                        }));
                        setRecordPaymentOpen(true);
                      }}
                    >
                      + Record
                    </Button>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Fixed rent</span>
                      <span className="font-bold text-foreground tabular-nums">{formatMoneyOrDash(effectiveRent)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Deposit held</span>
                      <span className="font-bold text-foreground tabular-nums">{formatMoneyOrDash(effectiveDeposit)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Next due date</span>
                      <span className="font-semibold text-foreground">{duesLabel}</span>
                    </div>
                    {phone && (
                      <Button className="w-full h-9 text-xs bg-teal-600 hover:bg-teal-700 text-white gap-1.5 rounded-lg mt-2" asChild>
                        <a
                          href={`https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(
                            `Hi ${name}, this is a friendly reminder that your rent of ${formatMoneyOrDash(effectiveRent)} for room ${roomNo} is due on ${duesLabel}. Please clear it. Thank you!`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" /> Send rent due reminder
                        </a>
                      </Button>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-border/60 shadow-sm overflow-hidden">
                  <CardHeader className="pb-3 border-b bg-white flex flex-row items-center justify-between">
                    <CardTitle className="text-sm font-semibold">Dues</CardTitle>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setAddDuesDrawerOpen(true)}>
                      Add
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    {itemizedDues.length === 0 ? (
                      <p className="px-4 py-6 text-sm text-muted-foreground">No dues added for this stay.</p>
                    ) : (
                      <ul className="divide-y">
                        {itemizedDues.map((due: any, dueIdx: number) => {
                          const title = due.title || due.dueType || due.type || "Due";
                          const amount = Number(due.amount ?? due.balance ?? due.pendingAmount ?? 0);
                          const status = String(due.status || due.paymentStatus || "pending");
                          return (
                            <li key={due.id || dueIdx} className="flex items-center justify-between gap-3 px-4 py-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-900">{formatHumanEnum(String(title))}</p>
                                <p className="text-xs text-slate-500">{formatHumanEnum(status)}</p>
                              </div>
                              <p className="shrink-0 text-sm font-semibold tabular-nums">{amount > 0 ? formatINR(amount) : "—"}</p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-border/60 shadow-sm">
                  <CardHeader className="pb-3 border-b bg-muted/15 flex flex-row items-center justify-between">
                    <CardTitle className="text-sm font-bold">Recent Payments</CardTitle>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-teal-600 hover:text-teal-700 hover:bg-teal-50"
                      onClick={() => {
                        setPaymentForm((p) => ({
                          ...p,
                          amountPaid: Number(effectiveRent || 0),
                        }));
                        setRecordPaymentOpen(true);
                      }}
                    >
                      + Record
                    </Button>
                  </CardHeader>
                  <CardContent className="p-4">
                    {(() => {
                      const recentPaymentsList: any[] = Array.isArray((tenant as any)?.recentPayments)
                        ? (tenant as any).recentPayments
                        : Array.isArray((tenant as any)?.payments)
                        ? (tenant as any).payments
                        : [];
                      return recentPaymentsList.length > 0 ? (
                        <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                          {recentPaymentsList.map((pay: any, pIdx: number) => {
                            const payAmount = Number(pay.amount || pay.amountPaid || pay.amount_paid || 0);
                            const payDate = pay.paidAt || pay.paid_at || pay.createdAt || pay.created_at;
                            const method = pay.paymentMethod || pay.payment_method || "Payment";
                            let noteText = "";
                            if (typeof pay.notes === "object" && pay.notes !== null) {
                              noteText = pay.notes.notes || "";
                            } else if (typeof pay.notes === "string" && pay.notes.startsWith("{")) {
                              try {
                                const parsed = JSON.parse(pay.notes);
                                noteText = parsed.notes || "";
                              } catch(e) {}
                            } else if (typeof pay.notes === "string") {
                              noteText = pay.notes;
                            }
                            return (
                              <div key={pay.id || pIdx} className="flex items-center gap-3 p-2.5 rounded-lg border bg-emerald-50/20 dark:bg-emerald-950/10">
                                <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                  <CheckCircle2 className="h-4 w-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-foreground truncate">
                                    {noteText || (pay.dueType ? formatHumanEnum(String(pay.dueType)) : `Rent via ${formatHumanEnum(String(method))}`)}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {payDate ? formatDateText(payDate) : "Recently"}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                    +₹{payAmount.toLocaleString("en-IN")}
                                  </p>
                                  <Badge variant="outline" className="text-[9px] py-0 border-emerald-300 text-emerald-700 uppercase">
                                    {pay.status || "Paid"}
                                  </Badge>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-6">
                          <IndianRupee className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                          <p className="text-xs text-muted-foreground mb-3">No payment records yet</p>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-teal-600 border-teal-600 hover:bg-teal-50 gap-1.5"
                            onClick={() => {
                              setPaymentForm((p) => ({
                                ...p,
                                amountPaid: Number(effectiveRent || 0),
                              }));
                              setRecordPaymentOpen(true);
                            }}
                          >
                            + Record Payment
                          </Button>
                        </div>
                      );
                    })()}
                  </CardContent>
                </Card>
              </div>

              {/* Right Column (All Editable Sections & Payments) - Span 8 */}
              <div className="lg:col-span-8 space-y-4">
                
                {/* STICKY INLINE EDIT MODE BANNER */}
                {editing && (
                  <div className="sticky top-2 z-30 flex items-center justify-between p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/30 backdrop-blur-md shadow-md animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
                        <Pencil className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-teal-950 dark:text-teal-100">
                          Inline Edit Mode Active
                        </h4>
                        <p className="text-[11px] text-teal-700 dark:text-teal-300">
                          Edit every field directly on this page below, then click Save.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-3 text-xs font-medium"
                        onClick={handleCancelEditing}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 px-3.5 text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-xs"
                        onClick={handleSaveProfile}
                        disabled={isSaving}
                      >
                        {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        Save Changes
                      </Button>
                    </div>
                  </div>
                )}

                {/* SECTION 1: RENTING DETAILS (MATCHING RENTOK SCREENSHOT) */}
                <details className="group border rounded-xl bg-card overflow-hidden shadow-xs" open>
                  <summary className="flex justify-between items-center p-4 font-bold text-sm cursor-pointer hover:bg-muted/30 select-none border-b bg-muted/15">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4.5 w-4.5 text-primary" />
                      <span>Renting Details</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!editing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-[#008080] hover:text-[#006B6B] hover:bg-[#008080]/10 gap-1"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditing(true);
                          }}
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                      )}
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 text-muted-foreground" />
                    </div>
                  </summary>

                  <div className="p-4 grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-2.5 bg-card">
                    {/* PG Hierarchy Fields */}
                    {editing ? (
                      <EditField label="PG Name">
                        <Input value={currentPropertyName} disabled className="bg-muted text-xs font-medium" />
                      </EditField>
                    ) : (
                      <DetailRow label="PG Name" value={currentPropertyName} />
                    )}

                    {editing ? (
                      <EditField label="Block">
                        <Input value={effectiveBlock} disabled className="bg-muted text-xs font-medium" />
                      </EditField>
                    ) : (
                      <DetailRow label="Block" value={effectiveBlock} />
                    )}

                    {editing ? (
                      <EditField label="Floor">
                        <Input value={effectiveFloor} disabled className="bg-muted text-xs font-medium" />
                      </EditField>
                    ) : (
                      <DetailRow label="Floor" value={effectiveFloor} />
                    )}

                    {editing ? (
                      <EditField label="Room Number">
                        <Input value={effectiveRoomNo} disabled className="bg-muted text-xs font-medium" />
                      </EditField>
                    ) : (
                      <DetailRow label="Room Number" value={effectiveRoomNo} />
                    )}

                    {editing ? (
                      <EditField label="Bed Number">
                        <Input value={effectiveBedNo} disabled className="bg-muted text-xs font-medium" />
                      </EditField>
                    ) : (
                      <DetailRow label="Bed Number" value={effectiveBedNo} />
                    )}

                    {/* Renting Parameters */}
                    {editing ? (
                      <EditField label="Full Name">
                        <Input
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Tenant's full name"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Full Name" value={form.name || name} />
                    )}

                    {editing ? (
                      <EditField label="Fixed Monthly Rent (₹)">
                        <Input
                          type="number"
                          value={form.monthlyRent}
                          onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="e.g. 12000"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Fixed Rent"
                        value={effectiveRent ? `${formatINR(effectiveRent)} / month` : "—"}
                      />
                    )}

                    {editing ? (
                      <EditField label="Add Rent On (Cycle Day: 1-31)">
                        <Input
                          type="number"
                          min="1"
                          max="31"
                          value={form.rentDueDate}
                          onChange={(e) => setForm({ ...form, rentDueDate: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="1"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Add Rent On"
                        value={`${formatOrdinalDay(form.rentDueDate || "1")} of every cycle`}
                      />
                    )}

                    {editing ? (
                      <EditField label="Rental Frequency">
                        <select
                          aria-label="Rental Frequency"
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={form.rentalFrequency}
                          onChange={(e) => setForm({ ...form, rentalFrequency: e.target.value })}
                        >
                          <option value="Monthly">Monthly</option>
                          <option value="Quarterly">Quarterly</option>
                          <option value="Half-Yearly">Half-Yearly</option>
                          <option value="Yearly">Yearly</option>
                        </select>
                      </EditField>
                    ) : (
                      <DetailRow label="Rental Frequency" value={formatHumanEnum(form.rentalFrequency || "monthly")} />
                    )}

                    {editing ? (
                      <EditField label="Stay Type">
                        <select
                          aria-label="Stay Type"
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={form.stayType}
                          onChange={(e) => setForm({ ...form, stayType: e.target.value })}
                        >
                          <option value="Long Stay">Long Stay</option>
                          <option value="Short Stay">Short Stay</option>
                          <option value="Daily">Daily</option>
                        </select>
                      </EditField>
                    ) : (
                      <DetailRow label="Stay Type" value={formatHumanEnum(form.stayType || "long_stay")} />
                    )}

                    {editing ? (
                      <EditField label="Lock-in Period (Months)">
                        <Input
                          type="number"
                          value={form.lockinPeriodMonths}
                          onChange={(e) => setForm({ ...form, lockinPeriodMonths: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="0"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Lock-in period (months)" value={form.lockinPeriodMonths || "0"} />
                    )}

                    {editing ? (
                      <EditField label="Security Deposit (₹)">
                        <Input
                          type="number"
                          value={form.securityDeposit}
                          onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="e.g. 15000"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Security Deposit"
                        value={effectiveDeposit ? formatINR(effectiveDeposit) : "—"}
                      />
                    )}

                    <DetailRow
                      label="Joining Fee"
                      value={joiningFeeValue ? formatINR(joiningFeeValue) : "—"}
                    />

                    {editing ? (
                      <EditField label="Renting Type">
                        <Input
                          value={form.rentingType}
                          onChange={(e) => setForm({ ...form, rentingType: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Bed / Private Room"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Renting Type" value={form.rentingType ? formatHumanEnum(form.rentingType) : "—"} />
                    )}

                    {editing ? (
                      <EditField label="Date Of Joining / Move-in">
                        <Input
                          type="date"
                          placeholder="dd/mm/yyyy"
                          value={form.joiningDate}
                          onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                          className="h-9 text-xs"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Date Of Joining"
                        value={formatDateText(form.joiningDate || tenant.joiningDate || tenant.moveInDate)}
                      />
                    )}

                    {editing ? (
                      <EditField label="Expected Move Out Date">
                        <Input
                          type="date"
                          placeholder="dd/mm/yyyy"
                          value={form.expectedMoveOutDate}
                          onChange={(e) => setForm({ ...form, expectedMoveOutDate: e.target.value })}
                          className="h-9 text-xs"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Move Out Date"
                        value={formatDateText(form.expectedMoveOutDate || tenant.expectedMoveOutDate)}
                      />
                    )}

                    {/* Staying Since duration */}
                    <DetailRow label={stayDuration.label} value={<span className="text-teal-700 dark:text-teal-400 font-bold">{stayDuration.text}</span>} />

                    {editing ? (
                      <EditField label="Notice Period (Days)">
                        <Input
                          type="number"
                          value={form.noticePeriodDays}
                          onChange={(e) => setForm({ ...form, noticePeriodDays: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="30"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Notice Period (Days)" value={`${form.noticePeriodDays || "30"} Days`} />
                    )}

                    {editing ? (
                      <EditField label="Agreement Period (Months)">
                        <Input
                          type="number"
                          value={form.agreementPeriodMonths}
                          onChange={(e) => setForm({ ...form, agreementPeriodMonths: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="11"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Agreement Period (Months)" value={form.agreementPeriodMonths || "0"} />
                    )}

                    {editing ? (
                      <EditField label="Invoicing Starts Date">
                        <Input
                          type="date"
                          placeholder="dd/mm/yyyy"
                          value={form.billingStartDate}
                          onChange={(e) => setForm({ ...form, billingStartDate: e.target.value })}
                          className="h-9 text-xs"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Invoicing Starts Date"
                        value={form.billingStartDate ? formatDateText(form.billingStartDate) : "Same as Move-in"}
                      />
                    )}

                    {editing ? (
                      <EditField label="Grace Period (Days)">
                        <Input
                          type="number"
                          min="0"
                          value={form.gracePeriodDays}
                          onChange={(e) => setForm({ ...form, gracePeriodDays: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="0"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Grace Period"
                        value={`${form.gracePeriodDays || "0"} Days`}
                      />
                    )}

                    {editing ? (
                      <EditField label="Rent Invoicing Control">
                        <div className="flex items-center gap-2 pt-1.5">
                          <Switch
                            id="rentDisabledToggle"
                            checked={!form.rentDisabled}
                            onCheckedChange={(checked) => setForm({ ...form, rentDisabled: !checked })}
                          />
                          <Label htmlFor="rentDisabledToggle" className="text-xs font-semibold cursor-pointer">
                            {!form.rentDisabled ? "Invoicing Active" : "Invoicing Suppressed / Paused"}
                          </Label>
                        </div>
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Invoicing Status"
                        value={
                          form.rentDisabled ? (
                            <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 text-xs">
                              Suppressed / Paused
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                              Active Auto-Invoicing
                            </Badge>
                          )
                        }
                      />
                    )}

                    {editing ? (
                      <EditField label="Referred By">
                        <Input
                          value={form.referredBy}
                          onChange={(e) => setForm({ ...form, referredBy: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Friend, Agent, or Portal"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Referred By" value={form.referredBy || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Booked By">
                        <Input
                          value={form.bookedBy}
                          onChange={(e) => setForm({ ...form, bookedBy: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Manager name"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Booked By" value={form.bookedBy || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Checkin Time">
                        <Input
                          value={form.checkinTime}
                          onChange={(e) => setForm({ ...form, checkinTime: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="e.g. 11:00 AM"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Checkin Time" value={form.checkinTime || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Checkout Time">
                        <Input
                          value={form.checkoutTime}
                          onChange={(e) => setForm({ ...form, checkoutTime: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="e.g. 12:00 PM"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Checkout Time" value={form.checkoutTime || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Last Meter Reading">
                        <Input
                          value={form.lastMeterReading}
                          onChange={(e) => setForm({ ...form, lastMeterReading: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="e.g. 1420"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Last Meter Reading" value={form.lastMeterReading || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Last Reading Date">
                        <Input
                          type="date"
                          placeholder="dd/mm/yyyy"
                          value={form.lastReadingDate}
                          onChange={(e) => setForm({ ...form, lastReadingDate: e.target.value })}
                          className="h-9 text-xs"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Last Reading Date" value={formatDateText(form.lastReadingDate)} />
                    )}

                    {/* Toggles */}
                    {editing ? (
                      <div className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20">
                        <div>
                          <Label className="text-xs font-semibold cursor-pointer">Collect Online Payments</Label>
                          <p className="text-[10px] text-muted-foreground">Allow UPI/Netbanking payments</p>
                        </div>
                        <Switch
                          checked={form.collectOnlinePayments}
                          onCheckedChange={(checked) => setForm({ ...form, collectOnlinePayments: checked })}
                        />
                      </div>
                    ) : (
                      <DetailRow
                        label="Collect Online Payments"
                        value={form.collectOnlinePayments ? "Yes ✓" : "No ✗"}
                      />
                    )}

                    {editing ? (
                      <div className="space-y-2 p-2.5 rounded-lg border bg-muted/20">
                        <div className="flex items-center justify-between">
                          <div>
                            <Label className="text-xs font-semibold cursor-pointer">GST Applicable</Label>
                            <p className="text-[10px] text-muted-foreground">Tax charges applied on rent</p>
                          </div>
                          <Switch
                            checked={form.gstApplicable}
                            onCheckedChange={(checked) => setForm({ ...form, gstApplicable: checked })}
                          />
                        </div>
                        {form.gstApplicable && (
                          <div className="space-y-1 pt-1">
                            <Label className="text-[10px]">GST Percentage (%)</Label>
                            <Input
                              type="number"
                              value={form.gstPercentage}
                              onChange={(e) => setForm({ ...form, gstPercentage: e.target.value })}
                              className="h-8 text-xs"
                              placeholder="18"
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <DetailRow
                        label="GST Applicable"
                        value={form.gstApplicable ? `Yes (${form.gstPercentage}%) ✓` : "No ✗"}
                      />
                    )}

                    <DetailRow
                      label="Tenant Added On"
                      value={formatDateText(tenant.createdAt)}
                    />
                  </div>
                </details>

                {/* SECTION 2: TENANT PERSONAL DETAILS */}
                <details className="group border rounded-xl bg-card overflow-hidden shadow-xs" open>
                  <summary className="flex justify-between items-center p-4 font-bold text-sm cursor-pointer hover:bg-muted/30 select-none border-b bg-muted/15">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-4.5 w-4.5 text-primary" />
                      <span>Tenant Personal Details</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!editing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-[#008080] hover:text-[#006B6B] hover:bg-[#008080]/10 gap-1"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditing(true);
                          }}
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                      )}
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 text-muted-foreground" />
                    </div>
                  </summary>

                  <div className="p-4 grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-2.5 bg-card">
                    {editing ? (
                      <EditField label="Remarks">
                        <Input
                          value={form.remarks}
                          onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Special remarks or notes"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Remarks" value={form.remarks || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Permanent Address">
                        <Input
                          value={form.permanentAddress}
                          onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="House, Street, City, State, PIN"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Permanent Address"
                        value={
                          safeAddressString(
                            form.permanentAddress ||
                            (tenant as any).personalDetails?.permanentAddress ||
                            (tenant as any).tenant?.personalDetails?.permanentAddress ||
                            (tenant as any).permanentAddress ||
                            (tenant as any).tenant?.permanentAddress ||
                            (tenant as any).address ||
                            (tenant as any).tenant?.address ||
                            (tenant as any).personalDetails?.address
                          ) || "—"
                        }
                      />
                    )}

                    {editing ? (
                      <EditField label="Contact Number (Mobile) *">
                        <Input
                          value={form.mobileNumber}
                          onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                          className={`h-9 text-xs ${duplicateEditPhoneTenant ? "border-destructive text-destructive font-medium focus-visible:ring-destructive" : ""}`}
                          placeholder="10-digit mobile"
                        />
                        {duplicateEditPhoneTenant && (
                          <p className="text-[11px] text-destructive mt-1 font-medium leading-tight">
                            Duplicate number: Already assigned to {duplicateEditPhoneTenant.name || "another tenant"} in Room {duplicateEditPhoneTenant.roomNumber || duplicateEditPhoneTenant.room?.roomNumber || "assigned"}{duplicateEditPhoneTenant.bedNumber || duplicateEditPhoneTenant.bed?.bedNumber || duplicateEditPhoneTenant.roomTenant?.bedNumberOnAssignment ? ` (Bed ${duplicateEditPhoneTenant.bedNumber || duplicateEditPhoneTenant.bed?.bedNumber || duplicateEditPhoneTenant.roomTenant?.bedNumberOnAssignment})` : ""}.
                          </p>
                        )}
                      </EditField>
                    ) : (
                      <DetailRow label="Contact Number" value={phone} />
                    )}

                    {editing ? (
                      <EditField label="Current Address">
                        <Input
                          value={form.currentAddress}
                          onChange={(e) => setForm({ ...form, currentAddress: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Local city address"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Current Address" value={form.currentAddress || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Alternate Number">
                        <Input
                          value={form.alternatePhone}
                          onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Alternate phone"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Alternate Number" value={form.alternatePhone || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Nationality">
                        <Input
                          value={form.nationality}
                          onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Indian"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Nationality" value={form.nationality || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Email Address">
                        <Input
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="tenant@example.com"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Email" value={form.email || tenant.email || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Work / College Address">
                        <Input
                          value={form.workAddress}
                          onChange={(e) => setForm({ ...form, workAddress: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Company or College name & address"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Work / College Address" value={form.workAddress || tenant.workAddress || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Date Of Birth">
                        <Input
                          type="date"
                          placeholder="dd/mm/yyyy"
                          value={form.dob}
                          onChange={(e) => setForm({ ...form, dob: e.target.value })}
                          className="h-9 text-xs"
                        />
                      </EditField>
                    ) : (
                      <DetailRow
                        label="Date Of Birth"
                        value={formatDateText(
                          form.dob ||
                          (tenant as any).personalDetails?.dob ||
                          (tenant as any).tenant?.personalDetails?.dob ||
                          (tenant as any).dob ||
                          (tenant as any).tenant?.dob ||
                          (tenant as any).dateOfBirth ||
                          (tenant as any).tenant?.dateOfBirth ||
                          (tenant as any).kycInfo?.dob ||
                          (tenant as any).kyc?.dob
                        )}
                      />
                    )}

                    {editing ? (
                      <EditField label="Govt. ID / Aadhaar Number">
                        <Input
                          value={form.govtIdNumber}
                          onChange={(e) => setForm({ ...form, govtIdNumber: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="12-digit Aadhaar / Passport"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Govt. ID / Aadhaar" value={form.govtIdNumber || (tenant as any).aadhaarNumber || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Gender">
                        <select
                          aria-label="Gender"
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={form.gender}
                          onChange={(e) => setForm({ ...form, gender: e.target.value })}
                        >
                          <option value="">Select Gender</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </EditField>
                    ) : (
                      <DetailRow label="Gender" value={form.gender || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Food Preferences">
                        <Input
                          value={form.foodPreference}
                          onChange={(e) => setForm({ ...form, foodPreference: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Veg, Non-Veg, Jain"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Food Preferences" value={form.foodPreference || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Tenant Type">
                        <select
                          aria-label="Tenant Type"
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={form.tenantType}
                          onChange={(e) => setForm({ ...form, tenantType: e.target.value })}
                        >
                          <option value="Student">Student</option>
                          <option value="Working Professional">Working Professional</option>
                          <option value="Other">Other</option>
                        </select>
                      </EditField>
                    ) : (
                      <DetailRow label="Tenant Type" value={form.tenantType || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Emergency Contact">
                        <Input
                          value={form.emergencyContact}
                          onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="Name & phone"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Emergency Contact" value={safeContactString(form.emergencyContact || tenant.emergencyContact) || "—"} />
                    )}

                    {editing ? (
                      <EditField label="Blood Group">
                        <Input
                          value={form.bloodGroup}
                          onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                          className="h-9 text-xs"
                          placeholder="e.g. B+, O+, AB+"
                        />
                      </EditField>
                    ) : (
                      <DetailRow label="Blood Group" value={form.bloodGroup || "—"} />
                    )}
                  </div>
                </details>

                {/* SECTION 3: GUARDIAN & PARENT DETAILS */}
                <details className="group border rounded-xl bg-card overflow-hidden shadow-xs" open>
                  <summary className="flex justify-between items-center p-4 font-semibold text-sm cursor-pointer hover:bg-muted/30 select-none border-b bg-muted/15">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-primary" />
                      <span>Guardian & Parent Details</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!editing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-[#008080] hover:text-[#006B6B] hover:bg-[#008080]/10 gap-1"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditing(true);
                          }}
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                      )}
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 text-muted-foreground" />
                    </div>
                  </summary>

                  <div className="p-4 bg-card">
                    <div className="grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-2.5 text-sm">
                      {editing ? (
                        <EditField label="Father Name">
                          <Input
                            value={form.fatherName}
                            onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Father's full name"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Father Name" value={form.fatherName || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Mother Contact">
                          <Input
                            value={form.motherPhone}
                            onChange={(e) => setForm({ ...form, motherPhone: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Mother's phone"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Mother Contact" value={form.motherPhone || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Father Contact">
                          <Input
                            value={form.fatherPhone}
                            onChange={(e) => setForm({ ...form, fatherPhone: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Father's phone"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Father Contact" value={form.fatherPhone || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Local Guardian Name">
                          <Input
                            value={form.guardianName}
                            onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Guardian's name"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Local Guardian Name" value={form.guardianName || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Father Occupation">
                          <Input
                            value={form.fatherOccupation}
                            onChange={(e) => setForm({ ...form, fatherOccupation: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="e.g. Businessman"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Father Occupation" value={form.fatherOccupation || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Local Guardian Phone">
                          <Input
                            value={form.guardianPhone}
                            onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Guardian's phone"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Local Guardian Phone" value={form.guardianPhone || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Mother Name">
                          <Input
                            value={form.motherName}
                            onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Mother's full name"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Mother Name" value={form.motherName || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Mother Occupation">
                          <Input
                            value={form.motherOccupation}
                            onChange={(e) => setForm({ ...form, motherOccupation: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="e.g. Homemaker, Teacher"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Mother Occupation" value={form.motherOccupation || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Local Guardian Address" className="sm:col-span-2">
                          <Input
                            value={form.guardianAddress}
                            onChange={(e) => setForm({ ...form, guardianAddress: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Guardian's local residence address"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Local Guardian Address" value={form.guardianAddress || "—"} />
                      )}
                    </div>
                  </div>
                </details>

                {/* SECTION 4: GST DETAILS */}
                <details className="group border rounded-xl bg-card overflow-hidden shadow-xs" open>
                  <summary className="flex justify-between items-center p-4 font-semibold text-sm cursor-pointer hover:bg-muted/30 select-none border-b bg-muted/15">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span>GST Details</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!editing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-[#008080] hover:text-[#006B6B] hover:bg-[#008080]/10 gap-1"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditing(true);
                          }}
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                      )}
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 text-muted-foreground" />
                    </div>
                  </summary>

                  <div className="p-4 bg-card">
                    <div className="grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-2.5 text-sm">
                      {editing ? (
                        <EditField label="GST Number (GSTIN)">
                          <Input
                            value={form.gstNumber}
                            onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="e.g. 07AAAAA0000A1Z5"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="GST Number" value={form.gstNumber || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Business Owner Name">
                          <Input
                            value={form.businessOwnerName}
                            onChange={(e) => setForm({ ...form, businessOwnerName: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Owner name"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Business Owner Name" value={form.businessOwnerName || "—"} />
                      )}

                      {editing ? (
                        <EditField label="PAN Number">
                          <Input
                            value={form.panNumber}
                            onChange={(e) => setForm({ ...form, panNumber: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="e.g. ABCDE1234F"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="PAN Number" value={form.panNumber || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Company Address">
                          <Input
                            value={form.companyAddress}
                            onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Official billing address"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Company Address" value={form.companyAddress || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Company Name" className="sm:col-span-2">
                          <Input
                            value={form.companyName}
                            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Registered business name"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Company Name" value={form.companyName || "—"} />
                      )}
                    </div>
                  </div>
                </details>

                {/* SECTION 5: BANK & UPI SETTLEMENT (WHERE TENANT PAYS RENT) */}
                <details open className="group border rounded-xl bg-card overflow-hidden shadow-xs">
                  <summary className="flex flex-wrap justify-between items-start sm:items-center gap-2 p-4 font-semibold text-sm cursor-pointer hover:bg-muted/30 select-none border-b bg-muted/15">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <CreditCard className="h-4 w-4 shrink-0 text-[var(--brand-600)]" />
                      <span className="leading-snug">Bank & UPI Settlement (Where Tenant Pays Rent)</span>
                      <span className="shrink-0 whitespace-nowrap text-[10px] bg-[var(--brand-50)] text-[var(--brand-700)] border border-[var(--brand-100)] px-2 py-0.5 rounded-full font-bold">
                        Rent Destination
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      {!editing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2.5 text-xs text-[#008080] hover:text-[#006B6B] hover:bg-[#008080]/10 gap-1.5 font-semibold"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditing(true);
                          }}
                        >
                          <Pencil className="h-3 w-3" /> Change Account
                        </Button>
                      )}
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 text-muted-foreground" />
                    </div>
                  </summary>

                  <div className="p-4 bg-card space-y-4">
                    {/* View Mode: Active Settlement Summary Banner */}
                    {!editing && (
                      <div className="rounded-xl border border-[var(--gray-200)] bg-[var(--gray-50)]/70 p-3.5 space-y-2">
                        {(() => {
                          const assigned = ownerBankAccounts.find((a) => a.id === form.bankAccountId);
                          if (assigned) {
                            return (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                      <Check className="h-3 w-3 text-emerald-600" /> Assigned Settlement Account
                                    </span>
                                    {assigned.isPrimary && (
                                      <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded">
                                        PG Primary
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm font-bold text-gray-900">
                                    {assigned.bankName || "Bank Account"} (••••{assigned.accountNumber?.slice(-4)})
                                  </p>
                                  {assigned.accountHolderName && (
                                    <p className="text-xs text-gray-500">Beneficiary: {assigned.accountHolderName}</p>
                                  )}
                                </div>
                                {assigned.upiId && (
                                  <div className="flex items-center gap-1.5 bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-2xs self-start sm:self-auto">
                                    <QrCode className="h-4 w-4 text-[var(--brand-600)] shrink-0" />
                                    <div>
                                      <span className="text-[10px] uppercase font-bold text-gray-400 block">UPI ID for Rent</span>
                                      <span className="text-xs font-mono font-bold text-gray-800 select-all">{assigned.upiId}</span>
                                    </div>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0 ml-1 text-gray-500 hover:text-gray-900"
                                      onClick={() => {
                                        navigator.clipboard.writeText(assigned.upiId!);
                                      }}
                                    >
                                      <Copy className="h-3 w-3" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          }
                          if (form.upiId || form.bankName) {
                            return (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
                                    <Check className="h-3 w-3 text-teal-600" /> Custom Account Override
                                  </span>
                                  <p className="text-sm font-bold text-gray-900 mt-1">
                                    {form.bankName || "Bank Account"} {form.accountNumber ? `(••••${form.accountNumber.slice(-4)})` : ""}
                                  </p>
                                </div>
                                {form.upiId && (
                                  <div className="flex items-center gap-1.5 bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-2xs">
                                    <QrCode className="h-4 w-4 text-[var(--brand-600)] shrink-0" />
                                    <div>
                                      <span className="text-[10px] uppercase font-bold text-gray-400 block">UPI ID for Rent</span>
                                      <span className="text-xs font-mono font-bold text-gray-800 select-all">{form.upiId}</span>
                                    </div>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0 ml-1 text-gray-500 hover:text-gray-900"
                                      onClick={() => {
                                        navigator.clipboard.writeText(form.upiId);
                                      }}
                                    >
                                      <Copy className="h-3 w-3" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          }
                          return (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-600">
                              <div className="flex items-start gap-2.5">
                                <Building2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-bold text-gray-900 block">Using this PG&apos;s default account</span>
                                  <p className="text-gray-500 mt-0.5">
                                    No custom account assigned. Rent and UPI payments use this PG&apos;s own bank account and UPI.
                                  </p>
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs text-[var(--brand-700)] border-[var(--brand-200)] hover:bg-[var(--brand-50)] shrink-0 self-start sm:self-auto font-semibold"
                                onClick={() => setEditing(true)}
                              >
                                Assign Specific Account
                              </Button>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    <div className="space-y-3 rounded-xl border border-[var(--gray-200)] bg-white p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-xs font-semibold text-[var(--gray-900)]">
                            Collect this tenant’s rent into
                          </Label>
                          <Link
                            to="/my-pgs/bank"
                            target="_blank"
                            className="text-[11px] font-semibold text-[var(--brand-700)] hover:underline flex items-center gap-1"
                          >
                            Manage Saved Accounts <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                        {ownerBankAccounts.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            No bank account for this PG yet. Add one under Payment Details, then choose it here.
                          </p>
                        ) : null}
                        <Select
                          value={form.bankAccountId || "custom"}
                          onValueChange={(accId) => {
                            void handleAssignBank(accId);
                          }}
                        >
                          <SelectTrigger className="h-10 text-xs rounded-xl bg-white">
                            <SelectValue placeholder="Select Bank / UPI Account" />
                          </SelectTrigger>
                          <SelectContent>
                            {(Array.isArray(ownerBankAccounts) ? ownerBankAccounts : []).map((acc) => (
                              <SelectItem key={acc.id} value={acc.id}>
                                {acc.bankName || "Bank Account"} (••••{acc.accountNumber?.slice(-4)})
                                {acc.isPrimary ? " [Primary]" : ""}
                                {acc.upiId ? ` — UPI: ${acc.upiId}` : ""}
                              </SelectItem>
                            ))}
                            <SelectItem value="custom">Custom Account Details (Manual Entry)</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-[11px] text-muted-foreground">
                          Picking an account saves it for this tenant. Rent reminders and the UPI details on the profile use that account.
                        </p>
                      </div>

                    {/* Detailed Account Fields (Editable or Read-only) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm pt-1">
                      {editing ? (
                        <EditField label="Bank Name" className="sm:col-span-2">
                          <Input
                            value={form.bankName}
                            onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="e.g. HDFC Bank, SBI, ICICI"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Bank Name" value={form.bankName || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Bank Holder Name" className="sm:col-span-2">
                          <Input
                            value={form.accountHolderName}
                            onChange={(e) => setForm({ ...form, accountHolderName: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Name on bank passbook"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Bank Holder Name" value={form.accountHolderName || "—"} />
                      )}

                      {editing ? (
                        <EditField label="Account Number">
                          <Input
                            value={form.accountNumber}
                            onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="Bank account number"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="Account Number" value={form.accountNumber || "—"} />
                      )}

                      {editing ? (
                        <EditField label="IFSC Code">
                          <Input
                            value={form.ifscCode}
                            onChange={(e) => setForm({ ...form, ifscCode: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="e.g. HDFC0001234"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="IFSC Code" value={form.ifscCode || "—"} />
                      )}

                      {editing ? (
                        <EditField label="UPI ID (VPA)" className="sm:col-span-2">
                          <Input
                            value={form.upiId}
                            onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                            className="h-9 text-xs"
                            placeholder="e.g. name@okhdfcbank"
                          />
                        </EditField>
                      ) : (
                        <DetailRow label="UPI ID" value={form.upiId || "—"} />
                      )}
                    </div>
                  </div>
                </details>


              </div>
            </div>

          </TabsContent>

          {/* TAB 2: RENTBOOK (PASSBOOK + ELECTRICITY) */}
          <TabsContent value="rentbook" className="mt-6 space-y-6">
            <div className="rounded-lg border bg-white px-4 py-3 text-sm text-slate-600">
              Fixed rent <span className="font-semibold text-slate-900">{formatMoneyOrDash(effectiveRent)}</span>
              <span className="mx-2 text-slate-300">·</span>
              Security <span className="font-semibold text-slate-900">{formatMoneyOrDash(effectiveDeposit)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[390px]:grid-cols-3 md:grid-cols-5">
              <button
                type="button"
                onClick={handleExportLedgerPDF}
                className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-red-200 bg-white p-2.5 text-center shadow-sm transition hover:bg-red-50/50 cursor-pointer group"
              >
                <span className="text-xs font-black uppercase tracking-wider text-red-600 group-hover:scale-105 transition-transform">PDF</span>
                <span className="mt-1 text-[11px] font-semibold leading-tight text-slate-700">Tenant Ledger</span>
              </button>

              <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-red-300 bg-red-50/60 p-2.5 text-center shadow-sm">
                <span className="break-words text-sm font-black tabular-nums leading-tight text-red-600">
                  {duesSummary?.formattedGrandTotal || formatINR(duesSummary?.grandTotalOutstanding ?? passbookRows.reduce((acc, r) => acc + r.amount, 0))}
                </span>
                <span className="mt-0.5 text-[11px] font-semibold leading-tight text-slate-600">Total Dues</span>
              </div>

              <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-center shadow-sm">
                <span className="break-words text-sm font-black tabular-nums leading-tight text-emerald-600">
                  {(duesSummary as any)?.totalCollectedFormatted || formatINR((duesSummary as any)?.totalCollected || 0)}
                </span>
                <span className="mt-0.5 text-[11px] font-semibold leading-tight text-slate-600">Total Collection</span>
              </div>

              <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-center shadow-sm">
                <span className="break-words text-sm font-black tabular-nums leading-tight text-blue-600">
                  {formatINR(Number(tenant?.securityDeposit || (tenant as any)?.roomTenant?.securityDeposit || 0))}
                </span>
                <span className="mt-0.5 text-[11px] font-semibold leading-tight text-slate-600">Security Deposit</span>
              </div>

              <button
                type="button"
                onClick={() => setAddDuesDrawerOpen(true)}
                className="col-span-2 flex min-w-0 flex-col items-center justify-center rounded-xl border border-dashed border-teal-500 bg-teal-50/50 p-2.5 text-center text-teal-700 transition hover:bg-teal-100/60 cursor-pointer group min-[390px]:col-span-1"
              >
                <Plus className="mb-0.5 h-4 w-4 transition-transform group-hover:scale-110" />
                <span className="text-xs font-bold">Add Dues</span>
              </button>
            </div>

            <RentbookDuesList
              rows={passbookRows}
              onShare={() => {
                navigator.clipboard.writeText(window.location.href);
                toast({ title: "Link Copied", description: "Payment link copied to clipboard." });
              }}
              onWhatsApp={(row) => {
                const text = encodeURIComponent(`Hi ${tenant?.name || "Tenant"}, your due for ${row.category} of ${row.formattedAmount} is pending.`);
                window.open(`https://wa.me/${(tenant as any)?.phone || ""}?text=${text}`, "_blank");
              }}
              onRecord={(row) => {
                setPaymentForm((p) => ({ ...p, amountPaid: row.amount }));
                setRecordPaymentOpen(true);
              }}
              onDelete={(row) => handleDeleteDue(row.id, row.category)}
            />
          {/* ELECTRICITY DUES (inside Rentbook) */}
          <div className="space-y-4 pt-2">
            <Card className="border-border/60 shadow-sm overflow-hidden flex flex-col">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 border-b bg-muted/10">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-500" /> Electricity Meter Readings & Dues
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Record sub-meter units and automatically calculate monthly billing dues.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 h-8 shrink-0 self-start sm:self-auto"
                  onClick={() => setElectricityOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Meter Reading
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                {isElectricityLoading ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-2">
                    <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
                    <span className="text-xs text-muted-foreground">Loading electricity readings...</span>
                  </div>
                ) : electricityDuesList.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <div className="h-12 w-12 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-600 flex items-center justify-center mx-auto">
                      <Zap className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-foreground">No electricity readings recorded yet</h4>
                      <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                        Log initial and monthly sub-meter readings to automatically generate electricity dues.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 h-8 mt-2"
                      onClick={openElectricitySheet}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add First Reading
                    </Button>
                  </div>
                ) : (
                  <ul className="divide-y divide-border/60">
                    {electricityDuesList.map((due: any) => {
                      const prev = Number(due.initialReading ?? due.previousReading ?? 0);
                      const curr = Number(due.finalReading ?? due.currentReading ?? 0);
                      const units = Number(due.unitsConsumed ?? Math.max(0, curr - prev));
                      const rate = Number(due.amountPerUnit ?? due.ratePerUnit ?? 0);
                      const total = Number(due.totalAmount ?? (units * rate));
                      const startStr = due.periodStart || due.initialReadingDate;
                      const endStr = due.periodEnd || due.finalReadingDate || due.readingDate || due.createdAt;
                      const periodLabel = startStr && endStr
                        ? formatDateRange(startStr, endStr)
                        : endStr
                          ? formatDate(endStr)
                          : `Month ${due.billingMonth || 1}/${due.billingYear || 2026}`;
                      return (
                        <li key={due.id} className="flex items-start gap-3 px-3 py-3 sm:px-4">
                          <span className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                            <Zap className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-foreground">Electricity meter</p>
                            <p className="mt-0.5 break-words text-xs leading-snug text-muted-foreground tabular-nums">
                              {prev} → {curr} · {units} units × ₹{rate}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                                <Calendar className="h-3 w-3" /> {periodLabel}
                              </span>
                              {due.dueDate && (
                                <DatePill labelPrefix="Due" date={due.dueDate} />
                              )}
                              {due.isPaid ? (
                                <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300">
                                  Paid ✓
                                </Badge>
                              ) : (
                                <Badge variant="destructive" className="text-[10px]">
                                  Unpaid
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <p className="text-sm font-bold tabular-nums text-teal-600">₹{total.toLocaleString("en-IN")}</p>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Delete reading"
                              aria-label="Delete reading"
                              onClick={async () => {
                                try {
                                  await deleteElectricityMut.mutateAsync(due.id);
                                  toast({ title: "Reading deleted successfully" });
                                } catch (e: any) {
                                  toast({ title: "Failed to delete reading", description: e?.message, variant: "destructive" });
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
          </TabsContent>

          {/* TAB 3: STAY / NOTICE & CHECKOUT (R7-05) */}
          <TabsContent value="activity" className="mt-4 space-y-3 pb-16 md:pb-0">
            {!isAppShell() && (
              <Card className="border-border/60 shadow-sm hidden md:block">
                <CardContent className="flex items-center justify-between gap-3 py-3">
                  <span className="text-xs text-muted-foreground">
                    View audit trail entries in the side drawer
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 shrink-0"
                    onClick={() => setActivityDrawerOpen(true)}
                  >
                    <History className="h-3.5 w-3.5" />
                    Audit Log
                  </Button>
                </CardContent>
              </Card>
            )}

            <Card className="border-[var(--ms-border)] bg-[var(--ms-card)] rounded-2xl shadow-xs">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)]">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <CardTitle className="text-[15px] font-semibold text-[var(--ms-ink)]">
                      Notice & move-out
                    </CardTitle>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-semibold rounded-full px-2.5 py-0.5 shrink-0",
                      stayStatus === "MOVED_OUT"
                        ? "bg-slate-100 text-slate-700 border-slate-300"
                        : hasActiveNotice
                          ? "bg-[var(--ms-pending-bg)] text-[var(--ms-pending-fg)] border-[var(--ms-pending-border)]"
                          : "bg-[var(--ms-page)] text-[var(--ms-ink-3)] border-[var(--ms-border)]",
                    )}
                  >
                    {stayStatus === "MOVED_OUT"
                      ? "Checked out"
                      : hasActiveNotice
                        ? "Notice active"
                        : "No notice"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-2 space-y-3">
                {stayStatus === "MOVED_OUT" ? (
                  <div className="rounded-xl bg-[var(--ms-page)] p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--ms-ink)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--ms-success)]" />
                      <span>Checkout completed</span>
                    </div>
                    <p className="text-[12.5px] leading-snug text-[var(--ms-ink-3)]">
                      Tenant vacated on{" "}
                      <strong>{tenantMoveOutDate(tenant) ? formatDateText(tenantMoveOutDate(tenant)) : "recorded date"}</strong>.
                      The bed is free and future rent invoices are stopped.
                    </p>
                  </div>
                ) : hasActiveNotice ? (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-[var(--ms-pending-bg)]/60 border border-[var(--ms-pending-border)] p-3.5 space-y-2.5">
                      {(() => {
                        const startMs = noticeStartDate ? new Date(noticeStartDate).getTime() : Date.now();
                        const endMs = noticeVacateDate ? new Date(noticeVacateDate).getTime() : startMs + 30 * 86400_000;
                        const totalDays = Math.max(1, Math.round((endMs - startMs) / 86400_000));
                        const elapsedDays = Math.min(totalDays, Math.max(1, Math.round((Date.now() - startMs) / 86400_000)));
                        const pct = Math.min(100, Math.round((elapsedDays / totalDays) * 100));
                        return (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--ms-pending-fg)]">
                              <span>Day {elapsedDays} of {totalDays}</span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-white/60 overflow-hidden">
                              <div className="h-full rounded-full bg-[var(--ms-pending-icon)]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })()}
                      <div className="flex flex-wrap items-center gap-2">
                        {noticeStartDate && <DatePill date={noticeStartDate} labelPrefix="Notice" />}
                        {noticeVacateDate && <DatePill date={noticeVacateDate} labelPrefix="Move-out" />}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-10 rounded-xl"
                        onClick={handleConfirmCancelNotice}
                        disabled={cancelNoticeMut.isPending}
                      >
                        {cancelNoticeMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                        Cancel notice
                      </Button>
                      <Button
                        size="sm"
                        className="h-10 rounded-xl bg-[var(--ms-brand-600)] hover:bg-[var(--ms-brand-700)] text-white"
                        onClick={handleOpenMoveOutModal}
                      >
                        Complete checkout
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[12.5px] leading-snug text-[var(--ms-ink-3)]">
                      Start a notice when the tenant tells you they are leaving (30 days per agreement).
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        size="sm"
                        className="h-10 rounded-xl bg-[var(--ms-brand-600)] hover:bg-[var(--ms-brand-700)] text-white gap-1.5"
                        onClick={() => {
                          if (!subAccess.canTrackNotice) {
                            setGateFeature("Notice Period Tracking");
                            setGateModalOpen(true);
                          } else {
                            setNoticeOpen(true);
                          }
                        }}
                      >
                        <Calendar className="h-3.5 w-3.5" /> Start notice
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-10 rounded-xl border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 gap-1.5"
                        onClick={handleOpenMoveOutModal}
                      >
                        <UserMinus className="h-3.5 w-3.5" /> Move out now
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 4: DOCUMENTS (ID PROOF + KYC + AGREEMENT) */}
          <TabsContent value="documents" className="mt-4 space-y-3 pb-16 md:pb-0">
            <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-4 flex items-start gap-3">
              <div className={cn(
                "h-10 w-10 rounded-full flex items-center justify-center shrink-0",
                isKycDone ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
              )}>
                {isKycDone ? <ShieldCheck className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--ms-ink)]">Aadhaar KYC & ID Proof</p>
                  {isKycDone ? (
                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px]">Verified</Badge>
                  ) : isKycRequested ? (
                    <Badge className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 text-[10px]">Link sent</Badge>
                  ) : (
                    <Badge className="bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 text-[10px]">Action needed</Badge>
                  )}
                </div>
                <p className="text-xs text-[var(--ms-ink-3)] mt-0.5">
                  {isKycDone ? "Verified via DigiLocker e-KYC." : "Tenant still needs to complete Aadhaar KYC."}
                </p>
                {form.govtIdNumber && (
                  <p className="text-xs font-mono text-[var(--ms-ink-2)] mt-1">
                    ID Number: {form.govtIdNumber}
                  </p>
                )}
                {!isKycDone && (
                  <Button
                    size="sm"
                    className="mt-2.5 h-9 rounded-full bg-[#008080] hover:bg-[#006666] text-white gap-1.5"
                    onClick={handleRequestKyc}
                    disabled={requestKycMut.isPending}
                  >
                    {requestKycMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    {isKycRequested ? "Resend WhatsApp KYC" : "Send WhatsApp KYC"}
                  </Button>
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--ms-ink)]">Digital Rental Agreement</p>
                    {matchingAgreement ? (
                      matchingAgreement.status === "signed" ? (
                        <Badge className="shrink-0 border border-emerald-200 bg-emerald-100 text-[10px] text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Signed
                        </Badge>
                      ) : (matchingAgreement.status as string) === "pending_owner_sign" ? (
                        <Badge className="shrink-0 border border-amber-200 bg-amber-100 text-[10px] text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                          Your signature
                        </Badge>
                      ) : (
                        <Badge className="shrink-0 border border-blue-200 bg-blue-100 text-[10px] text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          Awaiting tenant
                        </Badge>
                      )
                    ) : (
                      <Badge className="shrink-0 border border-amber-200 bg-amber-100 text-[10px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Not created
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-[var(--ms-ink-3)]">
                    {matchingAgreement
                      ? `11-month lease · Rent ${formatINR(matchingAgreement.monthlyRent)}/mo · Deposit ${formatINR(matchingAgreement.securityDeposit)} · ${matchingAgreement.noticePeriodDays ?? 30}-day notice`
                      : "Aadhaar eSign lease via Digio. The tenant receives the signing link on WhatsApp."}
                  </p>
                  {!matchingAgreement && (
                    <Button
                      size="sm"
                      className="mt-3 h-9 gap-1.5 rounded-full bg-[#008080] px-3.5 text-white hover:bg-[#006666]"
                      onClick={() => setAgreementOpen(true)}
                    >
                      <Plus className="h-3.5 w-3.5" /> Create Agreement
                    </Button>
                  )}
                </div>
              </div>

              {matchingAgreement && (
                <div className="mt-3 space-y-3 border-t border-[var(--ms-border)] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {(matchingAgreement.status as string) === "pending_owner_sign" && matchingAgreement.signingDirectUrl && (
                      <Button
                        size="sm"
                        className="h-9 gap-1.5 rounded-full bg-[#008080] px-3.5 text-white hover:bg-[#006666]"
                        onClick={handleOwnerDigioSign}
                        disabled={ownerSigningLoading}
                      >
                        {ownerSigningLoading ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Opening eSign…</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Sign with Aadhaar (Owner)</span>
                          </>
                        )}
                      </Button>
                    )}
                    {matchingAgreement.signingDirectUrl && matchingAgreement.status !== "signed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-full px-3"
                        onClick={() => window.open(matchingAgreement.signingDirectUrl, "_blank")}
                        title="Open direct Digio portal in new tab"
                      >
                        Open Sign Link
                      </Button>
                    )}
                    {(matchingAgreement.signedPdfUrl || matchingAgreement.agreementPdfUrl) && (
                      <Button
                        size="sm"
                        variant={matchingAgreement.status === "signed" ? "default" : "outline"}
                        className={`h-9 gap-1 rounded-full px-3 ${matchingAgreement.status === "signed" ? "bg-emerald-600 text-white hover:bg-emerald-700" : ""}`}
                        onClick={() =>
                          window.open(
                            matchingAgreement.signedPdfUrl || matchingAgreement.agreementPdfUrl,
                            "_blank"
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        {matchingAgreement.status === "signed" ? "Download Signed PDF" : "Download PDF"}
                      </Button>
                    )}
                  </div>

                  {(matchingAgreement.status as string) === "pending_owner_sign" && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-snug text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        <strong>Action required.</strong> The tenant has eSigned. Use Sign with Aadhaar (Owner) to countersign and finish the agreement.
                      </span>
                    </div>
                  )}
                  {matchingAgreement.status === "signed" && (
                    <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs leading-snug text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        <strong>Agreement active.</strong> Both parties have eSigned with Aadhaar OTP. The signed PDF is archived.
                      </span>
                    </div>
                  )}
                  {matchingAgreement.status !== "signed" && (matchingAgreement.status as string) !== "pending_owner_sign" && (
                    <div className="flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-xs leading-snug text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <span>
                        Waiting for the tenant to eSign the link sent on WhatsApp.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* DIALOG 1: SET NOTICE PERIOD */}
        {/* DIALOG 1: SET NOTICE PERIOD */}
        <Sheet open={noticeOpen} onOpenChange={setNoticeOpen}>
          <SheetContent side="right" className="w-[400px] max-w-full space-y-6">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-amber-600" /> Set Tenant Move-Out Notice
              </SheetTitle>
              <p className="text-xs text-muted-foreground">
                Initiate checkout timeline and schedule room vacancy date.
              </p>
            </SheetHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label>Notice Given Date</Label>
                <Input
                  type="date"
                  placeholder="dd/mm/yyyy"
                  value={noticeForm.noticeGivenAt}
                  onChange={(e) => setNoticeForm({ ...noticeForm, noticeGivenAt: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Expected Move-Out Date</Label>
                <Input
                  type="date"
                  placeholder="dd/mm/yyyy"
                  value={noticeForm.expectedMoveOutDate}
                  onChange={(e) => setNoticeForm({ ...noticeForm, expectedMoveOutDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Reason / Notes</Label>
                <Input
                  value={noticeForm.reason}
                  onChange={(e) => setNoticeForm({ ...noticeForm, reason: e.target.value })}
                  placeholder="e.g. Relocating, family emergency"
                />
              </div>

              <div className="pt-4 flex gap-3">
                <Button variant="outline" onClick={() => setNoticeOpen(false)} className="flex-1">
                  Cancel
                </Button>
                <Button
                  className="bg-amber-600 hover:bg-amber-700 text-white flex-1"
                  disabled={setNoticeMut.isPending}
                  onClick={async () => {
                    await handleSetNotice();
                    setNoticeOpen(false);
                  }}
                >
                  {setNoticeMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Notice"}
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>

        {/* DIALOG 2: ADD ELECTRICITY READING (R7-01) */}
        <Dialog open={electricityOpen} onOpenChange={setElectricityOpen}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span className="h-8 w-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                  <Zap className="h-4 w-4" />
                </span>
                <span>Add Electricity Meter Reading</span>
              </DialogTitle>
              <DialogDescription>
                Choose the billing period and enter meter readings.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3.5 py-1">
              {/* Billing period selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">Billing period</Label>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 px-2.5 py-0.5 text-[11px] font-medium tabular-nums">
                    <Zap className="h-3 w-3" />
                    {electricityForm.periodStart} – {electricityForm.periodEnd}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1">
                  {(["month", "custom"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setElectricityForm((f) => ({ ...f, periodMode: mode }))}
                      className={`h-8 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        electricityForm.periodMode === mode
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground"
                      }`}
                    >
                      {mode === "month" ? "Month" : "Custom dates"}
                    </button>
                  ))}
                </div>
                {electricityForm.periodMode === "month" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Billing month"
                      value={electricityForm.billingMonth}
                      onChange={(e) => {
                        const m = Number(e.target.value);
                        const y = electricityForm.billingYear;
                        const lastDay = new Date(y, m, 0).getDate();
                        setElectricityForm((f) => ({
                          ...f,
                          billingMonth: m,
                          periodStart: `${y}-${String(m).padStart(2, "0")}-01`,
                          periodEnd: `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
                        }));
                      }}
                      className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      {["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((lbl, i) => (
                        <option key={lbl} value={i + 1}>{lbl}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Billing year"
                      value={electricityForm.billingYear}
                      onChange={(e) => {
                        const y = Number(e.target.value);
                        const m = electricityForm.billingMonth;
                        const lastDay = new Date(y, m, 0).getDate();
                        setElectricityForm((f) => ({
                          ...f,
                          billingYear: y,
                          periodStart: `${y}-${String(m).padStart(2, "0")}-01`,
                          periodEnd: `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
                        }));
                      }}
                      className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((yr) => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">From</Label>
                      <Input
                        type="date"
                        value={electricityForm.periodStart}
                        onChange={(e) => setElectricityForm((f) => ({ ...f, periodStart: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">To</Label>
                      <Input
                        type="date"
                        value={electricityForm.periodEnd}
                        onChange={(e) => setElectricityForm((f) => ({ ...f, periodEnd: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Previous Reading</Label>
                  <Input
                    type="number"
                    min={0}
                    value={electricityForm.previousReading}
                    onChange={(e) => setElectricityForm({ ...electricityForm, previousReading: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Current Reading</Label>
                  <Input
                    type="number"
                    min={0}
                    value={electricityForm.currentReading}
                    onChange={(e) => setElectricityForm({ ...electricityForm, currentReading: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Rate Per Unit (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="e.g. 10"
                    value={electricityForm.ratePerUnit}
                    onChange={(e) => setElectricityForm({ ...electricityForm, ratePerUnit: e.target.value === "" ? "" : Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Due Date (Optional)</Label>
                  <Input
                    type="date"
                    value={electricityForm.dueDate}
                    onChange={(e) => setElectricityForm({ ...electricityForm, dueDate: e.target.value })}
                  />
                </div>
              </div>

              {/* Live calculation card */}
              <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-xs font-medium text-teal-900 dark:text-teal-200 tabular-nums">
                  {Math.max(0, electricityForm.currentReading - electricityForm.previousReading)} units × ₹{Number(electricityForm.ratePerUnit || 0)}
                </span>
                <span className="text-lg font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                  ₹{Math.max(0, (electricityForm.currentReading - electricityForm.previousReading) * Number(electricityForm.ratePerUnit || 0)).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="space-y-1">
                <Label>Notes (Optional)</Label>
                <Input
                  placeholder="e.g. Sub-meter reading for December"
                  value={electricityForm.notes}
                  onChange={(e) => setElectricityForm({ ...electricityForm, notes: e.target.value })}
                />
              </div>

              {electricityError && (
                <p className="text-xs font-medium text-destructive">{electricityError}</p>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setElectricityOpen(false)}>
                Cancel
              </Button>
              <Button
                className="bg-teal-600 hover:bg-teal-700 text-white min-w-[148px]"
                disabled={addElectricityMut.isPending}
                onClick={handleAddElectricity}
              >
                {addElectricityMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save & Create Dues"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* DIALOG 3: CREATE DIGITAL AGREEMENT */}
        <Dialog open={agreementOpen} onOpenChange={setAgreementOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-teal-600" /> Create Digital Agreement for {name}
              </DialogTitle>
              <DialogDescription>
                Draft lease contract and dispatch WhatsApp Aadhaar eSign link.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Monthly Rent (₹)</Label>
                  <Input
                    type="number"
                    value={agreementForm.monthlyRent}
                    onChange={(e) => setAgreementForm({ ...agreementForm, monthlyRent: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Security Deposit (₹)</Label>
                  <Input
                    type="number"
                    value={agreementForm.securityDeposit}
                    onChange={(e) => setAgreementForm({ ...agreementForm, securityDeposit: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Notice Period (Days)</Label>
                  <Input
                    type="number"
                    value={agreementForm.noticePeriodDays}
                    onChange={(e) => setAgreementForm({ ...agreementForm, noticePeriodDays: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Lock-in Months</Label>
                  <Input
                    type="number"
                    value={agreementForm.lockInPeriodMonths}
                    onChange={(e) => setAgreementForm({ ...agreementForm, lockInPeriodMonths: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  placeholder="dd/mm/yyyy"
                  value={agreementForm.agreementStartDate}
                  onChange={(e) => setAgreementForm({ ...agreementForm, agreementStartDate: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label>House Rules</Label>
                <Textarea
                  rows={3}
                  value={agreementForm.houseRules}
                  onChange={(e) => setAgreementForm({ ...agreementForm, houseRules: e.target.value })}
                />
              </div>

              {/* ANNEXURE A: MOVE-IN INVENTORY HANDOVER PREVIEW */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-teal-600" />
                    <Label className="text-xs font-bold text-gray-900">
                      Annexure A: Move-In Inventory Handover
                    </Label>
                  </div>
                  <Badge variant="outline" className="text-[10px] text-teal-700 bg-teal-50 border-teal-200">
                    Snapshotted in Digio eSign PDF
                  </Badge>
                </div>

                {(() => {
                  const rawResolvedItems = Array.isArray(agreementInventory?.allResolved)
                    ? agreementInventory.allResolved
                    : Array.isArray((agreementInventory as any)?.data?.allResolved)
                    ? (agreementInventory as any).data.allResolved
                    : [];
                  const bedNo = tenant ? tenantBedNo(tenant) : "";
                  const targetBedLabel = bedNo && bedNo !== "—" ? `Bed ${bedNo}` : null;
                  const resolvedItems = targetBedLabel
                    ? rawResolvedItems.filter((item: any) => !item.bedLabel || item.bedLabel === targetBedLabel)
                    : rawResolvedItems;

                  if (loadingAgreementInv) {
                    return (
                      <div className="p-3 text-center text-xs text-gray-400">
                        <Loader2 className="h-4 w-4 animate-spin mx-auto mb-1 text-teal-600" />
                        Loading room inventory snapshot...
                      </div>
                    );
                  }

                  if (resolvedItems.length === 0) {
                    return (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          Room inventory template is not yet configured for Room {name ? tenantRoomNo(tenant) : ""}. No inventory recorded for this room. You can configure room templates under Settings &rarr; Room & Bed Inventory.
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-2.5 space-y-1.5 max-h-40 overflow-y-auto">
                      <div className="text-[11px] font-semibold text-gray-700">
                        Template: {agreementInventory?.templateName || "Standard Double AC"}
                      </div>
                      <div className="divide-y divide-gray-100 text-[11px]">
                        {resolvedItems.map((item, idx) => (
                          <div key={idx} className="py-1 flex items-center justify-between text-gray-600">
                            <span className="font-medium text-gray-900">
                              {item.name} ({item.qty}x)
                            </span>
                            <span className="text-gray-400">
                              {item.shared ? "Shared Room Item" : "Bed Personal Item"} • {item.condition}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-200 text-[10px] text-gray-500 leading-relaxed italic">
                  "The Licensee acknowledges receipt of the items listed in Annexure A in the stated condition and shall return them in the same condition at the time of vacating, subject to normal wear and tear. The cost of repair or replacement for damage or loss beyond normal wear and tear may be deducted from the security deposit."
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAgreementOpen(false)}>
                Cancel
              </Button>
              <Button
                className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5"
                disabled={createAgreementMut.isPending}
                onClick={handleCreateAgreement}
              >
                {createAgreementMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Generate & Dispatch eSign
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>



        {/* RECORD MANUAL PAYMENT MODAL */}
        <Dialog open={recordPaymentOpen} onOpenChange={setRecordPaymentOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <IndianRupee className="h-5 w-5 text-teal-600" />
                Collect Rent / Mark Payment Done
              </DialogTitle>
              <DialogDescription className="text-xs">
                Record offline or direct payment received from {name} (Room {roomNo}, Bed {bedNo}).
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleRecordManualPayment} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Amount Paid (₹) *</Label>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="Enter amount"
                    value={paymentForm.amountPaid || ""}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, amountPaid: Number(e.target.value) }))}
                    required
                    className="font-bold text-base"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Discount / Waiver (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 500"
                    value={(paymentForm as any).discount || ""}
                    onChange={(e) => setPaymentForm((p: any) => ({ ...p, discount: Number(e.target.value) }))}
                    className="text-base"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Payment Method</Label>
                  <Select
                    value={paymentForm.paymentMethod}
                    onValueChange={(val) => setPaymentForm((p) => ({ ...p, paymentMethod: val }))}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Select mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="upi">UPI (GPay / PhonePe / Paytm)</SelectItem>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="bank_transfer">Net Banking / IMPS / NEFT</SelectItem>
                      <SelectItem value="cheque">Cheque</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Billing Period</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Select
                      value={String(paymentForm.periodMonth)}
                      onValueChange={(val) => setPaymentForm((p) => ({ ...p, periodMonth: Number(val) }))}
                    >
                      <SelectTrigger className="h-9 text-xs px-2">
                        <SelectValue placeholder="Month" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                          <SelectItem key={m} value={String(m)}>
                            {new Date(2026, m - 1).toLocaleString("default", { month: "short" })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select
                      value={String(paymentForm.periodYear)}
                      onValueChange={(val) => setPaymentForm((p) => ({ ...p, periodYear: Number(val) }))}
                    >
                      <SelectTrigger className="h-9 text-xs px-2">
                        <SelectValue placeholder="Year" />
                      </SelectTrigger>
                      <SelectContent>
                        {[2025, 2026, 2027].map((y) => (
                          <SelectItem key={y} value={String(y)}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Reference / Transaction ID (Optional)</Label>
                <Input
                  placeholder="e.g. UPI Ref / Bank UTR / Cheque No"
                  value={paymentForm.reference}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, reference: e.target.value }))}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Remarks / Notes (Optional)</Label>
                <Input
                  placeholder="e.g. Received via cash at desk"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm((p) => ({ ...p, notes: e.target.value }))}
                  className="text-xs"
                />
              </div>

              <DialogFooter className="pt-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRecordPaymentOpen(false)}
                  disabled={postManualRentMut.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5"
                  disabled={postManualRentMut.isPending}
                >
                  {postManualRentMut.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 mr-1" />
                  )}
                  Confirm Payment
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* MOVE TENANT DIALOG MODAL */}
        <Dialog open={moveModalOpen} onOpenChange={setMoveModalOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-teal-700 font-bold">
                <ArrowRightLeft className="h-5 w-5" /> Relocate Tenant - {tenant ? tenantDisplayName(tenant) : ""}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2 text-sm">
              <div className="space-y-1.5">
                <Label>Target PG Property</Label>
                <Select value={effectiveTargetPropertyId} onValueChange={setTargetPropertyId}>
                  <SelectTrigger><SelectValue placeholder="Select Target PG" /></SelectTrigger>
                  <SelectContent>
                    {propertyList.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Target Room</Label>
                  <Select value={targetRoomId} onValueChange={setTargetRoomId}>
                    <SelectTrigger><SelectValue placeholder="Select Room" /></SelectTrigger>
                    <SelectContent>
                      {targetRooms.map((r: any) => {
                        const free = Number(r.availableBeds ?? 1);
                        const freeLabel = free === 1 ? "1 bed free" : `${free} beds free`;
                        return (
                        <SelectItem key={r.id} value={r.id} disabled={free <= 0}>
                          Room {r.roomNumber} ({free <= 0 ? "full" : freeLabel})
                        </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Target Bed Number</Label>
                  <Select value={String(targetBedNumber || 1)} onValueChange={(v) => setTargetBedNumber(parseInt(v, 10) || 1)}>
                    <SelectTrigger aria-label="Target bed"><SelectValue placeholder="Select bed" /></SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: Math.max(1, Number(targetRooms.find((r: any) => r.id === targetRoomId)?.availableBeds ?? 1)) }, (_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>Bed {i + 1}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Transfer Effective Date</Label>
                  <Input type="date" placeholder="dd/mm/yyyy" value={transferDate} onChange={(e) => setTransferDate(e.target.value)} />
                </div>

                <div className="space-y-1.5">
                  <Label>New Monthly Rent (Optional)</Label>
                  <Input
                    type="number"
                    value={newRent}
                    onChange={(e) => setNewRent(e.target.value)}
                    placeholder="e.g. 5000"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>New Security Deposit (Optional)</Label>
                <Input
                  type="number"
                  value={newDeposit}
                  onChange={(e) => setNewDeposit(e.target.value)}
                  placeholder="e.g. 5000"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Checkbox
                  id="detailTransferDeposit"
                  checked={transferDeposit}
                  onCheckedChange={(c) => setTransferDeposit(Boolean(c))}
                />
                <Label htmlFor="detailTransferDeposit" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Transfer existing paid Security Deposit to new stay
                </Label>
              </div>

              <div className="space-y-1.5">
                <Label>Relocation Reason / Remarks</Label>
                <Textarea
                  value={moveRemarks}
                  onChange={(e) => setMoveRemarks(e.target.value)}
                  placeholder="e.g. Relocating to larger room on 2nd floor"
                  rows={2}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setMoveModalOpen(false)}>Cancel</Button>
              <Button
                className="bg-teal-600 hover:bg-teal-700 text-white font-bold gap-1.5"
                onClick={handleConfirmMove}
                disabled={moveMutation.isPending || !tenant || !targetRoomId}
              >
                {moveMutation.isPending ? "Relocating..." : "Confirm Tenant Relocation"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL: VACATE / MOVE-OUT WITH INVENTORY INSPECTION & SETTLEMENT */}
        <CheckoutInventoryCheckModal
          open={moveOutModalOpen}
          onOpenChange={setMoveOutModalOpen}
          pgId={currentPropertyId || ""}
          tenant={tenant ? {
            id: tenant.id,
            name: tenantDisplayName(tenant),
            roomNumber: tenantRoomNo(tenant) || "",
            bedNumber: tenantBedNo(tenant) || "",
            securityDeposit: resolveTenantSecurityDeposit(tenant as any),
            pendingRentDues: Number((tenant as any).pendingDues || (tenant as any).pendingRent || 0),
            roomId: tenant.roomId,
          } : null}
          onConfirmCheckout={handleConfirmMoveOut}
          isSubmitting={moveOutMut.isPending}
        />

        {/* DIRECT DELETE TENANT (MOVE-OUT TODAY) DIALOG */}
        <Dialog open={deleteTenantDialogOpen} onOpenChange={setDeleteTenantDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Delete Tenant
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500 mt-0.5">
                    Direct move-out effective today ({formatDate(new Date())})
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="py-2 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <p>
                Are you sure you want to delete and remove <strong className="text-slate-900 dark:text-white font-semibold">{tenantDisplayName(tenant)}</strong>?
              </p>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 dark:bg-rose-950/20 p-3 space-y-1.5 text-xs text-rose-900 dark:text-rose-200">
                <div className="flex items-center gap-2 font-bold text-rose-800 dark:text-rose-300">
                  <span>Immediate Actions Applied:</span>
                </div>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Tenant status is set to <strong>Moved Out</strong> as of today.</li>
                  <li>The bed allocation (<span className="font-semibold">{tenantRoomLabel(tenant)}</span>) is <strong>freed and marked Vacant</strong> immediately.</li>
                  <li>Monthly rent cycle stops.</li>
                </ul>
              </div>
              <p className="text-xs text-slate-500">
                Ledger and invoices remain safely archived for your tax and billing records.
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTenantDialogOpen(false)}
                disabled={isDeletingTenant}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="gap-1.5 font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                onClick={handleDirectDeleteTenant}
                disabled={isDeletingTenant}
              >
                {isDeletingTenant ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting Tenant...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    Confirm Delete & Move Out
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <TrialExpiredGateModal
          open={gateModalOpen}
          onOpenChange={setGateModalOpen}
          featureName={gateFeature}
        />

        <TenantActivityLogsDrawer
          open={activityDrawerOpen}
          onOpenChange={setActivityDrawerOpen}
          tenant={tenant}
          propertyId={currentPropertyId}
        />

        <TenantMoreSheet
          open={moreSheetOpen}
          onClose={() => setMoreSheetOpen(false)}
          tenantName={name}
          actions={tenantActions}
        />

        {currentPropertyId && roomTenantId && (
          <>
            <SendTenantWhatsAppSheet
              open={waMessageSheetOpen}
              onClose={() => setWaMessageSheetOpen(false)}
              propertyId={currentPropertyId}
              roomTenantId={roomTenantId}
              tenantId={String(tenantId || tenant.id)}
              tenantName={name}
              propertyName={currentPropertyName}
              phone={phone && phone !== "—" ? phone : null}
              capabilities={capabilitiesQuery.data}
              onEditTenant={() => {
                setActiveTab("profile");
                setEditing(true);
              }}
            />

            <SendTenantPushSheet
              open={pushSheetOpen}
              onClose={() => setPushSheetOpen(false)}
              propertyId={currentPropertyId}
              roomTenantId={roomTenantId}
              tenantId={String(tenantId || tenant.id)}
              tenantName={name}
              propertyName={currentPropertyName}
              phone={phone && phone !== "—" ? phone : null}
              capabilities={capabilitiesQuery.data}
            />

            <SendTenantNoticeSheet
              open={noticeSheetOpen}
              onClose={() => setNoticeSheetOpen(false)}
              propertyId={currentPropertyId}
              tenantId={String(tenant.id)}
              tenantName={name}
              hasPhone={earlyHasPhone}
            />
          </>
        )}

        {currentPropertyId && roomTenantId && (
          <SharePaymentLinkDialog
            open={paymentLinkOpen}
            onOpenChange={setPaymentLinkOpen}
            propertyId={currentPropertyId}
            roomTenantId={roomTenantId}
            tenantName={tenant?.name}
            roomNumber={tenant?.roomNumber || (tenant as any)?.room_number}
            phone={tenant?.mobileNumber || tenant?.phone}
          />
        )}

        {currentPropertyId && roomTenantId && (
          <AddDuesDrawer
            open={addDuesDrawerOpen}
            onOpenChange={setAddDuesDrawerOpen}
            propertyId={currentPropertyId}
            roomTenantId={roomTenantId}
            tenantName={tenant?.name}
            monthlyRent={Number(effectiveRent || 0)}
            securityDeposit={Number(effectiveDeposit || 0)}
            joiningFee={Number(joiningFeeValue || 0)}
            existingDues={itemizedDues}
          />
        )}
      </div>
    </CanAccessPage>
  );
}

export default function TenantDetailPage() {
  return (
    <TenantProfileErrorBoundary>
      <TenantDetailContent />
    </TenantProfileErrorBoundary>
  );
}
