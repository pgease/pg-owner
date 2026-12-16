import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BottomSheet, PrimaryButton } from "@/mobile/components/ui/Primitives";
import { cn } from "@/lib/utils";

export const MONTH_PICKER_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function hapticTick() {
  try {
    (window as any)?.Capacitor?.Plugins?.Haptics?.impact?.({ style: "LIGHT" });
  } catch {
    // ignore outside native shell
  }
}

interface MonthPickerSheetProps {
  open: boolean;
  onClose: () => void;
  selectedMonth: number;
  selectedYear: number;
  onSelect: (month: number, year: number) => void;
  minYear?: number;
  allowFuture?: boolean;
}

export function MonthPickerSheet({
  open,
  onClose,
  selectedMonth,
  selectedYear,
  onSelect,
  minYear = 2020,
  allowFuture = false,
}: MonthPickerSheetProps) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [draftYear, setDraftYear] = useState(selectedYear);
  const [draftMonth, setDraftMonth] = useState(selectedMonth);

  useEffect(() => {
    if (open) {
      setDraftYear(selectedYear);
      setDraftMonth(selectedMonth);
    }
  }, [open, selectedMonth, selectedYear]);

  const lastMonthDate = new Date(currentYear, currentMonth - 2, 1);
  const lastMonth = lastMonthDate.getMonth() + 1;
  const lastMonthYear = lastMonthDate.getFullYear();

  const handleApply = () => {
    hapticTick();
    onSelect(draftMonth, draftYear);
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Select Month & Year"
      footer={
        <PrimaryButton type="button" className="w-full" onClick={handleApply}>
          Apply · {MONTH_PICKER_NAMES[draftMonth - 1]?.slice(0, 3)} {draftYear}
        </PrimaryButton>
      }
    >
      <div className="space-y-4">
        {/* Quick presets */}
        <div className="flex items-center gap-2 overflow-x-auto ms-no-scrollbar">
          {[
            { label: "This month", m: currentMonth, y: currentYear },
            { label: "Last month", m: lastMonth, y: lastMonthYear },
          ].map((preset) => {
            const active = draftMonth === preset.m && draftYear === preset.y;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  hapticTick();
                  setDraftMonth(preset.m);
                  setDraftYear(preset.y);
                }}
                className={cn(
                  "h-8 px-3 rounded-full text-[12px] font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors",
                  active
                    ? "bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] border-[var(--ms-brand-600-a40)]"
                    : "bg-[var(--ms-card)] text-[var(--ms-ink-2)] border-[var(--ms-border)]",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Year switcher */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            disabled={draftYear <= minYear}
            onClick={() => {
              hapticTick();
              setDraftYear((y) => Math.max(minYear, y - 1));
            }}
            aria-label="Previous year"
            className="h-10 w-10 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] flex items-center justify-center text-[var(--ms-ink)] cursor-pointer disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-[17px] font-semibold text-[var(--ms-ink)] tabular-nums">{draftYear}</div>
          <button
            type="button"
            disabled={!allowFuture && draftYear >= currentYear}
            onClick={() => {
              hapticTick();
              setDraftYear((y) => (allowFuture ? y + 1 : Math.min(currentYear, y + 1)));
            }}
            aria-label="Next year"
            className="h-10 w-10 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] flex items-center justify-center text-[var(--ms-ink)] cursor-pointer disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* 3x4 Month Grid */}
        <div className="grid grid-cols-3 gap-2">
          {MONTH_PICKER_NAMES.map((m, idx) => {
            const monthNum = idx + 1;
            const isFuture =
              !allowFuture &&
              (draftYear > currentYear || (draftYear === currentYear && monthNum > currentMonth));
            const isSelected = draftYear === draftYear && monthNum === draftMonth;
            const isCurrent = draftYear === currentYear && monthNum === currentMonth;
            return (
              <button
                key={m}
                type="button"
                disabled={isFuture}
                onClick={() => {
                  hapticTick();
                  setDraftMonth(monthNum);
                }}
                className={cn(
                  "h-11 rounded-2xl text-[13.5px] font-medium border transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed",
                  isSelected
                    ? "bg-[var(--ms-brand-600)] text-white border-[var(--ms-brand-600)] shadow-xs"
                    : isCurrent
                      ? "bg-[var(--ms-brand-50)]/40 text-[var(--ms-brand-text)] border-[var(--ms-brand-600)]"
                      : "bg-[var(--ms-card)] text-[var(--ms-ink)] border-[var(--ms-border)] hover:border-[var(--ms-brand-600-a40)]",
                )}
              >
                {m.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </div>
    </BottomSheet>
  );
}
