import React from "react";
import { Plus, Phone } from "lucide-react";
import {
  CapsuleCard,
  EntityEmptyState,
  FloatingActionPill,
  GroupHeaderPill,
  StatusPill,
  SummaryStrip,
} from "@/components/owner-ui";

export default function OwnerUiShowcasePage() {
  return (
    <div className="p-4 space-y-6 pb-24 max-w-3xl mx-auto">
      <h1 className="text-lg font-bold text-[var(--gray-900)]">Owner UI Primitives (Dev)</h1>

      <SummaryStrip
        items={[
          { id: "all", label: "All Dues", value: "₹48,500", tone: "error" },
          { id: "cur", label: "Current", value: "₹32,000", tone: "brand" },
          { id: "col", label: "Collected", value: "₹95,000", tone: "success" },
        ]}
      />

      <GroupHeaderPill label="Due on: 16 Jul 2026" right="₹12,000" />

      <CapsuleCard
        title="Aarav Sharma"
        subtitle="Room 101 · Bed 2"
        badge={<StatusPill tone="warning" label="KYC Pending" />}
        meta={<span>Rent ₹8,500 / Monthly</span>}
        actions={
          <div className="flex items-center gap-2">
            <StatusPill tone="error" label="₹8,500 due" />
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-600)]">
              <Phone className="h-3.5 w-3.5" /> Call
            </span>
          </div>
        }
      />

      <EntityEmptyState
        title="No dues — all clear"
        description="Everything is settled for the selected filter."
      />

      <FloatingActionPill>
        <button type="button" className="px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1">
          <Plus className="h-4 w-4" /> Add
        </button>
      </FloatingActionPill>
    </div>
  );
}
