# Murray Irrigation Salesforce Org Topology

Repo: `~/Documents/Development/MiL-Dev`

| Alias | Role | Username | Org ID |
|-------|------|----------|--------|
| MiL-Prod | Production + Dev Hub | support_mil@bd-s.com.au | 00DQE000009lgOX2AY |
| MiL-Dev | Dev sandbox (final deploys only) | aidenc@bd-s.com.au.murraydev | 00D9p00000C6tkxEAB |
| WEX-Build | Active scratch org | — (alias) | — |

## Workflow
1. All active development → scratch orgs only
2. Build/validate in scratch → retrieve metadata to `force-app/`
3. Deploy to MiL-Dev as final validation step only

## sf Command Defaults
Default target org: `WEX-Build`. Never push/deploy directly to MiL-Dev during development.
SFDX: `force-app` default dir, scratch def at `config/project-scratch-def.json`, Dev Hub = MiL-Prod.
