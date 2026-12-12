import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Phone,
  MessageCircle,
  AlertTriangle,
  Minus,
  Plus,
  CheckCircle2,
  Check,
  Clock,
} from "lucide-react";
import {
  usePlansList,
  useCurrentPlan,
  useCreatePlanCheckoutOrderMutation,
  useVerifyPlanPaymentMutation,
  useAllRoomsAndCounts,
} from "@/hooks/usePropertyOwnerQueries";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";
import { useApp } from "@/context/AppContext";
import { toast } from "@/components/ui/use-toast";
import { formatDate, formatINR } from "@/lib/formatters";
import {
  getPaymentSettings,
  updatePaymentSettings,
  getPlanAutopayStatus,
  cancelPlanAutopay,
} from "@/api/propertyOwner";
import { SUPPORT_PHONE_TEL, supportWhatsAppUrl } from "@/config/links";
import { cn } from "@/lib/utils";
import { launchEasebuzzCheckout } from "@/lib/easebuzzCheckout";
import { EasebuzzGatewayCard } from "@/components/property/EasebuzzGatewayCard";

declare global {
  interface Window {
    EasebuzzCheckout?: any;
  }
}

function ActivePlanSummary({
  currentPlanData,
  lastInvoice,
  planName,
}: {
  currentPlanData: any;
  lastInvoice: { invoiceNumber?: string; invoiceUrl?: string | null } | null;
  planName: string;
}) {
  const invoicesList: any[] = Array.isArray(currentPlanData?.invoices) ? currentPlanData.invoices : [];
  const latestTx = invoicesList[0] || null;
  const activeSeats = currentPlanData?.maxBeds ?? currentPlanData?.currentPlan?.maxBeds ?? latestTx?.maxBeds ?? null;
  const startD = currentPlanData?.subscription?.subscriptionStartDate || latestTx?.startDate;
  const endD = currentPlanData?.expiresAt || currentPlanData?.subscription?.subscriptionEndDate || latestTx?.endDate;
  const daysLeft = currentPlanData?.daysRemaining;
  const inv = lastInvoice?.invoiceUrl ? lastInvoice : currentPlanData?.latestInvoice || lastInvoice;

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-lg bg-[#ECFAF1] px-3 py-2 text-xs font-semibold leading-relaxed text-[#157F3D]">
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{planName} is active</span>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#E2E6EA] bg-[#F8FAFC]">
        <div className="grid grid-cols-2 divide-x divide-[#EEF1F3]">
          <div className="px-3 py-2.5">
            <p className="text-[11px] text-[#6B7785]">Beds</p>
            <p className="mt-0.5 text-sm font-bold text-[#18212B]">{activeSeats ? activeSeats : "—"}</p>
          </div>
          <div className="px-3 py-2.5">
            <p className="text-[11px] text-[#6B7785]">Days left</p>
            <p className="mt-0.5 text-sm font-bold text-[#157F3D]">{typeof daysLeft === "number" ? daysLeft : "—"}</p>
          </div>
        </div>
        <div className="border-t border-[#EEF1F3] px-3 py-2.5">
          <p className="text-[11px] text-[#6B7785]">Validity</p>
          <p className="mt-0.5 text-sm font-semibold leading-snug text-[#18212B]">
            {startD ? formatDate(startD) : "—"} → {endD ? formatDate(endD) : "—"}
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-[#EEF1F3] border-t border-[#EEF1F3]">
          <div className="min-w-0 px-3 py-2.5">
            <p className="text-[11px] text-[#6B7785]">Last paid</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-[#18212B]">
              {latestTx?.amount != null ? formatINR(latestTx.amount) : "—"}
            </p>
          </div>
          <div className="min-w-0 px-3 py-2.5">
            <p className="text-[11px] text-[#6B7785]">Subtotal + GST</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums leading-snug text-[#18212B]">
              {latestTx?.subtotal != null ? `${formatINR(latestTx.subtotal)} + ${formatINR(latestTx.gstAmount)}` : "—"}
            </p>
          </div>
        </div>
      </div>

      {inv?.invoiceUrl ? (
        <a
          href={inv.invoiceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center rounded-lg border border-[#008080] px-3 py-2.5 text-center text-xs font-semibold leading-snug text-[#008080] hover:bg-[#E6F4F4]"
        >
          Download GST Invoice{inv.invoiceNumber ? ` (${inv.invoiceNumber})` : ""}
        </a>
      ) : (
        <button
          type="button"
          onClick={() => window.print()}
          className="flex w-full cursor-pointer items-center justify-center rounded-lg border border-[#E2E6EA] bg-white px-3 py-2.5 text-xs font-semibold text-[#18212B] hover:bg-[#F6F7F8]"
        >
          Download Invoice
        </button>
      )}
    </div>
  );
}

export default function Plans() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [payMode, setPayMode] = useState<"MANUAL" | "GATEWAY">("MANUAL");
  const [upiId, setUpiId] = useState("");
  const [kycStatus, setKycStatus] = useState("not_submitted");
  const [payMessage, setPayMessage] = useState("");
  const [savingPay, setSavingPay] = useState(false);
  const [savingUpi, setSavingUpi] = useState(false);

  const { data: plansData } = usePlansList();
  const { data: currentPlanData, refetch: refetchCurrentPlan } = useCurrentPlan();
  const subAccess = useSubscriptionAccess();
  const { selectedPgId, properties } = useApp();

  // Dynamic plans resolution from API
  const plansList: any[] = useMemo(() => {
    if (Array.isArray(plansData?.plans) && plansData.plans.length > 0) {
      return plansData.plans;
    }
    if (plansData?.catalog?.name || (plansData as any)?.name) {
      const cat = (plansData.catalog || plansData) as any;
      return [
        {
          id: (cat as any).id || (plansData as any)?.id || "pro",
          name: cat.name || "PG Ease Plan",
          displayName: cat.displayName || cat.name || "PG Ease Plan",
          description:
            cat.description ||
            "Complete PG management system with rent collection, tenant KYC, and automated reminders.",
          features: cat.features || (plansData as any)?.features || [],
          offer: cat.offer || (plansData as any)?.offer,
          cycles: cat.cycles || (plansData as any)?.cycles,
          pricePerBed: cat.pricePerBed,
        },
      ];
    }
    return [];
  }, [plansData]);

  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  useEffect(() => {
    if (plansList.length > 0 && (!selectedPlanId || !plansList.some((p: any) => p.id === selectedPlanId))) {
      setSelectedPlanId(plansList[0].id);
    }
  }, [plansList, selectedPlanId]);

  const activePlan = useMemo(() => {
    return plansList.find((p: any) => p.id === selectedPlanId) || plansList[0] || null;
  }, [plansList, selectedPlanId]);

  const selectedPg = useMemo(
    () => properties.find((p) => p.id === selectedPgId),
    [properties, selectedPgId]
  );

  // Auto-detect beds from active inventory
  const roomsQuery = useAllRoomsAndCounts(selectedPgId);
  const detectedBeds = useMemo(() => {
    const rooms = roomsQuery.data ?? [];
    return rooms.reduce((sum, r) => sum + (r.totalBeds ?? 0), 0);
  }, [roomsQuery.data]);

  // Selected bed capacity for checkout (min 1) — reset whenever switching PGs
  const [selectedBeds, setSelectedBeds] = useState<number>(() => Math.max(1, detectedBeds || 25));
  const [bedInput, setBedInput] = useState<string>(() => String(Math.max(1, detectedBeds || 25)));
  const syncedPgRef = useRef<string | null | undefined>(undefined);

  const applyBedCount = (nextBeds: number) => {
    const clamped = Math.min(1000, Math.max(1, Math.round(nextBeds || 1)));
    setSelectedBeds(clamped);
    setBedInput(String(clamped));
  };

  useEffect(() => {
    if (!selectedPgId) return;
    if (roomsQuery.isFetching) return;
    if (syncedPgRef.current !== selectedPgId) {
      syncedPgRef.current = selectedPgId;
      applyBedCount(Math.max(1, detectedBeds || 25));
    }
  }, [selectedPgId, roomsQuery.isFetching, detectedBeds]);

  useEffect(() => {
    getPaymentSettings(selectedPgId)
      .then((settings) => {
        setPayMode(settings.paymentMode === "GATEWAY" ? "GATEWAY" : "MANUAL");
        setUpiId(settings.upiId || "");
        setKycStatus(settings.kycStatus || "not_submitted");
        setPayMessage(settings.message || "");
      })
      .catch(() => {});
  }, [selectedPgId]);

  const savePaymentMode = async (next: "MANUAL" | "GATEWAY") => {
    const ok = window.confirm(
      next === "GATEWAY"
        ? "Tenants will pay inside the app. Until KYC is approved, they still pay your UPI. Continue?"
        : "Tenants will pay your UPI. You check the payment and mark it paid. Continue?",
    );
    if (!ok) return;
    setSavingPay(true);
    try {
      const saved = await updatePaymentSettings({
        paymentMode: next,
        upiId,
        ...(selectedPgId ? { propertyId: selectedPgId } : {}),
      });
      setPayMode(saved.paymentMode === "GATEWAY" ? "GATEWAY" : "MANUAL");
      setUpiId(saved.upiId || "");
      setKycStatus(saved.kycStatus || "not_submitted");
      setPayMessage(saved.message || "");
      toast({ title: "Payment method updated", description: saved.message });
    } catch (err: any) {
      toast({ title: "Could not update payment method", description: err?.message, variant: "destructive" });
    } finally {
      setSavingPay(false);
    }
  };

  const saveUpi = async () => {
    setSavingUpi(true);
    try {
      const saved = await updatePaymentSettings({
        paymentMode: payMode,
        upiId,
        ...(selectedPgId ? { propertyId: selectedPgId } : {}),
      });
      setUpiId(saved.upiId || "");
      setPayMessage(saved.message || "");
      toast({ title: "UPI ID saved" });
    } catch (err: any) {
      toast({ title: "Could not save UPI ID", description: err?.message, variant: "destructive" });
    } finally {
      setSavingUpi(false);
    }
  };

  const createOrderMut = useCreatePlanCheckoutOrderMutation();
  const [lastInvoice, setLastInvoice] = useState<{ invoiceNumber?: string; invoiceUrl?: string | null } | null>(null);
  const verifyPaymentMut = useVerifyPlanPaymentMutation();
  const [enableAutopay, setEnableAutopay] = useState(true);
  const [autopayState, setAutopayState] = useState<{
    hasAutopay: boolean;
    mandate: { status: string; authType: string; nextDebitAt: string | null } | null;
  } | null>(null);
  const [cancellingAutopay, setCancellingAutopay] = useState(false);

  const refreshAutopayStatus = async () => {
    try {
      const res = await getPlanAutopayStatus(selectedPgId);
      setAutopayState({ hasAutopay: res.hasAutopay, mandate: res.mandate });
    } catch {
      setAutopayState(null);
    }
  };

  useEffect(() => {
    void refreshAutopayStatus();
  }, [selectedPgId]);

  const handleCancelAutopay = async () => {
    setCancellingAutopay(true);
    try {
      const res = await cancelPlanAutopay(selectedPgId);
      toast({ title: "AutoPay Cancelled", description: res.message });
      await refreshAutopayStatus();
    } catch (err: any) {
      toast({ title: "Could not cancel AutoPay", description: err?.message, variant: "destructive" });
    } finally {
      setCancellingAutopay(false);
    }
  };

  useEffect(() => {
    if (!selectedPgId) {
      setLastInvoice(null);
      return;
    }
    try {
      const raw = localStorage.getItem(`pgease:lastSubInvoice:${selectedPgId}`);
      setLastInvoice(raw ? JSON.parse(raw) : null);
    } catch {
      setLastInvoice(null);
    }
  }, [selectedPgId]);

  // Dynamic pricing calculation from active plan in API (no hardcoded fallback price)
  const getPlanMonthlyRate = (plan: any) => {
    if (!plan) return 0;
    if (plan.pricing?.monthly?.pricePerBed != null && Number(plan.pricing.monthly.pricePerBed) > 0) {
      return Number(plan.pricing.monthly.pricePerBed);
    }
    if (plan.cycles?.monthly?.pricePerBed != null && Number(plan.cycles.monthly.pricePerBed) > 0) {
      return Number(plan.cycles.monthly.pricePerBed);
    }
    if (plan.pricePerBed != null && Number(plan.pricePerBed) > 0) return Number(plan.pricePerBed);
    if (plan.price != null && Number(plan.price) > 0) return Number(plan.price);
    return 0;
  };

  const getPlanYearlyRate = (plan: any) => {
    if (!plan) return 490;
    if (plan.pricing?.yearly?.pricePerBed != null && Number(plan.pricing.yearly.pricePerBed) > 0) {
      return Number(plan.pricing.yearly.pricePerBed);
    }
    if (plan.cycles?.yearly?.pricePerBed != null && Number(plan.cycles.yearly.pricePerBed) > 0) {
      return Number(plan.cycles.yearly.pricePerBed);
    }
    if (plan.priceAnnual != null && Number(plan.priceAnnual) > 0) return Number(plan.priceAnnual);
    const m = getPlanMonthlyRate(plan);
    return m * 10;
  };

  const activeMonthlyRate = useMemo(() => getPlanMonthlyRate(activePlan), [activePlan]);
  const activeYearlyRate = useMemo(() => getPlanYearlyRate(activePlan), [activePlan]);

  const activeMonthlyStrike = useMemo(() => {
    if (!activePlan) return null;
    const strike =
      activePlan.pricing?.monthly?.strikePerBed ??
      activePlan.cycles?.monthly?.strikePerBed ??
      activePlan.strikePrice ??
      null;
    return strike ? Number(strike) : null;
  }, [activePlan]);

  const activeYearlyStrike = useMemo(() => {
    if (!activePlan) return null;
    const strike =
      activePlan.pricing?.yearly?.strikePerBed ??
      activePlan.cycles?.yearly?.strikePerBed ??
      null;
    return strike ? Number(strike) : null;
  }, [activePlan]);

  const unitRate = billingCycle === "annual" ? activeYearlyRate : activeMonthlyRate;
  const strikeRate = billingCycle === "annual" ? activeYearlyStrike : activeMonthlyStrike;

  const subtotal = unitRate * selectedBeds;
  const gstPercent = Number((plansData as any)?.gstPercent ?? (plansData as any)?.catalog?.gstPercent ?? 18);
  const gstAmount = Math.round(subtotal * gstPercent) / 100;
  const planTotal = Math.round((subtotal + gstAmount) * 100) / 100;

  const rawOfferBadge =
    activePlan?.offer?.badge ||
    (activePlan?.offer?.enabled ? activePlan?.offer?.badge : null) ||
    (plansData as any)?.offer?.badge ||
    null;
  // Do not display expired festival offer banners (e.g. Diwali)
  const activeOfferBadge =
    rawOfferBadge && /diwali/i.test(String(rawOfferBadge)) ? null : rawOfferBadge;

  const normalizedPlanName = useMemo(() => {
    const raw = activePlan?.displayName || activePlan?.name || "PG Ease Plan";
    return /pro|lite/i.test(raw) ? "PG Ease Plan" : raw;
  }, [activePlan]);

  const sanitizedFeatures = useMemo(() => {
    const list: string[] = Array.isArray(activePlan?.features) ? activePlan.features : [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const f of list) {
      const cleaned = String(f || "").trim().replace(/pgease\.in/gi, "pgease.com");
      if (!cleaned) continue;
      if (/police\s*verification/i.test(cleaned)) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
    }
    return out;
  }, [activePlan]);

  const kycText = (() => {
    const status = kycStatus.toLowerCase();
    if (status === "active" || status === "approved") return "KYC approved. Automatic collection can run.";
    if (status === "pending") return "KYC is being checked. Until it is approved, tenants pay your UPI.";
    return "KYC has not been started. Until it is approved, tenants pay your UPI.";
  })();

  const handleUpgradeCheckout = async () => {
    if (!activePlan?.id) {
      toast({
        title: "No plan selected",
        description: "Please select an active subscription plan.",
        variant: "destructive",
      });
      return;
    }
    if (properties.length > 0 && !selectedPgId) {
      toast({
        title: "Select a PG first",
        description: "Please choose which PG you are buying this plan for.",
        variant: "destructive",
      });
      return;
    }

    try {
      const planId = activePlan.id;
      const targetPropertyId = selectedPgId || undefined;
      const order = await createOrderMut.mutateAsync({
        planId,
        propertyId: targetPropertyId,
        billingCycle,
        numberOfBeds: selectedBeds,
        gateway: "easebuzz",
        enableAutopay,
        authType: "upi_autopay",
      });

      if (!order.access_key) {
        throw new Error("Could not initialize Easebuzz checkout session.");
      }

      if (!window.EasebuzzCheckout) {
        const script = document.createElement("script");
        script.src = "https://ebz-static.s3.ap-south-1.amazonaws.com/easecheckout/v2.0.0/easebuzz-checkout-v2.min.js";
        document.body.appendChild(script);
        await new Promise((resolve) => (script.onload = resolve));
      }

      launchEasebuzzCheckout(
        {
          key: order.key || order.keyId,
          access_key: order.access_key,
          env: order.env || "prod",
          txnid: order.txnid || order.orderId,
          amount: order.amount,
          is_sandbox: (order as any).is_sandbox,
        },
        {
          onSuccess: async (response_data: any) => {
            try {
              const verified: any = await verifyPaymentMut.mutateAsync({
                gateway: "easebuzz",
                txnid: response_data.txnid || order.orderId,
                easebuzz_id: response_data.easebuzz_id,
                hash: response_data.hash,
                status: response_data.status,
                easebuzz_response: response_data,
                planId,
                propertyId: targetPropertyId,
                billingCycle,
                durationMonths: billingCycle === "annual" ? 12 : 1,
                numberOfBeds: selectedBeds,
              });
              if (verified?.invoiceNumber || verified?.invoiceUrl) {
                const inv = { invoiceNumber: verified.invoiceNumber, invoiceUrl: verified.invoiceUrl };
                setLastInvoice(inv);
                try {
                  localStorage.setItem(`pgease:lastSubInvoice:${targetPropertyId}`, JSON.stringify(inv));
                } catch {}
              }
              toast({
                title: "Subscription Activated! 👑",
                description: `${selectedPg?.name || "Your PG"} is now active on ${activePlan?.displayName || activePlan?.name || "PG Ease Plan"} for ${selectedBeds} beds.`,
              });
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["currentPlan"] }),
                queryClient.invalidateQueries({ queryKey: ["my-features"] }),
              ]);
              refetchCurrentPlan();
            } catch (err: any) {
              toast({
                title: "Payment Verification Failed",
                description: err?.message || "Please contact support if amount was debited.",
                variant: "destructive",
              });
            }
          },
          onFailure: (response_data: any) => {
            toast({
              title: "Payment Not Completed",
              description: response_data.error_Message || response_data.status || "Cancelled by user.",
              variant: "destructive",
            });
          },
        }
      );
    } catch (err: any) {
      toast({
        title: "Could not initiate checkout",
        description: err?.message || "Please try again or contact your dedicated account manager.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-3xl space-y-5 pb-16">
      <div className="space-y-3">
        <h1 className="hidden md:block text-2xl font-semibold text-[#18212B]">Plans & billing</h1>
        <section className="min-w-0 rounded-xl border border-[#E2E6EA] bg-white p-4 shadow-sm">
          <h2 className="break-words text-base font-semibold leading-snug text-[#18212B]">
            Plan for {selectedPg?.name || "this PG"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#556270]">
            Plans are billed separately for each PG. This page follows the property selected in the menu above.
          </p>

          <div className="mt-3">
            {subAccess.isTrial ? (
              <div className="flex items-start gap-2 rounded-lg bg-[#FFF7E6] px-3 py-2 text-xs font-semibold leading-relaxed text-[#A15C07]">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Your current access ends in {subAccess.trialDaysRemaining} days. Buy a plan below to continue.</span>
              </div>
            ) : subAccess.planRequired ? (
              <div className="flex items-start gap-2 rounded-lg bg-[#FEF1F0] px-3 py-2 text-xs font-semibold leading-relaxed text-[#B42318]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>No active plan. Choose a plan below to activate.</span>
              </div>
            ) : subAccess.isExpired ? (
              <div className="flex items-start gap-2 rounded-lg bg-[#FEF1F0] px-3 py-2 text-xs font-semibold leading-relaxed text-[#B42318]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>This plan has expired. Choose a plan below to renew.</span>
              </div>
            ) : (
              <ActivePlanSummary currentPlanData={currentPlanData} lastInvoice={lastInvoice} planName={subAccess.planDisplayName} />
            )}
          </div>
        </section>
      </div>

      {subAccess.isExpired && (
        <div className="rounded-lg border border-[#F6C7C2] bg-[#FEF1F0] p-4 text-sm text-[#7A1E14]">
          Your data is safe and viewable. Buy a plan below to continue adding residents and recording payments.
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={SUPPORT_PHONE_TEL} className="inline-flex items-center gap-1 rounded border bg-white px-3 py-1.5 text-xs font-semibold text-[#18212B]">
              <Phone className="h-3.5 w-3.5" /> Call Support
            </a>
            <a href={supportWhatsAppUrl("Hi, I want to activate my PG Ease subscription plan.")} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded bg-[#157F3D] px-3 py-1.5 text-xs font-semibold text-white">
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
            </a>
          </div>
        </div>
      )}

      {/* Step 1: Select Plan & Capacity */}
      <section className="min-w-0 space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-4 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#008080]">
            {plansList.length > 1 ? "Choose a plan" : "Buy or renew"}
          </p>
          {plansList.length > 1 ? (
            <>
              <h2 className="mt-1 text-lg font-bold leading-snug text-[#18212B]">Choose your plan</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#556270]">
                Select the plan that fits your PG&apos;s collection style.
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-[#556270]">
              Priced per bed. GST is added at checkout.
            </p>
          )}
        </div>

        {/* Dynamic Plan Cards from API */}
        {plansList.length > 1 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {plansList.map((plan: any) => {
              const isSelected = plan.id === selectedPlanId;
              const mRate = getPlanMonthlyRate(plan);
              const yRate = getPlanYearlyRate(plan);
              const rate = billingCycle === "annual" ? yRate : mRate;
              const features: string[] = Array.isArray(plan.features) ? plan.features : [];

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-all relative flex flex-col justify-between cursor-pointer",
                    isSelected
                      ? "border-[#008080] bg-[#E8F4F4]/50 ring-2 ring-[#008080]"
                      : "border-[#E2E6EA] bg-white hover:border-slate-300",
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-[#18212B]">
                        {plan.displayName || plan.name}
                      </span>
                      {isSelected ? (
                        <CheckCircle2 className="h-5 w-5 text-[#008080]" />
                      ) : null}
                    </div>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold text-[#18212B]">
                        ₹{rate}
                      </span>
                      <span className="text-xs text-[#556270]">
                        / bed / {billingCycle === "annual" ? "year" : "month"}
                      </span>
                    </div>
                    {plan.description && (
                      <p className="mt-1.5 text-xs text-[#556270] leading-relaxed">
                        {plan.description}
                      </p>
                    )}
                    {features.length > 0 && (
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                        {features.slice(0, 5).map((f: string, i: number) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#008080]" />
                            <span className="min-w-0">{f}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* Single Plan Card (matches API when 1 plan is configured) */
          activePlan && (
            <div className="relative min-w-0 space-y-3 rounded-xl border border-[#008080] bg-[#E8F4F4]/40 p-4">
              {activeOfferBadge && (
                <div className="inline-block rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  {activeOfferBadge}
                </div>
              )}
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 text-lg font-bold leading-tight text-[#18212B]">
                  {normalizedPlanName}
                </h2>
                <div className="shrink-0 text-right">
                  <div className="flex items-baseline justify-end gap-1.5">
                    {strikeRate && strikeRate > unitRate && (
                      <span className="text-sm font-semibold tabular-nums text-slate-400 line-through">
                        ₹{strikeRate}
                      </span>
                    )}
                    <span className="text-2xl font-extrabold tabular-nums text-[#18212B]">
                      ₹{unitRate}
                    </span>
                  </div>
                  <span className="block text-[11px] text-[#556270]">
                    per bed / {billingCycle === "annual" ? "year" : "month"}
                  </span>
                </div>
              </div>
              <p className="break-words text-xs leading-relaxed text-[#556270]">
                {activePlan.description || "Complete PG management system with automated rent collection, KYC, and instant reminders."}
              </p>

              {/* Dynamic Feature list from API */}
              {sanitizedFeatures.length > 0 && (
                <div className="pt-2 border-t border-teal-600/15 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                  {sanitizedFeatures.map((feat: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#008080]" />
                      <span className="min-w-0">{feat}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {/* Capacity Selector */}
        <div>
          <label htmlFor="plan-bed-count" className="block text-sm font-semibold text-[#18212B]">
            How many beds do you need?
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="flex h-10 items-center overflow-hidden rounded-md border border-[#C8CFD6] bg-white">
              <button
                type="button"
                aria-label="Fewer beds"
                disabled={selectedBeds <= 1}
                onClick={() => applyBedCount(selectedBeds <= 5 ? selectedBeds - 1 : selectedBeds - 5)}
                className="h-full w-10 text-[#556270] hover:bg-[#F6F7F8] disabled:opacity-30 cursor-pointer"
              >
                <Minus className="mx-auto h-4 w-4" />
              </button>
              <div className="flex items-center px-2 border-l border-r border-[#E2E6EA] h-full">
                <input
                  id="plan-bed-count"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1000}
                  aria-label="Number of beds"
                  value={bedInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                      setBedInput("");
                      return;
                    }
                    const parsed = parseInt(raw, 10);
                    if (!Number.isNaN(parsed)) {
                      const clamped = Math.min(1000, Math.max(1, parsed));
                      setSelectedBeds(clamped);
                      setBedInput(String(clamped));
                    }
                  }}
                  onBlur={() => {
                    const parsed = parseInt(bedInput, 10);
                    applyBedCount(Number.isNaN(parsed) ? 1 : parsed);
                  }}
                  className="w-14 bg-transparent text-center text-sm font-bold text-[#18212B] outline-none tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="text-xs font-medium text-[#556270] pr-1 select-none">
                  {selectedBeds === 1 ? "bed" : "beds"}
                </span>
              </div>
              <button
                type="button"
                aria-label="More beds"
                disabled={selectedBeds >= 1000}
                onClick={() => applyBedCount(selectedBeds + 5)}
                className="h-full w-10 text-[#556270] hover:bg-[#F6F7F8] disabled:opacity-30 cursor-pointer"
              >
                <Plus className="mx-auto h-4 w-4" />
              </button>
            </div>
            {[25, 50, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyBedCount(preset)}
                className={`h-10 rounded-md border px-3 text-sm font-semibold cursor-pointer ${selectedBeds === preset ? "border-[#008080] bg-[#008080] text-white" : "border-[#E2E6EA] bg-[#F6F7F8] text-[#556270]"}`}
              >
                {preset}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[#6B7785]">
            Type your exact bed count (min 1, max 1000) or select a preset.
          </p>
          {detectedBeds > 0 && (
            <button
              type="button"
              onClick={() => applyBedCount(detectedBeds)}
              className="mt-1.5 text-sm font-semibold text-[#008080] hover:underline cursor-pointer"
            >
              Use the {detectedBeds} beds already in {selectedPg?.name || "your PG"}
            </button>
          )}
        </div>

        {/* Monthly vs Annual Toggle */}
        <div>
          <p className="text-sm font-semibold text-[#18212B]">Pay every month, or once a year?</p>
          <div className="mt-2 grid min-w-0 grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`min-w-0 whitespace-normal rounded-lg border p-3 text-left cursor-pointer ${billingCycle === "monthly" ? "border-[#008080] bg-[#E8F4F4]" : "border-[#E2E6EA] bg-white"}`}
            >
              <div className="text-sm font-bold text-[#18212B]">Monthly</div>
              <div className="text-xs leading-snug text-[#556270]">
                ₹{activeMonthlyRate} per bed
              </div>
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`min-w-0 whitespace-normal rounded-lg border p-3 text-left cursor-pointer ${billingCycle === "annual" ? "border-[#008080] bg-[#E8F4F4]" : "border-[#E2E6EA] bg-white"}`}
            >
              <div className="text-sm font-bold text-[#18212B]">Yearly</div>
              <div className="text-xs font-semibold leading-snug text-[#157F3D]">
                2 months free
                <span className="mt-0.5 block font-medium">₹{activeYearlyRate}/bed</span>
              </div>
            </button>
          </div>
        </div>

        {/* Itemized Pricing & GST Breakdown */}
        <div className="border-t border-[#EEF1F3] pt-4 space-y-3">
          <p className="text-sm font-semibold text-[#18212B]">
            Billing Breakdown ({activePlan?.displayName || activePlan?.name || "PG Ease Plan"})
          </p>
          <div className="min-w-0 space-y-2 rounded-lg border border-[#E2E6EA] bg-[#F8FAFC] p-3.5 text-xs">
            <div className="text-[#556270]">
              <p>Property</p>
              <p className="mt-0.5 break-words font-semibold text-[#18212B]">{selectedPg?.name || "Selected PG"}</p>
            </div>
            <div className="flex items-start justify-between gap-3 text-[#556270]">
              <span className="min-w-0 leading-snug">
                {selectedBeds} {selectedBeds === 1 ? "bed" : "beds"} × {formatINR(unitRate)} / {billingCycle === "annual" ? "year" : "month"}
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-[#18212B]">{formatINR(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[#556270]">
              <span>GST ({gstPercent}%)</span>
              <span className="shrink-0 font-semibold tabular-nums text-[#18212B]">{formatINR(gstAmount)}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[#556270]">
              <span>Platform fee</span>
              <span className="shrink-0 font-semibold tabular-nums text-[#18212B]">₹0</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-[#E2E6EA] pt-2 text-sm font-extrabold text-[#18212B]">
              <span>Total ({billingCycle === "annual" ? "yearly" : "monthly"})</span>
              <span className="shrink-0 tabular-nums">{formatINR(planTotal)}</span>
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-lg border border-[#E2E6EA] bg-[#F8FAFB] p-3">
          <div className="flex items-start justify-between gap-3">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#18212B]">
              <input
                type="checkbox"
                checked={enableAutopay}
                onChange={(e) => setEnableAutopay(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#008080] rounded"
              />
              <div>
                <span className="font-semibold block">
                  Enable Auto-Pay via Easebuzz (UPI AutoPay)
                </span>
                <span className="text-[#556270]">
                  Automatically renew your {billingCycle === "annual" ? "yearly" : "monthly"} plan before expiry. Cancel anytime.
                </span>
              </div>
            </label>
          </div>
          {autopayState?.hasAutopay && autopayState.mandate && (
            <div className="mt-2.5 pt-2.5 border-t border-[#E2E6EA] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#065F46] font-medium">
                Auto-Pay Active ({autopayState.mandate.authType.replace("_", " ").toUpperCase()})
                {autopayState.mandate.nextDebitAt
                  ? ` · Next renewal ${new Date(autopayState.mandate.nextDebitAt).toLocaleDateString("en-IN")}`
                  : ""}
              </span>
              <button
                type="button"
                onClick={handleCancelAutopay}
                disabled={cancellingAutopay}
                className="text-red-600 hover:text-red-700 font-semibold underline disabled:opacity-50"
              >
                {cancellingAutopay ? "Cancelling..." : "Cancel Auto-Pay"}
              </button>
            </div>
          )}
        </div>

        <p className="mt-3 text-xs text-[#6B7785]">
          Fees are non-refundable except duplicate or failed charges. See{" "}
          <a
            href="https://pgease.com/refund-policy/owners"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#008080] underline"
          >
            Refund Policy
          </a>
          .
        </p>

        <button
          type="button"
          disabled={createOrderMut.isPending || !activePlan}
          onClick={handleUpgradeCheckout}
          className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#008080] text-sm font-semibold text-white hover:bg-[#006B6B] disabled:opacity-50 cursor-pointer shadow-sm"
        >
          {createOrderMut.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span>
              Pay {formatINR(planTotal)} with Easebuzz
            </span>
          )}
        </button>
      </section>

      {/* Subscription Billing & Transaction History */}
      {(() => {
        const invoicesList: any[] = Array.isArray((currentPlanData as any)?.invoices)
          ? (currentPlanData as any).invoices
          : [];
        return (
          <section className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-4 shadow-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#008080]">Billing History</p>
              <h2 className="mt-0.5 text-base font-bold leading-snug text-[#18212B]">Invoices</h2>
              <p className="text-xs text-[#556270]">
                All subscription payments, seat counts, GST breakdowns, and downloadable tax invoices.
              </p>
            </div>
            {invoicesList.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#E2E6EA] bg-[#F8FAFC] p-4 text-xs text-[#6B7785]">
                No subscription transactions recorded yet for {selectedPg?.name || "this PG"}.
              </p>
            ) : (
              <>
              <div className="space-y-2 md:hidden">
                {invoicesList.map((inv: any) => (
                  <article key={inv.id || inv.invoiceNumber} className="rounded-lg border border-[#E2E6EA] bg-[#F8FAFC] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#18212B]">{inv.planName || "PG Ease Plan"}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#6B7785]">
                          {formatDate(inv.createdAt || inv.startDate)}
                          {inv.invoiceNumber ? ` · ${inv.invoiceNumber}` : ""}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 rounded-full bg-[#ECFAF1] px-2 py-0.5 text-[11px] font-semibold capitalize text-[#157F3D]">
                        {inv.status || "paid"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#6B7785]">
                      {inv.maxBeds ? `${inv.maxBeds} beds` : "—"}
                      {inv.durationMonths ? ` · ${inv.durationMonths} mo` : ""}
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#6B7785]">Subtotal</p>
                        <p className="font-semibold tabular-nums text-[#18212B]">{inv.subtotal != null ? formatINR(inv.subtotal) : "—"}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#6B7785]">GST</p>
                        <p className="font-semibold tabular-nums text-[#18212B]">{inv.gstAmount != null ? formatINR(inv.gstAmount) : "—"}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#6B7785]">Paid</p>
                        <p className="font-bold tabular-nums text-[#18212B]">{inv.amount != null ? formatINR(inv.amount) : "—"}</p>
                      </div>
                    </div>
                    {inv.invoiceUrl ? (
                      <a
                        href={inv.invoiceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2.5 flex w-full items-center justify-center rounded-lg border border-[#008080] px-2 py-2 text-[11px] font-semibold text-[#008080] hover:bg-[#E6F4F4]"
                      >
                        Download PDF
                      </a>
                    ) : null}
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E6EA] text-[#6B7785]">
                      <th className="py-2 pr-3 font-semibold">Date</th>
                      <th className="py-2 pr-3 font-semibold">Invoice #</th>
                      <th className="py-2 pr-3 font-semibold">Plan & Seats</th>
                      <th className="py-2 pr-3 font-semibold text-right">Subtotal</th>
                      <th className="py-2 pr-3 font-semibold text-right">GST (18%)</th>
                      <th className="py-2 pr-3 font-semibold text-right">Total Paid</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 font-semibold text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F3]">
                    {invoicesList.map((inv: any) => (
                      <tr key={inv.id || inv.invoiceNumber}>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-[#18212B]">
                          {formatDate(inv.createdAt || inv.startDate)}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-[11px] text-[#18212B]">
                          {inv.invoiceNumber || "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-[#18212B]">
                          <div className="font-semibold">{inv.planName || "PG Ease Plan"}</div>
                          <div className="text-[11px] text-[#6B7785]">
                            {inv.maxBeds ? `${inv.maxBeds} beds` : "—"}
                            {inv.durationMonths ? ` · ${inv.durationMonths} mo` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right whitespace-nowrap text-[#18212B]">
                          {inv.subtotal != null ? formatINR(inv.subtotal) : "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-right whitespace-nowrap text-[#18212B]">
                          {inv.gstAmount != null ? formatINR(inv.gstAmount) : "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-right whitespace-nowrap font-bold text-[#18212B]">
                          {inv.amount != null ? formatINR(inv.amount) : "—"}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className="inline-flex rounded-full bg-[#ECFAF1] px-2 py-0.5 text-[11px] font-semibold text-[#157F3D] capitalize">
                            {inv.status || "paid"}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          {inv.invoiceUrl ? (
                            <a
                              href={inv.invoiceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-[#008080] px-2 py-1 text-[11px] font-semibold text-[#008080] hover:bg-[#E6F4F4]"
                            >
                              Download PDF
                            </a>
                          ) : (
                            <span className="text-[#6B7785]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </section>
        );
      })()}

      {/* Step 2: Tenant Collection Method */}
      <section className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#008080]">Rent collection</p>
          <h2 className="mt-1 text-lg font-semibold text-[#18212B]">Online payments from tenants</h2>
          <p className="mt-1 text-sm text-[#556270]">This is separate from your PG Ease plan. Complete the steps so rent can settle to your bank.</p>
        </div>

        <EasebuzzGatewayCard />
      </section>

      <button
        type="button"
        onClick={() => navigate("/referrals")}
        className="text-sm font-semibold text-[#008080] hover:underline cursor-pointer"
      >
        Know another PG owner? Invite them and earn ₹1,000.
      </button>
    </div>
  );
}
