import { describe, expect, it } from "vitest";
import { dedupeRoomsById } from "@/lib/roomUtils";

describe("dedupeRoomsById", () => {
  it("removes duplicate room entries with the same id while preserving order", () => {
    const input = [
      { id: "r1", roomNumber: "101" },
      { id: "r2", roomNumber: "102" },
      { id: "r1", roomNumber: "101" },
      { id: "r3", roomNumber: "103" },
      { id: "r2", roomNumber: "102" },
    ];
    expect(dedupeRoomsById(input)).toEqual([
      { id: "r1", roomNumber: "101" },
      { id: "r2", roomNumber: "102" },
      { id: "r3", roomNumber: "103" },
    ]);
  });

  it("keeps rooms without ids without crashing", () => {
    const input = [{ roomNumber: "A" }, { id: "r1", roomNumber: "101" }, { roomNumber: "B" }];
    expect(dedupeRoomsById(input)).toHaveLength(3);
  });
});
