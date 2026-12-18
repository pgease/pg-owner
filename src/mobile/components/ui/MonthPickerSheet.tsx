import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BottomSheet } from "@/mobile/components/ui/Primitives";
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
  allowAllMonths?: boolean;
}

export function MonthPickerSheet({
  open,
  onClose,
  selectedMonth,
  selectedYear,
  onSelect,
  minYear = 2020,
  allowFuture = false,
  allowAllMonths = false,
}: MonthPickerSheetProps) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [draftYear, setDraftYear] = useState(selectedYear);

  useEffect(() => {
    if (open) {
      setDraftYear(selectedYear);
    }
  }, [open, selectedYear]);

  const lastMonthDate = new Date(currentYear, currentMonth - 2, 1);
  const lastMonth = lastMonthDate.getMonth() + 1;
  const lastMonthYear = lastMonthDate.getFullYear();

  const pickAndClose = (month: number, year: number) => {
    hapticTick();
    onSelect(month, year);
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Select Month">
      <div className="space-y-4 pb-2">
        {/* Quick ranges — instant apply on tap */}
        <div className="flex items-center gap-2 overflow-x-auto ms-no-scrollbar">
          {[
            { label: "This month", m: currentMonth, y: currentYear },
            { label: "Last month", m: lastMonth, y: lastMonthYear },
            ...(allowAllMonths ? [{ label: "All months", m: 0, y: currentYear }] : []),
          ].map((preset) => {
            const active =
              preset.m === 0
                ? selectedMonth === 0
                : selectedMonth === preset.m && selectedYear === preset.y;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => pickAndClose(preset.m, preset.y)}
                className={cn(
                  "h-9 px-3.5 rounded-full text-[12.5px] font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors",
                  active
                    ? "bg-[var(--ms-brand-600)] text-white border-[var(--ms-brand-600)]"
                    : "bg-[var(--ms-card)] text-[var(--ms-ink-2)] border-[var(--ms-border)] hover:border-[var(--ms-brand-600-a40)]",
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
            className="h-9 w-9 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] flex items-center justify-center text-[var(--ms-ink)] cursor-pointer disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-[16px] font-semibold text-[var(--ms-ink)] tabular-nums">{draftYear}</div>
          <button
            type="button"
            disabled={!allowFuture && draftYear >= currentYear}
            onClick={() => {
              hapticTick();
              setDraftYear((y) => (allowFuture ? y + 1 : Math.min(currentYear, y + 1)));
            }}
            aria-label="Next year"
            className="h-9 w-9 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] flex items-center justify-center text-[var(--ms-ink)] cursor-pointer disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Horizontal scrolling month chips — instant apply on tap */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 ms-no-scrollbar">
          {MONTH_PICKER_NAMES.map((m, idx) => {
            const monthNum = idx + 1;
            const isFuture =
              !allowFuture &&
              (draftYear > currentYear || (draftYear === currentYear && monthNum > currentMonth));
            const isSelected = draftYear === selectedYear && monthNum === selectedMonth;
            const isCurrent = draftYear === currentYear && monthNum === currentMonth;
            return (
              <button
                key={m}
                type="button"
                disabled={isFuture}
                onClick={() => pickAndClose(monthNum, draftYear)}
                className={cn(
                  "h-10 px-4 rounded-2xl text-[13px] font-medium border whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed",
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
