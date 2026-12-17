import React, { useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { MonthPickerSheet } from "@/mobile/components/ui/MonthPickerSheet";
import { cn } from "@/lib/utils";

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface MonthSelectorProps {
  month: number; // 1-12, or 0 for "All months" when allowAllMonths is true
  year: number;
  onChange: (month: number, year: number) => void;
  allowAllMonths?: boolean;
  className?: string;
}

export function MonthSelector({
  month,
  year,
  onChange,
  allowAllMonths = false,
  className,
}: MonthSelectorProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const isAll = allowAllMonths && month === 0;
  const label = isAll
    ? "All months"
    : `${SHORT_MONTHS[Math.max(0, Math.min(11, month - 1))]} ${year}`;

  const handlePrev = () => {
    if (isAll) {
      const now = new Date();
      onChange(now.getMonth() + 1, now.getFullYear());
      return;
    }
    if (month <= 1) {
      onChange(12, year - 1);
    } else {
      onChange(month - 1, year);
    }
  };

  const handleNext = () => {
    if (isAll) {
      const now = new Date();
      onChange(now.getMonth() + 1, now.getFullYear());
      return;
    }
    if (month >= 12) {
      onChange(1, year + 1);
    } else {
      onChange(month + 1, year);
    }
  };

  return (
    <>
      <div
        className={cn(
          "inline-flex items-center rounded-xl border border-border bg-card shadow-2xs h-9 overflow-hidden",
          className,
        )}
      >
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous month"
          className="flex h-full w-8 items-center justify-center text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex h-full items-center gap-1.5 px-2.5 text-xs font-semibold text-foreground hover:bg-muted/40 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Calendar className="h-3.5 w-3.5 text-[#008080]" />
          <span>{label}</span>
        </button>
        <button
          type="button"
          onClick={handleNext}
          aria-label="Next month"
          className="flex h-full w-8 items-center justify-center text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <MonthPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedMonth={month === 0 ? new Date().getMonth() + 1 : month}
        selectedYear={year}
        onSelect={(m, y) => {
          onChange(m, y);
          setPickerOpen(false);
        }}
      />
    </>
  );
}
