import React from "react";
import {
  BottomSheet,
  FilterChip,
  FilterChips,
  OutlineButton,
  PrimaryButton,
  SegmentedChips,
  SoftBlock,
  StatTile,
  StatTileGrid,
  StatusChip,
  SwipeTabs,
} from "@/mobile/components/ui/Primitives";

export const Chip = StatusChip;
export const ChipGroup = FilterChips;
export const Tabs = SwipeTabs;
export { FilterChip, SegmentedChips, SoftBlock, StatTile, StatTileGrid };

/**
 * Shared keyboard-aware FilterSheet used across Owner Dashboard, Rent, Notices, and Tenants.
 */
export function FilterSheet({
  open,
  onClose,
  title = "Filters",
  onReset,
  onApply,
  applyLabel = "Apply",
  resetLabel = "Reset",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  onReset?: () => void;
  onApply?: () => void;
  applyLabel?: string;
  resetLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        onApply || onReset ? (
          <div className="grid grid-cols-2 gap-3">
            {onReset ? (
              <OutlineButton type="button" onClick={onReset}>
                {resetLabel}
              </OutlineButton>
            ) : (
              <OutlineButton type="button" onClick={onClose}>
                Cancel
              </OutlineButton>
            )}
            {onApply && (
              <PrimaryButton type="button" onClick={onApply}>
                {applyLabel}
              </PrimaryButton>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">{children}</div>
    </BottomSheet>
  );
}
