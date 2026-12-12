/**
 * Central place for external URLs and support contacts used across the Owner app.
 * Values are overridable via Vite env so local dev can point at a local Help Center.
 */

const env = import.meta.env as Record<string, string | undefined>;

/** PG Ease Help Center (help-pgease project). */
export const HELP_CENTER_URL = (env.VITE_HELP_CENTER_URL || "https://help.pgease.com").replace(/\/+$/, "");

/** Optional tenant app Play Store listing (set via VITE_TENANT_PLAY_STORE_URL once live). */
const TENANT_PLAY_STORE_URL = (env.VITE_TENANT_PLAY_STORE_URL || "").trim().replace(/\/+$/, "");

/** Live tenant web app URL (fallback when Play Store listing is not configured). */
export const TENANT_WEB_URL = (env.VITE_TENANT_WEB_URL || "https://tenant.pgease.com").trim().replace(/\/+$/, "");

export function resolveTenantAppLink(
  playStoreUrl: string = TENANT_PLAY_STORE_URL,
  webUrl: string = TENANT_WEB_URL,
): { url: string; kind: "play" | "web" } {
  const play = (playStoreUrl || "").trim();
  if (/^https:\/\//i.test(play)) return { url: play.replace(/\/+$/, ""), kind: "play" };
  return { url: (webUrl || "https://tenant.pgease.com").trim().replace(/\/+$/, ""), kind: "web" };
}

/** Public marketing website. */
export const MARKETING_SITE_URL = (env.VITE_LANDING_URL || "https://pgease.com").replace(/\/+$/, "");

export const WHATSAPP_COMMUNITY_URL =
  "https://whatsapp.com/channel/0029VbCFK1QATRSlDPtgms2e";

export function buildBookDemoUrl(params?: {
  name?: string | null;
  phone?: string | null;
  pgName?: string | null;
}): string {
  const sp = new URLSearchParams();
  if (params?.name?.trim()) sp.set("name", params.name.trim());
  if (params?.phone?.trim()) sp.set("phone", params.phone.trim());
  if (params?.pgName?.trim()) sp.set("pg", params.pgName.trim());
  const qs = sp.toString();
  return `${MARKETING_SITE_URL}/book-demo${qs ? `?${qs}` : ""}`;
}

export async function openExternalUrl(url: string): Promise<void> {
  try {
    const Browser = (window as any)?.Capacitor?.Plugins?.Browser;
    const isNative = Boolean((window as any)?.Capacitor?.isNativePlatform?.());
    if (isNative && Browser?.open) {
      await Browser.open({ url });
      return;
    }
  } catch {
    // fallback to window.open
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/**
 * Live public listing. pgease.in does not serve the listing (SSL fails).
 * The marketing site route is https://pgease.com/properties/:id.
 * Override with VITE_PUBLIC_LISTING_BASE_URL for local dev.
 */
export const PUBLIC_LISTING_BASE_URL = (env.VITE_PUBLIC_LISTING_BASE_URL || "https://pgease.com/properties").replace(/\/+$/, "");

export function publicListingUrl(propertyId?: string | null): string {
  return propertyId ? `${PUBLIC_LISTING_BASE_URL}/${encodeURIComponent(propertyId)}` : PUBLIC_LISTING_BASE_URL;
}

/** Build a deep link to a Help Center tutorial by its tutorial_key. */
export function helpCenterTutorialUrl(tutorialKey?: string | null): string {
  const key = (tutorialKey || "").trim();
  return key ? `${HELP_CENTER_URL}/${encodeURIComponent(key)}` : HELP_CENTER_URL;
}

/** Build a Help Center search link. */
export function helpCenterSearchUrl(query: string): string {
  const q = query.trim();
  return q ? `${HELP_CENTER_URL}/?q=${encodeURIComponent(q)}` : HELP_CENTER_URL;
}

/** Support contacts (single source of truth — overridable via VITE_SUPPORT_WHATSAPP_NUMBER). */
export const SUPPORT_WHATSAPP_NUMBER =
  (env.VITE_SUPPORT_WHATSAPP_NUMBER || "917701953356").replace(/\D/g, "") || "917701953356";
const SUPPORT_LOCAL_TEN =
  SUPPORT_WHATSAPP_NUMBER.startsWith("91") && SUPPORT_WHATSAPP_NUMBER.length === 12
    ? SUPPORT_WHATSAPP_NUMBER.slice(2)
    : SUPPORT_WHATSAPP_NUMBER;
export const SUPPORT_PHONE_DISPLAY =
  SUPPORT_LOCAL_TEN.length === 10
    ? `+91 ${SUPPORT_LOCAL_TEN.slice(0, 5)} ${SUPPORT_LOCAL_TEN.slice(5)}`
    : `+${SUPPORT_WHATSAPP_NUMBER}`;
export const SUPPORT_PHONE_TEL = `tel:+${SUPPORT_WHATSAPP_NUMBER}`;
export const SUPPORT_EMAIL = "support@pgease.com";
export const SUPPORT_HOURS = "Mon – Sat, 9:30 AM – 7:00 PM IST";

export function supportWhatsAppUrl(message?: string): string {
  const base = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function supportMailtoUrl(subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject) params.set("subject", subject);
  if (body) params.set("body", body);
  const qs = params.toString();
  return `mailto:${SUPPORT_EMAIL}${qs ? `?${qs}` : ""}`;
}
