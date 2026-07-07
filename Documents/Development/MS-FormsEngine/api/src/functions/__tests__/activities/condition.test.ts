import { describe, it, expect, vi } from "vitest";

vi.mock("durable-functions", () => ({ app: { activity: vi.fn() } }));

import { evaluateCondition } from "../../activities/condition";

describe("evaluateCondition", () => {
  it("returns 'true' when == match succeeds after interpolation", () => {
    expect(
      evaluateCondition({ expression: "{{status}} == 'approved'", context: { status: "approved" } })
    ).toBe("true");
  });

  it("returns 'false' when == match fails", () => {
    expect(
      evaluateCondition({ expression: "{{status}} == 'approved'", context: { status: "rejected" } })
    ).toBe("false");
  });

  it("evaluates != correctly: returns 'true' when values differ", () => {
    expect(
      evaluateCondition({ expression: "{{status}} != 'approved'", context: { status: "rejected" } })
    ).toBe("true");
  });

  it("evaluates != correctly: returns 'false' when values are equal", () => {
    expect(
      evaluateCondition({ expression: "{{status}} != 'approved'", context: { status: "approved" } })
    ).toBe("false");
  });

  it("returns 'false' for an unparseable expression", () => {
    expect(
      evaluateCondition({ expression: "unparseable ??? gibberish", context: {} })
    ).toBe("false");
  });

  it("returns 'true' when expression resolves to the literal string 'true'", () => {
    expect(
      evaluateCondition({ expression: "{{flag}}", context: { flag: "true" } })
    ).toBe("true");
  });
});
