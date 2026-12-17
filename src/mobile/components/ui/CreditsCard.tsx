import React from "react";
import { useNavigate } from "react-router-dom";
import { Coins, ShieldCheck } from "lucide-react";
import { tokens } from "@/mobile/tokens";
import { cn } from "@/lib/utils";

export interface CreditsCardProps {
  kycCredits?: number;
  kycAgreementCredits?: number;
  freeQuotaUsed?: number;
  freeQuotaLimit?: number;
  compact?: boolean;
  className?: string;
}

function formatCreditsLeft(n?: number): string {
  if (n === undefined || n === null || Number.isNaN(Number(n))) return "—";
  return `${Math.max(0, Number(n))} left`;
}

export function CreditsCard({
  kycCredits,
  kycAgreementCredits,
  compact = false,
  className,
}: CreditsCardProps) {
  const navigate = useNavigate();
  const isLowKyc = kycCredits !== undefined && kycCredits <= tokens.lowCreditsThreshold;
  const isLowAgr = kycAgreementCredits !== undefined && kycAgreementCredits <= tokens.lowCreditsThreshold;

  const tiles = [
    {
      id: "kyc",
      title: compact ? "KYC" : "KYC credits",
      count: kycCredits,
      low: isLowKyc,
      icon: <Coins className="h-3.5 w-3.5" />,
      to: "/tenants/kyc?type=kyc",
    },
    {
      id: "agr",
      title: compact ? "KYC + Agr" : "KYC + Agreement",
      count: kycAgreementCredits,
      low: isLowAgr,
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
      to: "/tenants/kyc?type=agreement",
    },
  ];

  return (
    <div className={cn("grid grid-cols-2 gap-2 w-full", className)}>
      {tiles.map((t) => (
        <div
          key={t.id}
          onClick={() => navigate(t.to)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate(t.to);
            }
          }}
          className={cn(
            "ms-tile flex items-center justify-between gap-1.5 border px-2.5 py-2 min-h-[46px] cursor-pointer active:scale-[0.99] transition-transform",
            t.low
              ? "border-[var(--ms-pending-border)] bg-[var(--ms-pending-bg)]/45"
              : "border-[var(--ms-border)] bg-[var(--ms-card)]",
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={cn(
                "h-7 w-7 rounded-lg flex items-center justify-center shrink-0",
                t.low
                  ? "bg-[var(--ms-pending-bg)] text-[var(--ms-pending-fg)]"
                  : "bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)]",
              )}
            >
              {t.icon}
            </span>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-medium text-[var(--ms-ink-3)] truncate">
                  {t.title}
                </span>
                {t.low && (
                  <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.2 text-[9px] font-bold text-amber-800">
                    Low
                  </span>
                )}
              </div>
              <p className="text-[12.5px] font-semibold text-[var(--ms-ink)] tabular-nums truncate">
                {formatCreditsLeft(t.count)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(t.to);
            }}
            className="shrink-0 h-7 px-2 rounded-lg border border-[var(--ms-brand-600)] bg-[var(--ms-brand-50)]/70 text-[var(--ms-brand-text)] text-[10.5px] font-semibold whitespace-nowrap active:scale-95 transition-transform cursor-pointer"
          >
            Top up
          </button>
        </div>
      ))}
    </div>
  );
}
