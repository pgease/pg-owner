import { useMemo } from "react";
import type { TenantMessagingCapabilities } from "@/api/propertyOwner";
import type { TenantActionItem, TenantStayLifecycle } from "./types";

export interface UseTenantActionsInput {
  tenantId: string;
  stayStatus: TenantStayLifecycle;
  hasPhone: boolean;
  isKycDone: boolean;
  hasAgreement: boolean;
  hasSignedAgreement: boolean;
  canManageRent: boolean;
  canSendNotice: boolean;
  canEditTenant: boolean;
  canDeleteOrMoveOut: boolean;
  canMoveRoom: boolean;
  capabilities?: TenantMessagingCapabilities;
  onOpenJourney: () => void;
  onSendRentReminder: () => void;
  onSendKycReminder: () => void;
  onSendAgreementReminder: () => void;
  onSharePaymentLink: () => void;
  onOpenWhatsAppMessage: () => void;
  onOpenPushNotification: () => void;
  onOpenSendNotice: () => void;
  onAddDues: () => void;
  onAddElectricity: () => void;
  onOpenIdProofKyc: () => void;
  onPreviewAgreement: () => void;
  onShiftRoom: () => void;
  onGiveNotice: () => void;
  onEditTenant: () => void;
  onOpenActivityLog: () => void;
  onCheckOut: () => void;
  onDeleteTenant: () => void;
}

const STRINGS = {
  journey: "Journey",
  journeySub: "Stay, rent bills, payments and complaints",
  sendWhatsApp: "Send WhatsApp message",
  sendWhatsAppSub: "Message this tenant via PG Ease",
  noMobileSub: "No mobile number — edit tenant to add one",
  templateInactiveSub: "WhatsApp template is not active yet",
  sendPush: "Push notification",
  sendPushSub: "Notify on the PG Ease tenant app",
  noAppSub: "Tenant hasn't installed the app",
  sendNotice: "Send notice",
  sendNoticeSub: "Direct notice visible only to this tenant",
  rentReminder: "Send rent reminder",
  kycReminder: "Send KYC reminder",
  agreementReminder: "Send agreement reminder",
  sharePaymentLink: "Share payment link",
  addDues: "Add dues",
  addElectricity: "Add electricity reading",
  idProofKyc: "ID proof / KYC",
  verified: "Verified",
  uploadOrRequest: "Upload or request KYC",
  previewAgreement: "Preview agreement",
  shiftRoom: "Shift room / change bed",
  editTenant: "Edit tenant & rental details",
  scheduleLeave: "Schedule leave (Give notice)",
  scheduleLeaveSub: "Book a future checkout",
  activityLog: "Activity log",
  activityLogSub: "Audit trail",
  markLeft: "Mark as left / Check out",
  markLeftSub: "Check out & settle deposit",
  deleteTenant: "Delete tenant",
  deleteTenantSub: "Move out & release bed",
};

export function useTenantActions(input: UseTenantActionsInput): TenantActionItem[] {
  const {
    stayStatus,
    hasPhone,
    isKycDone,
    hasAgreement,
    hasSignedAgreement,
    canManageRent,
    canSendNotice,
    canEditTenant,
    canDeleteOrMoveOut,
    canMoveRoom,
    capabilities,
    onOpenJourney,
    onSendRentReminder,
    onSendKycReminder,
    onSendAgreementReminder,
    onSharePaymentLink,
    onOpenWhatsAppMessage,
    onOpenPushNotification,
    onOpenSendNotice,
    onAddDues,
    onAddElectricity,
    onOpenIdProofKyc,
    onPreviewAgreement,
    onShiftRoom,
    onGiveNotice,
    onEditTenant,
    onOpenActivityLog,
    onCheckOut,
    onDeleteTenant,
  } = input;

  return useMemo(() => {
    const isActiveStay = stayStatus !== "MOVED_OUT";
    const waCap = capabilities?.whatsapp;
    const pushCap = capabilities?.push;
    const noticeCap = capabilities?.notice;

    const waSubtitle = !hasPhone
      ? STRINGS.noMobileSub
      : waCap && !waCap.available
        ? waCap.reason || STRINGS.templateInactiveSub
        : STRINGS.sendWhatsAppSub;

    const pushSubtitle =
      pushCap && !pushCap.available
        ? pushCap.reason || STRINGS.noAppSub
        : STRINGS.sendPushSub;

    const items: TenantActionItem[] = [
      {
        id: "journey",
        label: STRINGS.journey,
        subtitle: STRINGS.journeySub,
        tone: "teal",
        visible: true,
        onSelect: onOpenJourney,
      },
      {
        id: "whatsapp_message",
        label: STRINGS.sendWhatsApp,
        subtitle: waSubtitle,
        tone: "teal",
        visible: isActiveStay && canManageRent,
        onSelect: !hasPhone ? onEditTenant : onOpenWhatsAppMessage,
      },
      {
        id: "push_message",
        label: STRINGS.sendPush,
        subtitle: pushSubtitle,
        tone: "teal",
        visible: isActiveStay && canManageRent,
        onSelect: onOpenPushNotification,
      },
      {
        id: "send_notice",
        label: STRINGS.sendNotice,
        subtitle: STRINGS.sendNoticeSub,
        tone: "teal",
        visible: isActiveStay && canSendNotice && (noticeCap ? noticeCap.available : true),
        onSelect: onOpenSendNotice,
      },
      {
        id: "send_rent_reminder",
        label: STRINGS.rentReminder,
        tone: "default",
        visible: isActiveStay && canManageRent && hasPhone,
        onSelect: onSendRentReminder,
      },
      {
        id: "send_kyc_reminder",
        label: STRINGS.kycReminder,
        tone: "default",
        visible: isActiveStay && canManageRent && hasPhone && !isKycDone,
        onSelect: onSendKycReminder,
      },
      {
        id: "send_agreement_reminder",
        label: STRINGS.agreementReminder,
        tone: "default",
        visible: isActiveStay && canManageRent && hasPhone && !hasSignedAgreement,
        onSelect: onSendAgreementReminder,
      },
      {
        id: "share_payment_link",
        label: STRINGS.sharePaymentLink,
        tone: "default",
        visible: isActiveStay && canManageRent,
        onSelect: onSharePaymentLink,
      },
      {
        id: "add_dues",
        label: STRINGS.addDues,
        tone: "default",
        visible: isActiveStay && canManageRent,
        onSelect: onAddDues,
      },
      {
        id: "add_electricity",
        label: STRINGS.addElectricity,
        tone: "default",
        visible: isActiveStay && canManageRent,
        onSelect: onAddElectricity,
      },
      {
        id: "id_proof_kyc",
        label: STRINGS.idProofKyc,
        subtitle: isKycDone ? STRINGS.verified : STRINGS.uploadOrRequest,
        badge: isKycDone ? STRINGS.verified : undefined,
        tone: "default",
        visible: true,
        onSelect: onOpenIdProofKyc,
      },
      {
        id: "preview_agreement",
        label: STRINGS.previewAgreement,
        tone: "default",
        visible: hasAgreement,
        onSelect: onPreviewAgreement,
      },
      {
        id: "shift_room",
        label: STRINGS.shiftRoom,
        tone: "default",
        visible: isActiveStay && canMoveRoom,
        onSelect: onShiftRoom,
      },
      {
        id: "give_notice",
        label: STRINGS.scheduleLeave,
        subtitle: STRINGS.scheduleLeaveSub,
        tone: "amber",
        visible: isActiveStay && canDeleteOrMoveOut,
        onSelect: onGiveNotice,
      },
      {
        id: "edit_tenant",
        label: STRINGS.editTenant,
        tone: "default",
        visible: canEditTenant,
        onSelect: onEditTenant,
      },
      {
        id: "activity_log",
        label: STRINGS.activityLog,
        subtitle: STRINGS.activityLogSub,
        tone: "default",
        visible: true,
        onSelect: onOpenActivityLog,
      },
      {
        id: "mark_left",
        label: STRINGS.markLeft,
        subtitle: STRINGS.markLeftSub,
        tone: "amber",
        visible: isActiveStay && canDeleteOrMoveOut,
        onSelect: onCheckOut,
      },
      {
        id: "delete_tenant",
        label: STRINGS.deleteTenant,
        subtitle: STRINGS.deleteTenantSub,
        tone: "destructive",
        visible: isActiveStay && canDeleteOrMoveOut,
        onSelect: onDeleteTenant,
      },
    ];

    return items.filter((item) => item.visible);
  }, [
    stayStatus,
    hasPhone,
    isKycDone,
    hasAgreement,
    hasSignedAgreement,
    canManageRent,
    canSendNotice,
    canEditTenant,
    canDeleteOrMoveOut,
    canMoveRoom,
    capabilities,
    onOpenJourney,
    onSendRentReminder,
    onSendKycReminder,
    onSendAgreementReminder,
    onSharePaymentLink,
    onOpenWhatsAppMessage,
    onOpenPushNotification,
    onOpenSendNotice,
    onAddDues,
    onAddElectricity,
    onOpenIdProofKyc,
    onPreviewAgreement,
    onShiftRoom,
    onGiveNotice,
    onEditTenant,
    onOpenActivityLog,
    onCheckOut,
    onDeleteTenant,
  ]);
}
