import { useCallback, useEffect, useRef, useState } from "react";

const THRESHOLD_PX = 64;
const MAX_PULL_PX = 96;
const RESISTANCE = 0.48;

async function triggerHaptic() {
  try {
    const Haptics = (window as any)?.Capacitor?.Plugins?.Haptics;
    if (Haptics?.impact) {
      await Haptics.impact({ style: "LIGHT" });
    }
  } catch {
    // ignore on web
  }
}

function findVerticalScroller(el: HTMLElement | null): HTMLElement | null {
  let curr: HTMLElement | null = el;
  while (curr && curr !== document.body) {
    const style = window.getComputedStyle(curr);
    if (style.overflowY === "auto" || style.overflowY === "scroll") {
      return curr;
    }
    curr = curr.parentElement;
  }
  return (document.scrollingElement as HTMLElement | null) ?? null;
}

export function usePullToRefresh({
  onRefresh,
  disabled = false,
}: {
  onRefresh: () => Promise<unknown>;
  disabled?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(
    null,
  );

  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const statusTimerRef = useRef<number | null>(null);
  const stateRef = useRef({
    tracking: false,
    startX: 0,
    startY: 0,
    pull: 0,
    thresholdCrossed: false,
    refreshing: false,
  });

  const showStatus = useCallback((text: string, isError = false, ms = 1600) => {
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    setStatusMessage({ text, isError });
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
    }, ms);
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  const runRefresh = useCallback(async () => {
    if (stateRef.current.refreshing || disabled) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      showStatus("Couldn't refresh. Check your internet.", true, 2600);
      setPullDistance(0);
      return;
    }

    stateRef.current.refreshing = true;
    setIsRefreshing(true);
    setPullDistance(THRESHOLD_PX * 0.72);
    try {
      await onRefreshRef.current();
      showStatus("Updated just now", false, 1400);
    } catch {
      showStatus("Couldn't refresh. Check your internet.", true, 2600);
    } finally {
      stateRef.current.refreshing = false;
      stateRef.current.pull = 0;
      setIsRefreshing(false);
      setPullDistance(0);
    }
  }, [disabled, showStatus]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || disabled) return;

    const scroller = findVerticalScroller(el);
    if (scroller) {
      scroller.style.overscrollBehaviorY = "contain";
    }

    const onTouchStart = (e: TouchEvent) => {
      if (stateRef.current.refreshing) return;
      if (e.touches.length !== 1) return;
      if (typeof document !== "undefined" && document.body.classList.contains("sheet-open")) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[role="dialog"], [data-no-ptr="true"], .gm-style, [data-map], input, textarea, select',
        )
      ) {
        return;
      }
      const activeScroller = scroller || findVerticalScroller(el);
      if (activeScroller && activeScroller.scrollTop > 1) return;

      const t = e.touches[0];
      stateRef.current.tracking = true;
      stateRef.current.startX = t.clientX;
      stateRef.current.startY = t.clientY;
      stateRef.current.pull = 0;
      stateRef.current.thresholdCrossed = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!stateRef.current.tracking || stateRef.current.refreshing) return;
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const deltaY = t.clientY - stateRef.current.startY;
      const deltaX = Math.abs(t.clientX - stateRef.current.startX);

      // Cancel if horizontal gesture (carousels / swipe tabs) or scrolled up
      if (deltaX > Math.max(12, deltaY * 0.85)) {
        if (stateRef.current.pull === 0) stateRef.current.tracking = false;
        return;
      }
      if (deltaY <= 0) {
        if (stateRef.current.pull > 0) {
          stateRef.current.pull = 0;
          setPullDistance(0);
        }
        return;
      }

      const activeScroller = scroller || findVerticalScroller(el);
      if (activeScroller && activeScroller.scrollTop > 1) {
        stateRef.current.tracking = false;
        stateRef.current.pull = 0;
        setPullDistance(0);
        return;
      }

      if (deltaY > 6) {
        if (e.cancelable) e.preventDefault();
        const pull = Math.min(MAX_PULL_PX, Math.round(deltaY * RESISTANCE));
        stateRef.current.pull = pull;
        setPullDistance(pull);
        if (pull >= THRESHOLD_PX && !stateRef.current.thresholdCrossed) {
          stateRef.current.thresholdCrossed = true;
          void triggerHaptic();
        } else if (pull < THRESHOLD_PX) {
          stateRef.current.thresholdCrossed = false;
        }
      }
    };

    const onTouchEnd = () => {
      if (!stateRef.current.tracking) return;
      stateRef.current.tracking = false;
      const pulled = stateRef.current.pull;
      stateRef.current.pull = 0;
      if (pulled >= THRESHOLD_PX) {
        void runRefresh();
      } else {
        setPullDistance(0);
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [disabled, runRefresh]);

  return {
    containerRef,
    pullDistance,
    isRefreshing,
    readyToRefresh: pullDistance >= THRESHOLD_PX,
    statusMessage,
  };
}
