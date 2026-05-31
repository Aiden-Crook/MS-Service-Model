import { describe, it, expect, vi } from "vitest";

vi.mock("../dataverse", () => ({
  isConfigured: vi.fn().mockReturnValue(false),
  queryRecords: vi.fn(),
}));

const { resolveLookup } = await import("../lookups");

describe("resolveLookup", () => {
  it("returns null for an unknown lookup key", async () => {
    expect(await resolveLookup("unknown-key", {})).toBeNull();
  });

  it("returns all states when no query filter", async () => {
    const result = await resolveLookup("states", {});
    expect(result).not.toBeNull();
    expect(result!.length).toBeGreaterThan(0);
    expect(result![0]).toHaveProperty("value");
    expect(result![0]).toHaveProperty("label");
  });

  it("filters states by query (case-insensitive)", async () => {
    const result = await resolveLookup("states", { query: "south" });
    expect(result).not.toBeNull();
    expect(result!.every((r) => r.label.toLowerCase().includes("south"))).toBe(true);
  });

  it("returns cities for a known parent state", async () => {
    const result = await resolveLookup("cities", { parent: "NSW" });
    expect(result).not.toBeNull();
    expect(result!.some((r) => r.value === "sydney")).toBe(true);
  });

  it("returns empty array for cities with unknown parent", async () => {
    expect(await resolveLookup("cities", { parent: "UNKNOWN" })).toEqual([]);
  });

  it("filters cities by query within a parent", async () => {
    const result = await resolveLookup("cities", { parent: "VIC", query: "mel" });
    expect(result).not.toBeNull();
    expect(result!.every((r) => r.label.toLowerCase().includes("mel"))).toBe(true);
  });
});
