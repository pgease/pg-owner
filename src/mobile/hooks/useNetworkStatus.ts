import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { safeAddCapacitorListener } from "@/lib/appShell";
import { toast } from "@/components/ui/use-toast";

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [lastUpdated, setLastUpdated] = useState<string | null>(() => {
    const d = new Date();
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  });
  const wasOfflineRef = useRef(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      const d = new Date();
      setLastUpdated(d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        toast({
          title: "Back online",
          description: "Refreshing your latest property data.",
        });
        void queryClient.refetchQueries({ type: "active" });
      }
    };

    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    let cancelled = false;
    let capHandle: { remove?: () => void } | null = null;
    const capNet = (window as any).Capacitor?.Plugins?.Network;
    if (capNet) {
      try {
        void Promise.resolve(capNet.getStatus?.())
          .then((status: { connected?: boolean } | undefined) => {
            if (!cancelled && status && status.connected === false) handleOffline();
          })
          .catch(() => {});
      } catch {
        /* ignore */
      }

      (async () => {
        const h = await safeAddCapacitorListener(capNet, "networkStatusChange", (status: { connected: boolean }) => {
          if (status?.connected) handleOnline();
          else handleOffline();
        });
        if (cancelled) h?.remove?.();
        else capHandle = h;
      })();
    }

    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      capHandle?.remove?.();
    };
  }, [queryClient]);

  return { isOnline, isOffline: !isOnline, lastUpdated };
}
