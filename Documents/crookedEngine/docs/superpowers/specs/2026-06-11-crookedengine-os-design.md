# crookedEngine OS — Design Spec
**Date:** 2026-06-11
**Status:** Approved
**Approach:** Pure Markdown OS (no CLI tooling in v1)

---

## Overview

crookedEngine is a file-based operating system for an AI/LLM workflow. It provides shared infrastructure (skills, automations, routines) and a persistent knowledge base that any registered project can reference — while keeping projects completely isolated from each other.

The entire OS is markdown files. CLAUDE.md files are the routing tree. No scripts, no CLI, no sync daemon — just files Claude reads.

---

## Three-Layer Architecture

```
Layer 1 — Core        crookedEngine/core/         Shared skills, hooks, routines
Layer 2 — Knowledge   crookedEngine/knowledge/    Decisions, notes, transcripts
Layer 3 — Projects    ~/Documents/Development/*   External repos (stay in place)
```

Projects reference Layers 1 and 2 via path pointers in their `CLAUDE.md`. Projects cannot reference each other.

---

## Directory Structure

```
crookedEngine/
├── CLAUDE.md                        ← OS routing tree, global rules, layer pointers
├── .gitignore
│
├── core/                            — Layer 1: Shared Infrastructure
│   ├── skills/
│   │   ├── INDEX.md                 ← skill catalog (loaded by all projects)
│   │   └── [skill-name].md          ← one file per skill
│   ├── automations/
│   │   ├── INDEX.md
│   │   └── hooks/
│   │       ├── session-start.sh     ← fires when Claude Code starts
│   │       └── pre-commit.sh        ← fires on git commit
│   └── routines/
│       ├── INDEX.md                 ← routine catalog (loaded by all projects)
│       ├── daily-standup.md
│       ├── sprint-review.md
│       └── code-review.md
│
├── knowledge/                       — Layer 2: Knowledge Base
│   ├── INDEX.md                     ← ≤150 lines, always loaded by all projects
│   ├── decisions/                   ← Architecture Decision Records (ADRs)
│   │   └── YYYY-MM-DD-title.md
│   ├── notes/                       ← Reference notes by topic
│   │   └── topic.md
│   └── transcripts/                 ← Session summaries and key moments
│       └── YYYY-MM-DD-project.md
│
├── registry/                        — Project Registry
│   ├── INDEX.md                     ← all registered projects (name, path, status)
│   └── [project-name].md            ← one card per project
│
└── docs/superpowers/specs/          ← design docs (this file lives here)
```

---

## Layer 1 — Core

### Skills
Reusable prompt templates. Each skill is a standalone `.md` file with a clear purpose. `INDEX.md` is a catalog — one line per skill with a short description. Projects load the index; Claude reads the full file when a skill is invoked.

### Automations (Hooks)
Event-driven shell scripts in `core/automations/hooks/`. Wired into Claude Code's hook system (configured in `.claude/settings.json`). Examples:
- `session-start.sh` — load context, announce active project
- `pre-commit.sh` — run checks before a git commit

### Routines
Named prompt patterns invoked by name. Each routine is a `.md` file describing what Claude should do when the routine is triggered. Examples: daily standup, sprint review, deploy checklist, code review. Invoked by telling Claude the routine name.

---

## Layer 2 — Knowledge

### INDEX.md (the gate)
Always loaded by every project session. Kept at ≤150 lines to fit within CLAUDE.md context budget. Uses tables for scannability. Updated every time a new knowledge file is added.

Format:
```markdown
# Knowledge Index — crookedEngine OS
Last updated: YYYY-MM-DD

## Decisions (ADRs)
| Date | Title | Summary | Projects |
|------|-------|---------|----------|
| YYYY-MM | [Title](decisions/file.md) | One-line summary | project-a |

## Notes
| Topic | Summary | File |
|-------|---------|------|
| Topic name | One-line summary | [notes/file.md](notes/file.md) |

## Transcripts
| Date | Project | Topic | File |
|------|---------|-------|------|
| YYYY-MM-DD | project | topic | [transcripts/file.md](transcripts/file.md) |
```

### Decisions (ADRs)
Architecture Decision Records. Filename: `YYYY-MM-DD-kebab-title.md`.

```markdown
---
date: YYYY-MM-DD
title: Short Decision Title
projects: [project-a, project-b]
status: active | superseded | deprecated
---

# Decision: Title

## Context
Why this decision needed to be made.

## Decision
What was decided.

## Consequences
What changes as a result. What to watch out for.
```

### Notes
Free-form reference material — API shapes, org topologies, access details, gotchas. Filename: `kebab-topic.md`. No required frontmatter. Updated in place as understanding evolves.

### Transcripts
Session summaries captured when a session produces decisions or context worth preserving. Filename: `YYYY-MM-DD-project-topic.md`.

```markdown
---
date: YYYY-MM-DD
project: project-name
topic: what the session was about
---

# Session: Topic

## Key Decisions Made
- bullet list

## Open Questions
- bullet list (or "None")

## Next Steps
- bullet list
```

---

## Layer 3 — Projects

Projects stay where they are on disk. Each project connects to the OS by adding an OS Layer block to its `CLAUDE.md`.

### OS-Level CLAUDE.md (crookedEngine root)

```markdown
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

## Rules (OS context)
- You MAY read and write all layers
- When updating knowledge/, always update INDEX.md
- New decisions → knowledge/decisions/YYYY-MM-DD-title.md
- New skills → core/skills/[name].md + update INDEX
- Never reference a project's internal files from here

## Routines
Describe the routine name — I will load and run it.
All routines live in core/routines/
```

### Project-Level CLAUDE.md Block

Add this block to the top of any project's `CLAUDE.md` to connect it to the OS:

```markdown
## OS Layers (read-only references)
Skills:     ~/Documents/crookedEngine/core/skills/INDEX.md
Routines:   ~/Documents/crookedEngine/core/routines/INDEX.md
Knowledge:  ~/Documents/crookedEngine/knowledge/INDEX.md

## Project Isolation Rules
- Only read/write paths within THIS project directory
- Do NOT reference other project directories
- To record a cross-project decision or note: tell me, I will write it to crookedEngine/knowledge/
- To add a shared skill or routine: tell me, I will write it to crookedEngine/core/
```

### Registry

`registry/INDEX.md` tracks all registered projects:

```markdown
# Project Registry

| Name | Path | Status | Stack |
|------|------|--------|-------|
| mil-dev | ~/Documents/Development/MiL-Dev | active | Salesforce, MuleSoft, Workday |
| sfdc-reports | ~/Documents/Development/sfdc-reports | active | Salesforce |
| aiproduct | ~/Documents/Development/AIproduct-demo | active | Node, API |
```

Each project also has a card at `registry/[project-name].md` with fuller context (team, links, current sprint focus).

---

## Layer Access Contract

| Context | Can Read | Can Write | Cannot Touch |
|---------|----------|-----------|--------------|
| crookedEngine session | All layers | All layers | Project internals |
| Project session | OS layers (via INDEX) | Project files only | Other projects, OS core |

Isolation is convention-based in v1 — enforced by CLAUDE.md rules, not file system permissions. Projects write back to the OS only via Claude when explicitly instructed.

---

## Knowledge Migration

Existing auto-memory in `~/.claude/projects/-Users-bds-aidenc/memory/` maps directly to Layer 2:

| Existing memory file | Target in crookedEngine |
|---------------------|------------------------|
| `workday-rest-url-shape.md` | `knowledge/notes/workday-rest-url.md` |
| `murrayirrigation2-workday-access.md` | `knowledge/notes/murrayirrigation-workday.md` |
| `mil-salesforce-orgs.md` | `knowledge/notes/mil-sf-orgs.md` |
| `mil-wex-architecture-direction.md` | `knowledge/decisions/2026-05-wex-architecture.md` |
| `mil-wex-no-deposits.md` | `knowledge/decisions/2026-05-wex-no-deposits.md` |
| `mil-finance-erp-replacement.md` | `knowledge/decisions/2026-05-workday-erp.md` |
| `sf-api-v67-sharingreason.md` | `knowledge/notes/sf-api-v67-sharingreason.md` |

Auto-memory continues to serve project-level context; the crookedEngine knowledge layer serves cross-project, durable reference.

---

## Evolution Path

| Phase | What's added |
|-------|-------------|
| **v1 (now)** | Pure Markdown OS — scaffold dirs, write CLAUDE.md files, migrate knowledge |
| **v2** | `bin/ce` shell harness — `ce init <project>`, `ce new-decision`, `ce new-note` |
| **v3** | `ce sync` propagates OS changes; scheduled cron digests refresh INDEX.md |

---

## Success Criteria

- Opening any registered project gives Claude instant awareness of OS skills, routines, and knowledge index
- A decision made in one project session can be recorded in `knowledge/decisions/` and immediately visible to all other projects
- Projects have no path to read or write each other's files
- Adding a new skill or routine in crookedEngine is a single file write + INDEX update
