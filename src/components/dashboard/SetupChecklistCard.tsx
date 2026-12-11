import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, ChevronDown, ChevronRight, ChevronUp, Circle } from "lucide-react";
import { usePropertySetupStatus } from "@/hooks/usePropertyOwnerQueries";
import { cn } from "@/lib/utils";

const STRINGS = {
  title: "Set up your PG",
  subtitle: "Complete these steps to start accepting rent smoothly",
  doneSuffix: "done",
  optional: "Optional",
  dismiss: "Collapse",
  expand: "Show steps",
  resumeLabel: "Finish setting up your PG",
};

export function SetupChecklistCard({ propertyId }: { propertyId?: string | null }) {
  const navigate = useNavigate();
  const setupQuery = usePropertySetupStatus(propertyId);
  const storageKey = propertyId ? `pgease_setup_collapsed_${propertyId}` : "";

  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!storageKey) return;
    try {
      setCollapsed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setCollapsed(false);
    }
  }, [storageKey]);

  const toggleCollapsed = (next: boolean) => {
    setCollapsed(next);
    if (!storageKey) return;
    try {
      if (next) window.localStorage.setItem(storageKey, "1");
      else window.localStorage.removeItem(storageKey);
    } catch {
      // ignore storage errors
    }
  };

  if (!propertyId || setupQuery.isLoading || setupQuery.isError || !setupQuery.data) {
    return null;
  }

  const { steps, completedRequired, totalRequired } = setupQuery.data;
  if (totalRequired > 0 && completedRequired >= totalRequired) {
    // Disappears once 100% of required steps are done
    return null;
  }

  const pct = totalRequired > 0 ? Math.round((completedRequired / totalRequired) * 100) : 0;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => toggleCollapsed(false)}
        className="w-full rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] px-4 py-2.5 flex items-center justify-between gap-3 text-left shadow-xs hover:border-[var(--brand-600)] transition cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-7 px-2 items-center justify-center rounded-full bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)] text-[11px] font-bold tabular-nums shrink-0">
            {completedRequired}/{totalRequired}
          </span>
          <span className="text-[13px] font-semibold text-[var(--ms-ink)] truncate">
            {STRINGS.resumeLabel}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--ms-brand-text)] shrink-0">
          <span>{STRINGS.expand}</span>
          <ChevronDown className="h-3.5 w-3.5" />
        </span>
      </button>
    );
  }

  return (
    <section className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-4 shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Progress badge ring */}
          <div className="relative h-11 w-11 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 36 36" className="h-11 w-11 -rotate-90">
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke="var(--ms-border)"
                strokeWidth="3.2"
              />
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke="var(--ms-brand-600)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray="94.25"
                strokeDashoffset={94.25 - (94.25 * pct) / 100}
              />
            </svg>
            <span className="absolute text-[10.5px] font-bold text-[var(--ms-brand-text)] tabular-nums">
              {completedRequired}/{totalRequired}
            </span>
          </div>

          <div className="min-w-0">
            <h3 className="text-[14.5px] font-bold text-[var(--ms-ink)] leading-snug">
              {STRINGS.title} · {completedRequired} of {totalRequired} {STRINGS.doneSuffix}
            </h3>
            <p className="text-[12px] text-[var(--ms-ink-3)] truncate">{STRINGS.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => toggleCollapsed(true)}
          aria-label={STRINGS.dismiss}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--ms-ink-3)] hover:bg-[var(--ms-page)] cursor-pointer shrink-0"
        >
          <span>{STRINGS.dismiss}</span>
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="divide-y divide-[var(--ms-divider)]">
        {steps.map((step) => (
          <button
            key={step.key}
            type="button"
            onClick={() => navigate(step.route)}
            className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-[var(--ms-page)] -mx-2 px-2 rounded-xl transition cursor-pointer"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {step.done ? (
                <CheckCircle2 className="h-4.5 w-4.5 text-[var(--ms-success-icon)] shrink-0 mt-0.5" />
              ) : (
                <Circle className="h-4.5 w-4.5 text-[var(--ms-ink-3)] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={cn(
                      "text-[13px] font-medium",
                      step.done ? "text-[var(--ms-ink-3)] line-through" : "text-[var(--ms-ink)]",
                    )}
                  >
                    {step.title}
                  </span>
                  {!step.required && (
                    <span className="rounded-full bg-[var(--ms-page)] border border-[var(--ms-border)] px-2 py-0.5 text-[10px] font-medium text-[var(--ms-ink-3)]">
                      {STRINGS.optional}
                    </span>
                  )}
                </div>
                {step.note && !step.done && (
                  <p className="text-[11px] text-[var(--ms-pending-fg)] mt-0.5">{step.note}</p>
                )}
              </div>
            </div>
            {!step.done && <ChevronRight className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />}
          </button>
        ))}
      </div>
    </section>
  );
}
