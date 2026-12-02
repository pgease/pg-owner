import * as React from "react";
import { cn } from "@/lib/utils";

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  wrapperClassName?: string;
  maxHeight?: string;
  stickyOffset?: string | number;
  ariaLabel?: string;
}

const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, wrapperClassName, maxHeight = "calc(100dvh - 220px)", stickyOffset, ariaLabel, style, ...props }, ref) => {
    const resolvedOffset =
      typeof stickyOffset === "number" ? `${stickyOffset}px` : stickyOffset;
    const wrapperStyle: React.CSSProperties = {
      ...(maxHeight && maxHeight !== "none" ? { maxHeight, overflowY: "auto" } : {}),
      "--table-sticky-top": resolvedOffset ?? "0px",
    } as React.CSSProperties;

    return (
      <div
        role="region"
        aria-label={ariaLabel || "Data table"}
        tabIndex={0}
        style={wrapperStyle}
        className={cn(
          "pgease-table-scroll relative w-full overflow-x-auto overscroll-x-contain rounded-[6px] border border-[var(--table-border)] bg-[var(--table-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]",
          wrapperClassName,
        )}
      >
        <table
          ref={ref}
          style={style}
          className={cn("w-full min-w-max caption-bottom text-[13px]", className)}
          {...props}
        />
      </div>
    );
  },
);
Table.displayName = "Table";

const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <thead
      ref={ref}
      className={cn("border-b border-[var(--table-border)] bg-[var(--table-header-bg)]", className)}
      {...props}
    />
  ),
);
TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tbody
      ref={ref}
      className={cn("divide-y divide-[var(--table-border)] bg-[var(--table-bg)] [&_tr:last-child]:border-0", className)}
      {...props}
    />
  ),
);
TableBody.displayName = "TableBody";

const TableFooter = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tfoot
      ref={ref}
      className={cn(
        "border-t border-[var(--table-border)] bg-[var(--table-header-bg)] font-medium text-[var(--table-header-text)] [&>tr]:last:border-b-0",
        className,
      )}
      {...props}
    />
  ),
);
TableFooter.displayName = "TableFooter";

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn(
        "border-b border-[var(--table-border)] transition-colors hover:bg-[var(--table-row-hover)] data-[state=selected]:bg-[var(--table-row-selected)]",
        className,
      )}
      {...props}
    />
  ),
);
TableRow.displayName = "TableRow";

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  sticky?: boolean;
  wrap?: boolean;
  stickyFirstColumn?: boolean;
}

const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ className, sticky = true, wrap = false, stickyFirstColumn = false, scope = "col", style, ...props }, ref) => (
    <th
      ref={ref}
      scope={scope}
      style={{
        ...(sticky ? { top: "var(--table-sticky-top, 0px)" } : {}),
        ...style,
      }}
      className={cn(
        "h-10 px-3 py-2 text-left text-[12px] leading-[16px] font-semibold text-[var(--table-header-text)] bg-[var(--table-header-bg)] border-b border-[var(--table-border)] align-middle select-none [&:has([role=checkbox])]:pr-0",
        sticky && "sticky z-10",
        stickyFirstColumn && "sticky left-0 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]",
        wrap ? "whitespace-normal line-clamp-2" : "whitespace-nowrap",
        className,
      )}
      {...props}
    />
  ),
);
TableHead.displayName = "TableHead";

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  compact?: boolean;
  stickyFirstColumn?: boolean;
}

const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, compact = false, stickyFirstColumn = false, ...props }, ref) => (
    <td
      ref={ref}
      className={cn(
        "table-compact px-3 text-[13px] leading-[18px] text-[var(--gray-900)] align-middle [&:has([role=checkbox])]:pr-0",
        compact ? "py-1.5" : "py-2.5",
        stickyFirstColumn && "sticky left-0 z-[5] bg-[var(--table-bg)] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]",
        className,
      )}
      {...props}
    />
  ),
);
TableCell.displayName = "TableCell";

const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(
  ({ className, ...props }, ref) => (
    <caption ref={ref} className={cn("mt-3 pb-2 text-xs text-[var(--gray-500)]", className)} {...props} />
  ),
);
TableCaption.displayName = "TableCaption";

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
