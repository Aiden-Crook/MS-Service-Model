# Forms Platform — Power Platform Solution (Plan A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the AppSource-ready Forms Platform managed solution: Dataverse entity definitions, updated PCF controls using context.webAPI, WorkflowBuilderControl PCF, AI import Azure Function, and custom connector definition.

**Architecture:** Power Platform native — Dataverse stores all data (fp_* tables), PCF controls embed React apps inside model-driven and Power Pages, AI import is the only external Azure dependency exposed via a custom connector. The solution folder at `solution/` uses pac solution source format; entity XML lives in `solution/src/Entities/`.

**Tech Stack:** Power Platform CLI (pac), Dataverse solution XML, TypeScript PCF controls, Azure Functions v4 (TypeScript), `@azure/ai-form-recognizer`, `openai` SDK, vitest.

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `solution/src/Entities/fp_formdefinition.xml` | Create | Table: form schema store |
| `solution/src/Entities/fp_formsubmission.xml` | Create | Table: submission records |
| `solution/src/Entities/fp_formdraft.xml` | Create | Table: in-progress drafts |
| `solution/src/Entities/fp_workflowtemplate.xml` | Create | Table: workflow graph JSON |
| `solution/src/Entities/fp_workflowinstance.xml` | Create | Table: running workflow state |
| `solution/src/Entities/fp_nodeexecution.xml` | Create | Table: per-node audit |
| `solution/src/Entities/fp_tenantconfig.xml` | Create | Table: per-tenant settings |
| `solution/src/Entities/fp_auditlog.xml` | Create | Table: generic audit log |
| `pcf/FormRendererControl/index.ts` | Modify | Replace fetch with context.webAPI |
| `pcf/FormRendererControl/index.test.ts` | Create | Unit tests with mocked webAPI context |
| `pcf/WorkflowBuilderControl/ControlManifest.Input.xml` | Create | PCF manifest |
| `pcf/WorkflowBuilderControl/index.ts` | Create | PCF wrapper for WorkflowBuilderApp |
| `solution/ai-service/src/functions/importForm.ts` | Create | POST /api/import-form |
| `solution/ai-service/src/shared/documentIntelligence.ts` | Create | Azure DI client wrapper |
| `solution/ai-service/src/shared/formGenerator.ts` | Create | OpenAI → FormDefinition |
| `solution/ai-service/src/functions/__tests__/importForm.test.ts` | Create | Unit tests |
| `solution/ai-service/package.json` | Create | Dependencies |
| `solution/ai-service/tsconfig.json` | Create | TS config |
| `solution/ai-service/host.json` | Create | Functions host config |
| `solution/connector/apiDefinition.swagger.json` | Create | Custom connector OpenAPI |
| `solution/connector/apiProperties.json` | Create | Connector metadata |

---

## Task 1: Dataverse Entity XML Definitions

**Files:**
- Create: `solution/src/Entities/fp_formdefinition.xml`
- Create: `solution/src/Entities/fp_formsubmission.xml`
- Create: `solution/src/Entities/fp_formdraft.xml`
- Create: `solution/src/Entities/fp_workflowtemplate.xml`
- Create: `solution/src/Entities/fp_workflowinstance.xml`
- Create: `solution/src/Entities/fp_nodeexecution.xml`
- Create: `solution/src/Entities/fp_tenantconfig.xml`
- Create: `solution/src/Entities/fp_auditlog.xml`

- [ ] **Step 1: Create Entities folder**

```bash
mkdir -p solution/src/Entities
```

- [ ] **Step 2: Write fp_formdefinition.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Form Definition" OriginalName="fp_formdefinition">fp_formdefinition</Name>
  <EntitySetName>fp_formdefinitions</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_formdefinition">
      <LocalizedNames>
        <LocalizedName description="Form Definition" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Form Definitions" languagecode="1033" />
      </LocalizedCollectionNames>
      <Descriptions>
        <Description description="Stores form schema JSON and lifecycle state." languagecode="1033" />
      </Descriptions>
      <attributes>
        <attribute PhysicalName="fp_formdefinitionid">
          <Type>primarykey</Type>
          <Name>fp_formdefinitionid</Name>
          <LogicalName>fp_formdefinitionid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Form Definition" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_title">
          <Type>nvarchar</Type>
          <Name>fp_title</Name>
          <LogicalName>fp_title</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>255</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Title" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_schemajson">
          <Type>memo</Type>
          <Name>fp_schemajson</Name>
          <LogicalName>fp_schemajson</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>1048576</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Schema JSON" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_status">
          <Type>picklist</Type>
          <Name>fp_status</Name>
          <LogicalName>fp_status</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <optionset>
            <OptionSetType>picklist</OptionSetType>
            <options>
              <option value="100000001"><label description="Draft" languagecode="1033" /></option>
              <option value="100000002"><label description="Active" languagecode="1033" /></option>
              <option value="100000003"><label description="Archived" languagecode="1033" /></option>
            </options>
          </optionset>
          <LocalizedNames>
            <LocalizedName description="Status" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_workflowtemplateid">
          <Type>nvarchar</Type>
          <Name>fp_workflowtemplateid</Name>
          <LogicalName>fp_workflowtemplateid</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Workflow Template ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 3: Write fp_formsubmission.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Form Submission" OriginalName="fp_formsubmission">fp_formsubmission</Name>
  <EntitySetName>fp_formsubmissions</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_formsubmission">
      <LocalizedNames>
        <LocalizedName description="Form Submission" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Form Submissions" languagecode="1033" />
      </LocalizedCollectionNames>
      <attributes>
        <attribute PhysicalName="fp_formsubmissionid">
          <Type>primarykey</Type>
          <Name>fp_formsubmissionid</Name>
          <LogicalName>fp_formsubmissionid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Form Submission" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_formdefinitionid">
          <Type>nvarchar</Type>
          <Name>fp_formdefinitionid</Name>
          <LogicalName>fp_formdefinitionid</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Form Definition ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_valuesjson">
          <Type>memo</Type>
          <Name>fp_valuesjson</Name>
          <LogicalName>fp_valuesjson</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>1048576</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Values JSON" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_submittedby">
          <Type>nvarchar</Type>
          <Name>fp_submittedby</Name>
          <LogicalName>fp_submittedby</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Submitted By" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_submittedat">
          <Type>datetime</Type>
          <Name>fp_submittedat</Name>
          <LogicalName>fp_submittedat</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <Format>DateAndTime</Format>
          <LocalizedNames>
            <LocalizedName description="Submitted At" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_status">
          <Type>picklist</Type>
          <Name>fp_status</Name>
          <LogicalName>fp_status</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <optionset>
            <OptionSetType>picklist</OptionSetType>
            <options>
              <option value="100000001"><label description="Received" languagecode="1033" /></option>
              <option value="100000002"><label description="Processing" languagecode="1033" /></option>
              <option value="100000003"><label description="Complete" languagecode="1033" /></option>
              <option value="100000004"><label description="Rejected" languagecode="1033" /></option>
            </options>
          </optionset>
          <LocalizedNames>
            <LocalizedName description="Status" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 4: Write fp_formdraft.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Form Draft" OriginalName="fp_formdraft">fp_formdraft</Name>
  <EntitySetName>fp_formdrafts</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_formdraft">
      <LocalizedNames>
        <LocalizedName description="Form Draft" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Form Drafts" languagecode="1033" />
      </LocalizedCollectionNames>
      <attributes>
        <attribute PhysicalName="fp_formdraftid">
          <Type>primarykey</Type>
          <Name>fp_formdraftid</Name>
          <LogicalName>fp_formdraftid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Form Draft" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_formdefinitionid">
          <Type>nvarchar</Type>
          <Name>fp_formdefinitionid</Name>
          <LogicalName>fp_formdefinitionid</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Form Definition ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_assignedto">
          <Type>nvarchar</Type>
          <Name>fp_assignedto</Name>
          <LogicalName>fp_assignedto</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Assigned To" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_currentpageindex">
          <Type>int</Type>
          <Name>fp_currentpageindex</Name>
          <LogicalName>fp_currentpageindex</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MinValue>0</MinValue>
          <MaxValue>2147483647</MaxValue>
          <LocalizedNames>
            <LocalizedName description="Current Page" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_valuesjson">
          <Type>memo</Type>
          <Name>fp_valuesjson</Name>
          <LogicalName>fp_valuesjson</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>1048576</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Values JSON" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_status">
          <Type>picklist</Type>
          <Name>fp_status</Name>
          <LogicalName>fp_status</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <optionset>
            <OptionSetType>picklist</OptionSetType>
            <options>
              <option value="100000001"><label description="Active" languagecode="1033" /></option>
              <option value="100000002"><label description="Abandoned" languagecode="1033" /></option>
              <option value="100000003"><label description="Promoted" languagecode="1033" /></option>
            </options>
          </optionset>
          <LocalizedNames>
            <LocalizedName description="Status" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 5: Write fp_workflowtemplate.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Workflow Template" OriginalName="fp_workflowtemplate">fp_workflowtemplate</Name>
  <EntitySetName>fp_workflowtemplates</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_workflowtemplate">
      <LocalizedNames>
        <LocalizedName description="Workflow Template" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Workflow Templates" languagecode="1033" />
      </LocalizedCollectionNames>
      <attributes>
        <attribute PhysicalName="fp_workflowtemplateid">
          <Type>primarykey</Type>
          <Name>fp_workflowtemplateid</Name>
          <LogicalName>fp_workflowtemplateid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Workflow Template" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_name">
          <Type>nvarchar</Type>
          <Name>fp_name</Name>
          <LogicalName>fp_name</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>255</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Name" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_graphjson">
          <Type>memo</Type>
          <Name>fp_graphjson</Name>
          <LogicalName>fp_graphjson</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>1048576</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Graph JSON" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 6: Write fp_workflowinstance.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Workflow Instance" OriginalName="fp_workflowinstance">fp_workflowinstance</Name>
  <EntitySetName>fp_workflowinstances</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_workflowinstance">
      <LocalizedNames>
        <LocalizedName description="Workflow Instance" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Workflow Instances" languagecode="1033" />
      </LocalizedCollectionNames>
      <attributes>
        <attribute PhysicalName="fp_workflowinstanceid">
          <Type>primarykey</Type>
          <Name>fp_workflowinstanceid</Name>
          <LogicalName>fp_workflowinstanceid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Workflow Instance" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_workflowtemplateid">
          <Type>nvarchar</Type>
          <Name>fp_workflowtemplateid</Name>
          <LogicalName>fp_workflowtemplateid</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Workflow Template ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_formsubmissionid">
          <Type>nvarchar</Type>
          <Name>fp_formsubmissionid</Name>
          <LogicalName>fp_formsubmissionid</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Form Submission ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_contextjson">
          <Type>memo</Type>
          <Name>fp_contextjson</Name>
          <LogicalName>fp_contextjson</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>1048576</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Context JSON" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_status">
          <Type>picklist</Type>
          <Name>fp_status</Name>
          <LogicalName>fp_status</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <optionset>
            <OptionSetType>picklist</OptionSetType>
            <options>
              <option value="100000001"><label description="Running" languagecode="1033" /></option>
              <option value="100000002"><label description="Suspended" languagecode="1033" /></option>
              <option value="100000003"><label description="Complete" languagecode="1033" /></option>
              <option value="100000004"><label description="Failed" languagecode="1033" /></option>
            </options>
          </optionset>
          <LocalizedNames>
            <LocalizedName description="Status" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_startedat">
          <Type>datetime</Type>
          <Name>fp_startedat</Name>
          <LogicalName>fp_startedat</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <Format>DateAndTime</Format>
          <LocalizedNames>
            <LocalizedName description="Started At" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_endedat">
          <Type>datetime</Type>
          <Name>fp_endedat</Name>
          <LogicalName>fp_endedat</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <Format>DateAndTime</Format>
          <LocalizedNames>
            <LocalizedName description="Ended At" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 7: Write fp_nodeexecution.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Node Execution" OriginalName="fp_nodeexecution">fp_nodeexecution</Name>
  <EntitySetName>fp_nodeexecutions</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_nodeexecution">
      <LocalizedNames>
        <LocalizedName description="Node Execution" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Node Executions" languagecode="1033" />
      </LocalizedCollectionNames>
      <attributes>
        <attribute PhysicalName="fp_nodeexecutionid">
          <Type>primarykey</Type>
          <Name>fp_nodeexecutionid</Name>
          <LogicalName>fp_nodeexecutionid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Node Execution" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_workflowinstanceid">
          <Type>nvarchar</Type>
          <Name>fp_workflowinstanceid</Name>
          <LogicalName>fp_workflowinstanceid</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Workflow Instance ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_nodeid">
          <Type>nvarchar</Type>
          <Name>fp_nodeid</Name>
          <LogicalName>fp_nodeid</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Node ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_nodetype">
          <Type>nvarchar</Type>
          <Name>fp_nodetype</Name>
          <LogicalName>fp_nodetype</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Node Type" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_status">
          <Type>picklist</Type>
          <Name>fp_status</Name>
          <LogicalName>fp_status</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <optionset>
            <OptionSetType>picklist</OptionSetType>
            <options>
              <option value="100000001"><label description="Running" languagecode="1033" /></option>
              <option value="100000002"><label description="Complete" languagecode="1033" /></option>
              <option value="100000003"><label description="Failed" languagecode="1033" /></option>
            </options>
          </optionset>
          <LocalizedNames>
            <LocalizedName description="Status" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_outputjson">
          <Type>memo</Type>
          <Name>fp_outputjson</Name>
          <LogicalName>fp_outputjson</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>65536</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Output JSON" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 8: Write fp_tenantconfig.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Tenant Config" OriginalName="fp_tenantconfig">fp_tenantconfig</Name>
  <EntitySetName>fp_tenantconfigs</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_tenantconfig">
      <LocalizedNames>
        <LocalizedName description="Tenant Config" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Tenant Configs" languagecode="1033" />
      </LocalizedCollectionNames>
      <attributes>
        <attribute PhysicalName="fp_tenantconfigid">
          <Type>primarykey</Type>
          <Name>fp_tenantconfigid</Name>
          <LogicalName>fp_tenantconfigid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Tenant Config" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_tenantid">
          <Type>nvarchar</Type>
          <Name>fp_tenantid</Name>
          <LogicalName>fp_tenantid</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Tenant ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_aiimporturl">
          <Type>nvarchar</Type>
          <Name>fp_aiimporturl</Name>
          <LogicalName>fp_aiimporturl</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>500</MaxLength>
          <LocalizedNames>
            <LocalizedName description="AI Import URL" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_aiimportkey">
          <Type>nvarchar</Type>
          <Name>fp_aiimportkey</Name>
          <LogicalName>fp_aiimportkey</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>500</MaxLength>
          <LocalizedNames>
            <LocalizedName description="AI Import API Key" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_licensetier">
          <Type>picklist</Type>
          <Name>fp_licensetier</Name>
          <LogicalName>fp_licensetier</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <optionset>
            <OptionSetType>picklist</OptionSetType>
            <options>
              <option value="100000001"><label description="Trial" languagecode="1033" /></option>
              <option value="100000002"><label description="Standard" languagecode="1033" /></option>
              <option value="100000003"><label description="Enterprise" languagecode="1033" /></option>
            </options>
          </optionset>
          <LocalizedNames>
            <LocalizedName description="License Tier" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 9: Write fp_auditlog.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<Entity>
  <Name LocalizedName="Audit Log" OriginalName="fp_auditlog">fp_auditlog</Name>
  <EntitySetName>fp_auditlogs</EntitySetName>
  <IsBPFEntity>0</IsBPFEntity>
  <EntityInfo>
    <entity Name="fp_auditlog">
      <LocalizedNames>
        <LocalizedName description="Audit Log" languagecode="1033" />
      </LocalizedNames>
      <LocalizedCollectionNames>
        <LocalizedCollectionName description="Audit Logs" languagecode="1033" />
      </LocalizedCollectionNames>
      <attributes>
        <attribute PhysicalName="fp_auditlogid">
          <Type>primarykey</Type>
          <Name>fp_auditlogid</Name>
          <LogicalName>fp_auditlogid</LogicalName>
          <RequiredLevel>systemrequired</RequiredLevel>
          <LocalizedNames>
            <LocalizedName description="Audit Log" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_action">
          <Type>nvarchar</Type>
          <Name>fp_action</Name>
          <LogicalName>fp_action</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <MaxLength>255</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Action" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_entityname">
          <Type>nvarchar</Type>
          <Name>fp_entityname</Name>
          <LogicalName>fp_entityname</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Entity Name" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_recordid">
          <Type>nvarchar</Type>
          <Name>fp_recordid</Name>
          <LogicalName>fp_recordid</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Record ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_userid">
          <Type>nvarchar</Type>
          <Name>fp_userid</Name>
          <LogicalName>fp_userid</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>100</MaxLength>
          <LocalizedNames>
            <LocalizedName description="User ID" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_detailsjson">
          <Type>memo</Type>
          <Name>fp_detailsjson</Name>
          <LogicalName>fp_detailsjson</LogicalName>
          <RequiredLevel>none</RequiredLevel>
          <MaxLength>65536</MaxLength>
          <LocalizedNames>
            <LocalizedName description="Details JSON" languagecode="1033" />
          </LocalizedNames>
        </attribute>
        <attribute PhysicalName="fp_occurredat">
          <Type>datetime</Type>
          <Name>fp_occurredat</Name>
          <LogicalName>fp_occurredat</LogicalName>
          <RequiredLevel>required</RequiredLevel>
          <Format>DateAndTime</Format>
          <LocalizedNames>
            <LocalizedName description="Occurred At" languagecode="1033" />
          </LocalizedNames>
        </attribute>
      </attributes>
    </entity>
  </EntityInfo>
</Entity>
```

- [ ] **Step 10: Commit**

```bash
git add solution/src/Entities/
git commit -m "feat(solution): add Dataverse entity XML definitions for all fp_* tables"
```

---

## Task 2: Update FormRendererControl to Use context.webAPI

**Files:**
- Modify: `pcf/FormRendererControl/index.ts`
- Create: `pcf/FormRendererControl/index.test.ts`

- [ ] **Step 1: Write the failing test**

Create `pcf/FormRendererControl/index.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { FormRendererControl } from "./index";

const mockRecord = {
  fp_schemajson: JSON.stringify({
    id: "test-form",
    title: "Test Form",
    pages: [{ id: "p1", title: "Page 1", fields: [] }],
  }),
};

function makeContext(overrides?: Record<string, unknown>) {
  return {
    parameters: {
      formDefinitionId: { raw: "test-guid-123" },
      formEngineBaseUrl: { raw: "" },
      theme: { raw: null },
    },
    webAPI: {
      retrieveRecord: vi.fn().mockResolvedValue(mockRecord),
      createRecord: vi.fn().mockResolvedValue({ id: "new-submission-id" }),
    },
    ...overrides,
  };
}

describe("FormRendererControl", () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  it("calls webAPI.retrieveRecord with the formDefinitionId", async () => {
    const control = new FormRendererControl();
    const ctx = makeContext() as never;
    control.init(ctx, vi.fn(), {}, container);
    await new Promise((r) => setTimeout(r, 0));
    expect(ctx.webAPI.retrieveRecord).toHaveBeenCalledWith(
      "fp_formdefinition",
      "test-guid-123",
      "?$select=fp_schemajson,fp_title"
    );
  });

  it("renders error state when webAPI throws", async () => {
    const control = new FormRendererControl();
    const ctx = {
      ...makeContext(),
      webAPI: { retrieveRecord: vi.fn().mockRejectedValue(new Error("Not found")) },
    } as never;
    control.init(ctx, vi.fn(), {}, container);
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toContain("Not found");
  });

  it("does nothing when formDefinitionId is empty", async () => {
    const control = new FormRendererControl();
    const ctx = makeContext() as never;
    ctx.parameters.formDefinitionId.raw = "";
    control.init(ctx, vi.fn(), {}, container);
    await new Promise((r) => setTimeout(r, 0));
    expect(ctx.webAPI.retrieveRecord).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd pcf && npx vitest run FormRendererControl/index.test.ts 2>&1 | tail -20
```

Expected: FAIL — current implementation uses fetch, not webAPI.

- [ ] **Step 3: Rewrite pcf/FormRendererControl/index.ts**

```typescript
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";
import { FormRenderer } from "../../src/engine/FormRenderer";
import type { FormDefinition } from "../../src/engine/schema";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; form: FormDefinition }
  | { status: "error"; message: string };

function FormRendererHost({ state }: { state: LoadState }): React.ReactElement {
  if (state.status === "loading") {
    return React.createElement(
      "div",
      { style: { padding: "1rem", fontFamily: "Segoe UI, sans-serif", color: "#5F6B7A" } },
      "Loading form…"
    );
  }
  if (state.status === "error") {
    return React.createElement(
      "div",
      { style: { padding: "1rem", fontFamily: "Segoe UI, sans-serif", color: "#D13438" } },
      `Error: ${state.message}`
    );
  }
  return React.createElement(FormRenderer, { form: state.form });
}

export class FormRendererControl
  implements ComponentFramework.StandardControl<IInputs, IOutputs>
{
  private container!: HTMLDivElement;
  private notifyOutputChanged!: () => void;
  private submissionId: string | undefined;

  public init(
    context: ComponentFramework.Context<IInputs>,
    notifyOutputChanged: () => void,
    _state: ComponentFramework.Dictionary,
    container: HTMLDivElement
  ): void {
    this.container = container;
    this.notifyOutputChanged = notifyOutputChanged;
    this.render({ status: "loading" });
    void this.loadForm(context);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    void this.loadForm(context);
  }

  private async loadForm(context: ComponentFramework.Context<IInputs>): Promise<void> {
    const id = context.parameters.formDefinitionId.raw ?? "";
    if (!id) return;
    try {
      const record = await context.webAPI.retrieveRecord(
        "fp_formdefinition",
        id,
        "?$select=fp_schemajson,fp_title"
      );
      const form = JSON.parse(record["fp_schemajson"] as string) as FormDefinition;
      this.render({ status: "ready", form });
    } catch (err) {
      this.render({ status: "error", message: (err as Error).message });
    }
  }

  private render(state: LoadState): void {
    ReactDOM.render(React.createElement(FormRendererHost, { state }), this.container);
  }

  public getOutputs(): IOutputs {
    return { submissionId: this.submissionId };
  }

  public destroy(): void {
    ReactDOM.unmountComponentAtNode(this.container);
  }
}
```

- [ ] **Step 4: Run tests**

```bash
cd pcf && npx vitest run FormRendererControl/index.test.ts 2>&1 | tail -20
```

Expected: 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add pcf/FormRendererControl/index.ts pcf/FormRendererControl/index.test.ts
git commit -m "feat(pcf): FormRendererControl loads form via context.webAPI instead of fetch"
```

---

## Task 3: Scaffold WorkflowBuilderControl PCF

**Files:**
- Create: `pcf/WorkflowBuilderControl/ControlManifest.Input.xml`
- Create: `pcf/WorkflowBuilderControl/index.ts`

- [ ] **Step 1: Create folder**

```bash
mkdir -p pcf/WorkflowBuilderControl
```

- [ ] **Step 2: Write ControlManifest.Input.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<manifest>
  <control namespace="FormsPlatform" constructor="WorkflowBuilderControl"
           version="1.0.0" display-name-key="WorkflowBuilder"
           description-key="WorkflowBuilderDescription" control-type="standard">

    <property name="workflowTemplateId" display-name-key="WorkflowTemplateId"
              description-key="WorkflowTemplateIdDesc" of-type="SingleLine.Text"
              usage="input" required="false" />

    <property name="formEngineBaseUrl" display-name-key="FormEngineBaseUrl"
              description-key="FormEngineBaseUrlDesc" of-type="SingleLine.Text"
              usage="input" required="false" />

    <resources>
      <code path="index.ts" order="1" />
    </resources>
  </control>
</manifest>
```

- [ ] **Step 3: Write pcf/WorkflowBuilderControl/index.ts**

```typescript
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";
import { WorkflowBuilderApp } from "../../src/workflow/WorkflowBuilderApp";
import { setApiBaseUrl } from "../../src/api-client";

export class WorkflowBuilderControl
  implements ComponentFramework.StandardControl<IInputs, IOutputs>
{
  private container!: HTMLDivElement;

  public init(
    context: ComponentFramework.Context<IInputs>,
    _notifyOutputChanged: () => void,
    _state: ComponentFramework.Dictionary,
    container: HTMLDivElement
  ): void {
    this.container = container;
    this.renderReact(context);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    this.renderReact(context);
  }

  private renderReact(context: ComponentFramework.Context<IInputs>): void {
    const baseUrl = (context.parameters.formEngineBaseUrl?.raw ?? "").replace(/\/$/, "");
    setApiBaseUrl(baseUrl);
    ReactDOM.render(React.createElement(WorkflowBuilderApp), this.container);
  }

  public getOutputs(): IOutputs {
    return {};
  }

  public destroy(): void {
    ReactDOM.unmountComponentAtNode(this.container);
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add pcf/WorkflowBuilderControl/
git commit -m "feat(pcf): scaffold WorkflowBuilderControl wrapping WorkflowBuilderApp"
```

---

## Task 4: AI Import Azure Function

**Files:**
- Create: `solution/ai-service/package.json`
- Create: `solution/ai-service/tsconfig.json`
- Create: `solution/ai-service/host.json`
- Create: `solution/ai-service/src/shared/documentIntelligence.ts`
- Create: `solution/ai-service/src/shared/formGenerator.ts`
- Create: `solution/ai-service/src/functions/importForm.ts`
- Create: `solution/ai-service/src/functions/__tests__/importForm.test.ts`

- [ ] **Step 1: Write the failing test**

Create `solution/ai-service/src/functions/__tests__/importForm.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { HttpRequest, InvocationContext } from "@azure/functions";

vi.mock("../../shared/documentIntelligence", () => ({
  extractTextFromBuffer: vi.fn(),
  isSupportedContentType: vi.fn().mockReturnValue(true),
}));
vi.mock("../../shared/formGenerator", () => ({
  generateFormDefinition: vi.fn(),
}));

const { extractTextFromBuffer, isSupportedContentType } = await import("../../shared/documentIntelligence");
const { generateFormDefinition } = await import("../../shared/formGenerator");
const { importForm } = await import("../importForm");

const mockCtx = { log: vi.fn(), error: vi.fn() } as unknown as InvocationContext;

function makeRequest(body: ArrayBuffer | null, contentType = "application/pdf"): HttpRequest {
  return {
    arrayBuffer: async () => body ?? new ArrayBuffer(0),
    headers: { get: (h: string) => (h === "content-type" ? contentType : null) },
    params: {},
    query: new URLSearchParams(),
    json: async () => ({}),
  } as unknown as HttpRequest;
}

beforeEach(() => vi.clearAllMocks());

describe("importForm", () => {
  it("returns 400 for unsupported content type", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(false);
    const res = await importForm(makeRequest(null, "text/plain"), mockCtx);
    expect(res.status).toBe(400);
    expect((res.jsonBody as { error: string }).error).toContain("Unsupported");
  });

  it("returns 200 with generated FormDefinition for PDF", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(true);
    vi.mocked(extractTextFromBuffer).mockResolvedValue("Name: ___\nEmail: ___");
    vi.mocked(generateFormDefinition).mockResolvedValue({
      id: "imported-form",
      title: "Imported Form",
      pages: [{ id: "p1", title: "Page 1", fields: [] }],
    } as never);

    const res = await importForm(makeRequest(new ArrayBuffer(8), "application/pdf"), mockCtx);
    expect(res.status).toBe(200);
    expect((res.jsonBody as { id: string }).id).toBe("imported-form");
    expect(extractTextFromBuffer).toHaveBeenCalledWith(new ArrayBuffer(8), "application/pdf");
  });

  it("returns 502 when Document Intelligence fails", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(true);
    vi.mocked(extractTextFromBuffer).mockRejectedValue(new Error("DI unavailable"));
    const res = await importForm(makeRequest(new ArrayBuffer(8), "application/pdf"), mockCtx);
    expect(res.status).toBe(502);
    expect((res.jsonBody as { error: string }).error).toContain("extraction failed");
  });

  it("returns 422 when form generation fails", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(true);
    vi.mocked(extractTextFromBuffer).mockResolvedValue("some text");
    vi.mocked(generateFormDefinition).mockRejectedValue(new Error("OpenAI error"));
    const res = await importForm(makeRequest(new ArrayBuffer(8), "application/pdf"), mockCtx);
    expect(res.status).toBe(422);
    expect((res.jsonBody as { error: string }).error).toContain("generation failed");
  });
});
```

- [ ] **Step 2: Write solution/ai-service/package.json**

```json
{
  "name": "forms-engine-ai-service",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "tsc",
    "start": "func start",
    "test": "vitest run"
  },
  "dependencies": {
    "@azure/functions": "^4.5.0",
    "@azure/ai-form-recognizer": "^4.1.0",
    "openai": "^4.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.4.0",
    "vitest": "^1.6.0"
  }
}
```

- [ ] **Step 3: Write solution/ai-service/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "exclude": ["node_modules", "dist", "**/__tests__/**"]
}
```

- [ ] **Step 4: Write solution/ai-service/host.json**

```json
{
  "version": "2.0",
  "logging": {
    "applicationInsights": { "samplingSettings": { "isEnabled": true } }
  },
  "extensionBundle": {
    "id": "Microsoft.Azure.Functions.ExtensionBundle",
    "version": "[4.*, 5.0.0)"
  }
}
```

- [ ] **Step 5: Write solution/ai-service/src/shared/documentIntelligence.ts**

```typescript
import {
  DocumentAnalysisClient,
  AzureKeyCredential,
} from "@azure/ai-form-recognizer";

const SUPPORTED_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "image/png",
  "image/jpeg",
]);

export function isSupportedContentType(contentType: string): boolean {
  return SUPPORTED_TYPES.has(contentType.split(";")[0].trim());
}

export async function extractTextFromBuffer(
  buffer: ArrayBuffer,
  contentType: string
): Promise<string> {
  const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT;
  const key = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

  if (!endpoint || !key) {
    throw new Error("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and KEY are not configured");
  }

  const client = new DocumentAnalysisClient(endpoint, new AzureKeyCredential(key));
  const poller = await client.beginAnalyzeDocument("prebuilt-read", Buffer.from(buffer), {
    contentType: contentType as "application/pdf",
  });
  const result = await poller.pollUntilDone();
  return result.content ?? "";
}
```

- [ ] **Step 6: Write solution/ai-service/src/shared/formGenerator.ts**

```typescript
import OpenAI from "openai";
import type { FormDefinition } from "../../../../src/engine/schema";

const SYSTEM_PROMPT = `You are a forms architect. Given extracted text from a government form or document, produce a valid FormDefinition JSON object.

Rules:
- id: kebab-case slug derived from the form title
- title: the form's full title
- pages: array of pages, each with id, title, fields array
- fields: each field has id (camelCase), label, type (one of: text, email, phone, number, date, textarea, choice, checkbox, file, section)
- For choice fields include options array with value and label
- Mark clearly required fields with validation: { required: true }
- Group related fields into logical pages
- Return ONLY valid JSON, no markdown, no explanation`;

export async function generateFormDefinition(extractedText: string): Promise<FormDefinition> {
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4o";

  if (!apiKey || !endpoint) {
    throw new Error("AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT are not configured");
  }

  const client = new OpenAI({
    apiKey,
    baseURL: `${endpoint}/openai/deployments/${deployment}`,
    defaultQuery: { "api-version": "2024-02-01" },
    defaultHeaders: { "api-key": apiKey },
  });

  const response = await client.chat.completions.create({
    model: deployment,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Convert this form to FormDefinition JSON:\n\n${extractedText}` },
    ],
    temperature: 0.2,
    response_format: { type: "json_object" },
  });

  const json = response.choices[0]?.message?.content;
  if (!json) throw new Error("Empty response from OpenAI");
  return JSON.parse(json) as FormDefinition;
}
```

- [ ] **Step 7: Write solution/ai-service/src/functions/importForm.ts**

```typescript
import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { isSupportedContentType, extractTextFromBuffer } from "../shared/documentIntelligence";
import { generateFormDefinition } from "../shared/formGenerator";

export async function importForm(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const contentType = req.headers.get("content-type") ?? "";

  if (!isSupportedContentType(contentType)) {
    return {
      status: 400,
      jsonBody: {
        error: `Unsupported content type "${contentType}". Supported: PDF, DOCX, DOC, PNG, JPEG`,
      },
    };
  }

  const buffer = await req.arrayBuffer();

  let extractedText: string;
  try {
    extractedText = await extractTextFromBuffer(buffer, contentType);
    ctx.log(`Extracted ${extractedText.length} chars from document`);
  } catch (err) {
    ctx.error("Document Intelligence extraction failed:", err);
    return { status: 502, jsonBody: { error: "Document extraction failed" } };
  }

  try {
    const form = await generateFormDefinition(extractedText);
    ctx.log(`Generated form "${form.id}" with ${form.pages.length} pages`);
    return { status: 200, jsonBody: form };
  } catch (err) {
    ctx.error("Form generation failed:", err);
    return { status: 422, jsonBody: { error: "Form generation failed" } };
  }
}

app.http("importForm", {
  methods: ["POST"],
  authLevel: "function",
  route: "import-form",
  handler: importForm,
});
```

- [ ] **Step 8: Install and run tests**

```bash
cd solution/ai-service && npm install && npm test
```

Expected: 4 tests PASS.

- [ ] **Step 9: Commit**

```bash
git add solution/ai-service/
git commit -m "feat(ai-service): AI import Azure Function — PDF/DOCX to FormDefinition via Document Intelligence + OpenAI"
```

---

## Task 5: Custom Connector Definition

**Files:**
- Create: `solution/connector/apiDefinition.swagger.json`
- Create: `solution/connector/apiProperties.json`

- [ ] **Step 1: Create folder**

```bash
mkdir -p solution/connector
```

- [ ] **Step 2: Write solution/connector/apiDefinition.swagger.json**

```json
{
  "swagger": "2.0",
  "info": {
    "title": "Forms Engine AI Import",
    "description": "Converts PDF or Word documents into Forms Engine form definitions using Azure Document Intelligence and Azure OpenAI.",
    "version": "1.0"
  },
  "host": "your-ai-service.azurewebsites.net",
  "basePath": "/api",
  "schemes": ["https"],
  "consumes": ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  "produces": ["application/json"],
  "paths": {
    "/import-form": {
      "post": {
        "summary": "Import form from document",
        "description": "Upload a PDF or Word document and receive a FormDefinition JSON ready for use in Forms Engine.",
        "operationId": "ImportForm",
        "parameters": [
          {
            "name": "body",
            "in": "body",
            "required": true,
            "schema": { "type": "string", "format": "binary" },
            "description": "The PDF or DOCX file to convert"
          }
        ],
        "responses": {
          "200": {
            "description": "Successfully generated form definition",
            "schema": {
              "type": "object",
              "properties": {
                "id": { "type": "string" },
                "title": { "type": "string" },
                "pages": { "type": "array", "items": { "type": "object" } }
              }
            }
          },
          "400": {
            "description": "Unsupported content type",
            "schema": { "type": "object", "properties": { "error": { "type": "string" } } }
          },
          "502": {
            "description": "Document Intelligence extraction failed",
            "schema": { "type": "object", "properties": { "error": { "type": "string" } } }
          },
          "422": {
            "description": "Form generation failed",
            "schema": { "type": "object", "properties": { "error": { "type": "string" } } }
          }
        },
        "security": [{ "function_key": [] }]
      }
    }
  },
  "securityDefinitions": {
    "function_key": {
      "type": "apiKey",
      "in": "header",
      "name": "x-functions-key"
    }
  }
}
```

- [ ] **Step 3: Write solution/connector/apiProperties.json**

```json
{
  "properties": {
    "connectionParameters": {
      "apiKey": {
        "type": "securestring",
        "uiDefinition": {
          "displayName": "API Key",
          "description": "The Azure Function host key for the AI Import service",
          "tooltip": "Obtain from Azure Portal > Function App > App keys",
          "constraints": { "required": "true", "tabIndex": 2, "clearText": false }
        }
      },
      "baseUrl": {
        "type": "string",
        "uiDefinition": {
          "displayName": "Service Base URL",
          "description": "Base URL of your deployed AI Import Azure Function (e.g. https://myapp.azurewebsites.net)",
          "tooltip": "Found in Azure Portal > Function App > Overview > URL",
          "constraints": { "required": "true", "tabIndex": 1 }
        }
      }
    },
    "iconBrandColor": "#0078D4",
    "capabilities": ["actions"],
    "publisher": "Forms Platform Publisher",
    "stackOwner": "Forms Platform"
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add solution/connector/
git commit -m "feat(connector): custom connector definition for AI import service"
```

---

## Self-Review

**Spec coverage:**
- ✅ Dataverse entity XML for all 8 tables in Solution.xml
- ✅ FormRendererControl switched to context.webAPI
- ✅ WorkflowBuilderControl PCF scaffolded
- ✅ AI import Azure Function (PDF/DOCX → FormDefinition)
- ✅ Custom connector definition

**Intentional deferrals (Plan B):**
- FormBuilderControl keeps Azure Functions API — builder is internal tooling, Dataverse rewrite deferred
- Security roles — require live environment to validate, deferred
- Solution RootComponents for PCF — requires pac build GUIDs, deferred to after first pac solution pack

**Type consistency:** `FormDefinition` imported from `src/engine/schema` in both PCF and ai-service. All `fp_*` column names match `api/src/shared/types.ts`.
