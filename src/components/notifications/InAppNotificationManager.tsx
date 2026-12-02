import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authStorage } from "@/api/http";
import { safeAddCapacitorListener } from "@/lib/appShell";
import { useApp } from "@/context/AppContext";
import { registerOwnerNotificationToken } from "@/api/propertyOwner";
import { useOwnerNotifications } from "@/hooks/useOwnerNotifications";

function parsePushData(raw?: Record<string, any>): Record<string, any> {
  if (!raw || typeof raw !== "object") return {};
  if (typeof raw.dataPayload === "string" && raw.dataPayload.trim().startsWith("{")) {
    try {
      return { ...JSON.parse(raw.dataPayload), ...raw };
    } catch {
      return raw;
    }
  }
  return raw;
}

function resolvePushRoute(data?: Record<string, any>): string {
  const payload = parsePushData(data);
  if (typeof payload.route === "string" && payload.route.startsWith("/")) {
    if (payload.route === "/agreements" || payload.route === "/kyc-queue") {
      return payload.tenantId ? `/tenants/${payload.tenantId}` : "/tenants/kyc";
    }
    return payload.route;
  }
  const key = String(payload.notificationKey || "").toUpperCase();
  const tenantId = typeof payload.tenantId === "string" && payload.tenantId ? payload.tenantId : undefined;
  switch (key) {
    case "PAYMENT_VERIFICATION_REQUIRED":
      return "/rent-payments/pending";
    case "RENT_RECEIVED":
    case "PAYMENT_APPROVED":
    case "PAYMENT_REJECTED":
    case "RENT_PENDING":
    case "RENT_COLLECTION_SUMMARY":
      return "/rent-payments/dues";
    case "NEW_COMPLAINT":
      return "/complaints";
    case "TENANT_GUEST_REQUEST":
    case "GUEST_REQUEST":
      return "/tenants/guests";
    case "NOTICE_PERIOD_STARTED":
    case "NOTICE_PERIOD_UPDATED":
    case "NOTICE_PERIOD_ENDING":
      return "/tenants/notice-period";
    case "AGREEMENT_CREATED":
    case "TENANT_KYC_COMPLETED":
      return tenantId ? `/tenants/${tenantId}` : "/tenants/kyc";
    case "KYC_CREDITS_LOW":
      return "/plans";
    case "TENANT_ADDED":
    case "TENANT_PROFILE_UPDATED":
    case "TENANT_ROOM_CHANGED":
      return tenantId ? `/tenants/${tenantId}` : "/tenants";
    case "TENANT_DELETED":
      return "/tenants";
    default:
      return "/notifications";
  }
}

function triggerLightHaptic() {
  try {
    const haptics = (window as any).Capacitor?.Plugins?.Haptics;
    void haptics?.impact?.({ style: "LIGHT" });
  } catch {
    /* ignore */
  }
}

/**
 * Coordinates both native Capacitor Push Notifications (when Firebase config exists)
 * and live in-app toast alerts whenever backend owner events arrive.
 */
export function InAppNotificationManager() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { selectedPgId, setSelectedPgId } = useApp();
  const { items, markRead } = useOwnerNotifications();

  const selectedPgIdRef = useRef(selectedPgId);
  selectedPgIdRef.current = selectedPgId;
  const setSelectedPgIdRef = useRef(setSelectedPgId);
  setSelectedPgIdRef.current = setSelectedPgId;

  const initialSeededRef = useRef(false);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const registeredTokenRef = useRef<string | null>(null);

  const openNotificationTarget = (route: string, propertyId?: string | null) => {
    if (propertyId && propertyId !== selectedPgIdRef.current) {
      setSelectedPgIdRef.current(propertyId);
    }
    navigate(route || "/notifications");
  };

  // 1. Live in-app toast alert when new unread backend events appear during active session
  useEffect(() => {
    const eventItems = items.filter((item) => item.source === "event");
    if (!initialSeededRef.current) {
      if (eventItems.length > 0) {
        eventItems.forEach((item) => seenEventIdsRef.current.add(item.id));
        initialSeededRef.current = true;
      }
      // Also mark initialized once any items exist or after first tick
      if (items.length > 0) {
        initialSeededRef.current = true;
      }
      return;
    }

    const newlyArrived = eventItems.filter(
      (item) => !item.read && !seenEventIdsRef.current.has(item.id),
    );
    if (newlyArrived.length === 0) return;

    newlyArrived.forEach((item) => {
      seenEventIdsRef.current.add(item.id);
      triggerLightHaptic();
      toast(item.title, {
        description: item.propertyName && item.propertyName !== "All PGs"
          ? `${item.propertyName} — ${item.body}`
          : item.body,
        duration: 6000,
        action: {
          label: "View",
          onClick: () => {
            markRead(item.id);
            openNotificationTarget(item.to || "/notifications", item.propertyId);
          },
        },
      });
    });
  }, [items, markRead, navigate]);

  // 2. Refresh notifications feed when Capacitor app returns to foreground
  useEffect(() => {
    const capApp = (window as any).Capacitor?.Plugins?.App;
    let cancelled = false;
    let handle: { remove?: () => void } | null = null;
    (async () => {
      const h = await safeAddCapacitorListener(capApp, "appStateChange", ({ isActive }: { isActive: boolean }) => {
        if (isActive && authStorage.isLoggedIn()) {
          void qc.invalidateQueries({ queryKey: ["owner-notifications"] });
        }
      });
      if (cancelled) h?.remove?.();
      else handle = h;
    })();
    return () => {
      cancelled = true;
      handle?.remove?.();
    };
  }, [qc]);

  // 3. Native Capacitor Push Notifications registration & listeners
  useEffect(() => {
    const cap = (window as any).Capacitor;
    const pushPlugin = cap?.Plugins?.PushNotifications;
    const isNative = Boolean(cap?.isNativePlatform?.());
    if (!isNative || !pushPlugin || !authStorage.isLoggedIn()) {
      return;
    }

    // On Android, verify Firebase config (google-services.json) is compiled in before calling register()
    const nativeBridge = (window as any).PGEaseNotifications;
    if (nativeBridge && typeof nativeBridge.isPushConfigured === "function" && !nativeBridge.isPushConfigured()) {
      return;
    }

    let cancelled = false;
    const handles: Array<{ remove: () => void }> = [];

    const setupPush = async () => {
      try {
        const addH = async (event: string, cb: (payload: any) => void) => {
          const handle = await pushPlugin.addListener(event, cb);
          if (cancelled) {
            handle?.remove?.();
          } else if (handle) {
            handles.push(handle);
          }
        };

        await addH("registration", async (tokenObj: { value?: string }) => {
          const token = tokenObj?.value?.trim();
          if (!token || registeredTokenRef.current === token) return;
          registeredTokenRef.current = token;
          try {
            await registerOwnerNotificationToken(token);
          } catch {
            /* retry next launch */
          }
        });

        await addH("pushNotificationReceived", (notification: any) => {
          const payload = parsePushData(notification?.data);
          const title = notification?.title || payload?.title || "PG Ease Update";
          const body = notification?.body || payload?.body || "";
          const route = resolvePushRoute(payload);
          const targetPgId = typeof payload.propertyId === "string" && payload.propertyId ? payload.propertyId : null;
          triggerLightHaptic();
          void qc.invalidateQueries({ queryKey: ["owner-notifications"] });
          toast(title, {
            description: body,
            duration: 6000,
            action: {
              label: "Open",
              onClick: () => openNotificationTarget(route, targetPgId),
            },
          });
        });

        await addH("pushNotificationActionPerformed", (action: any) => {
          const payload = parsePushData(action?.notification?.data);
          const route = resolvePushRoute(payload);
          const targetPgId = typeof payload.propertyId === "string" && payload.propertyId ? payload.propertyId : null;
          void qc.invalidateQueries({ queryKey: ["owner-notifications"] });
          openNotificationTarget(route, targetPgId);
        });

        let perm = await pushPlugin.checkPermissions();
        if (perm?.receive === "prompt" || perm?.receive === "prompt-with-rationale") {
          perm = await pushPlugin.requestPermissions();
        }
        if (perm?.receive === "granted" && !cancelled) {
          await pushPlugin.register();
        }
      } catch {
        // Safely ignore when Firebase client SDK is not configured in binary
      }
    };

    void setupPush();

    return () => {
      cancelled = true;
      handles.forEach((h) => {
        try {
          h.remove();
        } catch {
          /* ignore */
        }
      });
    };
  }, [navigate, qc]);

  return null;
}
