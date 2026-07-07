# Forms Engine — AppSource Offer Listing Checklist

## Partner Center Setup

- [ ] Enroll in [Microsoft Partner Center](https://partner.microsoft.com) as an ISV
- [ ] Create a "Dynamics 365 & Power Platform" offer type
- [ ] Set offer alias: `forms-engine`
- [ ] Publisher display name: `Forms Platform Publisher`
- [ ] Contact email: (your support address)

## Offer Properties

- [ ] Category: **Productivity > Document management** (primary), **Public Sector** (secondary)
- [ ] Industries: **Government & Public Sector**
- [ ] App version: `1.0.0.0` (matches `Solution.xml`)
- [ ] Applicable Dynamics 365 products: **Power Apps**, **Power Automate**
- [ ] Keywords: `forms, government, AI, digital forms, workflow, approval`

## Offer Listing (English — 1033)

- [ ] **Name:** Forms Engine — AI-First Digital Forms
- [ ] **Search results summary** (≤100 chars): `Convert legacy PDFs and Word docs to digital forms with AI. Built for government.`
- [ ] **Description** (≤3000 chars): See `solution/APPSOURCE_DESCRIPTION.md`
- [ ] **Screenshots:** 5 × 1280×720 PNG
  - [ ] Form Builder canvas
  - [ ] Workflow Builder canvas
  - [ ] AI import — upload PDF → generated form preview
  - [ ] Form Submission page (Power Pages)
  - [ ] Admin model-driven app — submissions list
- [ ] **Video (optional):** 60-second demo URL
- [ ] **Privacy policy URL:** (your privacy policy)
- [ ] **Support URL:** (your support site)
- [ ] **Help link:** (your docs site)

## Technical Configuration

- [ ] **Package type:** Solution package (Dataverse managed solution)
- [ ] **Solution file:** `FormsPlatform_1_0_0_0_managed.zip` — export from a production environment after:
  1. Import unmanaged solution from `solution/src/`
  2. Run `pac solution export --managed --name FormsPlatform --path ./dist/`
- [ ] **CRM SDK package:** Not required (no custom workflow activities)
- [ ] **Configuration page:** `fp_tenantconfig` model-driven form (existing)
- [ ] **Allowed countries:** AU, NZ, GB, CA, US (adjust to your target markets)

## Trial Provisioning

Power Platform AppSource trials use **Test Drive** or **Free Trial** modes:

- [ ] Choose: **Free Trial** (30-day, installs solution into prospect's own environment)
- [ ] Trial setup instructions page: link to `solution/SETUP.md`
- [ ] Auto-install: the solution zip is installed automatically by AppSource; no code required
- [ ] Seed data: create a sample `fp_formdefinition` record with status=Active during install
  - Add a `solution/src/ImportConfig/` folder with sample data using `pac data export`

## Pre-Submission Requirements

- [ ] Solution passes `pac solution check` (AppSource checker) with zero errors
  ```bash
  pac solution check --path ./dist/FormsPlatform_1_0_0_0_managed.zip --geo Australia
  ```
- [ ] All custom entities use `fp_` prefix (confirmed)
- [ ] No hardcoded environment URLs in solution components
- [ ] Security roles defined: Reader, Editor, Administrator (done ✅)
- [ ] Solution is managed (export with `--managed` flag)
- [ ] Publisher prefix `fp` is registered and matches all components

## Build & Pack Commands

```bash
# 1. Build portal JS bundle (deploy as web resource)
npx vite build --config vite.portal.config.ts

# 2. Install pac CLI
npm install -g @microsoft/powerplatform-cli

# 3. Pack unmanaged solution (validate structure)
pac solution pack --zipfile ./dist/FormsPlatform_1_0_0_0.zip --folder ./solution/src

# 4. Import to dev environment for testing
pac auth create --url https://your-org.crm.dynamics.com
pac solution import --path ./dist/FormsPlatform_1_0_0_0.zip

# 5. Export as managed for AppSource
pac solution export --managed --name FormsPlatform --path ./dist/
```

## Post-AppSource Steps

- [ ] Set up Azure resources for AI import service (per-tenant provisioning guide)
- [ ] Configure `fp_tenantconfig` record with `fp_aiimporturl` and `fp_aiimportkey`
- [ ] Publish Power Pages site with FormSubmissionPage web template
- [ ] Test end-to-end: upload PDF → AI generates form → publish → submit via portal
