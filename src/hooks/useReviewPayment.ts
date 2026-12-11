import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  approvePaymentVerification,
  rejectPaymentVerification,
  type PaymentVerificationItem,
} from "@/api/propertyOwner";
import { formatINR } from "@/lib/formatters";
import { toast } from "@/components/ui/use-toast";

export function useReviewPayment(options?: {
  onSuccess?: () => void;
}) {
  const queryClient = useQueryClient();
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [approveConfirmTarget, setApproveConfirmTarget] = useState<PaymentVerificationItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PaymentVerificationItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const invalidateAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["payment-verifications"] });
    queryClient.invalidateQueries({ queryKey: ["rent-collection"] });
    queryClient.invalidateQueries({ queryKey: ["tenants"] });
    queryClient.invalidateQueries({ queryKey: ["monthly-kpis"] });
    queryClient.invalidateQueries({ queryKey: ["finance-summary"] });
    queryClient.invalidateQueries({ queryKey: ["property-summary"] });
  }, [queryClient]);

  const approve = useCallback(
    async (item: PaymentVerificationItem) => {
      if (isApproving || isRejecting) return;
      setIsApproving(true);
      setProcessingId(item.id);
      try {
        await approvePaymentVerification(item.id);
        toast({
          title: "Payment proof verified & approved",
          description: `UTR ${item.utrNumber || item.utr} verified for ${item.tenantName}. Credited ${formatINR(item.amountClaimed || item.amount)} and WhatsApp receipt alert sent.`,
        });
        setApproveConfirmTarget(null);
        invalidateAll();
        options?.onSuccess?.();
      } catch (e: any) {
        toast({
          title: "Could not approve verification",
          description: e?.message || "Network error. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsApproving(false);
        setProcessingId(null);
      }
    },
    [invalidateAll, isApproving, isRejecting, options],
  );

  const reject = useCallback(
    async (item: PaymentVerificationItem, customReason?: string) => {
      if (isApproving || isRejecting) return;
      setIsRejecting(true);
      setProcessingId(item.id);
      try {
        const reasonText =
          (customReason ?? rejectionReason).trim() ||
          "UTR reference not found in bank ledger statement";
        await rejectPaymentVerification(item.id, reasonText);
        toast({
          title: "Payment proof rejected",
          description: "Tenant will be notified on WhatsApp to resubmit transaction details.",
          variant: "destructive",
        });
        setRejectTarget(null);
        setRejectionReason("");
        invalidateAll();
        options?.onSuccess?.();
      } catch (e: any) {
        toast({
          title: "Could not reject payment proof",
          description: e?.message || "Failed to submit rejection. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsRejecting(false);
        setProcessingId(null);
      }
    },
    [invalidateAll, isApproving, isRejecting, options, rejectionReason],
  );

  return {
    isApproving,
    isRejecting,
    isBusy: isApproving || isRejecting,
    processingId,
    approveConfirmTarget,
    setApproveConfirmTarget,
    rejectTarget,
    setRejectTarget,
    rejectionReason,
    setRejectionReason,
    approve,
    reject,
    invalidateAll,
  };
}
