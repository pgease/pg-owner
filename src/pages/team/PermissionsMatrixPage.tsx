import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Shield,
  Eye,
  CheckCircle2,
  XCircle,
  Users,
  ClipboardCheck,
  Home,
  Wrench,
  MessageSquare,
  IndianRupee,
  HelpCircle,
  Brush,
  Briefcase,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/common/PageHeader";
import { cn } from "@/lib/utils";

interface EverydayAction {
  id: string;
  category: string;
  question: string;
  explanation: string;
  type: "view" | "edit";
  manager: boolean;
  caretaker: boolean;
  cleaner: boolean;
  warden: boolean;
}

type RoleKey = "manager" | "caretaker" | "cleaner" | "warden";

const ROLE_COLUMNS: { key: RoleKey; label: string; head: string }[] = [
  { key: "manager", label: "Manager", head: "text-indigo-700 dark:text-indigo-300" },
  { key: "caretaker", label: "Caretaker", head: "text-amber-800 dark:text-amber-300" },
  { key: "cleaner", label: "Cleaner", head: "text-emerald-700 dark:text-emerald-300" },
  { key: "warden", label: "Warden", head: "text-purple-700 dark:text-purple-300" },
];

const ROLE_SUMMARIES: {
  key: RoleKey;
  title: string;
  tag: string;
  blurb: string;
  icon: LucideIcon;
  accent: string;
  iconWrap: string;
}[] = [
  {
    key: "cleaner",
    title: "Cleaner",
    tag: "Housekeeping",
    blurb: "Sees rooms and who stays in them. Cannot edit tenant details. Rent and money stay hidden.",
    icon: Brush,
    accent: "border-l-emerald-500",
    iconWrap: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  {
    key: "caretaker",
    title: "Caretaker",
    tag: "Ground operations",
    blurb: "Check-ins, rooms, complaints, and attendance. Rent stays hidden unless you turn it on for that person.",
    icon: Shield,
    accent: "border-l-amber-500",
    iconWrap: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  },
  {
    key: "manager",
    title: "Manager",
    tag: "Full operations",
    blurb: "Tenants, rooms, complaints, payments, and the full rent ledger.",
    icon: Briefcase,
    accent: "border-l-indigo-500",
    iconWrap: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
  },
  {
    key: "warden",
    title: "Warden",
    tag: "Gate",
    blurb: "Attendance, night-out passes, and the visitor log. Rent and money stay hidden.",
    icon: ClipboardCheck,
    accent: "border-l-purple-500",
    iconWrap: "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  },
];

const EVERYDAY_ACTIONS: EverydayAction[] = [
  {
    id: "see_rent_dues",
    category: "Rent & Money",
    question: "Can see who paid rent and pending dues?",
    explanation: "If turned off, rent amounts, tenant dues, and payment screens are hidden from this person.",
    type: "view",
    manager: true,
    caretaker: false,
    cleaner: false,
    warden: false,
  },
  {
    id: "collect_payments",
    category: "Rent & Money",
    question: "Can collect and record rent payments?",
    explanation: "Collect cash or offline UPI and issue a receipt to the tenant.",
    type: "edit",
    manager: true,
    caretaker: false,
    cleaner: false,
    warden: false,
  },
  {
    id: "send_reminders",
    category: "Rent & Money",
    question: "Can send WhatsApp rent reminders?",
    explanation: "Send a payment reminder to tenants who have an overdue balance.",
    type: "edit",
    manager: true,
    caretaker: false,
    cleaner: false,
    warden: false,
  },
  {
    id: "log_expenses",
    category: "Rent & Money",
    question: "Can log daily property expenses?",
    explanation: "Record petty cash for plumbing, electricals, groceries, or cleaning supplies.",
    type: "edit",
    manager: true,
    caretaker: false,
    cleaner: false,
    warden: false,
  },
  {
    id: "view_tenants",
    category: "Tenants",
    question: "Can see the list of tenants and their rooms?",
    explanation: "Names, phone numbers, and room allocation for housekeeping and maintenance.",
    type: "view",
    manager: true,
    caretaker: true,
    cleaner: true,
    warden: true,
  },
  {
    id: "edit_tenant_details",
    category: "Tenants",
    question: "Can edit tenant details and phone numbers?",
    explanation: "Update a profile, emergency contact, or address. Cleaners stay blocked.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: false,
  },
  {
    id: "add_tenant",
    category: "Tenants",
    question: "Can register and check in new tenants?",
    explanation: "Onboard a walk-in tenant and assign a vacant bed.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: false,
  },
  {
    id: "change_room",
    category: "Tenants",
    question: "Can shift a tenant to another room?",
    explanation: "Move a tenant to a different floor or a vacant room.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: false,
  },
  {
    id: "view_rooms",
    category: "Rooms",
    question: "Can view rooms and bed occupancy?",
    explanation: "See the room layout, vacant beds, and who is staying where.",
    type: "view",
    manager: true,
    caretaker: true,
    cleaner: true,
    warden: true,
  },
  {
    id: "edit_rooms",
    category: "Rooms",
    question: "Can add rooms or change room prices?",
    explanation: "Create rooms, change capacity, or update the monthly rent.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: false,
  },
  {
    id: "view_all_complaints",
    category: "Complaints",
    question: "Can see all tenant complaints?",
    explanation: "Plumbing, electrical, Wi-Fi, and cleaning complaints from every tenant.",
    type: "view",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: true,
  },
  {
    id: "resolve_complaints",
    category: "Complaints",
    question: "Can update status and resolve complaints?",
    explanation: "Mark a complaint in progress or resolved after the repair.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: false,
  },
  {
    id: "raise_complaint",
    category: "Complaints",
    question: "Can log a new complaint for a tenant?",
    explanation: "Raise a maintenance ticket when an issue shows up on a round.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: true,
    warden: true,
  },
  {
    id: "mark_attendance",
    category: "Attendance & Gate",
    question: "Can take daily tenant attendance?",
    explanation: "Mark who is present during morning or evening roll call.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: true,
  },
  {
    id: "approve_nightout",
    category: "Attendance & Gate",
    question: "Can approve late curfew or night-out passes?",
    explanation: "Grant or decline a request to stay out late or overnight.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: true,
  },
  {
    id: "gate_visitor_log",
    category: "Attendance & Gate",
    question: "Can log visitors at the gate?",
    explanation: "Record entry and exit of guests and delivery staff.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: true,
  },
  {
    id: "group_chat",
    category: "PG Group Chat",
    question: "Can send messages in the PG group chat?",
    explanation: "Post announcements and reply in the property group.",
    type: "edit",
    manager: true,
    caretaker: true,
    cleaner: false,
    warden: true,
  },
];

const CATEGORIES: { name: string; icon: LucideIcon }[] = [
  { name: "Rent & Money", icon: IndianRupee },
  { name: "Tenants", icon: Users },
  { name: "Rooms", icon: Home },
  { name: "Complaints", icon: Wrench },
  { name: "Attendance & Gate", icon: ClipboardCheck },
  { name: "PG Group Chat", icon: MessageSquare },
];

const GROUPS = CATEGORIES.map((category) => ({
  ...category,
  items: EVERYDAY_ACTIONS.filter((item) => item.category === category.name),
}));

function TypeBadge({ type }: { type: EverydayAction["type"] }) {
  const isView = type === "view";
  return (
    <Badge
      variant="outline"
      className={cn(
        "shrink-0 px-1.5 py-0 text-[10px] font-semibold uppercase tracking-wide",
        isView
          ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300"
          : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
      )}
    >
      {isView ? (
        <>
          <Eye className="mr-1 h-3 w-3" aria-hidden />
          View
        </>
      ) : (
        "Edit"
      )}
    </Badge>
  );
}

function AccessMark({ allowed, compact = false }: { allowed: boolean; compact?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center text-[11px] font-semibold leading-none",
        compact ? "flex-col gap-0.5" : "gap-1",
        allowed ? "text-emerald-700 dark:text-emerald-300" : "font-medium text-muted-foreground",
      )}
    >
      {allowed ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
      ) : (
        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden />
      )}
      {allowed ? "Yes" : "No"}
    </span>
  );
}

function RoleAccessGrid({ item }: { item: EverydayAction }) {
  return (
    <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg bg-muted/40 px-1 py-2">
      {ROLE_COLUMNS.map((role) => {
        const allowed = item[role.key];
        return (
          <div key={role.key} className="flex min-w-0 flex-col items-center gap-1 px-0.5">
            <span className={cn("text-center text-[10px] font-semibold leading-tight", role.head)}>
              {role.label}
            </span>
            <AccessMark allowed={allowed} compact />
          </div>
        );
      })}
    </div>
  );
}

export default function PermissionsMatrixPage() {
  const [mobileRole, setMobileRole] = useState<RoleKey>("manager");
  const activeRoleSummary = ROLE_SUMMARIES.find((r) => r.key === mobileRole) || ROLE_SUMMARIES[0];
  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-4 animate-fade-in">
      <PageHeader
        title="Staff roles"
        description="What Cleaner, Caretaker, Manager, and Warden can see or change. These are defaults — open Team to change them for one person."
        backTo="/team"
        backLabel="Back to team"
        actions={
          <Button size="sm" className="whitespace-nowrap bg-primary text-primary-foreground hover:bg-primary/90" asChild>
            <Link to="/team/add-staff">
              <Shield className="h-4 w-4" />
              Add staff
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {ROLE_SUMMARIES.map((role) => {
          const Icon = role.icon;
          return (
            <Card key={role.key} className={cn("border-border/60 border-l-[3px] shadow-2xs", role.accent)}>
              <CardContent className="flex items-start gap-3 p-3">
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", role.iconWrap)}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="text-sm font-semibold leading-tight text-foreground">{role.title}</h2>
                    <span className="text-[10px] font-medium text-muted-foreground">{role.tag}</span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{role.blurb}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <section className="space-y-2.5" aria-labelledby="daily-access-heading">
        <div className="flex items-end justify-between gap-3">
          <h2 id="daily-access-heading" className="text-sm font-semibold text-foreground">
            Daily access
          </h2>
          <p className="text-right text-[11px] leading-snug text-muted-foreground">
            Customize any row per person in Team
          </p>
        </div>

        <div className="space-y-3 md:hidden">
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-border/70 bg-muted/40 p-1">
            {ROLE_COLUMNS.map((role) => {
              const active = mobileRole === role.key;
              return (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => setMobileRole(role.key)}
                  className={cn(
                    "rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer truncate",
                    active ? "bg-[#008080] text-white shadow-xs" : "text-muted-foreground hover:bg-background",
                  )}
                >
                  {role.label}
                </button>
              );
            })}
          </div>
          <p className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
            <strong className="font-semibold text-foreground">{activeRoleSummary.title}:</strong> {activeRoleSummary.blurb}
          </p>
          {GROUPS.map((group) => {
            const Icon = group.icon;
            return (
              <Card key={group.name} className="overflow-hidden border-border/60 shadow-2xs">
                <div className="flex items-center gap-2 border-b border-border/60 bg-muted/30 px-3 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <h3 className="text-sm font-semibold text-foreground">{group.name}</h3>
                </div>
                <ul className="divide-y divide-border/60">
                  {group.items.map((item) => {
                    const allowed = item[mobileRole];
                    return (
                      <li key={item.id} className="flex items-start justify-between gap-3 px-3 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-[13px] font-semibold leading-snug text-foreground">{item.question}</p>
                            <TypeBadge type={item.type} />
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.explanation}</p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold mt-0.5",
                            allowed
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-muted text-muted-foreground border border-border",
                          )}
                        >
                          {allowed ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                          {allowed ? "Allowed" : "No access"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            );
          })}
        </div>

        <Card className="hidden overflow-auto max-h-[70vh] border-border/60 shadow-2xs md:block">
          <Table>
            <TableHeader className="sticky top-0 z-20 bg-card shadow-2xs">
              <TableRow>
                <TableHead className="sticky left-0 z-30 bg-card min-w-[240px]">Daily action</TableHead>
                <TableHead className="w-[88px]">Type</TableHead>
                {ROLE_COLUMNS.map((role) => (
                  <TableHead key={role.key} className={cn("w-[100px] text-center text-xs font-semibold", role.head)}>
                    {role.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {GROUPS.map((group) => {
                const Icon = group.icon;
                return (
                  <Fragment key={group.name}>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={6} className="py-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                          <Icon className="h-3.5 w-3.5 text-primary" aria-hidden />
                          {group.name}
                        </span>
                      </TableCell>
                    </TableRow>
                    {group.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="sticky left-0 z-10 bg-card py-3">
                          <p className="text-sm font-semibold text-foreground">{item.question}</p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{item.explanation}</p>
                        </TableCell>
                        <TableCell className="align-middle">
                          <TypeBadge type={item.type} />
                        </TableCell>
                        {ROLE_COLUMNS.map((role) => (
                          <TableCell key={role.key} className="text-center align-middle">
                            <AccessMark allowed={item[role.key]} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      </section>

      <Card className="border-border/60 shadow-2xs">
        <CardContent className="space-y-3 p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden />
            </span>
            <h2 className="text-sm font-semibold text-foreground">When access is turned off</h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <h3 className="flex items-start gap-2 text-sm font-semibold leading-snug text-foreground">
                <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                How do I hide rent from a caretaker or cleaner?
              </h3>
              <p className="mt-1.5 leading-relaxed text-muted-foreground">
                Open <strong className="font-semibold text-foreground">Team</strong>, choose <strong className="font-semibold text-foreground">Edit Permissions</strong>, and turn off <strong className="font-semibold text-foreground">See Rent Amounts & Pending Dues</strong>. Money and Rent leave their screen. They will not see who paid, who owes, or bank transactions.
              </p>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <h3 className="flex items-start gap-2 text-sm font-semibold leading-snug text-foreground">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                Can a cleaner see who lives in a room without editing anything?
              </h3>
              <p className="mt-1.5 leading-relaxed text-muted-foreground">
                Yes. Leave <strong className="font-semibold text-foreground">View Tenant Roster & Rooms</strong> on and <strong className="font-semibold text-foreground">Edit Tenant Details</strong> off. They can see the room and the name. Edit and delete stay disabled.
              </p>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <h3 className="flex items-start gap-2 text-sm font-semibold leading-snug text-foreground">
                <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                What is the difference between View and Edit?
              </h3>
              <p className="mt-1.5 leading-relaxed text-muted-foreground">
                <strong className="font-semibold text-foreground">View</strong> means they can read it — a complaint, a phone number, a room rate — and cannot change it. <strong className="font-semibold text-foreground">Edit</strong> means they can act: resolve a complaint, update a number, shift a room, or mark a payment collected.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
