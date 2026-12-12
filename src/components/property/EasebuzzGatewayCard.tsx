import { useState, useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  CreditCard,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Building,
  Check,
  Copy,
  X,
  ArrowRight,
  RotateCcw,
  ExternalLink,
  Smartphone,
  Lock,
  FileText,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/mobile/components/ui/Primitives";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/use-toast";
import { Browser } from "@capacitor/browser";
import { isAppShell } from "@/lib/appShell";
import {
  getPaymentSettings,
  lookupIfsc,
  initiateEasebuzzOnboarding,
  refreshEasebuzzKycLink,
  verifyEasebuzzKycOtp,
  resendEasebuzzKycOtp,
  syncEasebuzzStatus,
  resetEasebuzzSubmerchant,
  getEasebuzzTestPaymentLink,
  toggleEasebuzzOnline,
  type PaymentSettings,
} from "@/api/propertyOwner";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";
import { useApp } from "@/context/AppContext";

type GatewayStepState = "done" | "current" | "upcoming";

/** Circles stay on one rail; labels wrap underneath so 360px screens don't shove the arrows off-line. */
function GatewayStepper({
  steps,
  currentTone = "primary",
}: {
  steps: Array<{ label: string; state: GatewayStepState }>;
  currentTone?: "primary" | "amber";
}) {
  return (
    <ol aria-label="Easebuzz setup progress" className="grid grid-cols-3">
      {steps.map((step, index) => {
        const lineDoneLeft = index > 0 && steps[index - 1].state === "done";
        const lineDoneRight = step.state === "done";
        return (
          <li
            key={step.label}
            className="relative flex min-w-0 flex-col items-center px-0.5 text-center"
            aria-current={step.state === "current" ? "step" : undefined}
          >
            {index > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-0 right-1/2 top-3 h-0.5 -translate-y-1/2",
                  lineDoneLeft ? "bg-emerald-500" : "bg-border",
                )}
              />
            )}
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-1/2 right-0 top-3 h-0.5 -translate-y-1/2",
                  lineDoneRight ? "bg-emerald-500" : "bg-border",
                )}
              />
            )}
            <span
              className={cn(
                "relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                step.state === "done" && "bg-emerald-600 text-white",
                step.state === "current" && currentTone === "amber" && "bg-amber-600 text-white",
                step.state === "current" && currentTone === "primary" && "bg-[#008080] text-white",
                step.state === "upcoming" && "border border-border bg-background text-muted-foreground",
              )}
            >
              {step.state === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
            </span>
            <span
              className={cn(
                "mt-1.5 block min-h-[2.5em] whitespace-pre-line text-[10px] font-semibold leading-tight sm:text-[11px]",
                step.state === "done" && "text-emerald-700 dark:text-emerald-400",
                step.state === "current" && currentTone === "amber" && "text-amber-800 dark:text-amber-300",
                step.state === "current" && currentTone === "primary" && "text-[#008080]",
                step.state === "upcoming" && "font-medium text-muted-foreground",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Label stacked above the value, action pinned to the right, so phone rows share one left edge. */
function GatewayFact({
  label,
  children,
  action,
}: {
  label: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium leading-none text-muted-foreground">{label}</p>
        <div className="mt-1 break-words text-xs font-bold leading-snug text-foreground">{children}</div>
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}

export const EasebuzzGatewayCard = () => {
  const navigate = useNavigate();
  const { selectedPgId, properties } = useApp();
  const selectedPg = Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId) : null;

  // General Loading & Settings state
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // In-Page Multi-Step State: 1 = Details Entry, 2 = KYC Pending on Easebuzz
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // Form State: Business & Identity Details
  const [businessName, setBusinessName] = useState("");
  const [entityType, setEntityType] = useState("individual");
  const [panNumber, setPanNumber] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [showPan, setShowPan] = useState(false);
  const [showAadhaar, setShowAadhaar] = useState(false);

  // Form State: Settlement Bank Details
  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [branch, setBranch] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [showAccountNumber, setShowAccountNumber] = useState(false);
  const [ifsc, setIfsc] = useState("");
  const [isLookingUpIfsc, setIsLookingUpIfsc] = useState(false);
  const [ifscLookupOk, setIfscLookupOk] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  // Step 2 KYC OTP State
  const [kycOtp, setKycOtp] = useState("");
  const [otpResendTimer, setOtpResendTimer] = useState(0);

  // Official Easebuzz KYC Link State
  const [kycDashboardUrl, setKycDashboardUrl] = useState("");
  const [copiedKycUrl, setCopiedKycUrl] = useState(false);

  // Test Link Dialog State
  const [testLinkData, setTestLinkData] = useState<{
    tenantName: string;
    roomNumber: string;
    propertyName: string;
    amount: string;
    paymentUrl: string;
    txnid: string;
    submerchantId?: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const data = await getPaymentSettings(selectedPgId);
      setSettings(data);

      // Pre-fill form if existing bank details or PG name
      if (data.submerchant) {
        const sub = data.submerchant as any;
        if (sub.businessName && !businessName) setBusinessName(sub.businessName);
        if (sub.entityType) setEntityType(sub.entityType);
        if (sub.panNumber && !panNumber) setPanNumber(sub.panNumber);
        if (sub.accountHolderName && !accountHolderName) setAccountHolderName(sub.accountHolderName);
        if (sub.bankName && !bankName) setBankName(sub.bankName);
        if (sub.branch && !branch) setBranch(sub.branch);
        if (sub.accountNumber && !accountNumber) {
          setAccountNumber(sub.accountNumber);
          setConfirmAccountNumber(sub.accountNumber);
        }
        if (sub.ifsc && !ifsc) setIfsc(sub.ifsc);
        if (sub.aadhaarNumber && !aadhaarNumber) setAadhaarNumber(sub.aadhaarNumber);
        if (sub.kycDashboardUrl) setKycDashboardUrl(sub.kycDashboardUrl);
      }

      if (data.submerchant?.status === "KYC_PENDING") {
        setCurrentStep(2);
        // Auto-refresh KYC link in the background so displayed/copied link is already fresh
        refreshEasebuzzKycLink()
          .then((res) => {
            const freshUrl = res.kycUrl || res.kycDashboardUrl || "";
            if (freshUrl) {
              setKycDashboardUrl(freshUrl);
            }
            if (res.status === "ACTIVE") {
              getPaymentSettings(selectedPgId).then(setSettings).catch(() => {});
            }
          })
          .catch(() => {});
      } else if (data.submerchant?.status === "ACTIVE") {
        // active state
      } else {
        setCurrentStep(1);
        if (selectedPg?.name && !businessName) {
          setBusinessName(selectedPg.name);
        }
      }
    } catch (err: any) {
      toast({
        title: "Error loading payment settings",
        description: err?.message || "Please check your network connection.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, [selectedPgId]);

  useEffect(() => {
    if (otpResendTimer <= 0) return;
    const t = window.setTimeout(() => setOtpResendTimer((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [otpResendTimer]);

  // Automatic IFSC Lookup
  const handleIfscChange = async (val: string) => {
    const clean = val.toUpperCase().trim();
    setIfsc(clean);
    setIfscLookupOk(false);
    if (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean)) {
      setIsLookingUpIfsc(true);
      try {
        const info = await lookupIfsc(clean);
        if (info?.bank) {
          setBankName(info.bank);
          setIfscLookupOk(true);
        }
        if (info?.branch) setBranch(info.branch);
      } catch {
        setIfscLookupOk(false);
      } finally {
        setIsLookingUpIfsc(false);
      }
    }
  };

  // Step 1: Submit Profile & Bank Details -> Create Sub-Merchant & Generate KYC Link
  const handleInitiateOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!consentChecked) {
      toast({ title: "Consent Required", description: "Please confirm these details belong to you or your business.", variant: "destructive" });
      return;
    }

    if (!businessName.trim()) {
      toast({ title: "Business Name Required", description: "Please enter your PG or Business Name.", variant: "destructive" });
      return;
    }

    if (!accountHolderName.trim()) {
      toast({ title: "Account Holder Name Required", description: "Please enter settlement account holder name.", variant: "destructive" });
      return;
    }

    if (panNumber.trim() && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber.trim().toUpperCase())) {
      toast({ title: "Invalid PAN Format", description: "PAN must be a 10-character alphanumeric code (e.g. ABCDE1234F).", variant: "destructive" });
      return;
    }

    const cleanAadhaar = aadhaarNumber.replace(/\D/g, "");
    if (cleanAadhaar && !/^\d{12}$/.test(cleanAadhaar)) {
      toast({ title: "Invalid Aadhaar Number", description: "Aadhaar must be 12 digits.", variant: "destructive" });
      return;
    }

    const cleanAcc = accountNumber.replace(/\D/g, "");
    if (!cleanAcc) {
      toast({ title: "Account Number Required", description: "Please enter your bank account number.", variant: "destructive" });
      return;
    }

    if (cleanAcc !== confirmAccountNumber.replace(/\D/g, "")) {
      toast({ title: "Account Numbers Do Not Match", description: "Please ensure both account number fields match exactly.", variant: "destructive" });
      return;
    }

    if (!ifsc.trim() || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase())) {
      toast({ title: "Invalid IFSC Code", description: "Please enter a valid 11-character Indian IFSC code.", variant: "destructive" });
      return;
    }

    setActionLoading(true);
    try {
      const res = await initiateEasebuzzOnboarding({
        businessName: businessName.trim(),
        entityType,
        panNumber: panNumber.trim().toUpperCase() || undefined,
        aadhaarNumber: cleanAadhaar || undefined,
        accountHolderName: accountHolderName.trim(),
        bankName: bankName.trim() || "Bank",
        accountNumber: cleanAcc,
        ifsc: ifsc.trim().toUpperCase(),
        branch: branch.trim() || undefined,
      });

      const kycUrl = res.kycUrl || res.kycDashboardUrl || "";
      if (kycUrl) {
        setKycDashboardUrl(kycUrl);
      }

      toast({
        title: "Sub-Merchant Created on Easebuzz",
        description: res.message || "Please complete KYC verification on the Easebuzz portal.",
      });

      setCurrentStep(2);
      await fetchSettings();

      if (kycUrl) {
        window.open(kycUrl, "_blank");
      }
    } catch (err: any) {
      toast({
        title: "Registration Failed",
        description: err?.message || "Could not save onboarding details. Please try again.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Step 2 Action: Open Easebuzz KYC Portal (always uses a freshly generated link)
  const handleOpenKycPortal = async () => {
    const useNativeBrowser = isAppShell();
    const pendingTab = !useNativeBrowser ? window.open("", "_blank") : null;
    setActionLoading(true);
    try {
      const res = await refreshEasebuzzKycLink();
      if (res.status === "ACTIVE") {
        pendingTab?.close();
        toast({
          title: "KYC Approved & Active!",
          description: "Your Easebuzz Sub-Merchant account is now verified and active.",
        });
        await fetchSettings();
        return;
      }

      const freshUrl = res.kycUrl || res.kycDashboardUrl || kycDashboardUrl || settings?.submerchant?.kycDashboardUrl || "";
      if (!freshUrl || !freshUrl.startsWith("http")) {
        pendingTab?.close();
        toast({
          title: "KYC Link Unavailable",
          description: res.message || "Could not retrieve Easebuzz KYC link. Please try again.",
          variant: "destructive",
        });
        return;
      }

      setKycDashboardUrl(freshUrl);
      setSettings((prev) =>
        prev && prev.submerchant
          ? { ...prev, submerchant: { ...prev.submerchant, kycDashboardUrl: freshUrl } }
          : prev
      );

      if (useNativeBrowser) {
        try {
          await Browser.open({ url: freshUrl });
        } catch {
          window.open(freshUrl, "_blank");
        }
      } else if (pendingTab) {
        pendingTab.location.href = freshUrl;
      } else {
        window.open(freshUrl, "_blank");
      }
    } catch (err: any) {
      pendingTab?.close();
      toast({
        title: "Could Not Open Easebuzz KYC",
        description: err?.message || "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Sync Status with Easebuzz live probe
  const handleSyncStatus = async () => {
    setActionLoading(true);
    try {
      const res = await syncEasebuzzStatus();
      if (res.status === "ACTIVE") {
        toast({
          title: "KYC Approved & Active!",
          description: "Your Easebuzz Sub-Merchant account is now verified and active.",
        });
      } else {
        toast({
          title: `Easebuzz Status: ${res.easebuzzStatus || res.status || "PENDING"}`,
          description: res.easebuzzStatusMessage || "Easebuzz verification is still pending. Please complete KYC on the Easebuzz portal.",
        });
      }
      await fetchSettings();
    } catch (err: any) {
      toast({
        title: "Sync Failed",
        description: err?.message || "Could not check verification status.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Reset Sub-Merchant so owner can re-test from scratch
  const handleReset = async () => {
    if (!window.confirm("Are you sure you want to reset your Easebuzz Sub-Merchant onboarding? This allows you to test the complete flow from scratch.")) {
      return;
    }
    setActionLoading(true);
    try {
      const res = await resetEasebuzzSubmerchant();
      toast({
        title: "Sub-Merchant Reset",
        description: res.message || "You can now test onboarding from scratch.",
      });
      setCurrentStep(1);
      await fetchSettings();
    } catch (err: any) {
      toast({
        title: "Reset Failed",
        description: err?.message || "Could not reset sub-merchant record.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Generate Live/Test Tenant Payment Link
  const handleGetTestLink = async () => {
    setActionLoading(true);
    try {
      const res = await getEasebuzzTestPaymentLink();
      setTestLinkData(res);
    } catch (err: any) {
      toast({
        title: "Could Not Generate Test Link",
        description: err?.message || "Please ensure you have active tenants in your PG.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle Accept Online UPI Payments Switch
  const handleToggleOnline = async (enabled: boolean) => {
    setActionLoading(true);
    try {
      const res = await toggleEasebuzzOnline(enabled);
      setSettings((prev) =>
        prev
          ? {
              ...prev,
              paymentMode: res.onlinePaymentsEnabled ? "GATEWAY" : "MANUAL",
              submerchant: prev.submerchant
                ? { ...prev.submerchant, onlinePaymentsEnabled: res.onlinePaymentsEnabled }
                : null,
            }
          : null
      );
      toast({
        title: enabled ? "Online UPI Payments Activated" : "Online UPI Payments Paused",
        description: enabled
          ? "Tenants will see 'Instant UPI Pay' in their portal for direct bank settlements."
          : "Tenants will use manual UPI transfer with UTR receipt.",
      });
    } catch (err: any) {
      toast({
        title: "Failed to update switch",
        description: err?.message || "Could not change online payment status.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const copySubmerchantId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const copyPaymentUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const subAccess = useSubscriptionAccess();
  const sub = settings?.submerchant;
  const isPro = Boolean(
    settings?.isProPlan ||
    subAccess.currentPlan === "PRO"
  );
  const isSubActive = sub?.status === "ACTIVE";

  if (loading) {
    return (
      <Card className="rounded-2xl border-border/80 shadow-xs">
        <CardContent className="p-6 flex items-center justify-center gap-3">
          <RefreshCw className="h-5 w-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground font-medium">
            Loading Easebuzz gateway status...
          </span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border-border/80 shadow-xs overflow-hidden">
      {/* Top Header */}
      <CardHeader className="border-b border-border/60 bg-gradient-to-r from-teal-500/10 via-emerald-500/5 to-transparent pb-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <CreditCard className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base font-bold leading-snug text-foreground">
              Online UPI Payments (Easebuzz Gateway)
            </CardTitle>
            <div className="mt-1.5">
              {isSubActive ? (
                <Badge className="shrink-0 gap-1 whitespace-nowrap border-emerald-300 bg-emerald-100 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Live & Active
                </Badge>
              ) : sub?.status === "KYC_PENDING" || currentStep === 2 ? (
                <Badge className="shrink-0 gap-1 whitespace-nowrap border-amber-300 bg-amber-100 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  <AlertCircle className="h-3 w-3" /> Aadhaar OTP Required
                </Badge>
              ) : (
                <Badge variant="outline" className="shrink-0 whitespace-nowrap text-xs font-semibold text-muted-foreground">
                  Not Onboarded
                </Badge>
              )}
            </div>
            <CardDescription className="mt-1 text-xs text-muted-foreground">
              Direct UPI collection with automatic bank settlement and tenant ledger reconciliation.
            </CardDescription>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchSettings}
              disabled={actionLoading}
              className="-ml-2 mt-1 h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${actionLoading ? "animate-spin" : ""}`} />
              Sync Status
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 p-4 sm:p-6">
        {/* ========================================================================= */}
        {/* STATE 1: NOT ONBOARDED (STEP 1: DETAILS ENTRY)                            */}
        {/* ========================================================================= */}
        {!isSubActive && currentStep === 1 && (
          <div className="space-y-6">
            <div className="rounded-xl border border-border/60 bg-muted/40 px-1 py-3">
              <GatewayStepper
                steps={[
                  { label: "Business &\nBank Details", state: "current" },
                  { label: "Aadhaar\ne-KYC", state: "upcoming" },
                  { label: "Approved\n& Live", state: "upcoming" },
                ]}
              />
            </div>

            {/* Form */}
            <form onSubmit={handleInitiateOnboarding} className="space-y-5">
              {/* Section 1: Business details */}
              <div className="border border-border/80 rounded-2xl p-4 bg-card space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <Building className="h-4 w-4 text-primary" />
                  <span>Business details</span>
                </div>

                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Business / PG Name *</Label>
                    <Input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Comfort Stay PG"
                      required
                      className="h-10 text-xs rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Account Type *</Label>
                    <SegmentedTabs<"individual" | "partnership" | "private_limited" | "llp">
                      value={entityType as any}
                      onChange={(val) => setEntityType(val)}
                      tabs={[
                        { id: "individual", label: "Individual" },
                        { id: "partnership", label: "Partnership" },
                        { id: "private_limited", label: "Pvt Ltd" },
                        { id: "llp", label: "LLP" },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: KYC */}
              <div className="border border-border/80 rounded-2xl p-4 bg-card space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  <span>KYC details</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">PAN Number</Label>
                    <div className="relative">
                      <Input
                        value={panNumber}
                        onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                        type={showPan ? "text" : "password"}
                        placeholder="ABCDE1234F"
                        maxLength={10}
                        className="h-10 text-xs font-mono uppercase pr-9 rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPan((v) => !v)}
                        aria-label={showPan ? "Hide PAN" : "Show PAN"}
                        className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                      >
                        {showPan ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Aadhaar Number</Label>
                    <div className="relative">
                      <Input
                        value={aadhaarNumber}
                        onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
                        type={showAadhaar ? "text" : "password"}
                        inputMode="numeric"
                        placeholder="12-digit Aadhaar number"
                        maxLength={12}
                        className="h-10 text-xs font-mono pr-9 rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAadhaar((v) => !v)}
                        aria-label={showAadhaar ? "Hide Aadhaar" : "Show Aadhaar"}
                        className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                      >
                        {showAadhaar ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">12 digits · Used only for Easebuzz KYC verification</p>
                  </div>
                </div>
              </div>

              {/* Section 3: Settlement bank account */}
              <div className="border border-border/80 rounded-2xl p-4 bg-card space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <CreditCard className="h-4 w-4 text-teal-600" />
                  <span>Settlement bank account</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Account Holder Name *</Label>
                    <Input
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder="Legal name on bank account"
                      required
                      className="h-10 text-xs rounded-xl"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">IFSC Code *</Label>
                    <div className="relative">
                      <Input
                        value={ifsc}
                        onChange={(e) => handleIfscChange(e.target.value)}
                        placeholder="e.g. HDFC0000001"
                        required
                        maxLength={11}
                        className="h-10 text-xs font-mono uppercase pr-8 rounded-xl"
                      />
                      {isLookingUpIfsc && (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground absolute right-2.5 top-3" />
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Bank Name *</Label>
                    <Input
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      readOnly={ifscLookupOk && Boolean(bankName)}
                      placeholder="Auto-filled from IFSC"
                      required
                      className={cn("h-10 text-xs rounded-xl", ifscLookupOk && bankName && "bg-muted/50")}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Branch Name</Label>
                    <Input
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      readOnly={ifscLookupOk && Boolean(branch)}
                      placeholder="Auto-filled from IFSC"
                      className={cn("h-10 text-xs rounded-xl", ifscLookupOk && branch && "bg-muted/50")}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Account Number *</Label>
                    <div className="relative">
                      <Input
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
                        type={showAccountNumber ? "text" : "password"}
                        inputMode="numeric"
                        placeholder="Enter account number"
                        required
                        className="h-10 text-xs font-mono pr-9 rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAccountNumber((v) => !v)}
                        aria-label={showAccountNumber ? "Hide account number" : "Show account number"}
                        className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                      >
                        {showAccountNumber ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Confirm Account Number *</Label>
                    <Input
                      value={confirmAccountNumber}
                      onChange={(e) => setConfirmAccountNumber(e.target.value.replace(/\D/g, ""))}
                      inputMode="numeric"
                      placeholder="Re-enter account number"
                      required
                      className={cn(
                        "h-10 text-xs font-mono rounded-xl",
                        confirmAccountNumber && accountNumber !== confirmAccountNumber
                          ? "border-destructive focus-visible:ring-destructive"
                          : "",
                      )}
                    />
                  </div>
                </div>
              </div>

              {/* Consent + 0.2% Fee Note */}
              <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/30 p-4">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-foreground">
                  <Checkbox
                    checked={consentChecked}
                    onCheckedChange={(v) => setConsentChecked(Boolean(v))}
                    className="mt-0.5"
                  />
                  <span>I confirm these details belong to me / my business</span>
                </label>

                <p className="text-xs text-muted-foreground">
                  Online payments: 0.2% per transaction is deducted before settlement.
                </p>
              </div>

              {/* Sticky Action Button */}
              <div className="sticky bottom-0 bg-background/95 backdrop-blur-xs pt-3 pb-1 border-t flex justify-end">
                <Button
                  type="submit"
                  disabled={actionLoading || !consentChecked}
                  className="w-full sm:w-auto bg-[#008080] hover:bg-[#006666] text-white font-bold text-xs h-11 px-6 rounded-xl gap-2"
                >
                  {actionLoading ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                  {actionLoading ? "Starting verification..." : "Start verification"}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STATE 2: KYC PENDING (OFFICIAL EASEBUZZ KYC PORTAL ACCESS)                 */}
        {/* ========================================================================= */}
        {!isSubActive && (sub?.status === "KYC_PENDING" || currentStep === 2) && (
          <div className="space-y-6">
            <div className="rounded-xl border border-border/60 bg-muted/40 px-1 py-3">
              <GatewayStepper
                currentTone="amber"
                steps={[
                  { label: "Profile &\nBank Registered", state: "done" },
                  { label: "Complete KYC\non Easebuzz", state: "current" },
                  { label: "Live &\nApproved", state: "upcoming" },
                ]}
              />
            </div>

            <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-white shadow-2xs dark:bg-card">
              {sub?.submerchantId && (
                <GatewayFact
                  label="Sub-Merchant ID"
                  action={
                    <button
                      type="button"
                      onClick={() => copySubmerchantId(sub.submerchantId!)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border/70 text-muted-foreground hover:text-primary"
                      title="Copy Sub-Merchant ID"
                      aria-label="Copy Sub-Merchant ID"
                    >
                      {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  }
                >
                  <span className="font-mono">{sub.submerchantId}</span>
                </GatewayFact>
              )}

              <GatewayFact label="Settlement Account">
                <span className="font-mono">
                  {sub?.bankLast4 || accountNumber.slice(-4)
                    ? `•••• ${sub?.bankLast4 || accountNumber.slice(-4)}`
                    : "Not added"}
                  {sub?.bankName || bankName ? ` (${sub?.bankName || bankName})` : ""}
                </span>
              </GatewayFact>

              {sub?.submerchantId && (
                <GatewayFact
                  label="Easebuzz Live Status"
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleSyncStatus}
                      disabled={loading || actionLoading}
                      className="h-7 px-2.5 text-[11px] font-semibold gap-1.5"
                    >
                      <RefreshCw className={`h-3 w-3 ${actionLoading ? "animate-spin" : ""}`} />
                      Check Status
                    </Button>
                  }
                >
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Badge
                      variant="outline"
                      className={
                        sub.easebuzzStatus === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-bold"
                          : sub.easebuzzStatus === "BLOCKED"
                          ? "bg-amber-50 text-amber-800 border-amber-200 text-[11px] font-bold"
                          : "bg-slate-50 text-slate-700 border-slate-200 text-[11px] font-bold"
                      }
                    >
                      {sub.easebuzzStatus || sub.status || "PENDING"}
                    </Badge>
                    {sub.easebuzzStatusMessage && (
                      <span className="font-medium text-muted-foreground">{sub.easebuzzStatusMessage}</span>
                    )}
                  </span>
                </GatewayFact>
              )}
            </div>

            {/* Official Easebuzz KYC Action Box */}
            <div className="rounded-xl border bg-white p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-foreground">Finish KYC on Easebuzz</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Complete your KYC with Easebuzz to accept online rent payments directly into your bank account.
                </p>
              </div>
              <ol className="space-y-2 text-sm text-foreground">
                <li className="flex gap-2"><span className="font-semibold text-[#008080]">1.</span> Open the Easebuzz verification page (requires Aadhaar OTP).</li>
                <li className="flex gap-2"><span className="font-semibold text-[#008080]">2.</span> Enter business PAN and verify the settlement bank account.</li>
                <li className="flex gap-2"><span className="font-semibold text-[#008080]">3.</span> Return here and tap Check status. Online collections activate immediately once approved.</li>
              </ol>

              {/* Main Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Button
                  type="button"
                  onClick={handleOpenKycPortal}
                  disabled={actionLoading}
                  className="w-full sm:w-auto bg-[#008080] hover:bg-[#006666] text-white font-bold text-xs h-10 px-6 gap-2 shadow-sm"
                >
                  {actionLoading ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4" />
                  )}
                  Open Easebuzz KYC
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSyncStatus}
                  disabled={actionLoading}
                  className="w-full sm:w-auto text-xs h-10 font-bold text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 gap-2"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Check status
                </Button>
              </div>

              {/* Direct 6-digit OTP verification */}
              <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">Verify KYC OTP</span>
                  <button
                    type="button"
                    disabled={otpResendTimer > 0 || actionLoading}
                    onClick={async () => {
                      setActionLoading(true);
                      try {
                        await resendEasebuzzKycOtp();
                        setOtpResendTimer(30);
                        toast({ title: "OTP resent" });
                      } catch (err: any) {
                        toast({ title: "Could not resend OTP", description: err?.message, variant: "destructive" });
                      } finally {
                        setActionLoading(false);
                      }
                    }}
                    className="text-[11px] font-semibold text-[#008080] disabled:text-muted-foreground hover:underline cursor-pointer"
                  >
                    {otpResendTimer > 0 ? `Resend in ${otpResendTimer}s` : "Resend OTP"}
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={kycOtp}
                    onChange={(e) => setKycOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    className="h-10 text-xs font-mono tracking-[0.25em] text-center sm:max-w-[200px] rounded-xl"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={kycOtp.length !== 6 || actionLoading}
                    onClick={async () => {
                      setActionLoading(true);
                      try {
                        await verifyEasebuzzKycOtp({ otp: kycOtp });
                        toast({ title: "OTP verified!" });
                        await fetchSettings();
                      } catch (err: any) {
                        toast({ title: "Verification failed", description: err?.message, variant: "destructive" });
                      } finally {
                        setActionLoading(false);
                      }
                    }}
                    className="h-10 px-4 rounded-xl bg-[#008080] hover:bg-[#006666] text-white text-xs font-semibold"
                  >
                    Verify OTP
                  </Button>
                </div>
              </div>

              {/* Direct Link Preview & Copy */}
              {(kycDashboardUrl || sub?.kycDashboardUrl) && (
                <div className="pt-3 border-t border-amber-200/60 dark:border-amber-900/40 text-left space-y-1.5">
                  <Label className="text-[11px] font-semibold text-muted-foreground flex items-center justify-between">
                    <span>Direct Easebuzz KYC Portal URL:</span>
                    <span className="text-[10px] text-muted-foreground">Opens secure hosted verification</span>
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={kycDashboardUrl || sub?.kycDashboardUrl || ""}
                      className="h-8 text-[11px] font-mono bg-white select-all text-muted-foreground"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const url = kycDashboardUrl || sub?.kycDashboardUrl || "";
                        navigator.clipboard.writeText(url);
                        setCopiedKycUrl(true);
                        setTimeout(() => setCopiedKycUrl(false), 2000);
                        toast({ title: "Link Copied", description: "Paste this link in any browser tab to complete KYC." });
                      }}
                      className="h-8 px-3 shrink-0 text-xs"
                    >
                      {copiedKycUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </Button>
                  </div>
                </div>
              )}

              {/* Reset or Edit options */}
              <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs text-muted-foreground">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentStep(1)}
                  disabled={actionLoading}
                  className="text-xs h-8 text-muted-foreground hover:text-foreground"
                >
                  Edit Bank Details
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  disabled={actionLoading}
                  className="text-xs h-8 text-muted-foreground hover:text-destructive gap-1.5"
                >
                  <RotateCcw className="h-3 w-3" />
                  Start again
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STATE 3: SUB-MERCHANT ACTIVE (MATCHES USER'S EXACT SCREENSHOT)            */}
        {/* ========================================================================= */}
        {isSubActive && (
          <div className="space-y-5">
            {/* Account Card Container */}
            <div className="rounded-xl border border-border/80 bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground tracking-wider uppercase">
                  Easebuzz Sub-Merchant Account
                </span>
                <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 text-xs font-bold gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Active & Verified
                </Badge>
              </div>

              <div className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/60 bg-white dark:bg-card">
                {sub?.submerchantId && (
                  <GatewayFact
                    label="Sub-Merchant ID"
                    action={
                      <button
                        type="button"
                        onClick={() => copySubmerchantId(sub.submerchantId!)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border/70 text-muted-foreground hover:text-primary"
                        title="Copy ID"
                        aria-label="Copy Sub-Merchant ID"
                      >
                        {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    }
                  >
                    <span className="font-mono">{sub.submerchantId}</span>
                  </GatewayFact>
                )}

                <GatewayFact label="Settlement Account">
                  <span className="font-mono">
                    {sub?.bankLast4 ? `•••• ${sub.bankLast4}` : "Not added"}
                    {sub?.bankName ? ` (${sub.bankName})` : ""}
                  </span>
                </GatewayFact>

                {sub?.easebuzzStatus && (
                  <GatewayFact label="Easebuzz Live Status">
                    <span>
                      {sub.easebuzzStatus}
                      {sub.easebuzzStatusMessage ? ` — ${sub.easebuzzStatusMessage}` : ""}
                    </span>
                  </GatewayFact>
                )}
              </div>

              {/* Action Buttons: Sync Status with Easebuzz & Tenant Payment Link */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/50">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleSyncStatus}
                    disabled={loading || actionLoading}
                    className="text-xs h-9 font-semibold text-foreground border-border/80 hover:bg-muted/50 gap-2"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${actionLoading ? "animate-spin" : ""}`} />
                    Sync Status with Easebuzz
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleGetTestLink}
                    disabled={actionLoading}
                    className="text-xs h-9 font-bold text-primary border-primary/40 hover:bg-primary/5 gap-2"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Get Tenant Payment Link to Test
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleReset}
                    disabled={actionLoading}
                    className="text-xs h-8 text-muted-foreground hover:text-destructive gap-1.5"
                    title="Reset sub-merchant to test onboarding from scratch"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset & Re-test Onboarding
                  </Button>
                </div>
              </div>
            </div>

            {/* Online UPI Switch Toggle */}
            <div className="rounded-xl border border-border/80 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="online-upi-switch" className="text-sm font-bold text-foreground flex items-center gap-2">
                  Accept Online UPI Payments
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  When turned on, tenants will see "Instant UPI Pay" in their web portal. Payments auto-settle directly to your bank account with zero manual verification needed.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Switch
                  id="online-upi-switch"
                  checked={Boolean(sub?.onlinePaymentsEnabled && isSubActive && isPro)}
                  onCheckedChange={handleToggleOnline}
                  disabled={actionLoading || !isSubActive || !isPro}
                />
                <span className="text-xs font-semibold text-foreground min-w-[50px]">
                  {sub?.onlinePaymentsEnabled && isSubActive && isPro ? "Enabled" : "Disabled"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Feature Highlights Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-muted-foreground border-t border-border/60">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
            <span>Direct settlements to your bank</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>Instant rent receipt on WhatsApp</span>
          </div>
          <div className="flex items-center gap-2">
            <Building className="h-4 w-4 text-teal-600 shrink-0" />
            <span>Zero manual UTR verification</span>
          </div>
        </div>
      </CardContent>

      {/* ========================================================================= */}
      {/* DIALOG: TENANT PAYMENT LINK TEST PREVIEW                                   */}
      {/* ========================================================================= */}
      <Dialog open={Boolean(testLinkData)} onOpenChange={(open) => !open && setTestLinkData(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-primary">
              <CreditCard className="h-5 w-5" /> Test Tenant Payment Link
            </DialogTitle>
            <DialogDescription className="text-xs">
              Live Easebuzz UPI payment link generated for tenant rent dues at your property.
            </DialogDescription>
          </DialogHeader>

          {testLinkData && (
            <div className="space-y-4 pt-1">
              <div className="p-3 bg-muted/40 rounded-xl border border-border/60 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tenant Name:</span>
                  <span className="font-bold text-foreground">{testLinkData.tenantName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Property & Room:</span>
                  <span className="font-semibold text-foreground">
                    {testLinkData.propertyName} ({testLinkData.roomNumber})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Rent Payable:</span>
                  <span className="font-bold text-emerald-600">₹{testLinkData.amount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sub-Merchant ID:</span>
                  <span className="font-mono text-foreground font-semibold">{testLinkData.submerchantId}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">Direct Checkout URL:</Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={testLinkData.paymentUrl}
                    className="h-9 text-xs font-mono select-all bg-white"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyPaymentUrl(testLinkData.paymentUrl)}
                    className="h-9 px-3 shrink-0 text-xs"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTestLinkData(null)}
              className="text-xs"
            >
              Close
            </Button>
            {testLinkData && (
              <Button
                size="sm"
                onClick={() => window.open(testLinkData.paymentUrl, "_blank")}
                className="bg-primary hover:bg-primary/90 text-white font-bold text-xs gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Payment Link
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
