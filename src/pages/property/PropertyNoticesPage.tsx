import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Plus, Trash2, Megaphone, Clock, Calendar, Send, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/context/AppContext";
import { toast } from "@/components/ui/use-toast";
import {
  createPropertyNotice,
  getPropertyNotices,
  deletePropertyNotice,
  type CreateNoticePayload,
} from "@/api/propertyOwner";
import { CanAccessPage } from "@/components/PermissionGuard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { formatDate } from "@/lib/formatters";
import {
  ActiveFilterPills,
  BottomSheet,
  DatePill,
  FilterButton,
  FilterChips,
  OutlineButton,
  PrimaryButton,
  StatusChip,
} from "@/mobile/components/ui/Primitives";
import { invalidateNotices } from "@/lib/queryInvalidation";

function capitalizeLabel(value?: string | null, fallback = "General") {
  const s = String(value ?? "").trim();
  if (!s) return fallback;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function getExpiryToneClass(expiresAt?: string | null) {
  if (!expiresAt) return "text-[var(--gray-500)]";
  const diffDays = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "text-[#B42318] font-medium";
  if (diffDays <= 3) return "text-[#B54708] font-medium";
  return "text-[var(--gray-500)]";
}

export default function PropertyNoticesPage() {
  const { selectedPgId, properties } = useApp();
  const queryClient = useQueryClient();
  const selectedPg = properties.find((p) => p.id === selectedPgId);

  const { data: noticesData, isLoading, refetch } = useQuery({
    queryKey: ["propertyNotices", selectedPgId],
    queryFn: () => (selectedPgId ? getPropertyNotices(selectedPgId) : null),
    enabled: Boolean(selectedPgId),
  });

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [expiryTab, setExpiryTab] = useState<"active" | "expired">("active");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState("general");
  const [priority, setPriority] = useState<"normal" | "high" | "urgent">("normal");
  const [targetType, setTargetType] = useState("all_tenants");
  const [sendOnWhatsApp, setSendOnWhatsApp] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [whatsAppError, setWhatsAppError] = useState<string | null>(null);
  const [expandedNoticeIds, setExpandedNoticeIds] = useState<Record<string, boolean>>({});

  const createNoticeMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPgId || !title.trim() || !message.trim()) return;
      setWhatsAppError(null);

      // Normalize priority to allowed backend enum: 'low' | 'normal' | 'high' | 'urgent'
      const p = String(priority).toLowerCase().trim();
      const validPriority: "normal" | "high" | "urgent" =
        p === "urgent" || p === "critical"
          ? "urgent"
          : p === "high"
          ? "high"
          : "normal";

      const payload: CreateNoticePayload & { sendOnWhatsApp?: boolean } = {
        title: title.trim(),
        message: message.trim(),
        category,
        priority: validPriority,
        targetType,
        sendOnWhatsApp,
        attachmentUrl: attachmentUrl.trim() || undefined,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      };
      return createPropertyNotice(selectedPgId, payload as any);
    },
    onSuccess: (res: any) => {
      const waInfo = res?.whatsapp || res?.data?.whatsapp;
      if (sendOnWhatsApp && waInfo && waInfo.failed > 0 && waInfo.sent === 0) {
        const errMsg = waInfo.error || "WhatsApp broadcast failed to deliver.";
        setWhatsAppError(errMsg);
        toast({ title: "Notice Published (WhatsApp Failed)", description: errMsg, variant: "destructive" });
      } else {
        toast({ title: "Announcement Published", description: "Notice sent to all tenants successfully." });
      }
      setCreateModalOpen(false);
      setTitle("");
      setMessage("");
      setSendOnWhatsApp(false);
      setAttachmentUrl("");
      setExpiresAt("");
      invalidateNotices(queryClient, selectedPgId);
      queryClient.invalidateQueries({ queryKey: ["propertyNotices", selectedPgId] });
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.message || e?.message || "Failed to publish notice";
      setWhatsAppError(msg);
      toast({ title: "Could not publish notice", description: msg, variant: "destructive" });
    },
  });

  const deleteNoticeMutation = useMutation({
    mutationFn: async (noticeId: string) => {
      if (!selectedPgId) return;
      return deletePropertyNotice(selectedPgId, noticeId);
    },
    onSuccess: () => {
      toast({ title: "Notice Deleted" });
      invalidateNotices(queryClient, selectedPgId);
      queryClient.invalidateQueries({ queryKey: ["propertyNotices", selectedPgId] });
    },
  });

  const rawNotices = Array.isArray(noticesData)
    ? noticesData
    : (noticesData as any)?.data || (noticesData as any)?.notices || [];

  // Filter out auto-generated complaint status updates ("Complaint #b07a9ccd ...")
  const notices = rawNotices.filter((n: any) => {
    const t = String(n?.title || "");
    const c = String(n?.category || "").toLowerCase();
    if (/^complaint\s+#[a-z0-9]+/i.test(t) || c === "complaint_status") return false;
    return true;
  });

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notices) {
      const c = String(n?.category || "general").toLowerCase();
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([id, count]) => ({
      id,
      label: capitalizeLabel(id),
      count,
    }));
  }, [notices]);

  const availablePriorities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notices) {
      const raw = String(n?.priority || "normal").toLowerCase();
      const p = raw === "low" ? "normal" : raw;
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    const order = ["urgent", "high", "normal"];
    return order
      .filter((id) => (counts.get(id) ?? 0) > 0)
      .map((id) => ({ id, label: capitalizeLabel(id), count: counts.get(id) ?? 0 }));
  }, [notices]);

  const filteredNotices = notices.filter((n: any) => {
    const c = String(n?.category || "general").toLowerCase();
    const rawP = String(n?.priority || "normal").toLowerCase();
    const p = rawP === "low" ? "normal" : rawP;
    const isExp = Boolean(n?.expiresAt && new Date(n.expiresAt).getTime() <= Date.now());
    if (expiryTab === "active" && isExp) return false;
    if (expiryTab === "expired" && !isExp) return false;
    if (categoryFilter !== "all" && c !== categoryFilter) return false;
    if (priorityFilter !== "all" && p !== priorityFilter) return false;
    return true;
  });

  return (
    <CanAccessPage permission="room_view">
      <div className="space-y-6 pb-20 md:pb-6">
        <PageHeader
          title="Notice Board"
          description={`Broadcast announcements and updates for ${selectedPg?.name || "your tenants"}.`}
          action={
            <Button
              onClick={() => setCreateModalOpen(true)}
              className="hidden md:inline-flex bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white gap-2 font-medium"
            >
              <Plus className="h-4 w-4" /> Create notice
            </Button>
          }
        />

        {!selectedPgId ? (
          <div className="bg-white rounded-md border border-[var(--gray-200)] p-8">
            <EmptyState
              icon={<Building2 className="h-10 w-10 text-[var(--gray-400)]" />}
              title="Select a property"
              description="Choose a PG from the switcher in the top bar to view announcements."
            />
          </div>
        ) : (
          <div className="bg-white rounded-md border border-[var(--gray-200)] p-6 space-y-4">
            <div className="flex flex-col gap-3 border-b border-[var(--gray-200)] pb-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[var(--gray-900)]">
                    Announcements
                  </h2>
                  <p className="text-xs text-[var(--gray-500)] mt-0.5">
                    {expiryTab === "active"
                      ? `Visible on the tenant app (${filteredNotices.length})`
                      : `Expired notices (${filteredNotices.length})`}
                  </p>
                </div>
                <FilterButton
                  activeCount={(categoryFilter !== "all" ? 1 : 0) + (priorityFilter !== "all" ? 1 : 0)}
                  onClick={() => setFilterSheetOpen(true)}
                />
              </div>

              <FilterChips
                items={[
                  { id: "active", label: "Active" },
                  { id: "expired", label: "Expired" },
                ]}
                value={expiryTab}
                onChange={(v) => setExpiryTab(v as "active" | "expired")}
              />

              <ActiveFilterPills
                pills={[
                  ...(categoryFilter !== "all"
                    ? [{ id: "cat", label: capitalizeLabel(categoryFilter), onRemove: () => setCategoryFilter("all") }]
                    : []),
                  ...(priorityFilter !== "all"
                    ? [{ id: "prio", label: capitalizeLabel(priorityFilter), onRemove: () => setPriorityFilter("all") }]
                    : []),
                ]}
                onClearAll={() => {
                  setCategoryFilter("all");
                  setPriorityFilter("all");
                }}
              />
            </div>

            {whatsAppError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                WhatsApp Broadcast Error: {whatsAppError}
              </div>
            )}

            {isLoading ? (
              <div className="py-12 text-center text-sm text-[var(--gray-500)]">
                Loading property notices...
              </div>
            ) : filteredNotices.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-10 w-10 text-[var(--gray-400)]" />}
                title="No active notices"
                description="When you publish announcements, tenants will see them on their app."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCreateModalOpen(true)}
                    className="border-[var(--gray-300)]"
                  >
                    Publish first notice
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredNotices.map((notice: any, idx: number) => {
                  const noticeId = notice.id || notice._id || String(idx);
                  const p = String(notice.priority || "normal").toLowerCase();
                  const catKey = String(notice.category || "general").toLowerCase();
                  const catTone: "teal" | "info" | "pending" | "error" | "neutral" =
                    catKey.includes("maint") ? "pending"
                    : catKey.includes("pay") || catKey.includes("rent") ? "info"
                    : catKey.includes("rule") ? "neutral"
                    : catKey.includes("emerg") ? "error"
                    : "teal";
                  const isUrgent = p === "urgent";
                  const isHigh = p === "high";
                  const isExpanded = Boolean(expandedNoticeIds[noticeId]);
                  const isLong = String(notice.message || "").length > 160;

                  return (
                    <div
                      key={noticeId}
                      className="flex flex-col p-4 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] space-y-2.5 shadow-sm transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusChip
                          tone={catTone}
                          label={capitalizeLabel(notice.category, "General")}
                        />
                        {isUrgent ? (
                          <StatusBadge label="Urgent" tone="error" size="sm" />
                        ) : isHigh ? (
                          <StatusBadge label="High" tone="warning" size="sm" />
                        ) : (
                          <StatusBadge label="Normal" tone="info" size="sm" />
                        )}
                      </div>

                      <h3 className="text-[15px] font-semibold text-[var(--ms-ink)] leading-snug">
                        {notice.title}
                      </h3>

                      <div>
                        <p className={`text-[13px] text-[var(--ms-ink-2)] leading-relaxed whitespace-pre-wrap ${isExpanded ? "" : "line-clamp-3"}`}>
                          {notice.message}
                        </p>
                        {isLong && (
                          <button
                            type="button"
                            onClick={() => setExpandedNoticeIds((prev) => ({ ...prev, [noticeId]: !isExpanded }))}
                            className="text-[11px] font-semibold text-[#008080] mt-1 cursor-pointer"
                          >
                            {isExpanded ? "Show less" : "Read more"}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--ms-divider)]">
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--ms-ink-3)]">
                          <span className="font-medium text-[var(--ms-ink-2)]">
                            {notice.targetType === "block" ? "Specific Block" : notice.targetType === "floor" ? "Specific Floor" : notice.targetType === "room" ? "Specific Room" : "All Residents"}
                          </span>
                          {notice.createdAt && (
                            <span className="flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {formatDate(notice.createdAt)}
                            </span>
                          )}
                          {notice.expiresAt ? (
                            <DatePill
                              date={notice.expiresAt}
                              labelPrefix={new Date(notice.expiresAt).getTime() <= Date.now() ? "Expired" : "Visible until"}
                              overdue={new Date(notice.expiresAt).getTime() <= Date.now()}
                            />
                          ) : (
                            <span className="text-[11px] text-[var(--ms-ink-3)]">No end date</span>
                          )}
                          {notice.sendOnWhatsApp && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              WhatsApp Sent
                            </span>
                          )}
                        </div>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-[var(--ms-ink-3)] hover:text-[#B42318] hover:bg-[#FEF1F0] shrink-0 h-8 w-8"
                          onClick={() => deleteNoticeMutation.mutate(noticeId)}
                          aria-label="Delete notice"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Create Notice Dialog (Keyboard-Aware) */}
        <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
          <DialogContent className="sm:max-w-lg max-h-[85dvh] flex flex-col p-0 overflow-hidden">
            <DialogHeader className="px-5 pt-5 pb-3 border-b border-[var(--gray-200)] shrink-0">
              <DialogTitle className="text-base font-semibold text-[var(--gray-900)] flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-[var(--brand-600)]" />
                Publish Announcement
              </DialogTitle>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[var(--gray-700)]">
                  Title <span className="text-[#B42318]">*</span>
                </Label>
                <Input
                  value={title}
                  onFocus={(e) => setTimeout(() => e.currentTarget.scrollIntoView({ block: "nearest", behavior: "smooth" }), 200)}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Water tank cleaning tomorrow"
                  className="h-10 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[var(--gray-700)]">Category</Label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "general", label: "General" },
                    { id: "maintenance", label: "Maintenance" },
                    { id: "food", label: "Food" },
                    { id: "rules", label: "Rules" },
                    { id: "event", label: "Event" },
                    { id: "emergency", label: "Emergency" },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        category === c.id
                          ? "bg-[#008080] text-white border-[#008080]"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[var(--gray-700)]">Priority</Label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "urgent", label: "Urgent", activeCls: "bg-rose-600 text-white border-rose-600", idleCls: "bg-rose-50 text-rose-700 border-rose-200" },
                    { id: "high", label: "High", activeCls: "bg-amber-600 text-white border-amber-600", idleCls: "bg-amber-50 text-amber-700 border-amber-200" },
                    { id: "normal", label: "Normal", activeCls: "bg-sky-600 text-white border-sky-600", idleCls: "bg-sky-50 text-sky-700 border-sky-200" },
                    { id: "low", label: "Low", activeCls: "bg-emerald-600 text-white border-emerald-600", idleCls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => setPriority(pr.id as any)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        priority === pr.id ? pr.activeCls : pr.idleCls
                      }`}
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[var(--gray-700)]">
                  Notice Message <span className="text-[#B42318]">*</span>
                </Label>
                <Textarea
                  value={message}
                  onFocus={(e) => setTimeout(() => e.currentTarget.scrollIntoView({ block: "nearest", behavior: "smooth" }), 200)}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  placeholder="Type the message for tenants..."
                  className="text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-[var(--gray-700)]">Target Audience</Label>
                  <Select value={targetType} onValueChange={setTargetType}>
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all_tenants">All Residents</SelectItem>
                      <SelectItem value="block">Specific Block</SelectItem>
                      <SelectItem value="floor">Specific Floor</SelectItem>
                      <SelectItem value="room">Specific Room</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-[var(--gray-700)]">
                    Show until (optional)
                  </Label>
                  <Input
                    type="date"
                    placeholder="dd/mm/yyyy"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="h-9 text-sm"
                  />
                  <p className="text-[11px] text-[var(--gray-500)]">
                    After this date the notice is automatically hidden from tenants&apos; app. Leave empty to keep it until you remove it.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="sendOnWhatsApp"
                    checked={sendOnWhatsApp}
                    onChange={(e) => setSendOnWhatsApp(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-[#008080] focus:ring-[#008080] cursor-pointer"
                  />
                  <label htmlFor="sendOnWhatsApp" className="text-xs font-semibold text-slate-800 cursor-pointer">
                    Send WhatsApp broadcast to affected residents
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 pl-6">
                  Also sends this notice on WhatsApp to the selected residents.
                </p>
              </div>
            </div>

            <DialogFooter className="gap-2 px-5 py-3 border-t border-[var(--gray-200)] bg-white shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCreateModalOpen(false)}
                className="border-[var(--gray-300)]"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white font-medium gap-1.5"
                onClick={() => createNoticeMutation.mutate()}
                disabled={createNoticeMutation.isPending || !title.trim() || !message.trim()}
              >
                <Send className="h-4 w-4" />
                {createNoticeMutation.isPending ? "Publishing..." : "Publish Announcement"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Filter Sheet (only real PG categories + real priorities) */}
        <BottomSheet
          open={filterSheetOpen}
          onClose={() => setFilterSheetOpen(false)}
          title="Filter notices"
          footer={
            <div className="grid grid-cols-2 gap-2.5">
              <OutlineButton
                type="button"
                onClick={() => {
                  setCategoryFilter("all");
                  setPriorityFilter("all");
                  setFilterSheetOpen(false);
                }}
              >
                Reset
              </OutlineButton>
              <PrimaryButton type="button" onClick={() => setFilterSheetOpen(false)}>
                Apply ({filteredNotices.length})
              </PrimaryButton>
            </div>
          }
        >
          <div className="space-y-4">
            {availablePriorities.length > 0 && (
              <div className="space-y-2">
                <p className="text-[12px] font-semibold text-[var(--ms-ink-2)]">Priority</p>
                <FilterChips
                  items={[{ id: "all", label: "All" }, ...availablePriorities]}
                  value={priorityFilter}
                  onChange={setPriorityFilter}
                />
              </div>
            )}
            {availableCategories.length > 0 && (
              <div className="space-y-2">
                <p className="text-[12px] font-semibold text-[var(--ms-ink-2)]">Category</p>
                <FilterChips
                  items={[{ id: "all", label: "All" }, ...availableCategories]}
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                />
              </div>
            )}
          </div>
        </BottomSheet>
        {/* Mobile floating Create notice button */}
        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          style={{ bottom: "calc(var(--ms-bottomnav-h) + var(--ms-safe-bottom) + 14px)" }}
          className="md:hidden fixed right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#008080] hover:bg-[#006B6B] text-white px-4 h-12 text-sm font-semibold shadow-lg active:scale-[0.97] transition-transform cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Create notice</span>
        </button>
      </div>
    </CanAccessPage>
  );
}
