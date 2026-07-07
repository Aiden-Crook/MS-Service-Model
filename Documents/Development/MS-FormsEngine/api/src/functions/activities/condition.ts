import * as df from "durable-functions";
import { interpolate } from "../../shared/interpolate";

export interface ConditionInput {
  expression: string;
  context: Record<string, unknown>;
}

export function evaluateCondition(input: ConditionInput): "true" | "false" {
  const resolved = interpolate(input.expression, input.context);
  const eqMatch = resolved.match(/^(.+?)\s*==\s*'([^']*)'$/);
  if (eqMatch) return eqMatch[1].trim() === eqMatch[2] ? "true" : "false";
  const neqMatch = resolved.match(/^(.+?)\s*!=\s*'([^']*)'$/);
  if (neqMatch) return neqMatch[1].trim() !== neqMatch[2] ? "true" : "false";
  return resolved === "true" ? "true" : "false";
}

df.app.activity("ConditionActivity", {
  handler: (input: ConditionInput) => evaluateCondition(input),
});
