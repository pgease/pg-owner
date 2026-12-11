import { useNavigate } from "react-router-dom";
import { ArrowRight, Landmark } from "lucide-react";
import { ResponsiveSheet } from "@/components/tenants/profile/ResponsiveSheet";
import { Button } from "@/components/ui/button";

const STRINGS = {
  title: "Add how you receive money first",
  description:
    "Set up your bank account or UPI ID so rent collections and payment links work smoothly.",
  setupButton: "Set up payment account",
  continueAnyway: "Continue anyway",
};

export function PaymentSetupSoftGateSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={STRINGS.title}
      description={STRINGS.description}
      footer={
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            {STRINGS.continueAnyway}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onClose();
              navigate("/my-pgs/bank");
            }}
            className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white gap-1.5"
          >
            <span>{STRINGS.setupButton}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      <div className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-page)] p-3.5 flex items-center gap-3">
        <span className="h-10 w-10 rounded-xl bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)] flex items-center justify-center shrink-0">
          <Landmark className="h-5 w-5" />
        </span>
        <p className="text-[12.5px] text-[var(--ms-ink-2)] leading-snug">
          You can add a settlement bank account, Manual UPI ID, or complete Easebuzz KYC for online tenant payments.
        </p>
      </div>
    </ResponsiveSheet>
  );
}
