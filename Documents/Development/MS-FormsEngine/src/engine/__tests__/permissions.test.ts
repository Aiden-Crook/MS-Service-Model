import { describe, it, expect } from "vitest";
import { isFieldVisible } from "../permissions";
import type { FieldDef } from "../schema";

function field(visibleTo?: string[]): FieldDef {
  return { id: "f1", type: "text", label: "Test", visibleTo } as FieldDef;
}

describe("isFieldVisible", () => {
  it("returns true when visibleTo is undefined", () => {
    expect(isFieldVisible(field(undefined), [])).toBe(true);
  });

  it("returns true when visibleTo is empty array", () => {
    expect(isFieldVisible(field([]), ["admin"])).toBe(true);
  });

  it("returns true when user has matching role", () => {
    expect(isFieldVisible(field(["admin", "manager"]), ["viewer", "admin"])).toBe(true);
  });

  it("returns false when user has no matching role", () => {
    expect(isFieldVisible(field(["admin"]), ["viewer"])).toBe(false);
  });

  it("returns false when userRoles is empty and visibleTo is set", () => {
    expect(isFieldVisible(field(["admin"]), [])).toBe(false);
  });
});
