#!/usr/bin/env bash
# crookedEngine OS — install skills to Claude Code's learned skills directory
# Usage: bash bin/install.sh
# Re-run any time to update after editing routines or skills.

set -e

CE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILLS_DIR="$HOME/.claude/skills/learned"

mkdir -p "$SKILLS_DIR"

install_skill() {
  local name="$1"
  local description="$2"
  local src="$3"
  local dest="$SKILLS_DIR/ce-${name}.md"

  {
    echo "---"
    echo "name: ce:${name}"
    echo "description: ${description}"
    echo "origin: crookedEngine"
    echo "source: ${src}"
    echo "---"
    echo ""
    cat "$src"
  } > "$dest"

  echo "  ✓ ce:${name}"
}

echo "Installing crookedEngine skills to ~/.claude/skills/learned/ ..."
echo ""

# Routines
install_skill "daily-standup" \
  "Run the daily standup routine — loads project context, surfaces today's priorities and blockers" \
  "$CE_ROOT/core/routines/daily-standup.md"

install_skill "sprint-review" \
  "Run the sprint review routine — captures completed work, decisions made, and next sprint focus" \
  "$CE_ROOT/core/routines/sprint-review.md"

install_skill "code-review" \
  "Run the code review routine — structured review of changed files before raising a PR" \
  "$CE_ROOT/core/routines/code-review.md"

# Skills (everything in core/skills/ except INDEX.md)
for src in "$CE_ROOT/core/skills"/*.md; do
  filename="$(basename "$src")"
  [[ "$filename" == "INDEX.md" ]] && continue
  name="${filename%.md}"
  desc="$(grep -m1 '^[^#[:space:]]' "$src" 2>/dev/null || echo "crookedEngine skill: $name")"
  install_skill "$name" "$desc" "$src"
done

echo ""
echo "Installed:"
ls "$SKILLS_DIR"/ce-*.md 2>/dev/null | while read -r f; do
  grep '^name:' "$f" | head -1 | sed 's/name: /  /'
done
echo ""
echo "Restart Claude Code for new skills to appear in the available-skills list."
echo "To update after editing a skill: re-run  bash $CE_ROOT/bin/install.sh"
