# Forms Engine — Setup Guide

## Prerequisites

```bash
# Node.js 20+
node --version

# Power Platform CLI
npm install -g @microsoft/powerplatform-cli
pac --version

# Azure CLI (for AI service deployment)
az --version
```

## 1. Power Platform Environment

You need a Power Platform environment with Dataverse enabled (any paid licence or developer plan).

```bash
# Authenticate
pac auth create --url https://your-org.crm.dynamics.com

# Verify connection
pac org who
```

## 2. Build the Solution

```bash
# From repo root — install all dependencies
npm install
cd pcf && npm install && cd ..

# Build PCF controls + copy bundles into solution/src/Controls/,
# then build the Power Pages portal bundle into solution/src/WebResources/
npm run build:solution

# Pack the unmanaged solution
mkdir -p dist
pac solution pack \
  --zipfile ./dist/FormsPlatform_1_0_0_0.zip \
  --folder ./solution/src
```

## 3. Import into Your Environment

```bash
# Import unmanaged (for dev/test)
pac solution import \
  --path ./dist/FormsPlatform_1_0_0_0.zip \
  --activate-plugins true

# Verify
pac solution list | grep FormsPlatform
```

## 4. Create Tenant Config Record

After importing, create one `fp_tenantconfig` record via the Forms Platform Admin model-driven app:

| Field | Value |
|-------|-------|
| Tenant ID | Your Azure AD tenant GUID |
| License Tier | Trial (or Standard/Enterprise) |
| AI Import URL | *(leave blank until AI service is deployed — Step 6)* |
| AI Import Key | *(leave blank until AI service is deployed)* |

## 5. Load Sample Data

Import the sample form definition to give trial users an immediate experience:

1. Open **Forms Platform Admin** model-driven app
2. Navigate to **Form Definitions**
3. Click **New** and paste the contents of `solution/src/ImportConfig/sample_contact_form.json`
4. Save. Note the record GUID — you'll use it in the Power Pages URL.

Alternatively, use pac data:

```bash
pac data import \
  --data solution/src/ImportConfig/sample_contact_form.json \
  --environment https://your-org.crm.dynamics.com
```

## 6. Deploy the AI Import Service (Optional for Trial)

The AI import feature requires an Azure subscription with Azure OpenAI and Azure Document Intelligence.

```bash
cd solution/ai-service

# Create resources
az group create --name rg-formsengine --location australiaeast
az cognitiveservices account create \
  --name formsengine-di \
  --resource-group rg-formsengine \
  --kind FormRecognizer \
  --sku S0 \
  --location australiaeast

az cognitiveservices account create \
  --name formsengine-oai \
  --resource-group rg-formsengine \
  --kind OpenAI \
  --sku S0 \
  --location australiaeast

# Create Azure Function app
az functionapp create \
  --name formsengine-ai-<your-suffix> \
  --resource-group rg-formsengine \
  --storage-account <storage-name> \
  --consumption-plan-location australiaeast \
  --runtime node \
  --runtime-version 20 \
  --functions-version 4

# Deploy
npm run build
func azure functionapp publish formsengine-ai-<your-suffix>

# Set environment variables
az functionapp config appsettings set \
  --name formsengine-ai-<your-suffix> \
  --resource-group rg-formsengine \
  --settings \
    AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT=https://formsengine-di.cognitiveservices.azure.com \
    AZURE_DOCUMENT_INTELLIGENCE_KEY=<key> \
    AZURE_OPENAI_ENDPOINT=https://formsengine-oai.openai.azure.com \
    AZURE_OPENAI_API_KEY=<key> \
    AZURE_OPENAI_DEPLOYMENT=gpt-4o
```

Then update the `fp_tenantconfig` record with the deployed function URL and host key.

## 7. Power Pages Site

Power Pages sites are managed through the Power Pages studio. To wire up the form submission portal:

1. Go to [make.powerpages.microsoft.com](https://make.powerpages.microsoft.com)
2. Create a new site or open an existing one in your environment
3. Add a new page called **Submit a Form**
4. In the page editor, add a **Custom HTML** component
5. Paste:
   ```html
   <div id="fp-renderer" data-form-id="PASTE-FORM-GUID-HERE"></div>
   <script src="/WebResources/fp_form_portal.js"></script>
   ```
6. Set **Table Permissions** for `fp_formdefinition` (read, anonymous) and `fp_formsubmission` (create, anonymous) in the Power Pages security settings
7. Publish the site

## 8. Export Managed Solution for AppSource

```bash
# Export managed from an environment where the solution is working
pac solution export \
  --name FormsPlatform \
  --path ./dist/FormsPlatform_1_0_0_0_managed.zip \
  --managed true

# Run AppSource checker
pac solution check \
  --path ./dist/FormsPlatform_1_0_0_0_managed.zip \
  --geo Australia
```

Fix any issues reported by `pac solution check` before submitting to Partner Center.
