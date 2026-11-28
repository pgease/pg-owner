import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authStorage } from "@/api/http";
import { registerOwnerNotificationToken } from "@/api/propertyOwner";
import { useOwnerNotifications } from "@/hooks/useOwnerNotifications";

function resolvePushRoute(data?: Record<string, any>): string {
  if (!data) return "/notifications";
  if (typeof data.route === "string" && data.route.startsWith("/")) {
    return data.route;
  }
  const key = String(data.notificationKey || "").toUpperCase();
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
      return "/agreements";
    case "TENANT_KYC_COMPLETED":
      return "/kyc-queue";
    case "KYC_CREDITS_LOW":
      return "/plans";
    case "TENANT_ADDED":
    case "TENANT_PROFILE_UPDATED":
    case "TENANT_ROOM_CHANGED":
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
  const { items, markRead } = useOwnerNotifications();

  const initialSeededRef = useRef(false);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const registeredTokenRef = useRef<string | null>(null);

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
            navigate(item.to || "/notifications");
          },
        },
      });
    });
  }, [items, markRead, navigate]);

  // 2. Refresh notifications feed when Capacitor app returns to foreground
  useEffect(() => {
    const capApp = (window as any).Capacitor?.Plugins?.App;
    if (!capApp?.addListener) return;
    const listenerPromise = capApp.addListener("appStateChange", ({ isActive }: { isActive: boolean }) => {
      if (isActive && authStorage.isLoggedIn()) {
        void qc.invalidateQueries({ queryKey: ["owner-notifications"] });
      }
    });
    return () => {
      void listenerPromise?.then?.((h: { remove: () => void }) => h.remove());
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
          const title = notification?.title || notification?.data?.title || "PG Ease Update";
          const body = notification?.body || notification?.data?.body || "";
          const route = resolvePushRoute(notification?.data);
          triggerLightHaptic();
          void qc.invalidateQueries({ queryKey: ["owner-notifications"] });
          toast(title, {
            description: body,
            duration: 6000,
            action: {
              label: "Open",
              onClick: () => navigate(route),
            },
          });
        });

        await addH("pushNotificationActionPerformed", (action: any) => {
          const data = action?.notification?.data || {};
          const route = resolvePushRoute(data);
          void qc.invalidateQueries({ queryKey: ["owner-notifications"] });
          navigate(route);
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
