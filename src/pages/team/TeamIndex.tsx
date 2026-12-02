import { Link, useNavigate } from "react-router-dom";
import { Plus, Loader2, Shield, User, Phone, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/common/ErrorState";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { CapsuleCard, StatusPill } from "@/components/owner-ui";
import { Avatar } from "@/mobile/components/ui/Primitives";
import { usePermissions } from "@/context/PermissionContext";
import { CanAccessPage } from "@/components/PermissionGuard";
import { useApp } from "@/context/AppContext";
import { useStaffList } from "@/hooks/usePropertyOwnerQueries";
import { FeatureGuard } from "@/components/common/FeatureGuard";
import { useMemo } from "react";

const ROLE_BADGE_STYLES: Record<string, string> = {
  manager: "border-indigo-300 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
  caretaker: "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  cleaner: "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  warden: "border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
};

function TeamIndexInner() {
  const navigate = useNavigate();
  const { isOwner } = usePermissions();
  const { selectedPgId } = useApp();
  const pgId = selectedPgId ?? undefined;

  const q = useStaffList(pgId);

  const rows = useMemo(() => {
    const list = Array.isArray(q.data) ? q.data : [];
    return list.map((s: any) => ({
      id: s.id,
      name: s.name,
      role: s.permissionTierName || s.designation || "Staff",
      roleKey: (s.designation || s.permissionTierName || "staff").toLowerCase().trim(),
      phone: s.mobileContactNumber || s.phone || "",
      permissions: s.permissions || [],
      active: s.active !== false,
    }));
  }, [q.data]);

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto p-4 md:p-6 pb-20">
      <PageHeader
        title="Team & Staff Management"
        description="Manage property team members, roles, and administrative access privileges."
        actions={
          isOwner ? (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" asChild>
                <Link to="/team/permissions-matrix">
                  <Shield className="h-4 w-4 text-primary" /> Permission Matrix
                </Link>
              </Button>
              <Button size="sm" className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm" asChild>
                <Link to="/team/add-staff">
                  <Plus className="h-4 w-4" /> Add staff
                </Link>
              </Button>
            </div>
          ) : null
        }
      />

      <FeatureGuard
        feature="staff_roles_permissions"
        fallbackTitle="Staff Roles & Granular Permissions (Pro Feature)"
        fallbackDescription="Delegate property tasks, manage caretakers and wardens, and configure granular operational permissions exclusively on the Pro plan."
      >
        {!pgId ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            Select a PG from the top header to load and manage team members.
          </CardContent>
        </Card>
      ) : q.isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="text-xs text-muted-foreground">Loading team members...</span>
        </div>
      ) : q.isError ? (
        <Card>
          <ErrorState
            title="Couldn't load your team"
            description="Check your connection and try again."
            onRetry={() => q.refetch()}
            retrying={q.isFetching}
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <User className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-foreground">No staff members yet</h4>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Add managers, caretakers, or cleaners to delegate operations and grant secure app access.
              </p>
            </div>
            {isOwner && (
              <Button size="sm" className="gap-2 mt-2" asChild>
                <Link to="/team/add-staff">
                  <Plus className="h-3.5 w-3.5" /> Add First Team Member
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {rows.map((s) => {
            const digits = String(s.phone || "").replace(/\D/g, "");
            const waPhone = digits.length === 10 ? `91${digits}` : digits;

            return (
              <CapsuleCard
                key={s.id}
                onClick={isOwner ? () => navigate(`/team/${s.id}/permissions`) : undefined}
                avatar={<Avatar name={s.name || "Staff"} size={42} />}
                title={s.name}
                subtitle={s.phone || "No phone"}
                badge={<StatusPill tone={s.active ? "brand" : "neutral"} label={s.role} />}
                meta={
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--gray-600)]">
                    <Shield className="h-3.5 w-3.5 text-[var(--success-text)]" />
                    {s.permissions?.length ?? 0} privileges
                  </span>
                }
                actions={
                  <div className="flex items-center gap-2 w-full">
                    {digits ? (
                      <a
                        href={`tel:${digits}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--table-border)] px-2.5 h-8 text-xs font-medium text-[var(--gray-700)]"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call
                      </a>
                    ) : null}
                    {waPhone.length >= 10 ? (
                      <a
                        href={`https://wa.me/${waPhone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--table-border)] px-2.5 h-8 text-xs font-medium text-[var(--success-text)]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    ) : null}
                    {isOwner ? (
                      <Button size="sm" variant="outline" className="ml-auto gap-1.5 text-xs h-8" asChild>
                        <Link to={`/team/${s.id}/permissions`} onClick={(e) => e.stopPropagation()}>
                          <Shield className="h-3.5 w-3.5" /> Manage Access
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                }
              />
            );
          })}
        </div>
      )}
      </FeatureGuard>
    </div>
  );
}

export default function TeamIndex() {
  return (
    <CanAccessPage permission="team_view_members">
      <TeamIndexInner />
    </CanAccessPage>
  );
}
