import React, { useMemo, useState } from "react";
import { Package, Plus, Search } from "lucide-react";
import { SYSTEM_DUE_PACKAGES, type DuePackageItem } from "@/constants/duePackages";
import { CapsuleCard, StatusPill } from "@/components/owner-ui";
import { BulkPickerSheet } from "@/components/owner-ui/BulkPickerSheet";
import { Button } from "@/components/ui/button";

export default function MoneyPackagesTab() {
  const [search, setSearch] = useState("");
  const [pickerPkg, setPickerPkg] = useState<DuePackageItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SYSTEM_DUE_PACKAGES;
    return SYSTEM_DUE_PACKAGES.filter(
      (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <div className="p-4 space-y-4 pb-24">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--gray-400)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search due packages (Rent, Electricity, WiFi...)"
          className="w-full rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] pl-9 pr-3 py-2 text-xs text-[var(--gray-900)]"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((pkg) => {
          const amountLabel =
            pkg.amountType === "per_unit"
              ? `₹${pkg.unitRate || 5} per unit`
              : pkg.amountType === "fixed" && pkg.defaultAmount
                ? `₹${pkg.defaultAmount} fixed`
                : "Variable Amount";
          return (
            <CapsuleCard
              key={pkg.key}
              avatar={
                <div className="h-10 w-10 rounded-xl bg-[var(--brand-50)] text-[var(--brand-600)] flex items-center justify-center">
                  <Package className="h-5 w-5" />
                </div>
              }
              title={pkg.name}
              subtitle={pkg.description}
              badge={<StatusPill tone="brand" label={amountLabel} />}
              actions={
                <div className="flex items-center justify-end gap-2 w-full">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled
                    title="Catalog editing requires backend package API"
                    className="h-8 text-xs"
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setPickerPkg(pkg)}
                    className="h-8 text-xs gap-1 bg-[var(--brand-600)] text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Dues
                  </Button>
                </div>
              }
            />
          );
        })}
      </div>

      <BulkPickerSheet
        open={Boolean(pickerPkg)}
        onOpenChange={(v) => {
          if (!v) setPickerPkg(null);
        }}
        pkg={pickerPkg}
      />
    </div>
  );
}
