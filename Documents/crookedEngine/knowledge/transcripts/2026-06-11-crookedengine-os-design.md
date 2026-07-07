---
date: 2026-06-11
project: crookedEngine
topic: OS architecture design
---

# Session: crookedEngine OS Architecture Design

## Key Decisions Made
- Registry model: projects stay in place; crookedEngine is a standalone OS repo
- Knowledge access: always-on INDEX.md (≤150 lines); full files read on demand
- Layer 1 split: Automations = hooks; Routines = named prompt patterns
- Approach: Pure Markdown OS (v1) — no CLI; add bin/ce harness in v2 at 5+ projects
- Project isolation: convention-based via CLAUDE.md rules

## Open Questions
- None

## Next Steps
- Scaffold all directories and files per implementation plan
- Migrate auto-memory to knowledge layer
- Wire MiL-Dev, AIproduct-demo, MS-FormsEngine to OS
