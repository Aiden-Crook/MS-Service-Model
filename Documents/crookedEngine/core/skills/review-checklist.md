# Skill: Code Review

A structured checklist for reviewing code changes. Use before raising a PR or when asked to review a diff.

## What to check

### Correctness
- Does the logic do what it's supposed to?
- Are there edge cases not handled?
- Are error paths correct?

### Consistency
- Does it follow existing patterns in this codebase?
- Are naming conventions consistent?
- Does it belong in the file/module it's in?

### Security
- Any user input reaching a shell, query, or eval without sanitisation?
- Any secrets or credentials hardcoded or logged?
- Any overly broad permissions granted?

### Tests
- Are the important behaviours covered by tests?
- Do the tests verify real behaviour (not just mock return values)?
- Would a test failure actually catch a regression?

### Clarity
- Would a new team member understand this code without asking questions?
- Are comments explaining WHY (not WHAT)?

## Output format

```
Files reviewed: [list]
Issues:
  CRITICAL  file:line — description
  IMPORTANT file:line — description
  MINOR     file:line — description
Recommendation: APPROVE | NEEDS CHANGES
```
