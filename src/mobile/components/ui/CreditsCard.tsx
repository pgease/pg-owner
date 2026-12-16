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
      title: "KYC credits",
      count: kycCredits,
      low: isLowKyc,
      icon: <Coins className="h-4 w-4" />,
      to: "/tenants/kyc?type=kyc",
    },
    {
      id: "agr",
      title: "KYC + Agreement",
      count: kycAgreementCredits,
      low: isLowAgr,
      icon: <ShieldCheck className="h-4 w-4" />,
      to: "/tenants/kyc?type=agreement",
    },
  ];

  return (
    <div className={cn("grid grid-cols-2 gap-2.5 w-full", className)}>
      {tiles.map((t) => (
        <div
          key={t.id}
          className={cn(
            "ms-tile flex flex-col justify-between gap-2 border",
            compact ? "p-3" : "p-3.5",
            t.low
              ? "border-[var(--ms-pending-border)] bg-[var(--ms-pending-bg)]/35"
              : "border-[var(--ms-border)] bg-[var(--ms-card)]",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className={cn(
                "h-8 w-8 rounded-xl flex items-center justify-center shrink-0",
                t.low
                  ? "bg-[var(--ms-pending-bg)] text-[var(--ms-pending-fg)]"
                  : "bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)]",
              )}
            >
              {t.icon}
            </span>
            {t.low && (
              <span className="text-[10.5px] font-semibold text-[var(--ms-error)] whitespace-nowrap">
                Running low
              </span>
            )}
          </div>

          <div className="min-w-0">
            <p className="text-[11.5px] font-medium text-[var(--ms-ink-3)] truncate">{t.title}</p>
            <p className="text-[16px] font-semibold text-[var(--ms-ink)] tabular-nums leading-tight mt-0.5">
              {formatCreditsLeft(t.count)}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(t.to);
            }}
            className="w-full h-8 rounded-xl border border-[var(--ms-brand-600)] bg-[var(--ms-brand-50)]/60 text-[var(--ms-brand-text)] text-[12px] font-semibold active:scale-95 transition-transform cursor-pointer"
          >
            Top up
          </button>
        </div>
      ))}
    </div>
  );
}
