import React from "react";
import { cn } from "@/lib/utils";

export const FloatingActionPill: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  return (
    <div
      className={cn(
        "fixed right-4 z-30 flex items-center gap-1.5 rounded-full border border-[var(--brand-700)] bg-[var(--brand-600)] p-1.5 text-white shadow-lg",
        "bottom-[calc(76px+env(safe-area-inset-bottom,0px))] md:bottom-6",
        className,
      )}
    >
      {children}
    </div>
  );
};
