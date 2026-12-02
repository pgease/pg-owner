import React from "react";
import { MascotEmptyState } from "@/mobile/components/ui/MascotStates";
import { EmptyState } from "@/components/common/EmptyState";

export interface EntityEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  variant?: "empty" | "error" | "offline";
}

export const EntityEmptyState: React.FC<EntityEmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  actionLabel,
  onAction,
  variant = "empty",
}) => {
  if (!icon) {
    return (
      <MascotEmptyState
        variant={variant}
        title={title}
        message={description || ""}
        actionLabel={actionLabel}
        onAction={onAction}
      />
    );
  }
  return <EmptyState icon={icon} title={title} description={description} action={action} />;
};
