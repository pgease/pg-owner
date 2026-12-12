import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Sparkles, X } from "lucide-react";
import { authStorage } from "@/api/http";
import { useApp } from "@/context/AppContext";
import { useOverlayHistory } from "@/lib/useOverlayHistory";

export interface GuidedTourStep {
  id: string;
  selector: string;
  title: string;
  description: string;
}

export const OWNER_TOUR_STEPS: GuidedTourStep[] = [
  {
    id: "owner-money-card",
    selector: '[data-tour="owner-money-card"]',
    title: "Monthly collection overview",
    description: "Track rent collected, pending dues, expenses, and net balance for each PG.",
  },
  {
    id: "owner-rent-tab",
    selector: '[data-tour="owner-rent-tab"]',
    title: "Rent & Dues",
    description: "Collect rent, inspect unpaid rooms, and send WhatsApp reminders in bulk.",
  },
  {
    id: "owner-tenants-tab",
    selector: '[data-tour="owner-tenants-tab"]',
    title: "Tenants & Onboarding",
    description: "Add tenants, complete Aadhaar e-KYC, and manage bed allocations.",
  },
  {
    id: "owner-approvals",
    selector: '[data-tour="owner-approvals"]',
    title: "Payment Approvals",
    description: "Verify manual UPI and UTR payment proofs submitted by residents.",
  },
  {
    id: "owner-menu",
    selector: '[data-tour="owner-menu"]',
    title: "Account, Manager & Help",
    description: "Access finance, bank setup, your dedicated account manager, or replay this tour.",
  },
];

interface StoredTourState {
  completed: boolean;
  step: number;
}

const REPLAY_EVENT = "pgease:owner-replay-tour";

export function ownerTourStorageKey(ownerId: string): string {
  return `pgease_owner_tour_v1_${ownerId || "default"}`;
}

export function readOwnerTourState(ownerId: string): StoredTourState {
  try {
    const raw = window.localStorage.getItem(ownerTourStorageKey(ownerId));
    if (!raw) return { completed: false, step: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredTourState>;
    return {
      completed: Boolean(parsed.completed),
      step: typeof parsed.step === "number" && parsed.step >= 0 ? parsed.step : 0,
    };
  } catch {
    return { completed: false, step: 0 };
  }
}

export function writeOwnerTourState(ownerId: string, state: StoredTourState): void {
  try {
    window.localStorage.setItem(ownerTourStorageKey(ownerId), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function replayOwnerTour(ownerId?: string | null): void {
  const id = String(ownerId || (authStorage.getPropertyOwner() as { id?: string } | null)?.id || "default");
  writeOwnerTourState(id, { completed: false, step: 0 });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(REPLAY_EVENT));
  }
}

const TOUR_CONTENT_ROOT = "#main-content, nav[aria-label='Primary Bottom Navigation']";

/** Ignore closed drawers, display:none shells, and off-canvas duplicates that still have a box. */
export function isTourTargetVisible(el: HTMLElement): boolean {
  if (typeof window === "undefined") return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 1 || rect.height <= 1) return false;
  // Translated off-canvas drawers keep a size but sit fully left or right of the viewport.
  if (rect.right <= 1 || rect.left >= window.innerWidth - 1) return false;

  let node: HTMLElement | null = el;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse" ||
      Number.parseFloat(style.opacity) === 0
    ) {
      return false;
    }
    if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("hidden")) return false;
    node = node.parentElement;
  }
  return true;
}

export function findVisibleTarget(selector: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(isTourTargetVisible);
  if (candidates.length === 0) return null;
  // Page content and the bottom nav win over a desktop sidebar link with the same id.
  const inContent = candidates.filter((el) => el.closest(TOUR_CONTENT_ROOT));
  const pool = inContent.length > 0 ? inContent : candidates;
  const vh = window.innerHeight || 0;
  const inView = pool.find((el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < vh;
  });
  return inView ?? pool[0];
}

/** Scroll the real scroll parent (#main-content). Instant, so the highlight is measured after the jump. */
export function scrollTourTargetIntoView(el: HTMLElement): void {
  const scroller = document.getElementById("main-content");
  if (scroller && scroller.contains(el)) {
    const scrollerRect = scroller.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const fullyVisible =
      elRect.height > 0 && elRect.top >= scrollerRect.top + 8 && elRect.bottom <= scrollerRect.bottom - 8;
    if (fullyVisible) return;
    const elTop = elRect.top - scrollerRect.top + scroller.scrollTop;
    const next = elTop - Math.max(12, (scroller.clientHeight - Math.min(elRect.height, scroller.clientHeight * 0.45)) / 2);
    scroller.scrollTo({ top: Math.max(0, next), behavior: "auto" });
    return;
  }
  const style = window.getComputedStyle(el);
  if (style.position === "fixed" || style.position === "sticky") return;
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 0;
  const inView = rect.top >= 8 && rect.bottom <= vh - 8;
  if (!inView && typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
  }
}

export function GuidedTour() {
  const location = useLocation();
  const { isOwnerDrawerOpen, isPgSwitcherOpen } = useApp();
  const owner = authStorage.getPropertyOwner() as { id?: string } | null;
  const ownerId = String(owner?.id || "");

  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [availableSteps, setAvailableSteps] = useState<GuidedTourStep[]>([]);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [replayNonce, setReplayNonce] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches),
    [],
  );

  useEffect(() => {
    const onReplay = () => setReplayNonce((n) => n + 1);
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_EVENT, onReplay);
  }, []);

  // Poll calmly on Dashboard until splash, onboarding & any blocking dialogs are closed
  useEffect(() => {
    if (!ownerId) return;
    const isDashboard = location.pathname === "/dashboard" || location.pathname === "/";
    if (!isDashboard || isOwnerDrawerOpen || isPgSwitcherOpen) {
      if (open) setOpen(false);
      return;
    }

    const stored = readOwnerTourState(ownerId);
    if (stored.completed) return;

    const tryStart = () => {
      if (document.querySelector('[role="status"][aria-label*="Loading PG Ease"]')) return false;
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return false;
      const visible = OWNER_TOUR_STEPS.filter((s) => findVisibleTarget(s.selector) !== null);
      if (visible.length === 0) return false;
      const clampedStep = Math.min(stored.step, visible.length - 1);
      setAvailableSteps(visible);
      setStepIdx(clampedStep);
      setOpen(true);
      return true;
    };

    if (tryStart()) return;
    const interval = window.setInterval(() => {
      if (tryStart()) window.clearInterval(interval);
    }, 500);
    return () => window.clearInterval(interval);
  }, [ownerId, location.pathname, isOwnerDrawerOpen, isPgSwitcherOpen, replayNonce, open]);

  const currentStep = availableSteps[stepIdx] ?? null;

  const measureTarget = useCallback(() => {
    if (!open || !currentStep) {
      setTargetRect(null);
      return;
    }
    const el = findVisibleTarget(currentStep.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    setTargetRect(el.getBoundingClientRect());
  }, [open, currentStep]);

  useEffect(() => {
    if (!open || !currentStep) return;
    const el = findVisibleTarget(currentStep.selector);
    if (el) scrollTourTargetIntoView(el);
    const raf = window.requestAnimationFrame(() => {
      measureTarget();
      cardRef.current?.focus();
    });

    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, currentStep, measureTarget]);

  const finishTour = useCallback(() => {
    if (ownerId) {
      writeOwnerTourState(ownerId, { completed: true, step: stepIdx });
    }
    setOpen(false);
  }, [ownerId, stepIdx]);

  const pauseTour = useCallback(() => {
    if (ownerId) {
      writeOwnerTourState(ownerId, { completed: false, step: stepIdx });
    }
    setOpen(false);
  }, [ownerId, stepIdx]);

  useOverlayHistory(open, pauseTour);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        pauseTour();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, pauseTour]);

  if (!open || !currentStep || !targetRect) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 360;
  const vh = typeof window !== "undefined" ? window.innerHeight : 760;
  const pad = 6;
  const cutTop = Math.max(8, targetRect.top - pad);
  const cutLeft = Math.max(8, targetRect.left - pad);
  const cutWidth = Math.min(vw - 16, targetRect.width + pad * 2);
  const cutHeight = Math.min(vh - 16, targetRect.height + pad * 2);

  const cardWidth = Math.min(320, vw - 24);
  const spaceBelow = vh - (cutTop + cutHeight);
  const placeBelow = spaceBelow >= 175 || cutTop < 175;
  const cardTop = placeBelow
    ? Math.min(vh - 180, cutTop + cutHeight + 12)
    : Math.max(12, cutTop - 170);
  const cardLeft = Math.max(12, Math.min(vw - cardWidth - 12, cutLeft + cutWidth / 2 - cardWidth / 2));

  const handleNext = () => {
    if (stepIdx + 1 >= availableSteps.length) {
      finishTour();
      return;
    }
    const nextIdx = stepIdx + 1;
    setStepIdx(nextIdx);
    if (ownerId) {
      writeOwnerTourState(ownerId, { completed: false, step: nextIdx });
    }
  };

  const handleBack = () => {
    if (stepIdx <= 0) return;
    const prevIdx = stepIdx - 1;
    setStepIdx(prevIdx);
    if (ownerId) {
      writeOwnerTourState(ownerId, { completed: false, step: prevIdx });
    }
  };

  return (
    <div className="fixed inset-0 z-[210] select-none" aria-live="polite">
      {/* Click-through dimmed blocker */}
      <div className="fixed inset-0 bg-transparent" onClick={pauseTour} aria-hidden="true" />

      {/* Highlight cutout */}
      <div
        className={`fixed rounded-2xl border-2 border-[var(--brand-600)] pointer-events-none ${
          reducedMotion ? "" : "transition-all duration-200"
        }`}
        style={{
          top: cutTop,
          left: cutLeft,
          width: cutWidth,
          height: cutHeight,
          boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.62)",
        }}
      />

      {/* Tooltip Card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={currentStep.title}
        tabIndex={-1}
        className={`fixed rounded-2xl bg-[var(--ms-card)] border border-[var(--ms-border)] p-4 shadow-2xl text-[var(--ms-ink)] outline-none ${
          reducedMotion ? "" : "transition-all duration-200"
        }`}
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ms-brand-text)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {stepIdx + 1} of {availableSteps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={finishTour}
            aria-label="Skip tour"
            className="text-[var(--ms-ink-3)] hover:text-[var(--ms-ink)] p-0.5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-1.5 text-[15px] font-bold text-[var(--ms-ink)] leading-snug">
          {currentStep.title}
        </h3>
        <p className="mt-1 text-[12.5px] text-[var(--ms-ink-2)] leading-relaxed">
          {currentStep.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finishTour}
            className="text-xs font-semibold text-[var(--ms-ink-3)] hover:text-[var(--ms-ink)] cursor-pointer px-1 py-1"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={handleBack}
                className="h-8 px-3 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-page)] text-xs font-semibold text-[var(--ms-ink)] cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="h-8 px-3.5 rounded-xl bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-xs font-semibold text-white cursor-pointer"
            >
              {stepIdx + 1 >= availableSteps.length ? "Done" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
