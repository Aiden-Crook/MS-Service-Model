# Automations Index — crookedEngine OS

Event-driven hooks wired into Claude Code's hook system via each project's
`.claude/settings.json`.

| Hook | Trigger | Description |
|------|---------|-------------|
| session-start.sh | Claude Code session start | Announce active project, load context reminder |
| pre-commit.sh | git commit (pre-commit) | Remind to update knowledge if decisions were made |

## Wiring a hook to a project
In the project's `.claude/settings.json`:
```json
{
  "hooks": {
    "PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "~/Documents/crookedEngine/core/automations/hooks/pre-commit.sh"}]}],
    "SessionStart": [{"hooks": [{"type": "command", "command": "~/Documents/crookedEngine/core/automations/hooks/session-start.sh"}]}]
  }
}
```
