import { IndianRupee, Send, Share2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type RentbookDueRow = {
  id: string;
  amount: number;
  formattedAmount: string;
  category: string;
  subtitle?: string;
  dueDate: string;
  addedBy: string;
  isOverdue: boolean;
  lateLabel: string;
  canDelete: boolean;
};

type Props = {
  rows: RentbookDueRow[];
  onShare: (row: RentbookDueRow) => void;
  onWhatsApp: (row: RentbookDueRow) => void;
  onRecord: (row: RentbookDueRow) => void;
  onDelete: (row: RentbookDueRow) => void;
};

function statusLabel(row: RentbookDueRow): string {
  const label = row.lateLabel?.trim() || "";
  if (!label || /undefined|NaN/i.test(label)) {
    return row.isOverdue ? "Overdue" : "On schedule";
  }
  return label;
}

export function RentbookDuesList({ rows, onShare, onWhatsApp, onRecord, onDelete }: Props) {
  return (
    <div data-testid="rentbook-dues-list" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-slate-500">No active dues recorded for this tenant.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((row) => {
            const late = statusLabel(row);
            const hasDueDate = Boolean(row.dueDate && row.dueDate !== "—");
            return (
              <li key={row.id} className="px-3 py-3 sm:px-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-bold leading-snug text-slate-900">{row.category}</p>
                    {row.subtitle ? (
                      <p className="mt-0.5 break-words text-xs leading-snug text-slate-500">{row.subtitle}</p>
                    ) : null}
                    <p className="mt-1 break-words text-[11px] leading-snug text-slate-500">
                      {hasDueDate ? `Due ${row.dueDate}` : "No due date"}
                      <span className="text-slate-300"> · </span>
                      {row.addedBy}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-extrabold tabular-nums text-red-600">{row.formattedAmount}</p>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex max-w-full items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      row.isOverdue ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700",
                    )}
                  >
                    {late}
                  </span>
                  <div className="flex shrink-0 items-center">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg text-teal-600 hover:bg-teal-50 hover:text-teal-700"
                      title="Share Payment Link"
                      aria-label="Share payment link"
                      onClick={() => onShare(row)}
                    >
                      <Share2 className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                      title="Send WhatsApp Reminder"
                      aria-label="Send WhatsApp reminder"
                      onClick={() => onWhatsApp(row)}
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      title="Record Payment"
                      aria-label="Record payment"
                      onClick={() => onRecord(row)}
                    >
                      <IndianRupee className="h-4 w-4" />
                    </Button>
                    {row.canDelete ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700"
                        title="Delete Due"
                        aria-label="Delete due"
                        onClick={() => onDelete(row)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
