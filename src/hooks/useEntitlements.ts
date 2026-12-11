import { useMemo, useState, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentPlan, useMyFeaturesQuery, queryKeys } from "./usePropertyOwnerQueries";
import { useApp } from "@/context/AppContext";
import { authStorage } from "@/api/http";
import { FEATURE_CATALOGUE, getFeatureDefinition } from "@/config/featureCatalogue";

export type SubscriptionStatus = "TRIAL" | "LITE" | "PRO" | "EXPIRED" | "PLAN_REQUIRED";

export interface EntitlementsInfo {
  /** Normalized subscription status driven by API */
  status: SubscriptionStatus;
  /** True when the selected PG has no plan yet and requires initial plan activation */
  planRequired: boolean;
  /** Name of plan, e.g. "Pro Trial", "Lite", "Pro", "Trial Expired" */
  planName: string;
  /** User-friendly display name */
  planDisplayName: string;
  /** True if currently in 45-day Pro trial */
  isTrial: boolean;
  /** True if trial has elapsed and no active paid plan exists */
  isExpired: boolean;
  /** True if user has active Pro entitlement (includes Pro Trial) */
  isPro: boolean;
  /** True if user is on active paid Lite plan */
  isLite: boolean;
  /** Days remaining in trial or subscription */
  daysRemaining: number;
  /** Canonical plan state: active paid, trial, expired paid/trial, or none */
  planState: "active" | "trial" | "expired" | "none";
  /** Expiration Date preferring paid plan end date first */
  planExpiresAt: Date | null;
  /** Days left until planExpiresAt (or daysRemaining) */
  daysLeft: number;
  /** Trial expiration date string or null */
  trialEndsAt: string | null;
  /** Formatted date for expiration */
  trialExpiresAtDate: Date | null;
  /** Effective price per bed (₹29 Lite, ₹49 Pro) */
  pricePerBed: number;
  /** Key-value dictionary of all features */
  featuresMap: Record<string, boolean>;
  /** Check if a feature key is enabled for this owner */
  hasFeature: (featureKey: string) => boolean;
  /** Bed quota usage if plan has bed constraints */
  bedsUsage?: { used: number; max: number };
  /** Plan max beds limit from GET /property-owners/plans/current */
  maxBeds: number;
  /** Total beds created from GET /property-owners/plans/current */
  totalBedsCreated: number;
  /** True if bed quota has reached or exceeded max limit */
  isBedQuotaFull: boolean;
  /** Available bed slots before reaching quota (Infinity if unlimited) */
  availableBedsQuota: number;
  /** Whether feature or plan queries are actively loading */
  isLoading: boolean;
  /** Refetch all entitlement queries from the server */
  refetch: () => Promise<void>;
  /** Demo simulation switcher for QA/Testing */
  setDemoPlan: (mode: "trial" | "expired" | "pro" | "lite" | "reset") => void;
}

/** Canonical feature equivalence groups bridging frontend navigation keys and backend DB catalog keys */
const FEATURE_EQUIVALENCE_GROUPS: string[][] = [
  // Notice Period Tracker
  ["notice_period_tracker", "notice_period_management", "notice_period"],

  // Digital Notice Board / Property Notices
  ["digital_notice_board", "pg_notices", "property_notices", "notices", "notice_board"],

  // Food Menu / Dining
  ["food_menu_planner", "food_menu", "meal_tracking", "food_dining", "dining_schedule"],

  // Guest Log & Nightout Passes
  ["nightout_guest_requests", "guest_tracking", "guest_history", "guest_log", "nightout_passes"],

  // Staff & Team Roles / Permissions
  ["staff_roles_permissions", "staff_management", "staff_basic_access", "staff_granular_permissions", "team_members"],

  // KYC Verification
  ["aadhaar_kyc", "digital_kyc", "kyc_verification", "police_verification"],

  // Leads CRM & Tenant Discovery
  ["lead_crm", "tenant_invite_link", "tenant_pg_discovery", "lead_management", "leads_visits"],

  // WiFi Management
  ["wifi_management", "wifi", "wifi_portal"],

  // Expenses Ledger
  ["expense_tracking", "expenses_ledger", "expense_management", "expenses"],

  // Activity Audit Logs
  ["audit_logs", "activity_audit_logs", "property_activity_logs", "audit_trail"],

  // WhatsApp Automation
  ["whatsapp_automation", "whatsapp_reminders", "whatsapp_rent_reminders", "whatsapp_payment_notifications", "whatsapp_tenant_notifications"],

  // Payment Gateway
  ["payment_gateway_collection", "payment_gateway_auto", "automated_payment_gateway", "automated_payment_collection", "payment_links"],

  // Direct UPI
  ["direct_upi_collection", "direct_upi_intent", "upi_intent_direct"],

  // PG Website
  ["pg_website", "pg_subdomain_website", "pg_subdomain", "pg_public_listing"],

  // Agreement & eSign
  ["rental_agreement_esign", "digital_agreement", "rental_agreement", "agreement_document_vault"],

  // Advanced Reports & Analytics
  ["advanced_reports", "advanced_analytics", "financial_reports", "occupancy_reports", "collection_reports"],

  // Pro PG Group Chat
  ["pg_group_chat", "group_chat", "chat_group", "pg_chat", "community_chat"],

  // Core PG Operations
  ["pg_management", "pg_profile", "floor_management", "room_management", "bed_management", "occupancy_dashboard", "vacancy_dashboard"],
  ["tenant_management", "tenant_add", "manual_tenant_add", "bulk_tenant_import", "tenant_room_mapping", "tenant_profile", "tenant_history", "tenant_app_access"],
  ["rent_management", "manual_rent_tracking", "manual_payment_verify", "rent_receipts", "rent_history", "payment_history", "security_deposit_tracking", "late_fee_management"],
  ["complaint_management", "complaints_desk", "food_complaints", "complaint_assignment", "complaint_threading", "complaint_transfer"],
];

const FEATURE_ALIASES: Record<string, string> = {};
const SYNONYMS_MAP: Record<string, string[]> = {};

FEATURE_EQUIVALENCE_GROUPS.forEach((group) => {
  const canonical = group[0];
  group.forEach((item) => {
    FEATURE_ALIASES[item] = canonical;
    FEATURE_ALIASES[item.toUpperCase()] = canonical;
    SYNONYMS_MAP[item] = group;
    SYNONYMS_MAP[item.toUpperCase()] = group;
  });
});

/** Features that remain accessible even when trial has expired (Zero Data Loss) */
const EXPIRED_READONLY_ALLOWED_FEATURES = new Set([
  "tenant_view",
  "room_view",
  "complaint_view",
  "account_view_dues",
  "dedicated_account_manager",
]);

/** Pro-only features that Lite does not have */
const PRO_EXCLUSIVE_FEATURES = new Set([
  "pg_group_chat",
  "notice_period_tracker",
  "payment_gateway_collection",
  "automated_settlement",
  "pg_website",
  "rental_agreement_esign",
  "whatsapp_automation",
  "staff_roles_permissions",
  "multi_property_dashboard",
  "auto_receipt_generation",
  "late_fee_rules",
  "custom_branding",
  "api_access_webhooks",
  "broadcast_announcements",
]);

export function useEntitlements(): EntitlementsInfo {
  const qc = useQueryClient();
  const { selectedPgId } = useApp();
  const { data: featuresData, isLoading: isFeaturesLoading, refetch: refetchFeatures } = useMyFeaturesQuery(selectedPgId);
  const { data: currentPlanData, isLoading: isPlanLoading, refetch: refetchPlan } = useCurrentPlan(selectedPgId);

  // Demo simulation state
  const [demoState, setDemoState] = useState<string | null>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.has("expired") || sp.get("plan_status") === "expired") return "expired";
      if (sp.has("trial")) return "trial";
      if (sp.has("pro")) return "pro";
      if (sp.has("lite")) return "lite";
      return localStorage.getItem("pgease_demo_plan");
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleDemoChange = (e: any) => {
      setDemoState(e.detail !== undefined ? e.detail : localStorage.getItem("pgease_demo_plan"));
    };
    window.addEventListener("pgease-demo-plan-change", handleDemoChange);
    return () => window.removeEventListener("pgease-demo-plan-change", handleDemoChange);
  }, []);

  // AD-18: Refetch entitlements on window focus, every 5 min, and after 403 PLAN_FEATURE_REQUIRED
  useEffect(() => {
    const handleFocus = () => {
      refetchPlan();
      refetchFeatures();
    };
    const handle403 = () => {
      refetchPlan();
      refetchFeatures();
    };
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pgease-403-error", handle403);
    const interval = setInterval(() => {
      refetchPlan();
      refetchFeatures();
    }, 5 * 60 * 1000);
    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pgease-403-error", handle403);
      clearInterval(interval);
    };
  }, [refetchPlan, refetchFeatures]);

  const setDemoPlan = useCallback((mode: "trial" | "expired" | "pro" | "lite" | "reset") => {
    if (mode === "reset") {
      localStorage.removeItem("pgease_demo_plan");
      setDemoState(null);
      window.dispatchEvent(new CustomEvent("pgease-demo-plan-change", { detail: null }));
    } else {
      localStorage.setItem("pgease_demo_plan", mode);
      setDemoState(mode);
      window.dispatchEvent(new CustomEvent("pgease-demo-plan-change", { detail: mode }));
    }
  }, []);

  const owner = authStorage.getPropertyOwner();

  return useMemo(() => {
    // 1. Resolve normalized status from API (driven by subscriptionStatus / subscriptionState, never by plan name)
    let rawStatus: SubscriptionStatus = "PLAN_REQUIRED";

    const apiPayload = (featuresData as any)?.data || featuresData;
    const apiSub = apiPayload?.subscription || currentPlanData?.subscription;
    const subState = String(
      apiSub?.subscriptionState ||
      apiPayload?.subscriptionState ||
      (currentPlanData as any)?.subscriptionState ||
      "",
    ).toUpperCase();
    const statusStr = String(
      apiSub?.status ||
      currentPlanData?.subscriptionStatus ||
      "",
    ).toLowerCase();

    if (apiSub?.status && ["PRO", "LITE", "TRIAL", "EXPIRED", "PLAN_REQUIRED"].includes(String(apiSub.status).toUpperCase())) {
      const upper = String(apiSub.status).toUpperCase() as SubscriptionStatus;
      // Treat any non-lite active plan as full single-plan access (PRO)
      if (upper === "LITE" && !String(apiSub?.planName || "").toLowerCase().includes("lite")) {
        rawStatus = "PRO";
      } else {
        rawStatus = upper;
      }
    } else if (subState === "PLAN_REQUIRED" || statusStr === "plan_required" || statusStr === "none") {
      rawStatus = "PLAN_REQUIRED";
    } else if (subState === "EXPIRED" || statusStr === "expired") {
      rawStatus = "EXPIRED";
    } else if (subState === "TRIAL" || statusStr === "trial") {
      rawStatus = "TRIAL";
    } else if (subState === "ACTIVE" || statusStr === "active" || statusStr === "pro" || (currentPlanData as any)?.hasActiveSubscription) {
      rawStatus = "PRO";
    } else if (statusStr === "lite") {
      rawStatus = String(apiPayload?.planName || currentPlanData?.currentPlan?.name || "").toLowerCase().includes("lite")
        ? "LITE"
        : "PRO";
    } else {
      rawStatus = "PLAN_REQUIRED";
    }

    // 2. Resolve trial days and dates from API (no hardcoded 45-day fallback)
    let daysRemaining = 0;
    let trialEndsAt: string | null = null;
    let trialExpiresAtDate: Date | null = null;

    if (apiSub?.daysRemaining !== undefined && apiSub.daysRemaining !== null) {
      daysRemaining = Math.max(0, apiSub.daysRemaining);
    } else if (typeof currentPlanData?.daysRemaining === "number") {
      daysRemaining = Math.max(0, currentPlanData.daysRemaining);
    }

    const paidExpiryRaw =
      currentPlanData?.expiresAt ||
      (apiSub as any)?.endDate ||
      (apiSub as any)?.expiresAt ||
      null;
    if (rawStatus !== "TRIAL" && paidExpiryRaw) {
      trialEndsAt = paidExpiryRaw;
      trialExpiresAtDate = new Date(paidExpiryRaw);
    } else if (apiSub?.trialEndsAt) {
      trialEndsAt = apiSub.trialEndsAt;
      trialExpiresAtDate = new Date(apiSub.trialEndsAt);
    } else if (paidExpiryRaw) {
      trialEndsAt = paidExpiryRaw;
      trialExpiresAtDate = new Date(paidExpiryRaw);
    }

    const daysCameFromApi =
      (apiSub?.daysRemaining !== undefined && apiSub?.daysRemaining !== null) ||
      typeof currentPlanData?.daysRemaining === "number";

    // A plan that still has days left is not expired, even if another payload says so.
    if (rawStatus === "EXPIRED" && daysCameFromApi && daysRemaining > 0) {
      const planNameStr = String(
        apiSub?.planName || apiPayload?.planName || currentPlanData?.currentPlan?.name || "",
      ).toLowerCase();
      if (apiSub?.isTrial || planNameStr.includes("trial")) rawStatus = "TRIAL";
      else if (planNameStr.includes("lite") && !planNameStr.includes("pro")) rawStatus = "LITE";
      else rawStatus = "PRO";
    }

    // If trial is computed with 0 days and not on paid plan, status is EXPIRED
    if (rawStatus === "TRIAL" && daysRemaining <= 0) {
      rawStatus = "EXPIRED";
    }

    // If user has an active paid subscription from the API, clear any stale demo override in localStorage
    const hasActivePaidServerPlan = Boolean(
      (apiSub?.status === "PRO" || apiSub?.status === "LITE") && !apiSub?.trial?.isActive
    );
    if (hasActivePaidServerPlan && typeof window !== "undefined") {
      try {
        if (localStorage.getItem("pgease_demo_plan")) {
          localStorage.removeItem("pgease_demo_plan");
        }
      } catch {}
    }

    // 3. Apply demo overrides only if explicitly present in URL query param, or if no active paid plan exists on server
    const hasUrlQueryOverride = (() => {
      try {
        const sp = new URLSearchParams(window.location.search);
        return sp.has("trial") || sp.has("expired") || sp.has("pro") || sp.has("lite");
      } catch {
        return false;
      }
    })();

    if (import.meta.env.DEV && demoState && (hasUrlQueryOverride || !hasActivePaidServerPlan)) {
      if (demoState === "expired") {
        rawStatus = "EXPIRED";
        daysRemaining = 0;
      } else if (demoState === "trial") {
        rawStatus = "TRIAL";
        daysRemaining = 24;
        trialExpiresAtDate = new Date(Date.now() + 24 * 24 * 60 * 60 * 1000);
        trialEndsAt = trialExpiresAtDate.toISOString();
      } else if (demoState === "pro") {
        rawStatus = "PRO";
        daysRemaining = 0;
      } else if (demoState === "lite") {
        rawStatus = "LITE";
        daysRemaining = 0;
      }
    }

    const isPlanRequired = rawStatus === "PLAN_REQUIRED";
    const isTrial = rawStatus === "TRIAL";
    const isExpired = rawStatus === "EXPIRED" || isPlanRequired;
    const isPro = rawStatus === "PRO" || rawStatus === "TRIAL"; // Trial gets full Pro features
    const isLite = rawStatus === "LITE";
    const planState: "active" | "trial" | "expired" | "none" = isPlanRequired
      ? "none"
      : rawStatus === "EXPIRED"
        ? "expired"
        : isTrial
          ? "trial"
          : "active";
    const planExpiresAt =
      planState === "trial"
        ? (apiSub?.trialEndsAt ? new Date(apiSub.trialEndsAt) : trialExpiresAtDate)
        : (paidExpiryRaw ? new Date(paidExpiryRaw) : trialExpiresAtDate);
    const daysLeft =
      planExpiresAt && !Number.isNaN(planExpiresAt.getTime())
        ? Math.max(0, Math.ceil((planExpiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
        : daysRemaining;

    const serverDisplayName =
      apiPayload?.displayName ||
      apiPayload?.planDisplayName ||
      (currentPlanData?.currentPlan as any)?.displayName ||
      currentPlanData?.currentPlan?.name ||
      apiSub?.planName;

    const planName = isPlanRequired
      ? "Plan Required"
      : isTrial
      ? "Trial"
      : serverDisplayName || "PG Ease Plan";

    const planDisplayName = isPlanRequired
      ? "Plan Required"
      : isTrial
      ? "Trial"
      : serverDisplayName || "PG Ease Plan";

    const pricePerBed =
      Number(apiSub?.pricePerBed || currentPlanData?.currentPlan?.pricePerBed || 0) || 29;

    // 4. Build normalized features map
    const featuresMap: Record<string, boolean> = {};

    const registerFeature = (k: string, v: boolean) => {
      const normalizedKey = k.toLowerCase().replace(/-/g, "_");
      featuresMap[normalizedKey] = v;
      featuresMap[k] = v;
      const canonical = FEATURE_ALIASES[normalizedKey] || FEATURE_ALIASES[k];
      if (canonical) {
        featuresMap[canonical] = v;
      }
      const synonyms = SYNONYMS_MAP[normalizedKey] || SYNONYMS_MAP[k] || (canonical ? SYNONYMS_MAP[canonical] : []) || [];
      synonyms.forEach((syn) => {
        featuresMap[syn] = v;
        featuresMap[syn.toLowerCase()] = v;
        featuresMap[syn.toUpperCase()] = v;
      });
    };

    // Ingest from API featuresMap if returned
    if (apiPayload?.featuresMap && typeof apiPayload.featuresMap === "object") {
      Object.entries(apiPayload.featuresMap).forEach(([k, v]) => {
        registerFeature(k, Boolean(v));
      });
    }

    // Ingest from API features list
    if (Array.isArray(apiPayload?.features)) {
      apiPayload.features.forEach((f: any) => {
        const key = f.featureKey || f.key;
        if (key) {
          registerFeature(key, true);
        }
      });
    }

    const hasLoadedFromApi =
      Boolean(apiPayload) &&
      (Array.isArray(apiPayload?.features) ||
        (apiPayload?.featuresMap && Object.keys(apiPayload.featuresMap).length > 0));

    // 5. Feature checker function
    const hasFeature = (key: string): boolean => {
      if (!key) return true;
      const normalized = key.toLowerCase().replace(/-/g, "_");
      const canonical = FEATURE_ALIASES[normalized] || normalized;

      // In Expired mode: read-only access is preserved, premium actions locked
      if (isExpired) {
        if (EXPIRED_READONLY_ALLOWED_FEATURES.has(canonical) || EXPIRED_READONLY_ALLOWED_FEATURES.has(normalized)) {
          return true;
        }
        return false;
      }

      // If user is on Lite Plan (active subscription or selected demo):
      // Pro-exclusive features MUST be locked!
      if (isLite && (PRO_EXCLUSIVE_FEATURES.has(canonical) || PRO_EXCLUSIVE_FEATURES.has(normalized))) {
        return false;
      }

      // If backend explicitly returned feature entitlements for this owner/plan
      if (hasLoadedFromApi) {
        if (featuresMap[canonical] !== undefined) {
          return Boolean(featuresMap[canonical]);
        }
        if (featuresMap[normalized] !== undefined) {
          return Boolean(featuresMap[normalized]);
        }
        if (featuresMap[key] !== undefined) {
          return Boolean(featuresMap[key]);
        }
        const synonyms = SYNONYMS_MAP[canonical] || SYNONYMS_MAP[normalized] || [];
        for (const syn of synonyms) {
          if (featuresMap[syn] !== undefined) {
            return Boolean(featuresMap[syn]);
          }
        }

        // Specifically for features that the Admin turned off in the Pro plan:
        // Notice Period Tracker was explicitly toggled off by the Admin:
        if (canonical === "notice_period_tracker" || normalized.includes("notice_period")) {
          return false;
        }

        // Pro tier includes standard PG operations:
        if (isPro) {
          return true;
        }
        if (isLite) {
          return !PRO_EXCLUSIVE_FEATURES.has(canonical);
        }

        return false;
      }

      // Offline / loading fallback only before API responds:
      if (isPro) {
        return true;
      }
      if (isLite) {
        return !PRO_EXCLUSIVE_FEATURES.has(canonical);
      }

      return false;
    };

    const refetch = async () => {
      await Promise.all([
        refetchFeatures(),
        refetchPlan(),
        qc.invalidateQueries({ queryKey: queryKeys.myFeatures(selectedPgId) }),
        qc.invalidateQueries({ queryKey: ["currentPlan"] }),
      ]);
    };

    const maxBeds = Number(
      currentPlanData?.bedsUsage?.max ??
      (currentPlanData as any)?.maxBeds ??
      (currentPlanData as any)?.currentPlan?.maxBeds ??
      (apiSub as any)?.maxBeds ??
      0
    ) || 0;
    const totalBedsCreated = Number(
      currentPlanData?.bedsUsage?.used ??
      (currentPlanData as any)?.totalBedsCreated ??
      (currentPlanData as any)?.bedsUsed ??
      0
    ) || 0;
    const bedsUsage = currentPlanData?.bedsUsage || (maxBeds > 0 || totalBedsCreated > 0 ? { used: totalBedsCreated, max: maxBeds } : undefined);
    const isBedQuotaFull = Boolean(bedsUsage && bedsUsage.max > 0 && bedsUsage.used >= bedsUsage.max);
    const availableBedsQuota = bedsUsage && bedsUsage.max > 0
      ? Math.max(0, bedsUsage.max - bedsUsage.used)
      : Infinity;

    return {
      status: rawStatus,
      planRequired: isPlanRequired,
      planName,
      planDisplayName,
      isTrial,
      isExpired,
      isPro,
      isLite,
      daysRemaining,
      planState,
      planExpiresAt,
      daysLeft,
      trialEndsAt,
      trialExpiresAtDate,
      pricePerBed,
      featuresMap,
      hasFeature,
      bedsUsage,
      maxBeds,
      totalBedsCreated,
      isBedQuotaFull,
      availableBedsQuota,
      isLoading: isFeaturesLoading || isPlanLoading,
      refetch,
      setDemoPlan,
    };
  }, [featuresData, currentPlanData, owner, selectedPgId, isFeaturesLoading, isPlanLoading, demoState, setDemoPlan, qc, refetchFeatures, refetchPlan]);
}
