import React, { useEffect, useState } from "react";
import { BottomSheet } from "@/mobile/components/ui/Primitives";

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

interface MonthPickerSheetProps {
  open: boolean;
  onClose: () => void;
  selectedMonth: number;
  selectedYear: number;
  onSelect: (month: number, year: number) => void;
  minYear?: number;
}

export function MonthPickerSheet({
  open,
  onClose,
  selectedMonth,
  selectedYear,
  onSelect,
  minYear = 2020,
}: MonthPickerSheetProps) {
  const now = new Date();
  const [pickerYear, setPickerYear] = useState(selectedYear);

  useEffect(() => {
    if (open) {
      setPickerYear(selectedYear);
    }
  }, [open, selectedYear]);

  return (
    <BottomSheet open={open} onClose={onClose} title="Select Month & Year">
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => setPickerYear((y) => Math.max(minYear, y - 1))}
            className="h-9 px-3 rounded-xl border border-[var(--ms-border)] text-[13px] font-medium text-[var(--ms-ink)] cursor-pointer"
          >
            ‹ {pickerYear - 1}
          </button>
          <div className="text-[16px] font-semibold text-[var(--ms-ink)] tabular-nums">{pickerYear}</div>
          <button
            type="button"
            disabled={pickerYear >= now.getFullYear()}
            onClick={() => setPickerYear((y) => Math.min(now.getFullYear(), y + 1))}
            className="h-9 px-3 rounded-xl border border-[var(--ms-border)] text-[13px] font-medium text-[var(--ms-ink)] cursor-pointer disabled:opacity-40"
          >
            {pickerYear + 1} ›
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {MONTH_PICKER_NAMES.map((m, idx) => {
            const monthNum = idx + 1;
            const isFuture =
              pickerYear > now.getFullYear() ||
              (pickerYear === now.getFullYear() && monthNum > now.getMonth() + 1);
            const isSelected = pickerYear === selectedYear && monthNum === selectedMonth;
            return (
              <button
                key={m}
                type="button"
                disabled={isFuture}
                onClick={() => {
                  onSelect(monthNum, pickerYear);
                  onClose();
                }}
                className={`h-11 rounded-xl text-[13px] font-medium border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  isSelected
                    ? "bg-[var(--ms-brand-600)] text-white border-[var(--ms-brand-600)]"
                    : "bg-[var(--ms-card)] text-[var(--ms-ink)] border-[var(--ms-border)] hover:border-[var(--ms-brand-600)]"
                }`}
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
