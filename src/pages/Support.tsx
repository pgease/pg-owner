import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Phone,
  Mail,
  Clock,
  BookOpen,
  ExternalLink,
  Send,
  IndianRupee,
  Users,
  FileText,
  Smartphone,
  Crown,
  HelpCircle,
  Search,
  Building2,
  ShieldCheck,
  ArrowRight,
  UserCheck,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { isAppShell } from "@/lib/appShell";
import { AccountManagerSheet } from "@/components/common/AccountManagerSheet";
import { useSupportLinks } from "@/hooks/useSupportLinks";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PageHeader } from "@/components/common/PageHeader";
import { HelpLink } from "@/components/common/HelpLink";
import { useApp } from "@/context/AppContext";
import { authStorage } from "@/api/http";
import { toast } from "@/components/ui/use-toast";
import {
  HELP_CENTER_URL,
  SUPPORT_EMAIL,
  SUPPORT_HOURS,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  supportMailtoUrl,
  supportWhatsAppUrl,
} from "@/config/links";

const TOPICS = [
  { id: "Rent & payments", icon: IndianRupee, tone: "text-emerald-600 dark:text-emerald-400" },
  { id: "Tenants & KYC", icon: Users, tone: "text-blue-600 dark:text-blue-400" },
  { id: "Agreements", icon: FileText, tone: "text-indigo-600 dark:text-indigo-400" },
  { id: "App issue", icon: Smartphone, tone: "text-amber-600 dark:text-amber-400" },
  { id: "Billing / plan", icon: Crown, tone: "text-violet-600 dark:text-violet-400" },
  { id: "Other", icon: HelpCircle, tone: "text-teal-600 dark:text-teal-400" },
];
const CATEGORIES = TOPICS.map((t) => t.id);

const FAQ_TONES: Record<string, string> = {
  Tenants: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  Rent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  "KYC & Docs": "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  Billing: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  Team: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
};

type FaqCategory = "All" | "Tenants" | "Rent" | "KYC & Docs" | "Billing" | "Team";
const FAQ_CATEGORIES: FaqCategory[] = ["All", "Tenants", "Rent", "KYC & Docs", "Billing", "Team"];

/** Navigation-only FAQs — every answer points at a real screen in this app. */
const FAQS: {
  q: string;
  a: string;
  category: Exclude<FaqCategory, "All">;
  icon: typeof Users;
  to?: string;
  toLabel?: string;
}[] = [
  {
    q: "How do I add my first tenant?",
    a: "Go to Tenants → All Tenants and click “Add tenant”. You'll pick a room and bed, enter rent details, and optionally send a KYC link to the tenant's phone.",
    category: "Tenants",
    icon: Users,
    to: "/tenants/add",
    toLabel: "Add a tenant",
  },
  {
    q: "How do I add blocks, floors, rooms and beds?",
    a: "Open Property → Rooms & Beds. Create blocks and floors first, then add rooms with their sharing type and number of beds.",
    category: "Tenants",
    icon: Building2,
    to: "/my-pgs/structure",
    toLabel: "Open Rooms & Beds",
  },
  {
    q: "How do I record a rent payment or see who hasn't paid?",
    a: "Rent & Payments → Rent Collection shows this month's paid and unpaid tenants. Use “Dues & Pending” to see only the unpaid list and send WhatsApp reminders.",
    category: "Rent",
    icon: IndianRupee,
    to: "/rent-payments",
    toLabel: "Open Rent Collection",
  },
  {
    q: "How does tenant KYC verification work?",
    a: "From Tenants → KYC & Agreements you can send a verification link to the tenant. Once they submit their documents, the application shows up here for you to approve or reject.",
    category: "KYC & Docs",
    icon: ShieldCheck,
    to: "/tenants/kyc",
    toLabel: "Open KYC",
  },
  {
    q: "How does PG Ease pricing work?",
    a: "PG Ease has one simple plan at ₹29/bed/month + GST, with full access to rent collection, tenant KYC, agreements, food & complaints. Visit Plans & Billing anytime to manage beds or view invoices.",
    category: "Billing",
    icon: Crown,
    to: "/plans",
    toLabel: "See plans & billing",
  },
  {
    q: "Can my staff log in with limited access?",
    a: "Yes. Add team members under Staff → Team Members and control what each person can see or do from the Permissions page.",
    category: "Team",
    icon: FileText,
    to: "/team",
    toLabel: "Manage team",
  },
];

const Support = () => {
  const { properties, selectedPgId } = useApp();
  const [selectedSupportPgId, setSelectedSupportPgId] = useState<string>(selectedPgId || "");
  const selectedPg = properties.find((p) => p.id === (selectedSupportPgId || selectedPgId));
  const { manager, hasManager } = useSupportLinks();
  const [managerSheetOpen, setManagerSheetOpen] = useState(false);
  const ownerObj = authStorage.getPropertyOwner();
  const ownerName = ownerObj?.name ?? "";
  const ownerId = ownerObj?.id ?? "";

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [message, setMessage] = useState("");
  const [sentConfirmation, setSentConfirmation] = useState(false);
  const [faqQuery, setFaqQuery] = useState("");
  const [faqCategory, setFaqCategory] = useState<FaqCategory>("All");

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return FAQS.filter((f) => {
      if (faqCategory !== "All" && f.category !== faqCategory) return false;
      if (!q) return true;
      return f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q);
    });
  }, [faqQuery, faqCategory]);

  const buildMessage = () =>
    [
      `Hi PG Ease team,`,
      ``,
      `Topic: ${category}`,
      selectedPg ? `PG: ${selectedPg.name}${selectedPg.propertyCode ? ` (${selectedPg.propertyCode})` : ""}` : null,
      ownerName ? `From: ${ownerName}` : null,
      ``,
      message.trim(),
      ``,
      `—`,
      `Platform: ${isAppShell() ? "Owner Android App" : "Owner Web"} · Owner ID: ${ownerId ? ownerId.slice(0, 8) : "N/A"}`,
    ]
      .filter((l) => l !== null)
      .join("\n");

  const requireMessage = () => {
    if (message.trim().length < 10) {
      toast({ title: "Tell us a bit more", description: "Please write at least 10 characters so we can help quickly.", variant: "destructive" });
      return false;
    }
    return true;
  };

  const sendViaWhatsApp = () => {
    if (!requireMessage()) return;
    setSentConfirmation(true);
    window.open(supportWhatsAppUrl(buildMessage()), "_blank", "noopener,noreferrer");
  };

  const sendViaEmail = () => {
    if (!requireMessage()) return;
    setSentConfirmation(true);
    window.location.href = supportMailtoUrl(`[${category}] Support request${selectedPg ? ` – ${selectedPg.name}` : ""}`, buildMessage());
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Help & Support"
        description="Talk to a real person on WhatsApp or phone, or find step-by-step guides in the Help Center."
        actions={<HelpLink tutorialKey="onboarding_guide" mode="article" label="Open Help Center" variant="button" />}
      />

      {/* Dedicated Account Manager Hero + Compact Contact Channels */}
      <section aria-label="Contact support" className="space-y-3">
        <Card className="overflow-hidden border-[#008080]/20 bg-gradient-to-br from-[#008080]/10 via-background to-background">
          <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="relative h-12 w-12 shrink-0">
                <img
                  src={(manager as any)?.photoUrl || "/images/account-manager-avatar.svg"}
                  alt={manager?.name || "Saksham Srivastava"}
                  className="h-12 w-12 rounded-full object-cover border-2 border-[#008080]/30 bg-white"
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 rounded-full bg-[#008080]/10 px-2 py-0.5 text-[11px] font-semibold text-[#008080]">
                  <UserCheck className="h-3 w-3" />
                  <span>{manager?.designation || "Dedicated Account Manager"}</span>
                </div>
                <h2 className="mt-1 text-base font-semibold truncate">
                  {manager?.name || "Saksham Srivastava"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {manager?.workingHours || "Mon–Sat, 10 AM – 7 PM"}
                </p>
              </div>
            </div>
            {hasManager && manager ? (
              <Button
                type="button"
                className="w-full sm:w-auto bg-[#008080] hover:bg-[#006B6B] text-white shrink-0"
                onClick={() => setManagerSheetOpen(true)}
              >
                Contact {(manager.name || "Saksham").split(" ")[0]}
              </Button>
            ) : (
              <Button
                asChild
                className="w-full sm:w-auto bg-[#008080] hover:bg-[#006B6B] text-white shrink-0"
              >
                <a href={supportWhatsAppUrl()} target="_blank" rel="noopener noreferrer">
                  Chat with Account Manager
                </a>
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ChannelCard
            icon={<WhatsAppIcon className="h-5 w-5 text-[#25D366]" />}
            title="WhatsApp"
            description="Usually replies in 10 min during support hours."
            action={
              <Button asChild className="w-full bg-[#25D366] hover:bg-[#1EB956] text-white gap-2">
                <a href={supportWhatsAppUrl()} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon className="h-4 w-4 shrink-0" /> Chat on WhatsApp
                </a>
              </Button>
            }
            meta={SUPPORT_HOURS}
          />
          <ChannelCard
            icon={<Phone className="h-5 w-5" />}
            title="Call Support"
            description="Speak to the support team directly."
            action={
              <Button asChild variant="outline" className="w-full gap-2">
                <a href={SUPPORT_PHONE_TEL}>
                  <Phone className="h-4 w-4 shrink-0 text-[var(--ms-brand-text)]" /> Call Support
                </a>
              </Button>
            }
            meta={SUPPORT_HOURS}
          />
          <ChannelCard
            icon={<Mail className="h-5 w-5" />}
            title="Email"
            description="Best for detailed issues or sharing screenshots."
            action={
              <Button asChild variant="outline" className="w-full gap-2">
                <a href={supportMailtoUrl()}>
                  <Mail className="h-4 w-4 shrink-0" /> {SUPPORT_EMAIL}
                </a>
              </Button>
            }
            meta="We reply within one working day"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Message form → opens WhatsApp / email with the text pre-filled */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Send us a message</CardTitle>
            <CardDescription>
              We'll open WhatsApp or your email app with the details filled in, so nothing gets lost.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="support-category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="support-category" className="w-full rounded-xl">
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {TOPICS.map(({ id, icon: TopicIcon, tone }) => (
                    <SelectItem key={id} value={id}>
                      <span className="flex items-center gap-2">
                        <TopicIcon className={`h-4 w-4 shrink-0 ${tone}`} />
                        <span>{id}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {properties.length > 1 ? (
              <div className="space-y-1.5">
                <Label htmlFor="support-pg">Property</Label>
                <Select value={selectedSupportPgId || selectedPgId || ""} onValueChange={setSelectedSupportPgId}>
                  <SelectTrigger id="support-pg" className="w-full rounded-xl">
                    <SelectValue placeholder="Select a property" />
                  </SelectTrigger>
                  <SelectContent>
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : selectedPg ? (
              <div className="space-y-1.5">
                <Label htmlFor="support-pg">Property</Label>
                <Input id="support-pg" value={selectedPg.name} readOnly className="bg-muted/40 rounded-xl" />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="support-message">Describe the issue</Label>
              <Textarea
                id="support-message"
                rows={4}
                maxLength={2000}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (sentConfirmation) setSentConfirmation(false);
                }}
                placeholder="Example: I recorded a rent payment for Room 102 but it still shows as unpaid."
              />
            </div>
            {sentConfirmation && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Message ready in WhatsApp / Email ✓
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={sendViaWhatsApp}
                disabled={message.trim().length < 10}
                className="gap-1.5 sm:flex-1 bg-[#25D366] hover:bg-[#1EB956] text-white"
              >
                <WhatsAppIcon className="h-4 w-4 shrink-0" /> Send on WhatsApp
              </Button>
              <Button
                onClick={sendViaEmail}
                disabled={message.trim().length < 10}
                variant="outline"
                className="gap-1.5 sm:flex-1"
              >
                <Send className="h-4 w-4 shrink-0" /> Send by email
              </Button>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> {SUPPORT_HOURS}
            </p>
          </CardContent>
        </Card>

        {/* FAQs */}
        <Card className="lg:col-span-7">
          <CardHeader className="space-y-3">
            <div>
              <CardTitle>Common questions</CardTitle>
              <CardDescription>Quick answers, with a shortcut to the right screen.</CardDescription>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search questions (e.g. rent, KYC, beds, pricing)..."
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FAQ_CATEGORIES.map((cat) => {
                const active = faqCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFaqCategory(cat)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer border ${
                      active
                        ? "bg-[#008080] text-white border-[#008080]"
                        : "bg-muted/40 text-muted-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {filteredFaqs.length === 0 ? (
              <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                No matching questions found. Try clearing your search or send us a message on the left.
              </div>
            ) : (
              <Accordion type="single" collapsible className="grid grid-cols-1 gap-2.5">
                {filteredFaqs.map((f, i) => {
                  const FaqIcon = f.icon;
                  const tileTone = FAQ_TONES[f.category] || "bg-[#008080]/10 text-[#008080]";
                  return (
                    <AccordionItem
                      key={f.q}
                      value={`faq-${i}`}
                      className="rounded-2xl border border-border bg-card px-3.5"
                    >
                      <AccordionTrigger className="text-left text-sm font-medium hover:no-underline py-3.5">
                        <span className="flex items-center gap-2.5 pr-2">
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tileTone}`}>
                            <FaqIcon className="h-4 w-4" />
                          </span>
                          <span>{f.q}</span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3 pb-3.5 text-sm text-muted-foreground">
                        <p className="leading-relaxed">{f.a}</p>
                        {f.to ? (
                          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg border-[#008080]/30 text-[#008080] hover:bg-[#008080]/10">
                            <Link to={f.to}>
                              <span>{f.toLabel ?? "Open"}</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        ) : null}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            )}

            <div className="mt-5 flex flex-col gap-3 rounded-md border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium">Looking for step-by-step guides?</p>
                  <p className="text-xs text-muted-foreground">The Help Center has written guides and video tutorials for every feature.</p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0 gap-1.5">
                <a href={HELP_CENTER_URL} target="_blank" rel="noopener noreferrer">
                  Visit Help Center <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <AccountManagerSheet open={managerSheetOpen} onOpenChange={setManagerSheetOpen} />
    </div>
  );
};

function ChannelCard({
  icon,
  title,
  description,
  action,
  meta,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action: React.ReactNode;
  meta?: string;
}) {
  return (
    <Card>
      <CardContent className="flex h-full flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">{icon}</span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="mt-auto space-y-2">
          {action}
          {meta ? <p className="truncate text-center text-[11px] text-muted-foreground">{meta}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

export default Support;
