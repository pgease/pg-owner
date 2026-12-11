import { useCallback, useMemo } from "react";
import { authStorage } from "@/api/http";
import { useApp } from "@/context/AppContext";
import { useAccountManager } from "@/hooks/usePropertyOwnerQueries";
import {
  HELP_CENTER_URL,
  SUPPORT_EMAIL,
  SUPPORT_HOURS,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  WHATSAPP_COMMUNITY_URL,
  buildBookDemoUrl,
  openExternalUrl,
  supportMailtoUrl,
  supportWhatsAppUrl,
} from "@/config/links";

export function useSupportLinks() {
  const { properties, selectedPgId } = useApp();
  const owner = authStorage.getPropertyOwner();
  const ownerId = String(owner?.id || "owner");
  const ownerName = String(owner?.name || "Owner");
  const ownerPhone = typeof owner?.phone === "string" ? owner.phone : null;

  const selectedPg = useMemo(
    () => properties.find((p) => p.id === selectedPgId) ?? properties[0] ?? null,
    [properties, selectedPgId],
  );
  const pgName = selectedPg?.name || "";

  const managerQuery = useAccountManager(selectedPgId);
  const manager = managerQuery.data?.manager ?? null;

  const bookDemoUrl = useMemo(
    () => buildBookDemoUrl({ name: ownerName, phone: ownerPhone, pgName }),
    [ownerName, ownerPhone, pgName],
  );

  const openBookDemo = useCallback(() => {
    void openExternalUrl(bookDemoUrl);
  }, [bookDemoUrl]);

  const seenKey = `pgease_am_sheet_seen_${ownerId}`;
  const hasSeenAutoSheet = useMemo(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem(seenKey) === "1";
    } catch {
      return true;
    }
  }, [seenKey]);

  const markAutoSheetSeen = useCallback(() => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(seenKey, "1");
      }
    } catch {
      // ignore storage failure
    }
  }, [seenKey]);

  return {
    manager,
    matchedBy: managerQuery.data?.matchedBy ?? null,
    isManagerLoading: managerQuery.isLoading,
    hasManager: Boolean(manager),
    ownerName,
    ownerPhone,
    pgName,
    whatsappCommunityUrl: WHATSAPP_COMMUNITY_URL,
    helpCenterUrl: HELP_CENTER_URL,
    supportPhoneDisplay: SUPPORT_PHONE_DISPLAY,
    supportPhoneTel: SUPPORT_PHONE_TEL,
    supportEmail: SUPPORT_EMAIL,
    supportHours: SUPPORT_HOURS,
    supportWhatsAppUrl,
    supportMailtoUrl,
    bookDemoUrl,
    openBookDemo,
    hasSeenAutoSheet,
    markAutoSheetSeen,
  };
}
