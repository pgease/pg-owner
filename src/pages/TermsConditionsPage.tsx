import { ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

const TermsConditionsPage = () => (
  <div className="mx-auto max-w-xl px-4 py-10">
    <div className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#008080]/10 text-[#008080]">
          <FileText className="h-5 w-5" />
        </div>
        <h1 className="text-xl font-bold text-foreground">Terms of Service</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        The official PG Ease Terms of Service for PG Owners is published on our website.
      </p>
      <Button asChild className="bg-[#008080] hover:bg-[#006B6B] text-white gap-2">
        <a href="https://pgease.com/terms/owners" target="_blank" rel="noopener noreferrer">
          Open Terms of Service
          <ExternalLink className="h-4 w-4" />
        </a>
      </Button>
    </div>
  </div>
);

export default TermsConditionsPage;
