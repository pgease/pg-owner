/** Deduplicate rooms by `id` while preserving first-seen order. */
export function dedupeRoomsById<T extends { id?: string | null }>(rooms: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const room of rooms) {
    const id = room?.id;
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(room);
  }
  return out;
}

/** Share a URL via Web Share / Capacitor WebView or copy to clipboard as fallback. */
export async function sharePublicUrl(params: { title: string; url: string }): Promise<"shared" | "copied" | "failed"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: params.title, url: params.url });
      return "shared";
    } catch {
      // User cancelled or WebView declined share — fall through to clipboard
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(params.url);
      return "copied";
    } catch {
      return "failed";
    }
  }
  return "failed";
}
