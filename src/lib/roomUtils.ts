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
