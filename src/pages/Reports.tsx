import { useState, useMemo } from "react";
import {
  FileSpreadsheet,
  Download,
  Eye,
  Calendar,
  Clock,
  IndianRupee,
  ShieldCheck,
  Users,
  FileText,
  ChevronDown,
  Building2,
  Loader2,
} from "lucide-react";
import { MonthSelector } from "@/components/common/MonthSelector";
import { IconTile, StatTile, StatTileGrid, StatusChip } from "@/mobile/components/ui/Primitives";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { MetricDisplay } from "@/components/common/MetricDisplay";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useApp } from "@/context/AppContext";
import {
  usePropertyTenants,
  useAllRoomsAndCounts,
  useRentCollectionDashboard,
} from "@/hooks/usePropertyOwnerQueries";
import { EmptyState } from "@/components/common/EmptyState";
import { parseRentTenantRow } from "@/lib/rentDashboard";
import { CanAccessPage } from "@/components/PermissionGuard";
import { FeatureGuard } from "@/components/common/FeatureGuard";
import { toast } from "@/components/ui/use-toast";
import { formatINR, formatDate } from "@/lib/formatters";
import {
  exportReportToExcel,
  exportReportToCsv,
  type TenantExportRow,
  type ReportExportOptions,
} from "@/lib/excelReportExporter";
import {
  tenantDisplayName,
  tenantPhone,
  tenantRoomNo,
  tenantBedNo,
  tenantRentAmount,
} from "@/lib/tenantDisplay";

interface ReportConfig {
  id: string;
  title: string;
  type: ReportExportOptions["reportType"];
  badgeText: string;
  badgeTone: "info" | "warning" | "success" | "error" | "neutral";
  description: string;
  fields: string[];
  filterFn: (tenant: any) => boolean;
}

interface RecentDownloadItem {
  id: string;
  title: string;
  type: string;
  pgName: string;
  recordCount: number;
  timestamp: string;
  format: "xlsx" | "csv";
}

export default function Reports() {
  const { selectedPgId, properties } = useApp();
  const [searchTerm, setSearchTerm] = useState("");
  const [previewReport, setPreviewReport] = useState<ReportConfig | null>(null);
  const [previewSearch, setPreviewSearch] = useState("");
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const [recentDownloads, setRecentDownloads] = useState<RecentDownloadItem[]>([]);

  const tenantsQuery = usePropertyTenants(selectedPgId);
  const roomsQuery = useAllRoomsAndCounts(selectedPgId);
  const now = useMemo(() => new Date(), []);
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const rentQuery = useRentCollectionDashboard(selectedPgId, selectedMonth, selectedYear);

  const rentStatusIndex = useMemo(() => {
    const unpaid = new Set<string>();
    const paid = new Set<string>();
    const add = (set: Set<string>, rows: any[] | undefined) => {
      (rows ?? []).forEach((row) => {
        const p = parseRentTenantRow(row);
        if (!p) return;
        set.add(p.roomTenantId);
        set.add(p.tenantId);
      });
    };
    add(unpaid, rentQuery.data?.unpaidTenants as any[]);
    add(paid, rentQuery.data?.paidTenants as any[]);
    return { unpaid, paid, known: rentQuery.data != null };
  }, [rentQuery.data]);

  const selectedPg = useMemo(
    () => properties.find((p) => p.id === selectedPgId),
    [properties, selectedPgId]
  );
  const pgDisplayName = selectedPg?.name || "All Properties";

  const rawTenants = useMemo(() => {
    return Array.isArray(tenantsQuery.data) ? tenantsQuery.data : [];
  }, [tenantsQuery.data]);

  const exportRows: TenantExportRow[] = useMemo(() => {
    const roomsList = Array.isArray(roomsQuery.data) ? roomsQuery.data : [];
    return rawTenants.map((t: any) => {
      const room = roomsList.find((r: any) => r.roomId === t.roomId || r.id === t.roomId);
      const rent = Number(
        String(t.rentAmount ?? t.monthlyRent ?? t.currentStay?.rentAmount ?? t.roomTenant?.rentAmount ?? "0").replace(/[^\d.]/g, ""),
      ) || 0;
      const ids = [t.roomTenantId, t.roomTenant?.id, t.id].filter(Boolean).map(String);
      const isUnpaid = t.rentStatus === "unpaid" || ids.some((id) => rentStatusIndex.unpaid.has(id));
      const isPaid = t.rentStatus === "paid" || ids.some((id) => rentStatusIndex.paid.has(id));
      return {
        tenant: t,
        roomDetails: {
          sharingCount: room?.totalBeds ?? 0,
          occupiedBeds: room?.occupiedBeds ?? 0,
          roomType: (room as any)?.type || "",
        },
        financials: {
          fixedRent: rent,
          securityDeposit: Number(t.securityDeposit || 0),
          monthRentDues: isUnpaid ? rent : 0,
          monthRentCollection: isPaid ? rent : 0,
          totalDues: isUnpaid ? rent : 0,
          totalCollection: isPaid ? rent : 0,
          onlinePayments: 0,
        },
      };
    });
  }, [rawTenants, roomsQuery.data, rentStatusIndex]);

  // Aggregate Metrics for top bar (Includes All-time revenue moved from Rent Collection)
  const metrics = useMemo(() => {
    const rentData = rentQuery.data;
    const collectedFromRows = (rentData?.paidTenants ?? []).reduce((sum, row) => {
      const n = Number(row.amountPaid ?? row.amount_paid ?? 0);
      return sum + (Number.isFinite(n) ? n : 0);
    }, 0);
    const pendingFromRows = (rentData?.unpaidTenants ?? []).reduce((sum, row) => {
      const n = Number((row as { amountOutstanding?: number | string }).amountOutstanding ?? row.amountDue ?? row.pendingAmount ?? row.rentAmount ?? 0);
      return sum + (Number.isFinite(n) ? n : 0);
    }, 0);
    const collected = Number(rentData?.totalCollectedThisPeriod ?? collectedFromRows) || 0;
    const pending = pendingFromRows;
    const kycVerified = rawTenants.filter((t) => t.isKycVerified).length;
    return {
      collected,
      pending,
      totalTenants: rawTenants.length,
      kycVerified,
    };
  }, [rentQuery.data, rawTenants]);

  const reportConfigs: ReportConfig[] = useMemo(
    () => [
      {
        id: "all-tenants",
        title: "All Tenant Record",
        type: "ALL_TENANTS",
        badgeText: "Master Record (95 Cols)",
        badgeTone: "info",
        description:
          "Full operational register of every tenant, including stay history, Aadhaar KYC, room/bed allocations, and billing parameters.",
        fields: [
          "Tenant Name & Phone",
          "Room / Unit & Bed",
          "Date of Joining & Notice",
          "Fixed Rent & Deposit",
          "KYC Status & Govt ID",
          "Parent & Guardian Contacts",
          "Full 95 Data Attributes",
        ],
        filterFn: () => true,
      },
      {
        id: "unpaid-tenants",
        title: "Unpaid Tenant Record",
        type: "UNPAID_TENANTS",
        badgeText: "Pending Dues",
        badgeTone: "error",
        description:
          "Tenants with outstanding rent balances, electricity dues, or carried forward arrears for follow-up and dues collection.",
        fields: [
          "Tenant Name & Phone",
          "Room / Bed Allocation",
          "Pending Rent Amount",
          "Electricity Meter Dues",
          "Carried Forward Dues",
          "Emergency Contact",
        ],
        filterFn: (row: any) => {
          const fin = row.financials || {};
          return (fin.totalDues ?? 0) > 0 || row.tenant?.rentStatus === "unpaid";
        },
      },
      {
        id: "paid-tenants",
        title: "Paid Tenant Record",
        type: "PAID_TENANTS",
        badgeText: "Cleared / Zero Dues",
        badgeTone: "success",
        description:
          "Audit report of all tenants who have cleared rent and utility bills for the current billing cycle.",
        fields: [
          "Tenant Name & Room",
          "Total Rent Cleared",
          "Security Deposit Available",
          "Payment Mode (UPI/Cash)",
          "Transaction Reference",
        ],
        filterFn: (row: any) => {
          const fin = row.financials || {};
          return (fin.totalDues ?? 0) === 0 && (fin.totalCollection ?? 0) > 0;
        },
      },
      {
        id: "kyc-done",
        title: "KYC Verified Record",
        type: "KYC_DONE",
        badgeText: "Verified",
        badgeTone: "success",
        description:
          "Tenants with verified government identity proofs and completed digital check-in records.",
        fields: [
          "Govt ID / Aadhaar Details",
          "Address Proof Status",
          "Parent / Emergency Contact",
          "Verification Timestamp",
        ],
        filterFn: (row: any) => Boolean(row.tenant?.isKycVerified),
      },
      {
        id: "kyc-pending",
        title: "KYC Pending Record",
        type: "KYC_PENDING",
        badgeText: "Action Required",
        badgeTone: "warning",
        description:
          "High-priority compliance list of tenants who have missing ID documents or unverified check-ins.",
        fields: [
          "Tenant Name & Mobile",
          "Room / Bed Number",
          "Missing Documents List",
          "Days Since Joining",
          "Emergency Phone",
        ],
        filterFn: (row: any) => !row.tenant?.isKycVerified,
      },
      {
        id: "new-leads",
        title: "New Lead Record",
        type: "NEW_LEADS",
        badgeText: "Onboarding Pipeline",
        badgeTone: "neutral",
        description:
          "Inquiries, web bookings, advance reserves, and newly onboarded tenants pending bed allotment.",
        fields: [
          "Lead Name & Contact",
          "Requested Room / Sharing",
          "Target Move-in Date",
          "Advance Deposit Status",
        ],
        filterFn: (row: any) => {
          const t = row.tenant || {};
          return t.isFirstTimeUser || t.stayType === "inquiry" || !t.roomId;
        },
      },
    ],
    []
  );

  const filteredReports = useMemo(() => {
    if (!searchTerm.trim()) return reportConfigs;
    const q = searchTerm.toLowerCase();
    return reportConfigs.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.fields.some((f) => f.toLowerCase().includes(q))
    );
  }, [reportConfigs, searchTerm]);

  const handleDownloadExcel = async (config: ReportConfig) => {
    setExportingKey(`${config.id}:xlsx`);
    try {
      const filteredRows = exportRows.filter(config.filterFn);
      const rowsToExport = filteredRows.length > 0 ? filteredRows : exportRows;

      await Promise.resolve(
        exportReportToExcel(rowsToExport, {
          pgName: pgDisplayName,
          managedBy: selectedPg?.mobileContactNumber ? "Owner" : "Admin",
          contactNo: selectedPg?.mobileContactNumber || "—",
          reportType: config.type,
        }),
      );

      const newDownload: RecentDownloadItem = {
        id: `rd-${Date.now()}`,
        title: config.title,
        type: config.type,
        pgName: pgDisplayName,
        recordCount: rowsToExport.length,
        timestamp: "Just now",
        format: "xlsx",
      };
      setRecentDownloads((prev) => [newDownload, ...prev.slice(0, 9)]);

      toast({
        title: "Excel Report Exported",
        description: `${config.title} generated with ${rowsToExport.length} records.`,
      });
    } finally {
      setExportingKey(null);
    }
  };

  const handleDownloadCsv = (config: ReportConfig) => {
    const filteredRows = exportRows.filter(config.filterFn);
    const rowsToExport = filteredRows.length > 0 ? filteredRows : exportRows;

    exportReportToCsv(rowsToExport, {
      pgName: pgDisplayName,
      reportType: config.type,
    });

    const newDownload: RecentDownloadItem = {
      id: `rd-${Date.now()}`,
      title: config.title,
      type: config.type,
      pgName: pgDisplayName,
      recordCount: rowsToExport.length,
      timestamp: "Just now",
      format: "csv",
    };
    setRecentDownloads((prev) => [newDownload, ...prev.slice(0, 9)]);

    toast({
      title: "CSV Report Downloaded",
      description: `${config.title} exported as CSV.`,
    });
  };

  const previewRows = useMemo(() => {
    if (!previewReport) return [];
    const base = exportRows.filter(previewReport.filterFn);
    const list = base.length > 0 ? base : exportRows;
    if (!previewSearch.trim()) return list.slice(0, 25);
    const q = previewSearch.toLowerCase();
    return list
      .filter((r) => {
        const name = tenantDisplayName(r.tenant).toLowerCase();
        const phone = tenantPhone(r.tenant).toLowerCase();
        const room = tenantRoomNo(r.tenant).toLowerCase();
        return name.includes(q) || phone.includes(q) || room.includes(q);
      })
      .slice(0, 25);
  }, [previewReport, exportRows, previewSearch]);

  return (
    <CanAccessPage permission="report_people">
      <div className="space-y-6">
        <PageHeader
          title="Reports & Exports"
          description={`Download tenant records, billing sheets, and KYC audit registers for ${pgDisplayName}.`}
          action={
            <MonthSelector
              month={selectedMonth}
              year={selectedYear}
              onChange={(m, y) => {
                setSelectedMonth(m);
                setSelectedYear(y);
              }}
            />
          }
        />

        <FeatureGuard
          feature="advanced_reports"
          fallbackTitle="Advanced Reports & Exports"
          fallbackDescription="Generate and export master spreadsheets, compliance records, and collections ledgers on the PG Ease plan."
        >
          {!selectedPgId ? (
          <div className="bg-white rounded-md border border-[var(--gray-200)] p-8">
            <EmptyState
              icon={<Building2 className="h-10 w-10 text-[var(--gray-400)]" />}
              title="Select a property"
              description="Choose a PG from the switcher in the top bar to generate and download reports."
            />
          </div>
        ) : (
          <>
            {/* Top Operational Metrics (2x2 tinted StatTile strip on mobile, 4-col on desktop) */}
            <StatTileGrid>
              <StatTile
                compact
                tone="success"
                icon={<IndianRupee className="h-4 w-4" />}
                value={formatINR(metrics.collected)}
                label="Month Collected"
              />
              <StatTile
                compact
                tone={metrics.pending > 0 ? "danger" : "neutral"}
                icon={<Clock className="h-4 w-4" />}
                value={formatINR(metrics.pending)}
                label="Month Pending"
              />
              <StatTile
                compact
                tone="teal"
                icon={<Users className="h-4 w-4" />}
                value={String(metrics.totalTenants)}
                label="Total Residents"
              />
              <StatTile
                compact
                tone={metrics.kycVerified === metrics.totalTenants ? "success" : "warning"}
                icon={<ShieldCheck className="h-4 w-4" />}
                value={`${metrics.kycVerified} / ${metrics.totalTenants}`}
                label="KYC Verified"
              />
            </StatTileGrid>

            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[var(--ms-card)] p-3 rounded-2xl border border-[var(--ms-border)]">
              <div className="flex-1 max-w-sm">
                <SearchInput
                  placeholder="Search reports by title or field..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <Button
                className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium h-9 gap-2 shrink-0 rounded-xl"
                disabled={exportingKey !== null}
                onClick={() => handleDownloadExcel(reportConfigs[0])}
              >
                {exportingKey === `${reportConfigs[0]?.id}:xlsx` ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Export All Tenants
              </Button>
            </div>

            {/* Report Catalogue Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredReports.map((report) => {
                const count = exportRows.filter(report.filterFn).length;
                const isCsvBusy = exportingKey === `${report.id}:csv`;
                const isXlsxBusy = exportingKey === `${report.id}:xlsx`;
                const tileTone =
                  report.badgeTone === "success"
                    ? "emerald"
                    : report.badgeTone === "warning"
                      ? "amber"
                      : report.badgeTone === "info"
                        ? "sky"
                        : "teal";
                const reportIcon =
                  report.type === "UNPAID_TENANTS" || report.type === "PAID_TENANTS" ? (
                    <IndianRupee className="h-4 w-4" />
                  ) : report.type === "KYC_DONE" || report.type === "KYC_PENDING" ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <Users className="h-4 w-4" />
                  );
                return (
                  <div
                    key={report.id}
                    className="bg-[var(--ms-card)] rounded-2xl border border-[var(--ms-border)] flex flex-col justify-between p-4 space-y-3.5 shadow-[var(--ms-shadow-card)]"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <IconTile icon={reportIcon} tone={tileTone} size="md" />
                          <div className="min-w-0">
                            <h3 className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
                              {report.title}
                            </h3>
                            <p className="text-[11.5px] text-[var(--ms-ink-3)] line-clamp-1">
                              {report.description}
                            </p>
                          </div>
                        </div>
                        <StatusChip
                          label={`${count} ${count === 1 ? "row" : "rows"}`}
                          tone={report.badgeTone === "warning" ? "pending" : report.badgeTone}
                        />
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[var(--ms-border)] flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-3 text-xs rounded-xl gap-1.5"
                        onClick={() => setPreviewReport(report)}
                        title="Preview"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size="sm"
                            className="flex-1 h-8 text-xs bg-[#008080] hover:bg-[#006B6B] text-white font-medium rounded-xl gap-1.5"
                            disabled={exportingKey !== null}
                          >
                            {isCsvBusy || isXlsxBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>Export</span>
                            <ChevronDown className="h-3.5 w-3.5 opacity-85" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuLabel className="text-[11px] text-muted-foreground">Download format</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="cursor-pointer gap-2"
                            onClick={async () => {
                              setExportingKey(`${report.id}:csv`);
                              try {
                                await Promise.resolve(handleDownloadCsv(report));
                              } finally {
                                setExportingKey(null);
                              }
                            }}
                          >
                            <FileText className="h-4 w-4 text-[#008080]" />
                            <span>Export CSV (.csv)</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer gap-2"
                            onClick={() => handleDownloadExcel(report)}
                          >
                            <FileSpreadsheet className="h-4 w-4 text-[#008080]" />
                            <span>Export Excel (.xlsx)</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Past Downloads Table (Session History) */}
            <div className="bg-white rounded-md border border-[var(--gray-200)] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--gray-200)] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--gray-900)]">
                    Session Download History
                  </h3>
                  <p className="text-xs text-[var(--gray-500)]">
                    Files downloaded during this session
                  </p>
                </div>
                <span className="text-xs text-[var(--gray-600)] tabular-nums">
                  {recentDownloads.length} files
                </span>
              </div>

              {recentDownloads.length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--gray-500)]">
                  No files downloaded during this session yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded border border-[var(--gray-200)]">
                  <Table>
                    <TableHeader className="bg-[var(--gray-100)] text-xs text-[var(--gray-600)]">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="py-2 px-3">Report Name</TableHead>
                        <TableHead className="py-2 px-3">Property</TableHead>
                        <TableHead className="py-2 px-3 text-right">Records</TableHead>
                        <TableHead className="py-2 px-3">Time</TableHead>
                        <TableHead className="py-2 px-3">Format</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentDownloads.map((item) => (
                        <TableRow key={item.id} className="text-xs hover:bg-[var(--gray-50)]">
                          <TableCell className="py-2 px-3 font-medium text-[var(--gray-900)]">
                            {item.title}
                          </TableCell>
                          <TableCell className="py-2 px-3 text-[var(--gray-600)]">
                            {item.pgName}
                          </TableCell>
                          <TableCell className="py-2 px-3 text-right tabular-nums text-[var(--gray-800)]">
                            {item.recordCount}
                          </TableCell>
                          <TableCell className="py-2 px-3 text-[var(--gray-500)] tabular-nums">
                            {item.timestamp}
                          </TableCell>
                          <TableCell className="py-2 px-3">
                            <span className="uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--gray-100)] text-[var(--gray-700)]">
                              {item.format}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </>
        )}

        {/* Data Preview Modal */}
        <Dialog open={Boolean(previewReport)} onOpenChange={(open) => !open && setPreviewReport(null)}>
          <DialogContent className="max-w-4xl p-6 space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-[var(--gray-900)] flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[var(--brand-600)]" />
                Preview: {previewReport?.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-[var(--gray-500)]">
                Showing sample rows from this report. Download full file to inspect all 95 attributes.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="max-w-xs">
                <SearchInput
                  placeholder="Filter preview rows..."
                  value={previewSearch}
                  onChange={(e) => setPreviewSearch(e.target.value)}
                />
              </div>

              <div className="max-h-[380px] overflow-y-auto rounded border border-[var(--gray-200)]">
                <Table>
                  <TableHeader className="bg-[var(--gray-100)] text-xs text-[var(--gray-600)] sticky top-0">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="py-2 px-3">Tenant</TableHead>
                      <TableHead className="py-2 px-3">Room / Bed</TableHead>
                      <TableHead className="py-2 px-3 text-right">Rent</TableHead>
                      <TableHead className="py-2 px-3 text-right">Dues</TableHead>
                      <TableHead className="py-2 px-3">KYC</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.map((r, i) => (
                      <TableRow key={i} className="text-xs hover:bg-[var(--gray-50)]">
                        <TableCell className="py-2 px-3">
                          <div className="font-medium text-[var(--gray-900)]">
                            {tenantDisplayName(r.tenant)}
                          </div>
                          <div className="text-[11px] text-[var(--gray-500)]">
                            {tenantPhone(r.tenant)}
                          </div>
                        </TableCell>
                        <TableCell className="py-2 px-3 text-[var(--gray-700)]">
                          Room {tenantRoomNo(r.tenant)} · {tenantBedNo(r.tenant)}
                        </TableCell>
                        <TableCell className="py-2 px-3 text-right tabular-nums text-[var(--gray-900)]">
                          {formatINR(r.financials.fixedRent)}
                        </TableCell>
                        <TableCell className="py-2 px-3 text-right tabular-nums">
                          <span
                            className={
                              r.financials.totalDues > 0
                                ? "text-[#B42318] font-medium"
                                : "text-[var(--gray-600)]"
                            }
                          >
                            {formatINR(r.financials.totalDues)}
                          </span>
                        </TableCell>
                        <TableCell className="py-2 px-3">
                          <StatusBadge
                            label={r.tenant.isKycVerified ? "Verified" : "Pending"}
                            tone={r.tenant.isKycVerified ? "success" : "warning"}
                            size="sm"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--gray-200)]">
              <span className="text-xs text-[var(--gray-500)] tabular-nums">
                Showing {previewRows.length} sample records
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewReport(null)}
                  className="border-[var(--gray-300)]"
                >
                  Close
                </Button>
                {previewReport && (
                  <Button
                    size="sm"
                    className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white gap-1.5"
                    onClick={() => {
                      handleDownloadExcel(previewReport);
                      setPreviewReport(null);
                    }}
                  >
                    <Download className="h-4 w-4" /> Download Excel
                  </Button>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
        </FeatureGuard>
      </div>
    </CanAccessPage>
  );
}
