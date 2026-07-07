# Project: MiL-Dev — Murray Irrigation WEX + TitlesRegister

## OS Layers (read-only references)
Skills:     ~/Documents/crookedEngine/core/skills/INDEX.md
Routines:   ~/Documents/crookedEngine/core/routines/INDEX.md
Knowledge:  ~/Documents/crookedEngine/knowledge/INDEX.md

## Project Isolation Rules
- Only read/write paths within THIS project directory (~/Documents/Development/MiL-Dev/)
- Do NOT reference other project directories
- To record a cross-project decision or note: tell me, I will write it to crookedEngine/knowledge/
- To add a shared skill or routine: tell me, I will write it to crookedEngine/core/

## Project Context
- **Org:** Murray Irrigation Limited (MiL)
- **Stack:** Salesforce SFDX, MuleSoft, Workday
- **Active scratch org:** WEX-Build (spun from MiL-Prod Dev Hub)
- **Dev sandbox:** MiL-Dev — final deploys only, never develop directly here
- **Architecture:** SF = SOR for WEX + TitlesRegister; DMS external for water balances;
  Workday replaces Pronto; MuleSoft sits between SF and both DMS and Workday
- **Deposits:** Out of scope — drop all WEX_Deposit* objects and fields
- **Key decisions:** See crookedEngine/knowledge/decisions/

## Salesforce CLI
Default target org: `WEX-Build`. SFDX project dir: `force-app/`.
Scratch def: `config/project-scratch-def.json`. Dev Hub = MiL-Prod.
Never deploy directly to MiL-Dev during active development.
