import React, { useEffect, useState } from "react";
import { safeAddCapacitorListener } from "@/lib/appShell";
import { useToast } from "@/hooks/use-toast";
import { ToastCard } from "./toast";

export function Toaster() {
  const { toasts, dismiss } = useToast();
  const [keyboardOffset, setKeyboardOffset] = useState<number>(0);

  useEffect(() => {
    // 1. VisualViewport listener (tracks keyboard on mobile browsers & WebViews)
    const handleViewportChange = () => {
      if (window.visualViewport) {
        const layoutHeight = window.innerHeight;
        const visibleHeight = window.visualViewport.height;
        const diff = layoutHeight - visibleHeight;
        if (diff > 120) {
          // Keyboard is up
          setKeyboardOffset(diff);
        } else {
          setKeyboardOffset(0);
        }
      }
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleViewportChange);
      window.visualViewport.addEventListener("scroll", handleViewportChange);
    }

    // 2. Capacitor Keyboard events if running native
    const keyboardPlugin = (window as any).Capacitor?.Plugins?.Keyboard;
    let cancelled = false;
    let kbShowHandle: { remove?: () => void } | null = null;
    let kbHideHandle: { remove?: () => void } | null = null;

    (async () => {
      const s = await safeAddCapacitorListener(
        keyboardPlugin,
        "keyboardWillShow",
        (info: { keyboardHeight?: number }) => {
          if (info?.keyboardHeight) setKeyboardOffset(info.keyboardHeight);
        },
      );
      if (cancelled) s?.remove?.();
      else kbShowHandle = s;

      const h = await safeAddCapacitorListener(keyboardPlugin, "keyboardWillHide", () => {
        setKeyboardOffset(0);
      });
      if (cancelled) h?.remove?.();
      else kbHideHandle = h;
    })();

    return () => {
      cancelled = true;
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", handleViewportChange);
        window.visualViewport.removeEventListener("scroll", handleViewportChange);
      }
      kbShowHandle?.remove?.();
      kbHideHandle?.remove?.();
    };
  }, []);

  if (!toasts.length) return null;

  // Bottom offset calculation:
  // When keyboard is open: above keyboard + 12px
  // When keyboard is closed: above safe area (or bottom nav)
  const bottomStyle = keyboardOffset > 0
    ? `${keyboardOffset + 14}px`
    : `calc(env(safe-area-inset-bottom, 0px) + 20px)`;

  return (
    <div
      style={{ bottom: bottomStyle }}
      className="fixed left-0 right-0 z-[99999] pointer-events-none flex justify-center items-center px-3 transition-all duration-200"
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} toast={item} onDismiss={dismiss} />
      ))}
    </div>
  );
}
