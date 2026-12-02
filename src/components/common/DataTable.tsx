import React from "react";
import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key?: string;
  id?: string;
  header: React.ReactNode;
  align?: "left" | "right" | "center";
  width?: string;
  minWidth?: string | number;
  wrap?: boolean;
  sortable?: boolean;
  render?: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T, index: number) => string;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  selectedIds?: Set<string>;
  onSelectRow?: (id: string, selected: boolean) => void;
  onSelectAll?: (selected: boolean) => void;
  sortColumn?: string;
  sortDirection?: "asc" | "desc";
  onSort?: (columnKey: string) => void;
  compact?: boolean;
  className?: string;
  loading?: boolean;
  density?: string;
  emptyState?: React.ReactNode;
  sticky?: boolean;
  stickyFirstColumn?: boolean;
  stickyOffset?: string | number;
  maxHeight?: string;
  responsive?: "table" | "cards";
  caption?: string;
  ariaLabel?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  isError = false,
  onRetry,
  emptyTitle = "No records found",
  emptyDescription = "There are no entries to display for the current view.",
  emptyAction,
  onRowClick,
  selectedIds,
  onSelectRow,
  onSelectAll,
  sortColumn,
  sortDirection,
  onSort,
  compact = false,
  className,
  loading,
  emptyState,
  sticky = true,
  stickyFirstColumn = false,
  stickyOffset,
  maxHeight,
  responsive = "table",
  caption,
  ariaLabel,
}: DataTableProps<T>) {
  const actualLoading = Boolean(loading || isLoading);
  const hasCheckbox = Boolean(onSelectRow);
  const allSelected =
    hasCheckbox && data.length > 0 && selectedIds && data.every((row, i) => selectedIds.has(keyExtractor(row, i)));
  const someSelected =
    hasCheckbox && data.length > 0 && selectedIds && data.some((row, i) => selectedIds.has(keyExtractor(row, i)));

  if (isError) {
    return (
      <div className="register-card flex flex-col items-center justify-center p-8 text-center">
        <p className="text-sm font-medium text-[var(--error-text)]">Could not load data</p>
        <p className="mt-1 text-xs text-[var(--gray-500)]">Please check your connection and try again.</p>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry} className="mt-3">
            Retry
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      {responsive === "cards" && !actualLoading && data.length > 0 && (
        <div className="space-y-2.5 md:hidden">
          {data.map((row, index) => {
            const id = keyExtractor(row, index) || `card-${index}`;
            return (
              <div
                key={id}
                onClick={() => onRowClick?.(row)}
                className={cn(
                  "rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] p-3.5 space-y-1.5",
                  onRowClick && "cursor-pointer active:scale-[0.99]",
                )}
              >
                {columns.map((col, cIdx) => {
                  const colKey = col.key || col.id || `c-${cIdx}`;
                  const content = col.render ? col.render(row, index) : (row as any)[colKey];
                  return (
                    <div key={colKey} className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-[var(--table-header-text)] shrink-0">{col.header}</span>
                      <span className={cn("text-[var(--gray-900)] text-right truncate", col.align === "right" && "tabular-nums")}>
                        {content}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      <div className={cn(responsive === "cards" && !actualLoading && data.length > 0 && "hidden md:block")}>
        <Table maxHeight={maxHeight} stickyOffset={stickyOffset} ariaLabel={ariaLabel}>
          {caption ? <TableCaption>{caption}</TableCaption> : null}
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {hasCheckbox ? (
                <TableHead sticky={sticky} className="w-10 px-3">
                  <input
                    type="checkbox"
                    checked={Boolean(allSelected)}
                    ref={(input) => {
                      if (input) input.indeterminate = !allSelected && Boolean(someSelected);
                    }}
                    onChange={(e) => onSelectAll?.(e.target.checked)}
                    className="h-4 w-4 rounded-[3px] border-[var(--gray-300)] text-[var(--brand-600)] focus:ring-[var(--brand-600)]"
                    aria-label="Select all rows"
                  />
                </TableHead>
              ) : null}
              {columns.map((col, cIdx) => {
                const colKey = col.key || col.id || `col-${cIdx}`;
                const isSorted = sortColumn === colKey;
                const minW = typeof col.minWidth === "number" ? `${col.minWidth}px` : col.minWidth;
                const ariaSort = col.sortable
                  ? isSorted
                    ? sortDirection === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                  : undefined;

                return (
                  <TableHead
                    key={colKey}
                    sticky={sticky}
                    wrap={col.wrap}
                    stickyFirstColumn={stickyFirstColumn && cIdx === 0}
                    aria-sort={ariaSort}
                    style={{
                      ...(col.width ? { width: col.width } : {}),
                      ...(minW ? { minWidth: minW } : {}),
                    }}
                    className={cn(
                      col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                    )}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => onSort?.(colKey)}
                        className={cn(
                          "inline-flex items-center gap-1 font-semibold text-inherit hover:text-[var(--gray-900)] focus-visible:outline-none focus-visible:underline cursor-pointer",
                          col.align === "right" && "justify-end w-full",
                          col.align === "center" && "justify-center w-full",
                        )}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDirection === "asc" ? (
                            <ChevronUp className="h-3.5 w-3.5 text-[var(--brand-600)] shrink-0" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-[var(--brand-600)] shrink-0" />
                          )
                        ) : (
                          <ChevronsUpDown className="h-3 w-3 text-[var(--gray-400)] shrink-0" />
                        )}
                      </button>
                    ) : (
                      <span>{col.header}</span>
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {actualLoading ? (
              Array.from({ length: 5 }).map((_, rIdx) => (
                <TableRow key={`skeleton-row-${rIdx}`} className="hover:bg-transparent">
                  {hasCheckbox ? (
                    <TableCell compact={compact} className="w-10">
                      <div className="h-4 w-4 rounded-[3px] bg-[var(--table-header-bg)] animate-pulse" />
                    </TableCell>
                  ) : null}
                  {columns.map((col, cIdx) => (
                    <TableCell key={`skeleton-cell-${col.key || col.id || cIdx}`} compact={compact}>
                      <div className="h-4 w-3/4 rounded-[4px] bg-[var(--table-header-bg)] animate-pulse" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length + (hasCheckbox ? 1 : 0)} className="py-12 text-center">
                  {emptyState || (
                    <div className="flex flex-col items-center justify-center">
                      <p className="text-sm font-medium text-[var(--gray-900)]">{emptyTitle}</p>
                      <p className="mt-1 text-xs text-[var(--gray-500)]">{emptyDescription}</p>
                      {emptyAction ? <div className="mt-3">{emptyAction}</div> : null}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              data.map((row, index) => {
                const id = keyExtractor(row, index) || `row-${index}`;
                const isSelected = selectedIds?.has(id);
                return (
                  <TableRow
                    key={id}
                    data-state={isSelected ? "selected" : undefined}
                    onClick={() => onRowClick?.(row)}
                    className={cn(onRowClick && "cursor-pointer")}
                  >
                    {hasCheckbox ? (
                      <TableCell compact={compact} className="w-10" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={Boolean(isSelected)}
                          onChange={(e) => onSelectRow?.(id, e.target.checked)}
                          className="h-4 w-4 rounded-[3px] border-[var(--gray-300)] text-[var(--brand-600)] focus:ring-[var(--brand-600)]"
                          aria-label={`Select row ${index + 1}`}
                        />
                      </TableCell>
                    ) : null}
                    {columns.map((col, cIdx) => {
                      const colKey = col.key || col.id || `cell-${cIdx}`;
                      const content = col.render ? col.render(row, index) : (row as any)[colKey];
                      return (
                        <TableCell
                          key={colKey}
                          compact={compact}
                          stickyFirstColumn={stickyFirstColumn && cIdx === 0}
                          className={cn(
                            col.align === "right" && "text-right tabular-nums",
                            col.align === "center" && "text-center",
                          )}
                        >
                          {content}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
