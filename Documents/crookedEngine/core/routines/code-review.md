# Routine: Code Review

## Purpose
Structured review of changed files before raising a PR.

## Steps
1. Run `git diff main...HEAD --stat` to list changed files
2. For each changed file:
   a. Read the file
   b. Check: does it follow existing patterns in the codebase?
   c. Check: any security concerns (injection, secrets, overly broad permissions)?
   d. Check: is the logic correct and complete?
   e. Check: obvious missing tests?
3. Summarise: files reviewed, issues found (critical / minor), recommendation (approve / needs changes)
4. If issues found: list them with file + line reference
