import { describe, it, expect } from "vitest";
import { interpolate } from "../interpolate";

describe("interpolate", () => {
  it("replaces a simple top-level key", () => {
    expect(interpolate("Hello {{name}}", { name: "Jane" })).toBe("Hello Jane");
  });

  it("replaces a nested dot-path key", () => {
    expect(interpolate("Form: {{form.id}}", { form: { id: "form-1" } })).toBe("Form: form-1");
  });

  it("replaces multiple placeholders in one string", () => {
    expect(
      interpolate("{{first}} {{last}}", { first: "Jane", last: "Doe" })
    ).toBe("Jane Doe");
  });

  it("renders empty string for missing keys", () => {
    expect(interpolate("{{missing}}", {})).toBe("");
  });

  it("renders empty string when path traversal hits undefined", () => {
    expect(interpolate("{{a.b.c}}", { a: {} })).toBe("");
  });

  it("leaves text with no placeholders unchanged", () => {
    expect(interpolate("no vars here", {})).toBe("no vars here");
  });

  it("coerces numbers to string", () => {
    expect(interpolate("Page {{page}}", { page: 3 })).toBe("Page 3");
  });
});
