# crookedEngine OS

You are operating inside the crookedEngine AI OS.
This is shared infrastructure — not a project.

## Layers
- **Layer 1 — Core**: skills, automations, routines
  → core/skills/INDEX.md
  → core/routines/INDEX.md
  → core/automations/INDEX.md

- **Layer 2 — Knowledge**: decisions, notes, transcripts
  → knowledge/INDEX.md

- **Layer 3 — Projects**: registered external projects
  → registry/INDEX.md

## Session Start
At the start of every session in this OS context, read:
- core/skills/INDEX.md
- core/routines/INDEX.md
- knowledge/INDEX.md
- registry/INDEX.md

## Rules (OS context)
- You MAY read and write all layers
- When updating knowledge/, always update knowledge/INDEX.md to match
- New decisions → knowledge/decisions/YYYY-MM-DD-kebab-title.md
- New notes → knowledge/notes/kebab-topic.md
- New skills → core/skills/[name].md then update core/skills/INDEX.md
- New routines → core/routines/[name].md then update core/routines/INDEX.md
- New automations → core/automations/hooks/[name].sh then update core/automations/INDEX.md
- Never reference a project's internal files from here

## Routines
To run a routine: tell me the routine name.
All routines live in core/routines/ — read the full file before running.

## Knowledge
knowledge/INDEX.md is the entry point. Keep it ≤150 lines.
Read the full file for any entry the user asks about.
