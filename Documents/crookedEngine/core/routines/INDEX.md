# Routines Index — crookedEngine OS

Named prompt patterns. To run a routine: tell Claude the routine name.
Claude reads the full file and follows it.

| Routine | Description | File |
|---------|-------------|------|
| daily-standup | Morning context load — what's active, what's blocked | [daily-standup.md](daily-standup.md) |
| sprint-review | End-of-sprint summary — decisions, completed work, next focus | [sprint-review.md](sprint-review.md) |
| code-review | Structured review of changed files before PR | [code-review.md](code-review.md) |

## Adding a routine
1. Create `core/routines/[name].md` with the prompt instructions
2. Add a row to this table
3. Commit
