import { useMemo, useState, useEffect } from "react";
import { buildCsvString, saveAndShareFile } from "@/lib/fileExport";
import { useLocation, useNavigate } from "react-router-dom";
import { MobileRentHeaderSection, type RentMobileSubTab } from "@/mobile/pages/MobileRentV2";
import {
  Avatar,
  BottomSheet,
  DataRowCard,
  DatePill,
  FilterButton,
  IconTile,
  OutlineButton,
  PrimaryButton,
  SkeletonCardList,
  StatTile,
  StatTileGrid,
  StatusChip,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState } from "@/mobile/components/ui/MascotStates";
import {
  IndianRupee,
  Loader2,
  Users,
  Wallet,
  CheckCircle2,
  AlertCircle,
  History,
  Download,
  Send,
  MessageSquare,
  Clock,
  ExternalLink,
  ShieldCheck,
  Receipt,
  FileText,
  Link as LinkIcon,
  ChevronLeft,
  ChevronRight,
  Eye,
  Check,
  X,
  FileSpreadsheet,
  Printer,
  Copy,
  Calendar,
  ArrowUpDown,
  SlidersHorizontal,
  RotateCcw,
  Building2,
  User,
  Image as ImageIcon,
  MoreVertical,
  Settings,
} from "lucide-react";
import { createOps, listOps } from "@/api/ownerOps";
import { Chip, ChipGroup, Tabs, FilterSheet } from "@/components/shared/UiKit";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge, type StatusBadgeProps } from "@/components/common/StatusBadge";
import { MetricDisplay } from "@/components/common/MetricDisplay";
import { SearchInput } from "@/components/common/SearchInput";
import { ActionMenu } from "@/components/common/ActionMenu";
import { DataTable } from "@/components/common/DataTable";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApp } from "@/context/AppContext";
import { toast } from "@/components/ui/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  usePostManualRentMutation,
  useRentCollectionDashboard,
  usePropertyTenants,
  useRentCollectionHistory,
} from "@/hooks/usePropertyOwnerQueries";
import { CanAccessPage } from "@/components/PermissionGuard";
import { useEntitlements } from "@/hooks/useEntitlements";
import { TrialExpiredGateModal } from "@/components/common/TrialExpiredGateModal";
import {
  sendWhatsAppRentReminder,
  getPaymentVerifications,
  type PaymentVerificationItem,
  type RentDashboardTenantRow,
  type RentCollectionHistoryItem,
  type RentCollectionHistoryParams,
} from "@/api/propertyOwner";
import { useReviewPayment } from "@/hooks/useReviewPayment";
import { amountFromRow, formatInr, parseRentTenantRow } from "@/lib/rentDashboard";
import { SharePaymentLinkDialog } from "@/components/tenants/SharePaymentLinkDialog";
import PaymentApprovalsPage from "@/pages/payments/PaymentApprovalsPage";
import { MonthSelector } from "@/components/common/MonthSelector";
import { formatDate, formatINR, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { MobileCard, useIsMobile } from "@/components/mobile/MobileUi";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function rentDueState(year: number, month: number, dueDay: number, raw: any) {
  const startRaw =
    raw?.billingStartDate ||
    raw?.startDate ||
    raw?.joiningDate ||
    raw?.moveInDate ||
    raw?.checkInDate ||
    raw?.roomTenant?.billingStartDate ||
    raw?.roomTenant?.startDate;
  const parsed = startRaw ? new Date(startRaw) : null;
  const start = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  const lastDay = new Date(year, month, 0).getDate();
  const periodEnd = new Date(year, month, 0, 23, 59, 59);
  if (start && start > periodEnd) {
    return { overdueDays: 0, dueDay: Math.min(Math.max(dueDay, 1), lastDay), startedThisMonth: false };
  }
  let effectiveDueDay = Math.min(Math.max(dueDay || 5, 1), lastDay);
  const startedThisMonth = Boolean(start && start.getFullYear() === year && start.getMonth() === month - 1);
  if (startedThisMonth && start) {
    effectiveDueDay = Math.max(effectiveDueDay, start.getDate());
  }
  const dueDateObj = new Date(year, month - 1, effectiveDueDay);
  const overdueDays = Math.max(0, Math.floor((Date.now() - dueDateObj.getTime()) / 86400000));
  return { overdueDays, dueDay: effectiveDueDay, startedThisMonth, start };
}

function isZeroRazorpayPlaceholder(row: { amountPaid?: number | string; paymentMethod?: string | null; status?: string | null }) {
  const amt = Number(row.amountPaid) || 0;
  const method = String(row.paymentMethod || "").toLowerCase();
  const status = String(row.status || "").toLowerCase();
  return amt <= 0 && method === "razorpay" && (status === "pending" || status === "");
}

function collectionDisplayStatus(row: { amountPaid?: number | string; rentAmount?: number | string; status?: string | null }) {
  const paid = Number(row.amountPaid) || 0;
  const rent = Number(row.rentAmount) || 0;
  const status = String(row.status || "").toLowerCase();
  if (rent > 0 && paid > 0 && paid + 0.009 < rent) return "partial";
  if (status === "paid" || (rent > 0 && paid + 0.009 >= rent)) return "paid";
  if (status === "partial") return "partial";
  if (paid <= 0 && status === "overdue") return "pending";
  return status || "pending";
}

function exportPhone(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  const ten = digits.length > 10 ? digits.slice(-10) : digits;
  return ten.length === 10 ? `+91${ten}` : String(raw || "");
}

function exportStatusLabel(status: string) {
  if (status === "paid") return "Paid";
  if (status === "partial") return "Partially paid";
  if (status === "pending") return "Pending";
  if (status === "overdue") return "Overdue";
  if (status === "verification_pending") return "Verification pending";
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Pending";
}

export const RentPayments = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedPgId, properties } = useApp();
  const entitlements = useEntitlements();
  const isMobile = useIsMobile();
  const [trialExpiredOpen, setTrialExpiredOpen] = useState(false);
  const [trialExpiredFeature, setTrialExpiredFeature] = useState("");

  const selectedPg = useMemo(() => {
    return Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId) : null;
  }, [properties, selectedPgId]);

  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"due_desc" | "name_asc" | "room_asc">("due_desc");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<string>("all");
  const [draftMonth, setDraftMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [draftYear, setDraftYear] = useState<number>(() => new Date().getFullYear());
  const [draftSort, setDraftSort] = useState<"due_desc" | "name_asc" | "room_asc">("due_desc");
  const [historyFilterOpen, setHistoryFilterOpen] = useState(false);
  const [density, setDensity] = useState<"default" | "compact">("default");
  const [billingOpen, setBillingOpen] = useState(false);
  const [dueDay, setDueDay] = useState(() => localStorage.getItem("pgease_rent_due_day") || "5");
  const [graceDays, setGraceDays] = useState(() => localStorage.getItem("pgease_rent_grace_days") || "3");
  const [lateFee, setLateFee] = useState(() => localStorage.getItem("pgease_rent_late_fee") || "0");

  useEffect(() => {
    if (!selectedPgId) return;
    void listOps(selectedPgId, "billing_rules").then((items) => {
      const rules = items[0];
      if (!rules) return;
      if (rules.dueDay != null) setDueDay(String(rules.dueDay));
      if (rules.graceDays != null) setGraceDays(String(rules.graceDays));
      if (rules.lateFee != null) setLateFee(String(rules.lateFee));
    }).catch(() => undefined);
  }, [selectedPgId]);

  // Record Payment Dialog
  const [manualPaymentOpen, setManualPaymentOpen] = useState(false);
  const [roomTenantId, setRoomTenantId] = useState("");
  const [tenantId, setTenantId] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentMode, setPaymentMode] = useState("cash");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentDiscount, setPaymentDiscount] = useState("");

  const handleOpenRecordPayment = (row?: RentDashboardTenantRow) => {
    if (entitlements.isExpired) {
      setTrialExpiredFeature("Record Payment");
      setTrialExpiredOpen(true);
      return;
    }
    if (row) {
      setRoomTenantId(row.roomTenantId);
      setTenantId(row.tenantId);
      setAmountPaid(String(row.amountDue || ""));
    } else {
      setRoomTenantId("");
      setTenantId("");
      setAmountPaid("");
    }
    setManualPaymentOpen(true);
  };

  const handleSendWhatsAppReminder = async (row: RentDashboardTenantRow) => {
    if (selectedPgId && row.roomTenantId) {
      try {
        const res = await sendWhatsAppRentReminder(selectedPgId, row.roomTenantId, { amount: row.amountDue });
        toast({ title: "WhatsApp reminder sent", description: res?.message || "Reminder sent successfully via WhatsApp." });
        return;
      } catch (err: any) {
        // Fallback to wa.me link directly
      }
    }
    const text = encodeURIComponent(
      `Hi ${row.tenantName}, gentle reminder that your PG rent of ${formatINR(row.amountDue)} is pending for ${MONTH_NAMES[month - 1]} ${year}. Please pay via UPI.`
    );
    const cleanPhone = String(row.phone || "").replace(/\D/g, "");
    if (!cleanPhone) {
      toast({ title: "No phone number", description: "Tenant phone number is not available.", variant: "destructive" });
      return;
    }
    window.open(`https://wa.me/91${cleanPhone}?text=${text}`, "_blank");
  };

  const handleSharePaymentLink = (row: RentDashboardTenantRow) => {
    if (entitlements.isExpired) {
      setTrialExpiredFeature("Payment Links");
      setTrialExpiredOpen(true);
      return;
    }
    if (!entitlements.hasFeature("payment_gateway_collection")) {
      toast({
        title: "Plan Required: Payment Links",
        description: "Payment link collection is included in the PG Ease plan. Activate your plan to enable instant payment links.",
        variant: "destructive",
      });
      navigate("/plans");
      return;
    }
    if (selectedPgId) {
      setPaymentLinkTenant({
        propertyId: selectedPgId,
        roomTenantId: row.roomTenantId,
        tenantName: row.tenantName,
        roomNumber: String(row.roomNumber ?? ""),
        phone: String(row.phone ?? ""),
      });
    }
  };

  // Passbook Drawer
  const [passbookDrawerOpen, setPassbookDrawerOpen] = useState(false);
  const [selectedPassbookTenant, setSelectedPassbookTenant] = useState<any | null>(null);

  // Verification Queue
  const queryClient = useQueryClient();

  // Verification Queue loaded from GET /property-owners/payment-verifications
  const verificationsQuery = useQuery({
    queryKey: ["payment-verifications", selectedPgId],
    queryFn: () => getPaymentVerifications({ status: "pending_verification", propertyId: selectedPgId || undefined }),
    refetchInterval: 30000,
  });

  const verifications = useMemo(() => {
    if (Array.isArray(verificationsQuery.data?.data)) return verificationsQuery.data.data;
    if (Array.isArray(verificationsQuery.data)) return verificationsQuery.data;
    return [];
  }, [verificationsQuery.data]);

  const pendingVerifications = useMemo(() => {
    return verifications.filter((v) => !v.status || v.status === "pending" || v.status === "pending_verification");
  }, [verifications]);

  const filteredVerifications = useMemo(() => {
    return pendingVerifications.filter((item) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const utr = (item.utrNumber || item.utr || "").toLowerCase();
      const name = (item.tenantName || "").toLowerCase();
      const phone = (item.tenantPhone || "").toLowerCase();
      const room = (item.roomBed || item.roomNumber || "").toLowerCase();
      return name.includes(q) || phone.includes(q) || utr.includes(q) || room.includes(q);
    });
  }, [pendingVerifications, searchQuery]);


  const [activeVerification, setActiveVerification] = useState<PaymentVerificationItem | null>(null);
  const [verificationDrawerOpen, setVerificationDrawerOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);

  const reviewPayment = useReviewPayment({
    onSuccess: () => {
      setRejectModalOpen(false);
      setVerificationDrawerOpen(false);
      void verificationsQuery.refetch();
      void rentQuery.refetch();
    },
  });
  const rejectionReason = reviewPayment.rejectionReason;
  const setRejectionReason = reviewPayment.setRejectionReason;
  const isApproving = reviewPayment.isApproving;
  const isRejecting = reviewPayment.isRejecting;

  // Payment Link Dialog
  const [paymentLinkTenant, setPaymentLinkTenant] = useState<{
    propertyId: string;
    roomTenantId: string;
    tenantName?: string;
    roomNumber?: string;
    phone?: string;
  } | null>(null);

  // Queries
  const rentQuery = useRentCollectionDashboard(selectedPgId, month, year);
  const dashboard = rentQuery.data;
  const tenantsQuery = usePropertyTenants(selectedPgId);
  const manualMut = usePostManualRentMutation(selectedPgId);

  // Handle location state prefill (e.g. from Dashboard or Tenants page "Record" click)
  useEffect(() => {
    const s = location.state as { recordForTenantId?: string; tenantName?: string } | null;
    if (s?.recordForTenantId) {
      setTenantId(s.recordForTenantId);
      // Look up corresponding roomTenant
      const tenantRow = tenantsQuery.data?.find((t) => t.id === s.recordForTenantId);
      if (tenantRow) {
        setRoomTenantId(tenantRow.roomTenant?.id || tenantRow.id);
        const rentAmt = (tenantRow as any).monthlyRent || (tenantRow.roomTenant as any)?.monthlyRent || (tenantRow as any).rentAmount;
        if (rentAmt) setAmountPaid(String(rentAmt));
      }
      setManualPaymentOpen(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state, tenantsQuery.data]);

  // Navigation & Tab Switcher (Monthly Register vs Payment History Ledger)
  const [activeTab, setActiveTab] = useState<"register" | "history">(() => {
    return location.pathname.endsWith("/history") ? "history" : "register";
  });
  const [mobileRentSubTab, setMobileRentSubTab] = useState<RentMobileSubTab>(() =>
    location.pathname.endsWith("/history") ? "history" : location.pathname.endsWith("/dues") ? "dues" : "recent",
  );

  // History Query State (GET /api/property-owners/properties/{propertyId}/rent-collections/history)
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(20);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState<"all" | "paid" | "partial" | "pending">("all");
  const [historyMonth, setHistoryMonth] = useState<string>("all");
  const [historyYear, setHistoryYear] = useState<string>("all");
  const [historySortBy, setHistorySortBy] = useState<"paidAt" | "createdAt" | "periodMonth">("paidAt");
  const [historySortOrder, setHistorySortOrder] = useState<"asc" | "desc">("desc");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");

  // Receipt Modal State
  const [selectedReceipt, setSelectedReceipt] = useState<RentCollectionHistoryItem | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  const isDuesRoute = location.pathname.endsWith("/dues");
  const isHistoryRoute = location.pathname.endsWith("/history");

  // Synchronize status filter and active tab when arriving via sub-routes, query params, or hash
  useEffect(() => {
    const tabParam = new URLSearchParams(location.search).get("tab");
    if (tabParam === "review") {
      setActiveTab("register");
      setMobileRentSubTab("review");
      setStatusFilter("verification_pending");
    } else if (tabParam === "dues" || location.pathname.endsWith("/dues")) {
      setActiveTab("register");
      setMobileRentSubTab("dues");
      setStatusFilter("dues_all");
    } else if (tabParam === "register") {
      setActiveTab("register");
      setMobileRentSubTab("register");
      setStatusFilter("all");
    } else if (tabParam === "recent" || location.pathname.endsWith("/history")) {
      setActiveTab("history");
      setMobileRentSubTab("recent");
    } else {
      setActiveTab("register");
      if (location.hash === "#verification-queue" || location.hash.includes("verification")) {
        setStatusFilter("verification_pending");
        setMobileRentSubTab("review");
      }
    }
  }, [location.pathname, location.search, location.hash]);

  const handleTabChange = (tab: "register" | "history") => {
    setActiveTab(tab);
    if (tab === "history") {
      navigate("/rent-payments/history");
    } else {
      navigate("/rent-payments");
    }
  };

  // Rent Collection History params & query
  const historyParams = useMemo<RentCollectionHistoryParams>(() => {
    const p: RentCollectionHistoryParams = {
      page: historyPage,
      limit: historyLimit,
      sortBy: historySortBy,
      sortOrder: historySortOrder,
    };
    if (historySearch.trim()) p.search = historySearch.trim();
    if (historyStatus !== "all") p.status = historyStatus;
    if (historyMonth !== "all") p.periodMonth = parseInt(historyMonth, 10);
    if (historyYear !== "all") p.periodYear = parseInt(historyYear, 10);
    if (historyStartDate) p.startDate = historyStartDate;
    if (historyEndDate) p.endDate = historyEndDate;
    return p;
  }, [
    historyPage,
    historyLimit,
    historySortBy,
    historySortOrder,
    historySearch,
    historyStatus,
    historyMonth,
    historyYear,
    historyStartDate,
    historyEndDate,
  ]);

  const historyQuery = useRentCollectionHistory(
    selectedPgId || null,
    historyParams
  );

  const historyRows = useMemo(
    () => (historyQuery.data?.data || []).filter((row) => !isZeroRazorpayPlaceholder(row)),
    [historyQuery.data],
  );

  // Live Historical Ledger for Tenant in Passbook Drawer
  const tenantPassbookQuery = useRentCollectionHistory(
    passbookDrawerOpen && selectedPassbookTenant?.tenantId ? selectedPgId : null,
    {
      tenantId: selectedPassbookTenant?.tenantId,
      limit: 50,
      sortBy: "paidAt",
      sortOrder: "desc",
    }
  );

  // Unified Register Rows
  const registerRows = useMemo(() => {
    const paidList = dashboard?.paidTenants || (dashboard as any)?.data?.paidTenants || [];
    const unpaidList = dashboard?.unpaidTenants || (dashboard as any)?.data?.unpaidTenants || [];

    const combined: Array<{
      id: string;
      tenantId: string;
      roomTenantId: string;
      tenantName: string;
      phone: string;
      roomNumber: string;
      monthlyRent: number;
      amountPaid: number;
      amountDue: number;
      status: "paid" | "partial" | "pending" | "overdue" | "verification_pending";
      dueDate: string;
      overdueDays: number;
      raw: RentDashboardTenantRow;
    }> = [];

    // Paid tenants
    paidList.forEach((item: any, idx: number) => {
      const parsed = parseRentTenantRow(item);
      const row = item as any;
      const rent = Number(row.monthlyRent) || Number(row.rentAmount) || Number(row.rent) || 0;
      const amtPaid = Number(row.amountPaid) || 0;
      const stillDue = Math.max(0, rent - amtPaid);
      const paidStatus: "paid" | "partial" = rent > 0 && stillDue > 0 ? "partial" : "paid";
      const room = String(item.roomNumber ?? item.room_number ?? "—");
      const name = item.tenantName || item.name || item.tenant_name || (parsed?.label ? parsed.label.split(" · ")[0] : `Tenant #${idx + 1}`);
      const phone = String(item.phone || item.mobile || item.tenantPhone || item.tenant_phone || "");
      const tId = parsed?.tenantId || item.tenantId || String(item.id || idx);

      const cleanPhone = phone ? phone.replace(/\D/g, "").slice(-10) : "";
      const hasPendingVerification = verifications.some((v) => {
        if (v.status !== "pending" && v.status !== "pending_verification") return false;
        if (v.tenantId && tId && v.tenantId === tId) return true;
        if (cleanPhone && v.tenantPhone && v.tenantPhone.replace(/\D/g, "").slice(-10) === cleanPhone) return true;
        if (v.tenantName && name && v.tenantName.trim().toLowerCase() === name.trim().toLowerCase()) return true;
        return false;
      });

      combined.push({
        id: `paid-${item.id || idx}`,
        tenantId: tId,
        roomTenantId: parsed?.roomTenantId || item.roomTenantId || String(item.id || idx),
        tenantName: name,
        phone,
        roomNumber: room,
        monthlyRent: rent,
        amountPaid: amtPaid,
        amountDue: stillDue,
        status: hasPendingVerification ? "verification_pending" : paidStatus,
        dueDate: `05 ${MONTH_NAMES[month - 1].slice(0, 3)} ${year}`,
        overdueDays: 0,
        raw: item,
      });
    });

    // Unpaid tenants
    unpaidList.forEach((item: any, idx: number) => {
      const parsed = parseRentTenantRow(item);
      const row = item as any;
      const rawRent = Number(row.monthlyRent) || Number(row.rentAmount) || Number(row.rent) || 0;
      const amtPaid = Number(row.amountPaid) || 0;
      const dueAmt = Number(row.amountOutstanding) ?? Number(row.amountDue) ?? (rawRent > amtPaid ? rawRent - amtPaid : amountFromRow(item) ?? 0);
      const effectiveDue = dueAmt > 0 ? dueAmt : Math.max(0, rawRent - amtPaid);

      const rent = rawRent > 0 ? rawRent : (effectiveDue + amtPaid);
      const room = String(item.roomNumber ?? item.room_number ?? "—");
      const name = item.tenantName || item.name || item.tenant_name || (parsed?.label ? parsed.label.split(" · ")[0] : `Tenant #${idx + 1}`);
      const phone = String(item.phone || item.mobile || item.tenantPhone || item.tenant_phone || "");

      const tId = parsed?.tenantId || item.tenantId || String(item.id || idx);
      const cleanPhone = phone ? phone.replace(/\D/g, "").slice(-10) : "";

      // Check if UTR verification is pending for this tenant
      const hasPendingVerification = verifications.some((v) => {
        if (v.status !== "pending" && v.status !== "pending_verification") return false;
        if (v.tenantId && tId && v.tenantId === tId) return true;
        if (cleanPhone && v.tenantPhone && v.tenantPhone.replace(/\D/g, "").slice(-10) === cleanPhone) return true;
        if (v.tenantName && name && v.tenantName.trim().toLowerCase() === name.trim().toLowerCase()) return true;
        return false;
      });

      const dueDayRaw = row.rentDueDate ?? row.dueDay ?? row.rent_due_date ?? 5;
      const dueInfo = rentDueState(year, month, Number(dueDayRaw) || 5, row);
      const overdueDays = dueInfo.overdueDays;
      let effectiveDueAdjusted = effectiveDue;
      if (dueInfo.startedThisMonth && dueInfo.start && amtPaid === 0 && rawRent > 0 && effectiveDue >= rawRent - 1) {
        const lastDay = new Date(year, month, 0).getDate();
        const days = lastDay - dueInfo.start.getDate() + 1;
        if (days < lastDay) effectiveDueAdjusted = Math.round((rawRent * days) / lastDay);
      }

      let st: "paid" | "partial" | "pending" | "overdue" | "verification_pending" = "pending";
      if (hasPendingVerification) {
        st = "verification_pending";
      } else if (amtPaid > 0 && effectiveDueAdjusted > 0) {
        st = "partial";
      } else if (overdueDays > 0 && effectiveDueAdjusted > 0) {
        st = "overdue";
      }

      combined.push({
        id: `unpaid-${item.id || idx}`,
        tenantId: tId,
        roomTenantId: parsed?.roomTenantId || item.roomTenantId || String(item.id || idx),
        tenantName: name,
        phone,
        roomNumber: room,
        monthlyRent: rent,
        amountPaid: amtPaid,
        amountDue: effectiveDueAdjusted,
        status: st,
        dueDate: `${String(dueInfo.dueDay).padStart(2, "0")} ${MONTH_NAMES[month - 1].slice(0, 3)} ${year}`,
        overdueDays,
        raw: item,
      });
    });

    // Fallback: Merge active property tenants if missing from dashboard
    if (tenantsQuery.data && Array.isArray(tenantsQuery.data)) {
      const existingTenantIds = new Set(combined.map((c) => c.tenantId));
      tenantsQuery.data.forEach((t: any, idx: number) => {
        const tId = t.id || t.tenantId;
        if (!tId || existingTenantIds.has(tId)) return;

        const rent = Number(t.monthlyRent || t.roomTenant?.monthlyRent || t.rent || 0);
        const name = t.name || t.tenantName || `Tenant #${idx + 1}`;
        const phone = String(t.phone || t.mobile || t.tenantPhone || "");
        const room = String(t.roomNumber || t.room_number || t.room?.roomNumber || "—");
        const roomTenantId = t.roomTenant?.id || t.roomTenantId || tId;

        const dueDayRaw = t.rentDueDate ?? t.dueDay ?? 5;
        const dueInfo = rentDueState(year, month, Number(dueDayRaw) || 5, t);
        const overdueDays = dueInfo.overdueDays;
        let amountDue = rent;
        if (dueInfo.startedThisMonth && dueInfo.start && rent > 0) {
          const lastDay = new Date(year, month, 0).getDate();
          const days = lastDay - dueInfo.start.getDate() + 1;
          if (days < lastDay) amountDue = Math.round((rent * days) / lastDay);
        }

        const cleanPhone = phone ? phone.replace(/\D/g, "").slice(-10) : "";
        const hasPendingVerification = verifications.some((v) => {
          if (v.status !== "pending" && v.status !== "pending_verification") return false;
          if (v.tenantId && tId && v.tenantId === tId) return true;
          if (cleanPhone && v.tenantPhone && v.tenantPhone.replace(/\D/g, "").slice(-10) === cleanPhone) return true;
          if (v.tenantName && name && v.tenantName.trim().toLowerCase() === name.trim().toLowerCase()) return true;
          return false;
        });

        let st: "paid" | "partial" | "pending" | "overdue" | "verification_pending" = "pending";
        if (hasPendingVerification) {
          st = "verification_pending";
        } else if (overdueDays > 0 && amountDue > 0) {
          st = "overdue";
        }

        combined.push({
          id: `property-tenant-${tId}`,
          tenantId: tId,
          roomTenantId,
          tenantName: name,
          phone,
          roomNumber: room,
          monthlyRent: rent,
          amountPaid: 0,
          amountDue,
          status: st,
          dueDate: `${String(dueInfo.dueDay).padStart(2, "0")} ${MONTH_NAMES[month - 1].slice(0, 3)} ${year}`,
          overdueDays,
          raw: t,
        });
      });
    }

    // Ensure all pending verifications have an entry in combined register if not already present
    pendingVerifications.forEach((v, vIdx) => {
      const vCleanPhone = v.tenantPhone ? v.tenantPhone.replace(/\D/g, "").slice(-10) : "";
      const alreadyPresent = combined.some((c) => {
        if (c.tenantId && v.tenantId && c.tenantId === v.tenantId) return true;
        if (vCleanPhone && c.phone && c.phone.replace(/\D/g, "").slice(-10) === vCleanPhone) return true;
        if (c.tenantName && v.tenantName && c.tenantName.trim().toLowerCase() === v.tenantName.trim().toLowerCase()) return true;
        return false;
      });

      if (!alreadyPresent) {
        const vRent = Number(v.amountClaimed || v.amount || 0);
        combined.push({
          id: `verification-${v.id || vIdx}`,
          tenantId: v.tenantId || `v-${v.id}`,
          roomTenantId: v.roomTenantId || v.tenantId || `rt-${v.id}`,
          tenantName: v.tenantName || "Tenant (Verification Pending)",
          phone: v.tenantPhone || "",
          roomNumber: String(v.roomNumber || (v.roomBed ? v.roomBed.split(/[\s·]/)[0] : "—")),
          monthlyRent: vRent,
          amountPaid: 0,
          amountDue: vRent,
          status: "verification_pending",
          dueDate: `05 ${MONTH_NAMES[month - 1].slice(0, 3)} ${year}`,
          overdueDays: 0,
          raw: v as any,
        });
      }
    });

    // Dedupe combined register by roomTenantId so multi-source rows never double-count
    const seenRoomTenantIds = new Set<string>();
    const deduped = combined.filter((row) => {
      const key = row.roomTenantId || row.tenantId || row.id;
      if (!key) return true;
      if (seenRoomTenantIds.has(key)) return false;
      seenRoomTenantIds.add(key);
      return true;
    });

    return deduped;
  }, [dashboard, tenantsQuery.data, month, year, verifications, pendingVerifications]);

  // Counts by status
  const counts = useMemo(() => {
    let paid = 0;
    let partial = 0;
    let pending = 0;
    let overdue = 0;
    let verification = 0;

    for (const r of registerRows) {
      if (r.status === "paid") {
        paid++;
      } else if (r.status === "partial") {
        partial++;
      } else if (r.status === "verification_pending") {
        verification++;
      } else if (r.status === "overdue") {
        overdue++;
      } else {
        pending++;
      }
    }

    return {
      all: registerRows.length,
      paid,
      partial,
      pending,
      overdue,
      verification: pendingVerifications.length,
    };
  }, [registerRows, pendingVerifications.length]);

  // Filtered & sorted register
  const filteredRows = useMemo(() => {
    const filtered = registerRows.filter((r) => {
      // Dues & Pending view: show all unpaid (pending, overdue, partial)
      if (statusFilter === "dues_all" || (isDuesRoute && statusFilter === "all")) {
        if (r.status !== "pending" && r.status !== "overdue" && r.status !== "partial") return false;
      } else {
        // Status filter
        if (statusFilter === "paid" && r.status !== "paid") return false;
        if (statusFilter === "partial" && r.status !== "partial") return false;
        if (statusFilter === "pending" && r.status !== "pending") return false;
        if (statusFilter === "overdue" && r.status !== "overdue") return false;
        if (statusFilter === "verification_pending" && r.status !== "verification_pending") return false;
      }

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const blob = `${r.tenantName} ${r.phone} ${r.roomNumber}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "name_asc") return a.tenantName.localeCompare(b.tenantName);
      if (sortBy === "room_asc") return String(a.roomNumber).localeCompare(String(b.roomNumber), undefined, { numeric: true });
      return b.amountDue - a.amountDue || b.overdueDays - a.overdueDays;
    });
  }, [registerRows, statusFilter, searchQuery, isDuesRoute, sortBy]);

  // Operational metrics — prefer backend totalCollectedThisPeriod and match Pending count/amount sets
  const totalCollected = useMemo(() => {
    const backendTotal = (dashboard as any)?.totalCollectedThisPeriod;
    if (backendTotal !== undefined && backendTotal !== null && Number.isFinite(Number(backendTotal))) {
      return Number(backendTotal);
    }
    return registerRows.reduce((sum, r) => sum + r.amountPaid, 0);
  }, [dashboard, registerRows]);

  const totalPending = useMemo(() => {
    return registerRows
      .filter((r) => r.status === "pending" || r.status === "partial")
      .reduce((sum, r) => sum + r.amountDue, 0);
  }, [registerRows]);

  const totalOverdue = useMemo(() => {
    return registerRows.filter((r) => r.status === "overdue").reduce((sum, r) => sum + r.amountDue, 0);
  }, [registerRows]);

  // Record Payment Submission
  const handleRecordPayment = async () => {
    if (!selectedPgId) {
      toast({ title: "Select a PG", variant: "destructive" });
      return;
    }
    const amt = parseFloat(amountPaid);
    if (!roomTenantId.trim() || !tenantId.trim() || !Number.isFinite(amt) || amt <= 0) {
      toast({ title: "Select tenant and enter a valid payment amount", variant: "destructive" });
      return;
    }

    try {
      const normalizedMethod = (paymentMode || "cash").toLowerCase().replace(/\s+/g, "_");
      await manualMut.mutateAsync({
        roomTenantId: roomTenantId.trim(),
        tenantId: tenantId.trim(),
        periodMonth: month,
        periodYear: year,
        amountPaid: amt,
        paymentMethod: normalizedMethod,
        reference: paymentReference.trim() || undefined,
        paidAt: paymentDate ? new Date(`${paymentDate}T12:00:00`).toISOString() : undefined,
        notes: [paymentNote.trim(), paymentDiscount ? `Discount ₹${paymentDiscount} (not counted as collected)` : ""].filter(Boolean).join(". ") || undefined,
      });

      toast({
        title: "Payment recorded successfully",
        description: `Credited ${formatINR(amt)} via ${normalizedMethod.toUpperCase()} to tenant register.`,
      });
      setManualPaymentOpen(false);
      setAmountPaid("");
      setPaymentReference("");
      setPaymentMode("cash");
      void rentQuery.refetch();
    } catch (e: any) {
      toast({
        title: "Could not record payment",
        description: e?.message || "Please check details and try again.",
        variant: "destructive",
      });
    }
  };

  // UTR Proof Approval via shared hook
  const handleApproveVerification = async (item: PaymentVerificationItem) => {
    await reviewPayment.approve(item);
  };

  // UTR Proof Rejection via shared hook
  const handleRejectVerification = async () => {
    if (!activeVerification) return;
    await reviewPayment.reject(activeVerification);
  };

  // Export to CSV (R7-16: plain numbers, DD-MMM-YYYY dates, native Documents/PG Ease save + share)
  const handleExportCSV = () => {
    if (filteredRows.length === 0) return;
    const headers = ["Tenant", "Phone", "Room", "Monthly Rent", "Paid", "Due", "Status", "Due Date"];
    const csv = buildCsvString(
      headers,
      filteredRows.map((r) => [
        r.tenantName,
        r.phone,
        r.roomNumber,
        Number(r.monthlyRent || 0),
        Number(r.amountPaid || 0),
        Number(r.amountDue || 0),
        r.status,
        r.dueDate ? formatDate(r.dueDate) : "",
      ]),
    );
    void saveAndShareFile({
      filename: `Rent_Register_${MONTH_NAMES[month - 1]}_${year}.csv`,
      mime: "text/csv;charset=utf-8;",
      data: csv,
    });
  };

  // Open Passbook for row
  const openPassbook = (row: any) => {
    setSelectedPassbookTenant(row);
    setPassbookDrawerOpen(true);
  };

  // Reset all filters for History ledger
  const handleResetHistoryFilters = () => {
    setHistorySearch("");
    setHistoryStatus("all");
    setHistoryMonth("all");
    setHistoryYear("all");
    setHistoryStartDate("");
    setHistoryEndDate("");
    setHistorySortBy("paidAt");
    setHistorySortOrder("desc");
    setHistoryPage(1);
  };

  // Export History Ledger to CSV (R7-16)
  const handleExportHistoryCSV = () => {
    const items = historyRows;
    if (items.length === 0) return;
    const headers = [
      "Receipt ID",
      "Payment Date",
      "Tenant Name",
      "Tenant Phone",
      "Room Number",
      "Period Month",
      "Period Year",
      "Amount Paid",
      "Rent Amount",
      "Payment Method",
      "Reference / UTR",
      "Status",
    ];
    const csv = buildCsvString(
      headers,
      items.map((r) => [
        r.id,
        r.paidAt ? formatDate(r.paidAt) : "",
        r.tenantName || "",
        exportPhone(r.tenantPhone),
        r.roomNumber || "",
        MONTH_NAMES[r.periodMonth - 1] || r.periodMonth,
        r.periodYear,
        Number(r.amountPaid || 0),
        Number(r.rentAmount || 0),
        r.paymentMethod || "",
        r.reference || "",
        exportStatusLabel(collectionDisplayStatus(r)),
      ]),
    );
    void saveAndShareFile({
      filename: `Payment_History_${selectedPg?.name?.replace(/\s+/g, "_") || "PG"}_${new Date().toISOString().slice(0, 10)}.csv`,
      mime: "text/csv;charset=utf-8;",
      data: csv,
    });
  };

  // Open Receipt Modal
  const handleOpenReceipt = (item: RentCollectionHistoryItem) => {
    setSelectedReceipt(item);
    setReceiptModalOpen(true);
  };

  // Copy helper
  const copyToClipboard = (text: string, label: string = "Reference") => {
    navigator.clipboard.writeText(text);
    toast({
      title: `${label} copied to clipboard`,
      description: text,
    });
  };

  const handleMobileRentSubTab = (t: RentMobileSubTab) => {
    setMobileRentSubTab(t);
    if (t === "history" || t === "recent") {
      setActiveTab("history");
    } else if (t === "review") {
      setActiveTab("register");
      setStatusFilter("verification_pending");
    } else if (t === "dues") {
      setActiveTab("register");
      setStatusFilter("dues_all");
    } else if (t === "register") {
      setActiveTab("register");
      setStatusFilter("all");
    }
  };

  const todayIso = new Date().toISOString().split("T")[0];
  const collectedToday = useMemo(() => {
    return historyRows.reduce((sum: number, item: any) => {
      const dt = String(item.paidAt || item.createdAt || "").split("T")[0];
      return dt === todayIso ? sum + (Number(item.amountPaid) || 0) : sum;
    }, 0);
  }, [historyRows, todayIso]);

  return (
    <CanAccessPage permission="account_view_dues">
      <MobileRentHeaderSection
        collectedToday={collectedToday}
        monthlyRevenue={totalCollected}
        activeSubTab={mobileRentSubTab}
        onChangeSubTab={handleMobileRentSubTab}
        reviewCount={counts.verification}
        duesCount={counts.pending + counts.overdue + counts.partial}
        onReceiveClick={() => handleOpenRecordPayment()}
        onSendRemindersClick={() => handleMobileRentSubTab("dues")}
        transactions={historyRows}
      />
      <Dialog open={billingOpen} onOpenChange={setBillingOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rent dues and billing rules</DialogTitle>
            <p className="text-xs text-muted-foreground">Set the monthly due day, grace period, and late fee.</p>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="rent-due-day">Rent due day</Label>
              <Input id="rent-due-day" type="number" min={1} max={28} value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rent-grace">Grace period (days)</Label>
              <Input id="rent-grace" type="number" min={0} max={15} value={graceDays} onChange={(e) => setGraceDays(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rent-late-fee">Late fee (₹)</Label>
              <Input id="rent-late-fee" type="number" min={0} value={lateFee} onChange={(e) => setLateFee(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => {
              localStorage.setItem("pgease_rent_due_day", dueDay || "5");
              localStorage.setItem("pgease_rent_grace_days", graceDays || "0");
              localStorage.setItem("pgease_rent_late_fee", lateFee || "0");
              if (selectedPgId) {
                void createOps(selectedPgId, "billing_rules", {
                  dueDay: Number(dueDay) || 5,
                  graceDays: Number(graceDays) || 0,
                  lateFee: Number(lateFee) || 0,
                }).then(() => toast({ title: "Billing rules saved" }))
                  .catch(() => toast({ title: "Saved on this device only", variant: "destructive" }));
              } else {
                toast({ title: "Billing rules saved" });
              }
              setBillingOpen(false);
            }}>Save rules</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className={cn("space-y-4 pb-8 max-w-7xl", mobileRentSubTab === "recent" ? "hidden md:block" : "px-3 pt-0 md:px-0 md:pt-0")}>
        {/* Main Header */}
        <PageHeader
          className="hidden md:block"
          title={
            activeTab === "history"
              ? "Payment History Ledger"
              : isDuesRoute
                ? "Dues & Pending Rent"
                : "Rent & Payments"
          }
          description={
            activeTab === "history"
              ? `Complete historical audit log of all rent and dues transactions collected for ${selectedPg?.name || "your PG"}.`
              : isDuesRoute
                ? `Dedicated ledger of unpaid, overdue, and pending rent collections for ${MONTH_NAMES[month - 1]} ${year}.`
                : `Rent register, verification queue and payment ledger for ${MONTH_NAMES[month - 1]} ${year}.`
          }
          actions={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="Rent billing rules"
                title="Billing rules"
                onClick={() => setBillingOpen(true)}
              >
                <Settings className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => navigate("/finance")}
              >
                <IndianRupee className="h-4 w-4" /> Finance
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => handleOpenRecordPayment()}
                disabled={!selectedPgId}
              >
                <IndianRupee className="h-4 w-4" /> Record payment
              </Button>
            </div>
          }
        />

        {/* Single unified tab bar for the whole Rent section (Recent, Register, Dues, Review) */}
        <div className="hidden md:flex items-center justify-between gap-3">
          <Tabs
            tabs={[
              { id: "recent" as const, label: "Recent" },
              { id: "register" as const, label: "Register" },
              { id: "dues" as const, label: "Dues", badge: counts.pending + counts.overdue + counts.partial },
              { id: "review" as const, label: "Review", badge: pendingVerifications.length },
            ]}
            value={
              activeTab === "history"
                ? "recent"
                : statusFilter === "verification_pending"
                  ? "review"
                  : isDuesRoute || statusFilter === "dues_all"
                    ? "dues"
                    : "register"
            }
            onChange={(id) => handleMobileRentSubTab(id)}
          />
          <MonthSelector
            month={month}
            year={year}
            onChange={(m, y) => {
              setMonth(m);
              setYear(y);
            }}
          />
        </div>

        {/* Canonical Rent → Review screen */}
        {activeTab === "register" && statusFilter === "verification_pending" ? (
          <PaymentApprovalsPage embedded />
        ) : activeTab === "register" && (
          <div className="space-y-5">
            {/* Operational Metrics (ms-tile + IconTile vertical layout matching Recent tab) */}
            <div className="hidden md:grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div className="ms-tile flex flex-col items-start gap-2 p-3.5">
                <IconTile tone="teal" icon={<CheckCircle2 className="h-4 w-4" />} />
                <div className="min-w-0 w-full">
                  <div className="text-[11px] font-medium text-[var(--ms-ink-3)] truncate">
                    Collected ({MONTH_NAMES[month - 1].slice(0, 3)})
                  </div>
                  <div className="text-base font-bold text-[var(--ms-ink)] tabular-nums truncate">
                    {rentQuery.isLoading ? "—" : formatINR(totalCollected)}
                  </div>
                  <div className="text-[11px] text-[var(--ms-ink-3)] truncate">
                    {counts.paid} paid of {counts.all} tenants
                  </div>
                </div>
              </div>

              <div className="ms-tile flex flex-col items-start gap-2 p-3.5">
                <IconTile tone={counts.pending > 0 ? "amber" : "indigo"} icon={<Clock className="h-4 w-4" />} />
                <div className="min-w-0 w-full">
                  <div className="text-[11px] font-medium text-[var(--ms-ink-3)] truncate">
                    Pending ({MONTH_NAMES[month - 1].slice(0, 3)})
                  </div>
                  <div className="text-base font-bold text-[var(--ms-ink)] tabular-nums truncate">
                    {rentQuery.isLoading ? "—" : formatINR(totalPending)}
                  </div>
                  <div className="text-[11px] text-[var(--ms-ink-3)] truncate">
                    {counts.pending + counts.partial} pending
                  </div>
                </div>
              </div>

              <div className="ms-tile flex flex-col items-start gap-2 p-3.5">
                <IconTile tone={counts.overdue > 0 ? "rose" : "indigo"} icon={<AlertCircle className="h-4 w-4" />} />
                <div className="min-w-0 w-full">
                  <div className="text-[11px] font-medium text-[var(--ms-ink-3)] truncate">
                    Overdue rent
                  </div>
                  <div className="text-base font-bold text-[var(--ms-ink)] tabular-nums truncate">
                    {rentQuery.isLoading ? "—" : formatINR(totalOverdue)}
                  </div>
                  <div className="text-[11px] text-[var(--ms-ink-3)] truncate">
                    {counts.overdue} tenant{counts.overdue === 1 ? "" : "s"} overdue
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter("verification_pending");
                  const el = document.getElementById("verification-queue");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }}
                className="ms-tile flex flex-col items-start gap-2 p-3.5 text-left cursor-pointer"
              >
                <IconTile tone={pendingVerifications.length > 0 ? "amber" : "indigo"} icon={<ShieldCheck className="h-4 w-4" />} />
                <div className="min-w-0 w-full">
                  <div className="text-[11px] font-medium text-[var(--ms-ink-3)] truncate">
                    Verification queue
                  </div>
                  <div className="text-base font-bold text-[var(--ms-ink)] tabular-nums truncate">
                    {pendingVerifications.length}
                  </div>
                  <div className="text-[11px] text-[var(--ms-ink-3)] truncate">
                    Manual UTR proofs
                  </div>
                </div>
              </button>
            </div>

            {/* One Filter Bar: Search + Filters button + More (Export CSV) */}
            <div className="flex items-center gap-2">
              <SearchInput
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tenant, room or phone…"
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 px-3 text-xs shrink-0"
                onClick={() => {
                  setDraftStatus(statusFilter);
                  setDraftMonth(month);
                  setDraftYear(year);
                  setDraftSort(sortBy);
                  setFilterSheetOpen(true);
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
              </Button>
              <ActionMenu
                items={[
                  {
                    label: "Export CSV",
                    icon: <Download className="h-3.5 w-3.5" />,
                    onClick: handleExportCSV,
                    disabled: filteredRows.length === 0,
                  },
                ]}
              />
            </div>

            {/* Status options are inside the Filters sheet (no duplicate chip row) */}

            <FilterSheet
              open={filterSheetOpen}
              onClose={() => setFilterSheetOpen(false)}
              title="Filter Rent & Dues"
              onReset={() => {
                const now = new Date();
                setStatusFilter(isDuesRoute || mobileRentSubTab === "dues" ? "dues_all" : "all");
                setMonth(now.getMonth() + 1);
                setYear(now.getFullYear());
                setSortBy("due_desc");
                setFilterSheetOpen(false);
              }}
              onApply={() => {
                setStatusFilter(draftStatus);
                setMonth(draftMonth);
                setYear(draftYear);
                setSortBy(draftSort);
                setFilterSheetOpen(false);
              }}
            >
              <div>
                <Label className="text-xs font-semibold text-[var(--gray-700)] mb-2 block">Status</Label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: "all", label: "All Tenants" },
                    { value: "dues_all", label: "All Unpaid Dues" },
                    { value: "pending", label: "Pending" },
                    { value: "overdue", label: "Overdue" },
                    { value: "partial", label: "Partial" },
                    { value: "paid", label: "Paid" },
                    { value: "verification_pending", label: "Verification" },
                  ].map((opt) => {
                    const active = draftStatus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDraftStatus(opt.value)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                          active
                            ? "border-[#008080] bg-[#008080] text-white shadow-xs"
                            : "border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink-2)] hover:border-[#008080]/40",
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <Label className="text-xs font-semibold text-[var(--gray-700)] mb-2 block">Sort By</Label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: "due_desc", label: "Highest Due First" },
                    { value: "name_asc", label: "Tenant Name (A–Z)" },
                    { value: "room_asc", label: "Room Number" },
                  ].map((opt) => {
                    const active = draftSort === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDraftSort(opt.value as any)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                          active
                            ? "border-[#008080] bg-[#008080] text-white shadow-xs"
                            : "border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink-2)] hover:border-[#008080]/40",
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </FilterSheet>

            {statusFilter === "verification_pending" ? (
              <div id="verification-queue" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 dark:bg-teal-950/30 dark:border-teal-800/60 px-3.5 py-2.5">
                  <div className="text-xs text-[var(--gray-700)] dark:text-slate-200">
                    <span className="font-semibold">Dedicated Payment Approvals</span> — View To verify, Approved &amp; Rejected tabs with full history.
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs font-semibold border-teal-300 text-[#008080] hover:bg-teal-100/60"
                    onClick={() => navigate("/payment-approvals")}
                  >
                    Open Payment Approvals
                  </Button>
                </div>

                {/* If filteredVerifications is empty */}
                {filteredVerifications.length === 0 ? (
                  <EmptyState
                    title={pendingVerifications.length === 0 ? "All payment proofs are verified" : "No payment proofs match your search"}
                    description={
                      pendingVerifications.length === 0
                        ? "There are currently no tenant-submitted UTR numbers or cash handover claims awaiting approval."
                        : `No pending verification records match "${searchQuery}".`
                    }
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSearchQuery("");
                          setStatusFilter(isDuesRoute ? "dues_all" : "all");
                        }}
                      >
                        {pendingVerifications.length === 0 ? `Show all ${isDuesRoute ? "dues" : "tenants"}` : "Clear search"}
                      </Button>
                    }
                  />
                ) : (
                  <>
                    {/* Mobile Card List for Verification Desk */}
                    <div className="space-y-3 md:hidden">
                      {filteredVerifications.map((item) => {
                        const isCash =
                          item.paymentMethod?.toUpperCase() === "CASH" ||
                          item.utrNumber === "CASH_HANDOVER" ||
                          item.utr === "CASH_HANDOVER" ||
                          Boolean(item.notes && item.notes.toLowerCase().includes("cash"));
                        const amount = item.amountClaimed || item.amount || 0;
                        const utrVal = item.utrNumber || item.utr;

                        return (
                          <div
                            key={item.id}
                            className="bg-white border border-[var(--gray-200)] rounded-xl p-4 shadow-sm space-y-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold text-[var(--gray-900)]">{item.tenantName}</h4>
                                <p className="text-xs text-[var(--gray-500)] mt-0.5">
                                  {item.roomBed || (item.roomNumber ? `Room ${item.roomNumber}` : "Room —")} · {item.tenantPhone || "No phone"}
                                </p>
                              </div>
                              <span
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold border",
                                  isCash
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                                )}
                              >
                                {isCash ? "💵 Cash Handover" : "📱 Direct UPI"}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 bg-[var(--gray-50)] rounded-lg p-2.5 text-xs">
                              <div>
                                <span className="text-[var(--gray-500)] block text-[10px] uppercase font-bold tracking-wider">
                                  Claimed Amount
                                </span>
                                <span className="text-base font-extrabold text-[var(--gray-900)] tabular-nums">
                                  {formatINR(amount)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[var(--gray-500)] block text-[10px] uppercase font-bold tracking-wider">
                                  Submitted
                                </span>
                                <span className="text-xs font-medium text-[var(--gray-700)] tabular-nums">
                                  {formatDate(item.submittedAt || item.submittedDate)}
                                </span>
                              </div>
                              {!isCash && (
                                <div className="col-span-2 pt-1 border-t border-[var(--gray-200)] flex items-center justify-between">
                                  <div>
                                    <span className="text-[var(--gray-500)] text-[10px] font-bold block">UTR / Ref:</span>
                                    <span className="font-mono text-xs font-bold text-[var(--brand-700)] select-all">
                                      {utrVal || "—"}
                                    </span>
                                  </div>
                                  {utrVal && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 text-[11px] px-2 text-[var(--gray-600)]"
                                      onClick={() => {
                                        navigator.clipboard.writeText(utrVal);
                                        toast({ title: "UTR copied to clipboard" });
                                      }}
                                    >
                                      <Copy className="h-3 w-3 mr-1" /> Copy
                                    </Button>
                                  )}
                                </div>
                              )}
                              {item.notes && (
                                <div className="col-span-2 pt-1 border-t border-[var(--gray-200)]">
                                  <span className="text-[var(--gray-500)] text-[10px] font-bold block">Tenant Note:</span>
                                  <span className="text-[11px] text-[var(--gray-800)] italic">{item.notes}</span>
                                </div>
                              )}
                            </div>

                            {/* Screenshot Thumbnail if available */}
                            {item.screenshotUrl && (
                              <div
                                onClick={() => {
                                  setActiveVerification(item);
                                  setVerificationDrawerOpen(true);
                                }}
                                className="flex items-center gap-3 p-2 border border-[var(--gray-200)] rounded-lg bg-[var(--gray-50)] cursor-pointer hover:bg-[var(--gray-100)] transition"
                              >
                                <img
                                  src={item.screenshotUrl}
                                  alt="Screenshot"
                                  className="h-12 w-12 object-cover rounded-md border shrink-0 bg-white"
                                />
                                <div className="flex-1 min-w-0">
                                  <span className="text-xs font-semibold text-[var(--gray-800)] flex items-center gap-1">
                                    <ImageIcon className="h-3.5 w-3.5 text-primary" /> View Payment Screenshot
                                  </span>
                                  <span className="text-[11px] text-[var(--gray-500)] block truncate">
                                    Tap to inspect receipt & UTR proof
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Action Buttons */}
                            <div className="flex items-center gap-2 pt-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="flex-1 text-xs text-[#B42318] hover:bg-[#FEF1F0] hover:text-[#B42318] border-red-200 h-9"
                                onClick={() => {
                                  setActiveVerification(item);
                                  setRejectModalOpen(true);
                                }}
                                disabled={isApproving || isRejecting}
                              >
                                <X className="h-3.5 w-3.5 mr-1" /> Reject
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="px-2.5 h-9 text-xs"
                                onClick={() => {
                                  setActiveVerification(item);
                                  setVerificationDrawerOpen(true);
                                }}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" /> Details
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                className="flex-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-9"
                                onClick={() => handleApproveVerification(item)}
                                disabled={isApproving || isRejecting}
                              >
                                {isApproving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5 mr-1" />}
                                Approve
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table View for Verification Desk */}
                    <div className="hidden md:block bg-white border border-[var(--gray-200)] rounded-xl overflow-hidden shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[var(--gray-50)] border-b border-[var(--gray-200)] text-[var(--gray-600)] uppercase font-semibold text-[11px] tracking-wider">
                            <tr>
                              <th className="py-3 px-4">Tenant</th>
                              <th className="py-3 px-4">Room / Bed</th>
                              <th className="py-3 px-4">Mode</th>
                              <th className="py-3 px-4">UTR / Reference</th>
                              <th className="py-3 px-4 text-right">Claimed Amount</th>
                              <th className="py-3 px-4">Submitted Date</th>
                              <th className="py-3 px-4 text-center">Receipt Proof</th>
                              <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--gray-100)] text-[var(--gray-800)]">
                            {filteredVerifications.map((item) => {
                              const isCash =
                                item.paymentMethod?.toUpperCase() === "CASH" ||
                                item.utrNumber === "CASH_HANDOVER" ||
                                item.utr === "CASH_HANDOVER" ||
                                Boolean(item.notes && item.notes.toLowerCase().includes("cash"));
                              const amount = item.amountClaimed || item.amount || 0;
                              const utrVal = item.utrNumber || item.utr;

                              return (
                                <tr key={item.id} className="hover:bg-[var(--gray-50)]/70 transition-colors">
                                  <td className="py-3.5 px-4">
                                    <div className="flex items-center gap-2.5">
                                      <div className="h-8 w-8 rounded-full bg-[var(--brand-50)] text-[var(--brand-700)] flex items-center justify-center font-bold text-xs shrink-0">
                                        {item.tenantName ? item.tenantName.charAt(0).toUpperCase() : "T"}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="font-semibold text-[var(--gray-900)] text-xs truncate">
                                          {item.tenantName}
                                        </div>
                                        <div className="text-[11px] text-[var(--gray-500)] tabular-nums">
                                          {item.tenantPhone || "No phone"}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 font-medium text-[var(--gray-700)]">
                                    {item.roomBed || (item.roomNumber ? `Room ${item.roomNumber}` : "—")}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span
                                      className={cn(
                                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border",
                                        isCash
                                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                          : "bg-teal-50 text-teal-800 border-teal-200"
                                      )}
                                    >
                                      {isCash ? "💵 Cash" : "📱 Direct UPI"}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    {isCash ? (
                                      <span className="text-[11px] text-[var(--gray-500)] italic">
                                        {item.notes || "Cash handover to owner/manager"}
                                      </span>
                                    ) : (
                                      <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[var(--brand-700)] bg-[var(--brand-50)] px-2 py-1 rounded border border-[var(--brand-100)]">
                                        <span>{utrVal || "—"}</span>
                                        {utrVal && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              navigator.clipboard.writeText(utrVal);
                                              toast({ title: "UTR copied to clipboard" });
                                            }}
                                            className="text-[var(--gray-500)] hover:text-black transition"
                                            title="Copy UTR"
                                          >
                                            <Copy className="h-3 w-3" />
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 text-right font-extrabold text-sm text-[var(--gray-900)] tabular-nums">
                                    {formatINR(amount)}
                                  </td>
                                  <td className="py-3.5 px-4 text-[11px] text-[var(--gray-600)] tabular-nums">
                                    {formatDate(item.submittedAt || item.submittedDate)}
                                  </td>
                                  <td className="py-3.5 px-4 text-center">
                                    {item.screenshotUrl ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveVerification(item);
                                          setVerificationDrawerOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 text-xs text-primary font-semibold hover:underline"
                                      >
                                        <img
                                          src={item.screenshotUrl}
                                          alt="Proof thumbnail"
                                          className="h-8 w-8 object-cover rounded border border-[var(--gray-300)]"
                                        />
                                        <span>View</span>
                                      </button>
                                    ) : (
                                      <span className="text-[11px] text-[var(--gray-400)] italic">
                                        {isCash ? "Handover report" : "UTR only"}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 text-xs text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                                        onClick={() => {
                                          setActiveVerification(item);
                                          setVerificationDrawerOpen(true);
                                        }}
                                        title="View full proof details"
                                      >
                                        <Eye className="h-3.5 w-3.5 mr-1" /> View
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-8 text-xs text-[#B42318] hover:bg-[#FEF1F0] hover:text-[#B42318] border-red-200"
                                        onClick={() => {
                                          setActiveVerification(item);
                                          setRejectModalOpen(true);
                                        }}
                                        disabled={isApproving || isRejecting}
                                      >
                                        <X className="h-3.5 w-3.5 mr-1" /> Reject
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
                                        onClick={() => handleApproveVerification(item)}
                                        disabled={isApproving || isRejecting}
                                      >
                                        {isApproving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5 mr-1" />}
                                        Approve
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                {filteredRows.length === 0 ? (
                  <EmptyState
                    title={filteredRows.length === 0 && (statusFilter !== "all" && statusFilter !== "dues_all") ? "No tenants match this filter" : (registerRows.length === 0 ? "No rent entries for this month" : "No tenants match this filter")}
                    description={
                      registerRows.length === 0
                        ? `There are no tenant records active for ${MONTH_NAMES[month - 1]} ${year}.`
                        : "All tenants are settled or there are no records for this status."
                    }
                    action={
                      statusFilter !== "all" && statusFilter !== "dues_all" ? (
                        <Button variant="secondary" size="sm" onClick={() => setStatusFilter(isDuesRoute ? "dues_all" : "all")}>
                          Show all {isDuesRoute ? "dues" : "tenants"}
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredRows.map((row) => {
                      const initials = row.tenantName
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase())
                        .join("") || "T";
                      const bedNum = (row.raw as any)?.bedNumber || (row.raw as any)?.bedName || "";
                      const tone =
                        row.status === "paid"
                          ? "success"
                          : row.status === "overdue"
                            ? "error"
                            : row.status === "verification_pending" || row.status === "partial"
                              ? "pending"
                              : "neutral";
                      const statusLabel =
                        row.status === "paid"
                          ? "Paid"
                          : row.status === "verification_pending"
                            ? "UTR Review"
                            : row.status === "partial"
                              ? `Partial (${formatINR(row.amountPaid)})`
                              : row.status === "overdue"
                                ? `Overdue ${row.overdueDays}d`
                                : "Pending";

                      return (
                        <div
                          key={row.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => navigate(`/tenants/${row.tenantId}?tab=rentbook`)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              navigate(`/tenants/${row.tenantId}?tab=rentbook`);
                            }
                          }}
                          className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-4 shadow-xs hover:border-[var(--ms-brand-600-a40)] active:scale-[0.99] transition-all flex flex-col justify-between gap-3 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="h-10 w-10 rounded-full bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] border border-[var(--ms-brand-100)] flex items-center justify-center font-semibold text-xs shrink-0">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[14.5px] font-semibold text-[var(--ms-ink)] truncate">{row.tenantName}</p>
                                <p className="text-[12.5px] text-[var(--ms-ink-3)] truncate">
                                  {row.roomNumber !== "—" ? `Room ${row.roomNumber}${bedNum ? ` · Bed ${bedNum}` : ""}` : "Unassigned"}
                                  {row.dueDate ? ` · Due ${formatDate(row.dueDate)}` : ""}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0 flex flex-col items-end gap-1">
                              <span className={cn("text-[15px] font-semibold tabular-nums", row.amountDue > 0 ? "text-[var(--ms-error)]" : "text-[var(--ms-success)]")}>
                                {formatINR(row.amountDue > 0 ? row.amountDue : row.monthlyRent)}
                              </span>
                              <Chip label={statusLabel} tone={tone} />
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-2 pt-2.5 border-t border-[var(--ms-divider)]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {row.status === "verification_pending" ? (
                              <Button
                                type="button"
                                size="sm"
                                className="flex-1 h-9 text-xs bg-amber-600 hover:bg-amber-700 text-white rounded-xl"
                                onClick={() => {
                                  const v = verifications.find((item) => item.tenantId === row.tenantId || item.tenantName.toLowerCase() === row.tenantName.toLowerCase());
                                  if (v) {
                                    setActiveVerification(v);
                                    setVerificationDrawerOpen(true);
                                  }
                                }}
                              >
                                Review UTR
                              </Button>
                            ) : row.status !== "paid" ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  className="flex-1 h-9 text-xs gap-1.5 rounded-xl bg-[var(--ms-brand-600)] hover:bg-[var(--ms-brand-700)] text-white"
                                  onClick={() => handleOpenRecordPayment(row)}
                                >
                                  <Check className="h-3.5 w-3.5" /> Mark Paid
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  aria-label={`Send WhatsApp reminder to ${row.tenantName}`}
                                  title="Send WhatsApp reminder"
                                  className="h-9 w-9 rounded-xl shrink-0"
                                  onClick={() => handleSendWhatsAppReminder(row)}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
        )}
      </div>
    )}

        {/* TAB 2: Payment History Ledger (GET /api/property-owners/properties/{propertyId}/rent-collections/history) */}
        {activeTab === "history" && (
          <div className="space-y-4">
            {/* R7-08: Mobile Card Rows + Filter Sheet */}
            <div className="md:hidden space-y-3">
              <StatTileGrid cols={2}>
                <StatTile
                  compact
                  tone="success"
                  icon={<IndianRupee className="h-4 w-4" />}
                  value={formatINR(historyQuery.data?.summary?.totalAmountCollected || 0)}
                  label="Collected this period"
                />
                <StatTile
                  compact
                  tone="teal"
                  icon={<Receipt className="h-4 w-4" />}
                  value={String(historyQuery.data?.pagination?.total ?? 0)}
                  label="Transactions"
                />
              </StatTileGrid>

              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <SearchInput
                    value={historySearch}
                    onChange={(e) => {
                      setHistorySearch(e.target.value);
                      setHistoryPage(1);
                    }}
                    placeholder="Search tenant, room, UTR"
                    className="w-full"
                  />
                </div>
                <FilterButton
                  activeCount={
                    (historyStatus !== "all" ? 1 : 0) +
                    (historyMonth !== "all" ? 1 : 0) +
                    (historyYear !== "all" ? 1 : 0) +
                    (historySortOrder !== "desc" ? 1 : 0)
                  }
                  onClick={() => setHistoryFilterOpen(true)}
                />
                <button
                  type="button"
                  onClick={handleExportHistoryCSV}
                  disabled={!historyRows.length}
                  aria-label="Export payment history CSV"
                  className="ms-tile h-11 w-11 flex items-center justify-center text-[var(--ms-ink-2)] disabled:opacity-40 shrink-0 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>

              {historyQuery.isLoading ? (
                <SkeletonCardList count={4} />
              ) : historyRows.length === 0 ? (
                <MobileCard>
                  <MascotEmptyState
                    variant="empty"
                    title="No payment records"
                    message={
                      historySearch || historyStatus !== "all" || historyMonth !== "all" || historyYear !== "all"
                        ? "No transactions match your filters."
                        : "Rent payments logged for this PG will appear here."
                    }
                    actionLabel={
                      historySearch || historyStatus !== "all" || historyMonth !== "all" || historyYear !== "all"
                        ? "Clear filters"
                        : undefined
                    }
                    onAction={
                      historySearch || historyStatus !== "all" || historyMonth !== "all" || historyYear !== "all"
                        ? handleResetHistoryFilters
                        : undefined
                    }
                  />
                </MobileCard>
              ) : (
                <div className="space-y-2.5">
                  {historyRows.map((row: RentCollectionHistoryItem) => {
                    const disp = collectionDisplayStatus(row);
                    const statusTone =
                      disp === "paid"
                        ? "success"
                        : disp === "partial"
                          ? "pending"
                          : disp === "rejected"
                            ? "error"
                            : "info";
                    const periodStr =
                      row.periodMonth && row.periodYear
                        ? `${MONTH_NAMES[row.periodMonth - 1]?.slice(0, 3) || row.periodMonth} ${row.periodYear}`
                        : "";
                    return (
                      <DataRowCard
                        key={row.id}
                        left={<Avatar name={row.tenantName || "Tenant"} size={40} />}
                        title={row.tenantName || "Tenant"}
                        subtitle={`${row.roomNumber ? `Room ${row.roomNumber}` : "Unassigned"}${periodStr ? ` · ${periodStr}` : ""}${row.paymentMethod ? ` · ${row.paymentMethod}` : ""}`}
                        date={row.paidAt ? <DatePill date={row.paidAt} /> : undefined}
                        rightValue={formatINR(row.amountPaid)}
                        status={<StatusChip label={exportStatusLabel(disp)} tone={statusTone} />}
                        onClick={() => handleOpenReceipt(row)}
                      />
                    );
                  })}
                </div>
              )}

              <BottomSheet
                open={historyFilterOpen}
                onClose={() => setHistoryFilterOpen(false)}
                title="Filter payment history"
                footer={
                  <div className="grid grid-cols-2 gap-2.5">
                    <OutlineButton
                      type="button"
                      onClick={() => {
                        handleResetHistoryFilters();
                        setHistoryFilterOpen(false);
                      }}
                    >
                      Reset
                    </OutlineButton>
                    <PrimaryButton type="button" onClick={() => setHistoryFilterOpen(false)}>
                      Apply
                    </PrimaryButton>
                  </div>
                }
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-semibold text-[var(--ms-ink-3)]">Status</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["all", "paid", "partial", "pending"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setHistoryStatus(st);
                            setHistoryPage(1);
                          }}
                          className={cn(
                            "h-10 rounded-xl border text-[13px] font-medium capitalize cursor-pointer",
                            historyStatus === st
                              ? "bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] border-[var(--ms-brand-600-a40)]"
                              : "bg-[var(--ms-card)] text-[var(--ms-ink-2)] border-[var(--ms-border)]",
                          )}
                        >
                          {st === "all" ? "All statuses" : st}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-semibold text-[var(--ms-ink-3)]">Month</label>
                      <select
                        value={historyMonth}
                        onChange={(e) => {
                          setHistoryMonth(e.target.value);
                          setHistoryPage(1);
                        }}
                        className="w-full h-10 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] px-3 text-[13px]"
                      >
                        <option value="all">All Months</option>
                        {MONTH_NAMES.map((mName, idx) => (
                          <option key={idx + 1} value={String(idx + 1)}>
                            {mName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-semibold text-[var(--ms-ink-3)]">Year</label>
                      <select
                        value={historyYear}
                        onChange={(e) => {
                          setHistoryYear(e.target.value);
                          setHistoryPage(1);
                        }}
                        className="w-full h-10 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] px-3 text-[13px]"
                      >
                        <option value="all">All Years</option>
                        {[2024, 2025, 2026, 2027].map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-semibold text-[var(--ms-ink-3)]">Sort order</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setHistorySortOrder("desc")}
                        className={cn(
                          "h-10 rounded-xl border text-[13px] font-medium cursor-pointer",
                          historySortOrder === "desc"
                            ? "bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] border-[var(--ms-brand-600-a40)]"
                            : "bg-[var(--ms-card)] text-[var(--ms-ink-2)] border-[var(--ms-border)]",
                        )}
                      >
                        Newest first
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistorySortOrder("asc")}
                        className={cn(
                          "h-10 rounded-xl border text-[13px] font-medium cursor-pointer",
                          historySortOrder === "asc"
                            ? "bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] border-[var(--ms-brand-600-a40)]"
                            : "bg-[var(--ms-card)] text-[var(--ms-ink-2)] border-[var(--ms-border)]",
                        )}
                      >
                        Oldest first
                      </button>
                    </div>
                  </div>
                </div>
              </BottomSheet>
            </div>

            {/* Desktop Historical Summary Metrics + Table */}
            <div className="hidden md:block space-y-4">
            {/* Historical Summary Metrics */}
            <div className="hidden md:grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <MetricDisplay
                label="Total collected"
                value={formatINR(historyQuery.data?.summary?.totalAmountCollected || 0)}
                subText={`${historyQuery.data?.pagination?.total || 0} total transactions recorded`}
                tone="success"
                loading={historyQuery.isLoading}
              />
              <MetricDisplay
                label="Transactions logged"
                value={historyQuery.data?.pagination?.total ?? 0}
                subText={`Page ${historyPage} of ${historyQuery.data?.pagination?.totalPages || 1}`}
                tone="default"
                loading={historyQuery.isLoading}
              />
              <MetricDisplay
                label="Status filter"
                value={
                  historyStatus === "all"
                    ? "All Statuses"
                    : historyStatus.toUpperCase()
                }
                subText={
                  historyStatus === "paid"
                    ? "Fully cleared payments"
                    : historyStatus === "partial"
                    ? "Partially paid rent"
                    : historyStatus === "pending"
                    ? "Unsettled dues"
                    : "Showing all records"
                }
                tone={historyStatus === "paid" ? "success" : historyStatus === "partial" ? "warning" : "default"}
              />
              <MetricDisplay
                label="Rent period"
                value={
                  historyMonth !== "all" && historyYear !== "all"
                    ? `${MONTH_NAMES[parseInt(historyMonth, 10) - 1].slice(0, 3)} ${historyYear}`
                    : historyYear !== "all"
                    ? `Year ${historyYear}`
                    : historyMonth !== "all"
                    ? `${MONTH_NAMES[parseInt(historyMonth, 10) - 1]}`
                    : "All Periods"
                }
                subText={historyStartDate || historyEndDate ? `${historyStartDate || "Start"} to ${historyEndDate || "End"}` : "All transaction dates"}
                tone="default"
              />
            </div>

            {/* History Filter Toolbar */}
            <div className="p-3.5 bg-white border border-[var(--gray-200)] rounded-lg shadow-subtle space-y-3">
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                {/* Search */}
                <div className="flex-1 min-w-[240px]">
                  <SearchInput
                    value={historySearch}
                    onChange={(e) => {
                      setHistorySearch(e.target.value);
                      setHistoryPage(1);
                    }}
                    placeholder="Search tenant name, phone, room or UTR/reference…"
                    className="w-full"
                  />
                </div>

                {/* Quick Actions: Reset & Export */}
                <div className="flex items-center gap-2 self-end lg:self-auto shrink-0">
                  {(historySearch || historyStatus !== "all" || historyMonth !== "all" || historyYear !== "all" || historyStartDate || historyEndDate) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleResetHistoryFilters}
                      className="h-8 text-xs text-[var(--gray-600)] hover:text-[var(--gray-900)] gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset filters
                    </Button>
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleExportHistoryCSV}
                    className="h-8 text-xs gap-1.5"
                    disabled={!historyQuery.data?.data?.length}
                  >
                    <Download className="h-3.5 w-3.5" /> Export CSV
                  </Button>
                </div>
              </div>

              {/* Filter Row: Status, Month, Year, Date Range, Sort */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--gray-100)] text-xs">
                {/* Status Filter */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--gray-500)] text-[11px] font-medium">Status:</span>
                  <Select
                    value={historyStatus}
                    onValueChange={(val: any) => {
                      setHistoryStatus(val);
                      setHistoryPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[110px] h-8 text-xs" aria-label="Filter payment history by status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="partial">Partial</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Period Month */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--gray-500)] text-[11px] font-medium">Month:</span>
                  <Select
                    value={historyMonth}
                    onValueChange={(val) => {
                      setHistoryMonth(val);
                      setHistoryPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[120px] h-8 text-xs" aria-label="Filter payment history by month">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Months</SelectItem>
                      {MONTH_NAMES.map((mName, idx) => (
                        <SelectItem key={idx + 1} value={String(idx + 1)}>
                          {mName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Period Year */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--gray-500)] text-[11px] font-medium">Year:</span>
                  <Select
                    value={historyYear}
                    onValueChange={(val) => {
                      setHistoryYear(val);
                      setHistoryPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[95px] h-8 text-xs" aria-label="Filter payment history by year">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Years</SelectItem>
                      {[2024, 2025, 2026, 2027].map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Date Filter Range */}
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[var(--gray-400)] shrink-0" />
                  <Input
                    type="date"
                    value={historyStartDate}
                    onChange={(e) => {
                      setHistoryStartDate(e.target.value);
                      setHistoryPage(1);
                    }}
                    placeholder="dd/mm/yyyy"
                    aria-label="Payments from date"
                    className="w-[130px] h-8 text-xs py-1"
                    title="Payments from date"
                  />
                  <span className="text-[var(--gray-400)] text-xs">–</span>
                  <Input
                    type="date"
                    value={historyEndDate}
                    onChange={(e) => {
                      setHistoryEndDate(e.target.value);
                      setHistoryPage(1);
                    }}
                    placeholder="dd/mm/yyyy"
                    aria-label="Payments to date"
                    className="w-[130px] h-8 text-xs py-1"
                    title="Payments to date"
                  />
                </div>

                {/* Sort By & Order */}
                <div className="flex items-center gap-1.5 ml-auto">
                  <span className="text-[var(--gray-500)] text-[11px] font-medium">Sort:</span>
                  <Select
                    value={historySortBy}
                    onValueChange={(val: any) => {
                      setHistorySortBy(val);
                      setHistoryPage(1);
                    }}
                  >
                    <SelectTrigger className="w-[125px] h-8 text-xs" aria-label="Sort payment history">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="paidAt">Payment Date</SelectItem>
                      <SelectItem value="createdAt">Recorded Date</SelectItem>
                      <SelectItem value="periodMonth">Period Month</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setHistorySortOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
                    className="h-8 px-2 text-xs border border-[var(--gray-300)] bg-white text-[var(--gray-700)]"
                    title={historySortOrder === "desc" ? "Newest first (Click for Oldest)" : "Oldest first (Click for Newest)"}
                  >
                    <ArrowUpDown className="h-3.5 w-3.5 mr-1" />
                    {historySortOrder === "desc" ? "Desc" : "Asc"}
                  </Button>
                </div>
              </div>
            </div>

            {/* Historical Rent Collections DataTable */}
            <DataTable
              columns={[
                {
                  id: "paidAt",
                  header: "Payment Date",
                  sortable: true,
                  render: (row: RentCollectionHistoryItem) => (
                    <div className="space-y-0.5">
                      <span className="block font-medium text-[var(--gray-900)] tabular-nums">
                        {row.paidAt ? formatDate(row.paidAt) : formatDate(row.createdAt)}
                      </span>
                      <span className="block text-[11px] text-[var(--gray-500)] tabular-nums">
                        {row.paidAt
                          ? new Date(row.paidAt).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </span>
                    </div>
                  ),
                },
                {
                  id: "tenant",
                  header: "Tenant",
                  render: (row: RentCollectionHistoryItem) => (
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-[var(--brand-50)] text-[var(--brand-700)] flex items-center justify-center font-semibold text-xs shrink-0">
                        {row.tenantName ? row.tenantName.charAt(0).toUpperCase() : "T"}
                      </div>
                      <div className="min-w-0">
                        <span className="block font-medium text-[var(--gray-900)] truncate">
                          {row.tenantName || "Unknown Tenant"}
                        </span>
                        <span className="block text-xs text-[var(--gray-500)] tabular-nums">
                          {row.tenantPhone || "—"}
                        </span>
                      </div>
                    </div>
                  ),
                },
                {
                  id: "room",
                  header: "Room",
                  render: (row: RentCollectionHistoryItem) => (
                    <span className="font-medium text-[var(--gray-900)]">
                      {row.roomNumber ? `Room ${row.roomNumber}` : "—"}
                    </span>
                  ),
                },
                {
                  id: "period",
                  header: "Rent Period",
                  render: (row: RentCollectionHistoryItem) => (
                    <span className="font-medium text-[var(--gray-800)]">
                      {MONTH_NAMES[row.periodMonth - 1] || `Month ${row.periodMonth}`} {row.periodYear}
                    </span>
                  ),
                },
                {
                  id: "amountPaid",
                  header: "Amount Paid",
                  align: "right",
                  render: (row: RentCollectionHistoryItem) => {
                    const paid = Number(row.amountPaid) || 0;
                    const rent = Number(row.rentAmount) || 0;
                    return (
                      <div className="text-right space-y-0.5">
                        <span className="block font-bold text-sm text-emerald-700 tabular-nums">
                          {formatINR(paid)}
                        </span>
                        {rent > paid && (
                          <span className="block text-[11px] text-[var(--gray-500)] tabular-nums">
                            Rent: {formatINR(rent)}
                          </span>
                        )}
                      </div>
                    );
                  },
                },
                {
                  id: "paymentMethod",
                  header: "Mode",
                  render: (row: RentCollectionHistoryItem) => {
                    const method = String(row.paymentMethod || "UPI").toLowerCase();
                    const isEasebuzz = method.includes("easebuzz") || method === "gateway" || method === "online";
                    return (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                          isEasebuzz
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold"
                            : "bg-[var(--gray-100)] text-[var(--gray-800)] border-[var(--gray-200)]"
                        }`}
                      >
                        {isEasebuzz ? "UPI · Auto-verified" : method.toUpperCase()}
                      </span>
                    );
                  },
                },
                {
                  id: "reference",
                  header: "Reference / UTR",
                  render: (row: RentCollectionHistoryItem) => {
                    if (!row.reference) {
                      return <span className="text-[var(--gray-400)] text-xs italic">—</span>;
                    }
                    return (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard(row.reference!, "UTR / Reference");
                        }}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--brand-700)] bg-[var(--brand-50)] hover:bg-[var(--brand-100)] px-2 py-0.5 rounded transition-colors group"
                        title="Click to copy UTR"
                      >
                        <span>{row.reference}</span>
                        <Copy className="h-3 w-3 text-[var(--brand-500)] group-hover:text-[var(--brand-700)]" />
                      </button>
                    );
                  },
                },
                {
                  id: "status",
                  header: "Status",
                  render: (row: RentCollectionHistoryItem) => {
                    const shown = collectionDisplayStatus(row);
                    let statusKey: StatusBadgeProps["status"] = "pending";
                    if (shown === "paid") statusKey = "paid";
                    else if (shown === "partial") statusKey = "partially_paid";

                    return <StatusBadge status={statusKey} size="sm" />;
                  },
                },
                {
                  id: "actions",
                  header: "",
                  align: "right",
                  render: (row: RentCollectionHistoryItem) => (
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {(Number(row.amountPaid) || 0) > 0 && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-7 px-2.5 text-xs gap-1"
                        onClick={() => handleOpenReceipt(row)}
                      >
                        <Receipt className="h-3.5 w-3.5 text-[var(--brand-600)]" /> Receipt
                      </Button>
                      )}

                      <ActionMenu
                        items={[
                          {
                            label: "View receipt",
                            icon: <Receipt className="h-3.5 w-3.5 text-[var(--brand-600)]" />,
                            onClick: () => handleOpenReceipt(row),
                          },
                          {
                            label: "Tenant passbook",
                            icon: <FileText className="h-3.5 w-3.5" />,
                            onClick: () =>
                              openPassbook({
                                tenantId: row.tenantId,
                                roomTenantId: row.roomTenantId,
                                tenantName: row.tenantName,
                                roomNumber: row.roomNumber,
                                phone: row.tenantPhone,
                                monthlyRent: Number(row.rentAmount) || 0,
                                amountPaid: Number(row.amountPaid) || 0,
                                amountDue: Math.max(0, (Number(row.rentAmount) || 0) - (Number(row.amountPaid) || 0)),
                                status: row.status,
                              }),
                          },
                          {
                            label: "Tenant profile",
                            icon: <ExternalLink className="h-3.5 w-3.5" />,
                            onClick: () => navigate(`/tenants/${row.tenantId}`),
                          },
                        ]}
                      />
                    </div>
                  ),
                },
              ]}
              data={historyRows}
              keyExtractor={(r) => r.id}
              loading={historyQuery.isLoading}
              density={density}
              onRowClick={(row) => handleOpenReceipt(row)}
              emptyState={
                <EmptyState
                  title="No payment history records found"
                  description={
                    historySearch || historyStatus !== "all" || historyMonth !== "all" || historyYear !== "all" || historyStartDate || historyEndDate
                      ? "No transactions match your selected search or filter criteria. Try adjusting your filters."
                      : "No rent or dues payments have been logged yet for this property."
                  }
                  action={
                    historySearch || historyStatus !== "all" || historyMonth !== "all" || historyYear !== "all" || historyStartDate || historyEndDate ? (
                      <Button variant="secondary" size="sm" onClick={handleResetHistoryFilters}>
                        Reset all filters
                      </Button>
                    ) : undefined
                  }
                />
              }
            />
            </div>

            {/* History Pagination Bar */}
            {historyQuery.data?.pagination && historyQuery.data.pagination.total > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-white border border-[var(--gray-200)] rounded-lg text-xs text-[var(--gray-600)]">
                <div>
                  Showing{" "}
                  <strong className="text-[var(--gray-900)]">
                    {(historyPage - 1) * historyLimit + 1}
                  </strong>{" "}
                  to{" "}
                  <strong className="text-[var(--gray-900)]">
                    {Math.min(historyPage * historyLimit, historyQuery.data.pagination.total)}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-[var(--gray-900)]">
                    {historyQuery.data.pagination.total}
                  </strong>{" "}
                  transactions
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span>Rows:</span>
                    <Select
                      value={String(historyLimit)}
                      onValueChange={(val) => {
                        setHistoryLimit(parseInt(val, 10));
                        setHistoryPage(1);
                      }}
                    >
                      <SelectTrigger className="w-[70px] h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="20">20</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      disabled={historyPage <= 1}
                    >
                      <ChevronLeft className="h-3.5 w-3.5 mr-0.5" /> Prev
                    </Button>
                    <span className="px-2 font-medium text-[var(--gray-800)]">
                      Page {historyPage} of {historyQuery.data.pagination.totalPages || 1}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() =>
                        setHistoryPage((p) =>
                          p < (historyQuery.data?.pagination?.totalPages || 1) ? p + 1 : p
                        )
                      }
                      disabled={historyPage >= (historyQuery.data?.pagination?.totalPages || 1)}
                    >
                      Next <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Passbook / Ledger Slide-Over Drawer */}
        <Sheet open={passbookDrawerOpen} onOpenChange={setPassbookDrawerOpen}>
          <SheetContent side="right" className="w-full sm:max-w-[480px] p-0 flex flex-col bg-white border-l border-[var(--gray-200)] shadow-overlay">
            <SheetHeader className="p-4 sm:p-5 border-b border-[var(--gray-200)] bg-[var(--gray-50)] text-left shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <SheetTitle className="text-base font-semibold text-[var(--gray-900)]">
                    {selectedPassbookTenant?.tenantName} · Passbook
                  </SheetTitle>
                  <p className="text-xs text-[var(--gray-500)] mt-0.5">
                    Room {selectedPassbookTenant?.roomNumber} · Permanent Ledger
                  </p>
                </div>
                <StatusBadge
                  status={selectedPassbookTenant?.status === "paid" ? "paid" : "pending"}
                  size="sm"
                />
              </div>
            </SheetHeader>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Financial Summary */}
              <div className="register-card p-3.5 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[var(--gray-500)] block">Rent Cycle</span>
                  <span className="font-semibold text-[var(--gray-900)]">
                    {MONTH_NAMES[month - 1]} {year}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--gray-500)] block">Monthly Rent</span>
                  <span className="font-semibold text-[var(--gray-900)] tabular-nums">
                    {formatINR(selectedPassbookTenant?.monthlyRent)}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--gray-500)] block">Amount Cleared</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {formatINR(selectedPassbookTenant?.amountPaid)}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--gray-500)] block">Current Balance Due</span>
                  <span className="font-semibold text-[#B42318] tabular-nums">
                    {formatINR(selectedPassbookTenant?.amountDue)}
                  </span>
                </div>
              </div>

              {/* Ledger Entries */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--gray-700)] uppercase tracking-wider block">
                    Payment History & Ledger
                  </span>
                  {tenantPassbookQuery.isFetching && (
                    <Loader2 className="h-3 w-3 animate-spin text-[var(--brand-600)]" />
                  )}
                </div>

                <div className="border border-[var(--gray-200)] rounded-md divide-y divide-[var(--gray-200)] text-xs bg-white">
                  {/* Current Month Rent Cycle Row */}
                  <div className="p-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-[var(--gray-900)]">
                        {MONTH_NAMES[month - 1]} {year} Rent Invoiced
                      </p>
                      <p className="text-[11px] text-[var(--gray-500)]">
                        Due Date: {selectedPassbookTenant?.dueDate || "5th of the month"}
                      </p>
                    </div>
                    <span className="font-semibold text-[#B42318] tabular-nums">
                      -{formatINR(selectedPassbookTenant?.monthlyRent)}
                    </span>
                  </div>

                  {/* Real Historical Payments from GET /api/property-owners/properties/{propertyId}/rent-collections/history */}
                  {tenantPassbookQuery.isLoading ? (
                    <div className="p-5 text-center text-xs text-[var(--gray-500)]">
                      <Loader2 className="h-4 w-4 animate-spin mx-auto text-[var(--brand-600)] mb-1" />
                      Loading payment history…
                    </div>
                  ) : tenantPassbookQuery.data?.data && tenantPassbookQuery.data.data.length > 0 ? (
                    tenantPassbookQuery.data.data.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3 bg-emerald-50/30 hover:bg-emerald-50/60 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-emerald-800">Payment Credited</span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 uppercase font-mono font-medium">
                              {String(tx.paymentMethod || "").toLowerCase().includes("easebuzz") || tx.paymentMethod === "gateway" || tx.paymentMethod === "online"
                                ? "UPI · Auto-verified"
                                : tx.paymentMethod || "UPI"}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--gray-500)] mt-0.5">
                            {tx.paidAt ? formatDate(tx.paidAt) : formatDate(tx.createdAt)} · Cycle:{" "}
                            {MONTH_NAMES[tx.periodMonth - 1] || tx.periodMonth} {tx.periodYear}
                          </p>
                          {tx.reference && (
                            <p className="text-[10px] font-mono text-[var(--gray-600)] mt-0.5 truncate">
                              Ref: {tx.reference}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-bold text-emerald-700 tabular-nums block">
                            +{formatINR(tx.amountPaid)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenReceipt(tx)}
                            className="text-[11px] text-[var(--brand-600)] hover:underline inline-flex items-center gap-0.5 mt-0.5 font-medium"
                          >
                            <Receipt className="h-3 w-3" /> Receipt
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-[var(--gray-500)]">
                      No historical payments recorded for this tenant yet.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[var(--gray-200)] bg-[var(--gray-50)] flex items-center justify-between gap-2 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-[var(--brand-600)]"
                onClick={() => {
                  setPassbookDrawerOpen(false);
                  navigate(`/tenants/${selectedPassbookTenant?.tenantId}`);
                }}
              >
                Full Profile <ExternalLink className="h-3 w-3 ml-1" />
              </Button>

              {selectedPassbookTenant?.amountDue > 0 && (
                <Button
                  size="sm"
                  onClick={() => {
                    setPassbookDrawerOpen(false);
                    handleOpenRecordPayment({
                      roomTenantId: selectedPassbookTenant.roomTenantId,
                      tenantId: selectedPassbookTenant.tenantId,
                      amountDue: selectedPassbookTenant.amountDue,
                    } as any);
                  }}
                >
                  <IndianRupee className="h-3.5 w-3.5 mr-1" /> Record payment
                </Button>
              )}
            </div>
          </SheetContent>
        </Sheet>

        {/* Payment Verification Proof Drawer (Direct UTR Approval Desk) */}
        <Sheet open={verificationDrawerOpen} onOpenChange={setVerificationDrawerOpen}>
          <SheetContent side={isMobile ? "bottom" : "right"} className="w-full sm:max-w-[480px] p-0 flex flex-col bg-white border-l border-[var(--gray-200)] shadow-overlay max-h-[90dvh] rounded-t-[24px] md:rounded-none md:max-h-none">
            {(() => {
              const isCash =
                activeVerification?.paymentMethod?.toUpperCase() === "CASH" ||
                activeVerification?.utrNumber === "CASH_HANDOVER" ||
                activeVerification?.utr === "CASH_HANDOVER" ||
                Boolean(activeVerification?.notes && activeVerification.notes.toLowerCase().includes("cash"));

              return (
                <>
                  <SheetHeader className="p-4 sm:p-5 border-b border-[var(--gray-200)] bg-[var(--gray-50)] text-left shrink-0">
                    <SheetTitle className="text-base font-semibold text-[var(--gray-900)] flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-amber-600" /> {isCash ? "Cash Payment Verification" : "Payment Proof Verification"}
                    </SheetTitle>
                    <p className="text-xs text-[var(--gray-500)] mt-0.5">
                      {isCash
                        ? "Verify cash handover report before crediting tenant rent register."
                        : "Verify tenant-submitted UTR and bank reference before crediting the rent register."}
                    </p>
                  </SheetHeader>

                  {activeVerification && (
                    <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
                      {/* Claim details */}
                      <div className="register-card p-3.5 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--gray-500)]">Tenant Name</span>
                          <span className="font-semibold text-[var(--gray-900)]">{activeVerification.tenantName}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--gray-500)]">Room / Bed</span>
                          <span className="font-semibold text-[var(--gray-900)]">
                            {activeVerification.roomBed || (activeVerification.roomNumber ? `Room ${activeVerification.roomNumber}` : "—")}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--gray-500)]">Payment Mode</span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                            isCash
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : "bg-teal-50 text-teal-800 border border-teal-200"
                          }`}>
                            {isCash ? "💵 Cash Handover" : "📱 Direct UPI / Bank"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--gray-500)]">Amount Claimed</span>
                          <span className="font-bold text-sm text-[var(--gray-900)] tabular-nums">
                            {formatINR(activeVerification.amountClaimed || activeVerification.amount)}
                          </span>
                        </div>
                        {!isCash && (
                          <div className="flex justify-between items-center pt-1 border-t border-[var(--gray-200)]">
                            <span className="text-[var(--gray-500)]">UTR / Ref Number</span>
                            <span className="font-mono font-bold text-[var(--brand-700)] bg-[var(--brand-50)] px-2 py-0.5 rounded-sm">
                              {activeVerification.utrNumber || activeVerification.utr}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--gray-500)]">Submitted At</span>
                          <span className="text-[var(--gray-600)] tabular-nums">
                            {formatDate(activeVerification.submittedAt || activeVerification.submittedDate)}
                          </span>
                        </div>

                        {activeVerification.notes && (
                          <div className="pt-2 border-t border-[var(--gray-200)] space-y-1">
                            <span className="text-[var(--gray-500)] text-[10px] font-bold uppercase tracking-wider block">
                              Tenant Note:
                            </span>
                            <p className="text-[11px] text-[var(--gray-800)] bg-[var(--gray-50)] p-2.5 rounded-lg border border-[var(--gray-200)] font-medium leading-relaxed">
                              {activeVerification.notes}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Screenshot Preview */}
                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-[var(--gray-700)] block">
                          Payment Screenshot / Receipt
                        </span>
                        {activeVerification.screenshotUrl ? (
                          <div className="border border-[var(--gray-200)] rounded-xl bg-white p-2 text-center space-y-2">
                            <a
                              href={activeVerification.screenshotUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="block group relative overflow-hidden rounded-lg bg-[var(--gray-50)]"
                            >
                              <img
                                src={activeVerification.screenshotUrl}
                                alt={`Proof for ${isCash ? "Cash Payment" : `UTR ${activeVerification.utrNumber || activeVerification.utr}`}`}
                                className="max-h-72 w-auto mx-auto object-contain rounded-lg border border-[var(--gray-200)]"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all text-white text-xs font-semibold gap-1.5">
                                <ExternalLink className="h-4 w-4" /> Open full image
                              </div>
                            </a>
                            <div className="flex items-center justify-between px-1 text-[11px] text-[var(--gray-500)]">
                              <span>Click preview to open full image</span>
                              <a
                                href={activeVerification.screenshotUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary font-semibold flex items-center gap-1 hover:underline"
                              >
                                <ExternalLink className="h-3 w-3" /> View original
                              </a>
                            </div>
                          </div>
                        ) : isCash ? (
                          <div className="border border-emerald-200 rounded-xl bg-emerald-50/50 p-5 text-center space-y-2">
                            <div className="h-10 w-10 mx-auto rounded-full bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold text-sm">
                              💵
                            </div>
                            <p className="font-bold text-[var(--gray-900)]">Direct Cash Handover</p>
                            <p className="text-[11px] text-[var(--gray-600)] leading-relaxed">
                              Tenant recorded paying directly in cash without attaching a paper receipt. Verify the cash received in your ledger/cash drawer before approving.
                            </p>
                          </div>
                        ) : (
                          <div className="border border-[var(--gray-200)] rounded-md bg-[var(--gray-50)] p-6 text-center text-[var(--gray-500)] space-y-2">
                            <div className="h-10 w-10 mx-auto rounded-full bg-white border border-[var(--gray-200)] flex items-center justify-center text-[var(--gray-400)]">
                              <Receipt className="h-5 w-5" />
                            </div>
                            <p className="font-medium text-[var(--gray-800)]">No screenshot attached</p>
                            <p className="text-[11px]">UTR: {activeVerification.utrNumber || activeVerification.utr}</p>
                            <p className="text-[11px] text-[var(--gray-400)]">Tenant submitted direct UTR reference. Verify in bank statement.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="p-4 border-t border-[var(--gray-200)] bg-[var(--gray-50)] flex items-center justify-end gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="text-[#B42318] hover:bg-[#FEF1F0]"
                      onClick={() => setRejectModalOpen(true)}
                      disabled={isApproving || isRejecting}
                    >
                      Reject Proof
                    </Button>
                    <Button
                      size="sm"
                      className="gap-1.5"
                      onClick={() => activeVerification && handleApproveVerification(activeVerification)}
                      disabled={isApproving || isRejecting}
                    >
                      {isApproving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {isApproving ? "Approving..." : isCash ? "Confirm Cash & Credit Rent" : "Approve & Credit Rent"}
                    </Button>
                  </div>
                </>
              );
            })()}
          </SheetContent>
        </Sheet>

        {/* Reject Verification Dialog */}
        <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base text-[#B42318] flex items-center gap-2">
                <AlertCircle className="h-5 w-5" /> Reject Payment Proof
              </DialogTitle>
              <p className="text-xs text-[var(--gray-600)] mt-1">
                Please enter a reason for rejecting this UTR claim. The tenant will be notified on WhatsApp to resubmit.
              </p>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <Label className="text-xs">Rejection Reason</Label>
              <Textarea
                placeholder="e.g. UTR not reflected in ICICI bank account statement"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="text-xs"
                rows={3}
              />
            </div>

            <DialogFooter>
              <Button variant="secondary" size="sm" onClick={() => setRejectModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleRejectVerification}
                disabled={isRejecting}
              >
                {isRejecting ? "Rejecting..." : "Confirm Rejection"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Record Offline / Manual Payment Dialog */}
        <Dialog open={manualPaymentOpen} onOpenChange={setManualPaymentOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-[var(--gray-900)] flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-[var(--brand-600)]" /> Record Rent Payment
              </DialogTitle>
              <p className="text-xs text-[var(--gray-600)]">
                Record payment received directly via Cash, UPI QR or Bank Transfer for {MONTH_NAMES[month - 1]} {year}.
              </p>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="space-y-1.5">
                <Label className="text-xs">Tenant *</Label>
                <Select
                  value={tenantId}
                  onValueChange={(val) => {
                    setTenantId(val);
                    const row = registerRows.find((r) => r.tenantId === val);
                    if (row) {
                      setRoomTenantId(row.roomTenantId);
                      setAmountPaid(String(row.amountDue > 0 ? row.amountDue : row.monthlyRent));
                    }
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Select Tenant" />
                  </SelectTrigger>
                  <SelectContent>
                    {registerRows.map((r) => (
                      <SelectItem key={r.tenantId} value={r.tenantId}>
                        {r.tenantName} (Room {r.roomNumber} · Due: {formatINR(r.amountDue)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Amount Paid (₹) *</Label>
                  <Input
                    type="number"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    placeholder="8500"
                    className="h-9 text-xs"
                    min="1"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Payment Method</Label>
                  <Select value={paymentMode} onValueChange={setPaymentMode}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Select Method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="gpay">GPay</SelectItem>
                      <SelectItem value="phonepe">PhonePe</SelectItem>
                      <SelectItem value="paytm">Paytm</SelectItem>
                      <SelectItem value="upi">UPI</SelectItem>
                      <SelectItem value="bank_transfer">Bank</SelectItem>
                      <SelectItem value="card">Card</SelectItem>
                      <SelectItem value="cheque">Cheque</SelectItem>
                      <SelectItem value="other">Others</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs" htmlFor="payment-date">Payment date</Label>
                  <Input id="payment-date" type="date" placeholder="dd/mm/yyyy" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="h-9 text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs" htmlFor="payment-discount">Discount (₹)</Label>
                  <Input id="payment-discount" type="number" min="0" value={paymentDiscount} onChange={(e) => setPaymentDiscount(e.target.value)} className="h-9 text-xs" placeholder="0" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs" htmlFor="payment-note">Note</Label>
                <Input id="payment-note" value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} className="h-9 text-xs" placeholder="Received at the office" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Reference / UTR Number (Optional)</Label>
                <Input
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="e.g. 428910284719"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setManualPaymentOpen(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleRecordPayment}
                disabled={manualMut.isPending || !tenantId || !amountPaid}
              >
                {manualMut.isPending ? "Recording…" : "Save Payment"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Share Payment Link Dialog */}
        {paymentLinkTenant && (
          <SharePaymentLinkDialog
            open={Boolean(paymentLinkTenant)}
            onOpenChange={(open) => {
              if (!open) setPaymentLinkTenant(null);
            }}
            propertyId={paymentLinkTenant.propertyId}
            roomTenantId={paymentLinkTenant.roomTenantId}
            tenantName={paymentLinkTenant.tenantName}
            roomNumber={paymentLinkTenant.roomNumber}
            phone={paymentLinkTenant.phone}
          />
        )}

        {/* Payment Receipt Dialog */}
        <Dialog open={receiptModalOpen} onOpenChange={setReceiptModalOpen}>
          <DialogContent className="sm:max-w-md print:max-w-full overflow-hidden p-0">
            <div className="ms-header-gradient px-5 py-4 pr-12 text-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    <Receipt className="h-4 w-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <DialogTitle className="text-base font-bold text-white leading-tight">
                      Rent Payment Receipt
                    </DialogTitle>
                    <p className="text-[11px] text-white/80">
                      PG Ease Verified Transaction
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center rounded-full bg-white/20 border border-white/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-white shrink-0">
                  Confirmed
                </span>
              </div>
            </div>
            <div className="px-5 pb-5 space-y-4">

            {selectedReceipt && (
              <div className="space-y-4 py-2 text-xs">
                {/* PG Header */}
                <div className="bg-[var(--gray-50)] p-3 rounded-lg border border-[var(--gray-200)] flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-sm text-[var(--gray-900)] block">
                      {selectedPg?.name || "PG Property"}
                    </span>
                    {(selectedPg as { address?: string } | null)?.address ? (
                      <span className="text-[11px] text-[var(--gray-600)] block mt-0.5">
                        {(selectedPg as { address?: string }).address}
                      </span>
                    ) : null}
                    <span className="text-[11px] text-[var(--gray-500)] block mt-0.5">
                      Room {selectedReceipt.roomNumber}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-[var(--gray-500)] block">Rent Cycle</span>
                    <span className="font-semibold text-[var(--gray-900)]">
                      {MONTH_NAMES[selectedReceipt.periodMonth - 1] || selectedReceipt.periodMonth} {selectedReceipt.periodYear}
                    </span>
                  </div>
                </div>

                {/* Amount Paid Spotlight */}
                <div className="text-center p-4 bg-emerald-50/60 border border-emerald-200 rounded-lg">
                  <span className="text-[11px] font-medium text-emerald-800 uppercase tracking-wider block">
                    Total Amount Received
                  </span>
                  <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                    {formatINR(selectedReceipt.amountPaid)}
                  </div>
                  <span className="text-[11px] text-emerald-700 mt-1 block">
                    {(() => {
                      const rent = Number(selectedReceipt.rentAmount) || 0;
                      const paid = Number(selectedReceipt.amountPaid) || 0;
                      const balance = Math.max(0, rent - paid);
                      if (rent > 0 && paid + 0.009 < rent) {
                        return `Part payment credited towards rent. Balance still due ${formatINR(balance)}.`;
                      }
                      return "Full payment credited towards rent";
                    })()}
                  </span>
                </div>

                {/* Key Transaction Details */}
                <div className="space-y-2 border border-[var(--gray-200)] rounded-lg p-3 divide-y divide-[var(--gray-100)]">
                  <div className="flex justify-between items-center py-1">
                    <span className="text-[var(--gray-500)]">Tenant Name</span>
                    <span className="font-semibold text-[var(--gray-900)]">
                      {selectedReceipt.tenantName}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-[var(--gray-500)]">Mobile Number</span>
                    <span className="font-mono text-[var(--gray-800)]">
                      {selectedReceipt.tenantPhone || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-[var(--gray-500)]">Payment Date & Time</span>
                    <span className="font-medium text-[var(--gray-900)] tabular-nums">
                      {selectedReceipt.paidAt ? formatDate(selectedReceipt.paidAt) : formatDate(selectedReceipt.createdAt)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-[var(--gray-500)]">Payment Mode</span>
                    <span className="font-medium uppercase text-[var(--gray-900)]">
                      {selectedReceipt.paymentMethod || "UPI"}
                    </span>
                  </div>
                  {selectedReceipt.reference && (
                    <div className="flex justify-between items-center py-1">
                      <span className="text-[var(--gray-500)]">UTR / Reference No</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedReceipt.reference!, "UTR")}
                        className="font-mono font-semibold text-[var(--brand-700)] hover:underline inline-flex items-center gap-1"
                        title="Click to copy"
                      >
                        {selectedReceipt.reference} <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-1">
                    <span className="text-[var(--gray-500)]">Receipt / Txn ID</span>
                    <span className="font-mono text-[10px] text-[var(--gray-600)]">
                      RCPT-{String(selectedReceipt.id || "").replace(/-/g, "").slice(0, 10).toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Additional Notes or Items Breakdown if any */}
                {selectedReceipt.notes && (
                  <div className="p-3 bg-[var(--gray-50)] rounded-lg border border-[var(--gray-200)] space-y-1">
                    <span className="text-[11px] font-semibold text-[var(--gray-700)] block">
                      Ledger Notes / Remarks:
                    </span>
                    <p className="text-[11px] text-[var(--gray-600)] leading-relaxed">
                      {typeof selectedReceipt.notes === "object"
                        ? (selectedReceipt.notes as any).notes || JSON.stringify(selectedReceipt.notes)
                        : String(selectedReceipt.notes)}
                    </p>
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-2 pt-2 border-t border-[var(--gray-200)] print:hidden">
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={async () => {
                  const isNative = Boolean((window as any)?.Capacitor?.isNativePlatform?.());
                  if (isNative && selectedReceipt) {
                    const text = [
                      `PG Ease Rent Payment Receipt`,
                      `Property: ${selectedPg?.name || "PG Property"}`,
                      `Tenant: ${selectedReceipt.tenantName || "—"}`,
                      `Room: ${selectedReceipt.roomNumber || "—"}`,
                      `Amount: ₹${Number(selectedReceipt.amountPaid || 0).toLocaleString("en-IN")}`,
                      `Mode: ${selectedReceipt.paymentMethod || "—"}`,
                      `Receipt: ${(selectedReceipt as any).receiptNumber || selectedReceipt.reference || selectedReceipt.id}`,
                    ].join("\n");
                    try {
                      if (navigator.share) {
                        await navigator.share({ title: "Rent Payment Receipt", text });
                        return;
                      }
                    } catch {
                      // fallback to clipboard
                    }
                    try {
                      await navigator.clipboard.writeText(text);
                      toast({ title: "Receipt details copied" });
                    } catch {
                      window.print();
                    }
                    return;
                  }
                  window.print();
                }}
              >
                <Printer className="h-3.5 w-3.5" /> Print / Share
              </Button>
              <Button
                size="sm"
                className="text-xs bg-[#008080] hover:bg-[#006B6B] text-white"
                onClick={() => setReceiptModalOpen(false)}
              >
                Close
              </Button>
            </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        <TrialExpiredGateModal
          open={trialExpiredOpen}
          onOpenChange={setTrialExpiredOpen}
          featureName={trialExpiredFeature}
        />
      </div>
    </CanAccessPage>
  );
};

export default RentPayments;
