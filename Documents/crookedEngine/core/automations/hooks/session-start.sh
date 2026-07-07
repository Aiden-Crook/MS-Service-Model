#!/usr/bin/env bash
# Runs at Claude Code session start. Prints OS context reminder.
PROJECT_DIR="$(pwd)"
PROJECT_NAME="$(basename "$PROJECT_DIR")"

echo ""
echo "=== crookedEngine OS ==="
echo "Project: $PROJECT_NAME"
echo "Knowledge index: ~/Documents/crookedEngine/knowledge/INDEX.md"
echo "Skills:          ~/Documents/crookedEngine/core/skills/INDEX.md"
echo "Routines:        ~/Documents/crookedEngine/core/routines/INDEX.md"
echo "========================"
echo ""
