# Create Account Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build one internal Screen Flow (`Create_Account_Flow`) that creates or selects a Company Account, then lets staff add any number of Water/Land accounts underneath it, with validation, review, and bulk creation.

**Architecture:** A single hand-authored Flow metadata file (`force-app/main/default/flows/Create_Account_Flow.flow-meta.xml`), built incrementally across 3 tasks that each extend the same file, followed by a deployment + manual verification task. Record Type Ids are resolved at runtime via `Get Records` — never hardcoded — so the same file works unchanged in any org.

**Tech Stack:** Salesforce Flow (Screen Flow, `processType: Flow`), API v66.0, deployed via `sf` CLI.

## Global Constraints

- Deploy/test target for this work is **MiL-Dev** (explicit user override on 2026-07-07 of the CLAUDE.md rule "never deploy directly to MiL-Dev during active development" — confirmed directly with the user for this task only).
- No hardcoded Record Type Ids, ever — always resolved via `Get Records` on `RecordType`.
- `Shares__c` and `Votes__c` are never read or written by this flow (per field metadata: "Do not edit directly — use Share_Transaction__c process").
- `ParentId` (standard field) links Water/Land accounts to their Company Account.
- Flow must deploy with `<status>Active</status>` so it's usable immediately after deploy.
- Spec is `docs/superpowers/specs/2026-07-07-create-account-flow-design.md` — refer back to it for the "why" behind any field list.

---

## File Structure

One file, extended across three tasks:

- **Create/Modify:** `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml` — the entire flow (Tasks 1–3 each replace its full contents)

No Apex, no LWC, no new objects/fields — this is 100% declarative metadata.

---

### Task 1: Stage 1 — Company Account (new or existing)

**Files:**
- Create: `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml`

**Interfaces:**
- Produces: `varCompanyAccountId` (Text, the resolved parent Account Id — consumed by Task 2/3), `varRTLand` / `varRTWater` (SObject RecordType, single — consumed by Task 2), `varCompanyRecord` (SObject Account, single, fields Id/Name — consumed by Task 3's review screen)

This task ends in a temporary placeholder screen so the whole thing is deployable and manually testable on its own. Task 2 removes the placeholder.

- [ ] **Step 1: Create the flow file**

Create `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>66.0</apiVersion>
    <description>Internal staff flow: create a Company Account (or select an existing one), then add any number of Water/Land accounts underneath it.</description>
    <interviewLabel>Create Account Flow {!$Flow.CurrentDateTime}</interviewLabel>
    <label>Create Account Flow</label>
    <processMetadataValues>
        <name>BuilderType</name>
        <value>
            <stringValue>LightningFlowBuilder</stringValue>
        </value>
    </processMetadataValues>
    <processType>Flow</processType>
    <start>
        <locationX>50</locationX>
        <locationY>50</locationY>
        <connector>
            <targetReference>Get_RT_Company</targetReference>
        </connector>
    </start>
    <status>Active</status>

    <!-- ===================== Choices ===================== -->
    <choices>
        <name>Choice_New_Company</name>
        <choiceText>Create New Company</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>New</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Existing_Company</name>
        <choiceText>Use Existing Company</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>Existing</stringValue>
        </value>
    </choices>

    <!-- ===================== Dynamic Choices ===================== -->
    <dynamicChoiceGroups>
        <name>Choice_Existing_Company_Records</name>
        <dataType>String</dataType>
        <displayField>Name</displayField>
        <filterLogic>and</filterLogic>
        <filters>
            <field>RecordTypeId</field>
            <operator>EqualTo</operator>
            <value>
                <elementReference>varRTCompany.Id</elementReference>
            </value>
        </filters>
        <limit>200</limit>
        <object>Account</object>
        <sortField>Name</sortField>
        <sortOrder>Asc</sortOrder>
        <valueField>Id</valueField>
        <type>RecordChoiceSet</type>
    </dynamicChoiceGroups>

    <!-- ===================== Variables ===================== -->
    <variables>
        <name>varRTCompany</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>RecordType</objectType>
    </variables>
    <variables>
        <name>varRTLand</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>RecordType</objectType>
    </variables>
    <variables>
        <name>varRTWater</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>RecordType</objectType>
    </variables>
    <variables>
        <name>varCompanyChoice</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyName</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyABN</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyACN</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyPhone</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyAccountId</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyRecord</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account</objectType>
    </variables>

    <!-- ===================== Record Lookups ===================== -->
    <recordLookups>
        <name>Get_RT_Company</name>
        <label>Get Company Record Type</label>
        <locationX>50</locationX>
        <locationY>150</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Get_RT_Land</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>SObjectType</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Account</stringValue>
            </value>
        </filters>
        <filters>
            <field>DeveloperName</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Company_Account</stringValue>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>RecordType</object>
        <outputReference>varRTCompany</outputReference>
        <queriedFields>Id</queriedFields>
    </recordLookups>
    <recordLookups>
        <name>Get_RT_Land</name>
        <label>Get Land Account Record Type</label>
        <locationX>50</locationX>
        <locationY>250</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Get_RT_Water</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>SObjectType</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Account</stringValue>
            </value>
        </filters>
        <filters>
            <field>DeveloperName</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Land_Account</stringValue>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>RecordType</object>
        <outputReference>varRTLand</outputReference>
        <queriedFields>Id</queriedFields>
    </recordLookups>
    <recordLookups>
        <name>Get_RT_Water</name>
        <label>Get Water Only Account Record Type</label>
        <locationX>50</locationX>
        <locationY>350</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Screen_Company_Account</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>SObjectType</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Account</stringValue>
            </value>
        </filters>
        <filters>
            <field>DeveloperName</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Water_Only_Account</stringValue>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>RecordType</object>
        <outputReference>varRTWater</outputReference>
        <queriedFields>Id</queriedFields>
    </recordLookups>
    <recordLookups>
        <name>Get_Company_For_Review</name>
        <label>Get Company Account For Review</label>
        <locationX>50</locationX>
        <locationY>650</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Screen_Stage1_Placeholder</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Id</field>
            <operator>EqualTo</operator>
            <value>
                <elementReference>varCompanyAccountId</elementReference>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account</object>
        <outputReference>varCompanyRecord</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Name</queriedFields>
    </recordLookups>

    <!-- ===================== Decisions ===================== -->
    <decisions>
        <name>Decision_Company_Source</name>
        <label>New or Existing Company?</label>
        <locationX>50</locationX>
        <locationY>450</locationY>
        <defaultConnector>
            <targetReference>Assign_Existing_Company_Id</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Existing Company</defaultConnectorLabel>
        <rules>
            <name>New_Company_Outcome</name>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>varCompanyChoice</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue>
                    <stringValue>New</stringValue>
                </rightValue>
            </conditions>
            <connector>
                <targetReference>Create_Company_Account</targetReference>
            </connector>
            <label>New Company</label>
        </rules>
    </decisions>

    <!-- ===================== Assignments ===================== -->
    <assignments>
        <name>Assign_Existing_Company_Id</name>
        <label>Set Company Id From Existing Selection</label>
        <locationX>150</locationX>
        <locationY>550</locationY>
        <assignmentItems>
            <assignToReference>varCompanyAccountId</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Existing_Company_Field</elementReference>
            </value>
        </assignmentItems>
        <connector>
            <targetReference>Get_Company_For_Review</targetReference>
        </connector>
    </assignments>

    <!-- ===================== Record Creates ===================== -->
    <recordCreates>
        <name>Create_Company_Account</name>
        <label>Create Company Account</label>
        <locationX>-50</locationX>
        <locationY>550</locationY>
        <assignRecordIdToReference>varCompanyAccountId</assignRecordIdToReference>
        <connector>
            <targetReference>Get_Company_For_Review</targetReference>
        </connector>
        <faultConnector>
            <targetReference>Screen_Company_Create_Error</targetReference>
        </faultConnector>
        <inputAssignments>
            <field>Name</field>
            <value>
                <elementReference>Company_Name_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>ABN__c</field>
            <value>
                <elementReference>Company_ABN_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>ACN__c</field>
            <value>
                <elementReference>Company_ACN_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>Phone</field>
            <value>
                <elementReference>Company_Phone_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>RecordTypeId</field>
            <value>
                <elementReference>varRTCompany.Id</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>Status__c</field>
            <value>
                <stringValue>Active</stringValue>
            </value>
        </inputAssignments>
        <object>Account</object>
    </recordCreates>

    <!-- ===================== Screens ===================== -->
    <screens>
        <name>Screen_Company_Account</name>
        <label>Company Account</label>
        <locationX>50</locationX>
        <locationY>550</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Decision_Company_Source</targetReference>
        </connector>
        <fields>
            <name>Company_Choice_Field</name>
            <choiceReferences>Choice_New_Company</choiceReferences>
            <choiceReferences>Choice_Existing_Company</choiceReferences>
            <dataType>String</dataType>
            <defaultValue>
                <stringValue>New</stringValue>
            </defaultValue>
            <fieldText>Is this a new or existing company?</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>Company_Name_Field</name>
            <dataType>String</dataType>
            <fieldText>Company Name</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Company_ABN_Field</name>
            <dataType>String</dataType>
            <fieldText>ABN</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Company_ACN_Field</name>
            <dataType>String</dataType>
            <fieldText>ACN</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Company_Phone_Field</name>
            <dataType>String</dataType>
            <fieldText>Phone</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Existing_Company_Field</name>
            <choiceReferences>Choice_Existing_Company_Records</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Select Existing Company</fieldText>
            <fieldType>DropdownBox</fieldType>
            <isRequired>true</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Existing</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
    </screens>
    <screens>
        <name>Screen_Company_Create_Error</name>
        <label>Company Account Error</label>
        <locationX>-50</locationX>
        <locationY>650</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Screen_Company_Account</targetReference>
        </connector>
        <fields>
            <name>Company_Create_Error_Display</name>
            <fieldText>&lt;p&gt;Unable to create the Company Account: {!$Flow.FaultMessage}&lt;/p&gt;&lt;p&gt;Please check the details and try again.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
    <screens>
        <name>Screen_Stage1_Placeholder</name>
        <label>Stage 1 Complete (temporary)</label>
        <locationX>50</locationX>
        <locationY>750</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>Stage1_Placeholder_Display</name>
            <fieldText>&lt;p&gt;Company Account resolved: {!varCompanyRecord.Name} ({!varCompanyRecord.Id})&lt;/p&gt;&lt;p&gt;Stage 2 (adding Water/Land accounts) is not built yet — this is a temporary end screen for Task 1 verification.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
</Flow>
```

- [ ] **Step 2: Deploy to MiL-Dev**

Run: `sf project deploy start -o MiL-Dev -m "Flow:Create_Account_Flow"`
Expected: `Deployed Source` table showing the flow deployed with no errors. If there are XML schema errors, the error output names the exact element/line — fix and redeploy.

- [ ] **Step 3: Manually verify in the org (human required — Claude Code cannot drive the Salesforce Setup UI)**

Ask the user (or do this yourself in a browser) to:
1. `sf org open -o MiL-Dev -p "/lightning/setup/Flows/home"` — open Flows list
2. Open **Create Account Flow** → click **Debug** (or **Run**)
3. Run 1: choose *Create New Company*, fill in a test name (e.g. "Test Co Pty Ltd") + ABN, click Next → confirm the placeholder screen shows the new Account's Name and a valid Id
4. Query the created record: `sf data query -o MiL-Dev -q "SELECT Id, Name, RecordType.DeveloperName, Status__c, ParentId FROM Account WHERE Name = 'Test Co Pty Ltd'"` → confirm `RecordType.DeveloperName = 'Company_Account'` and `Status__c = 'Active'`
5. Run 2: choose *Use Existing Company*, pick the account created in Run 1 from the dropdown → confirm the placeholder screen shows the same Name/Id
6. Report back: did both runs behave as expected? Any schema/runtime errors?

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/flows/Create_Account_Flow.flow-meta.xml
git commit -m "feat(create-account-flow): add Stage 1 — Company Account create/select"
```

---

### Task 2: Stage 2 — Add Water/Land accounts (repeatable loop)

**Files:**
- Modify: `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml` (replace entire contents)

**Interfaces:**
- Consumes: `varCompanyAccountId` (Text), `varRTLand` / `varRTWater` (SObject RecordType, `.Id`), `Get_Company_For_Review` (from Task 1, now connects to `Screen_Add_Account` instead of the Task 1 placeholder)
- Produces: `colPendingAccounts` (SObject collection, Account — consumed by Task 3's bulk create), `varPendingSummaryText` (Text — consumed by Task 3's review/success screens)

This task removes `Screen_Stage1_Placeholder` and rewires `Get_Company_For_Review`'s connector to `Screen_Add_Account`. It ends in a new temporary placeholder (`Screen_Stage2_Placeholder`), which Task 3 removes.

- [ ] **Step 1: Replace the flow file**

Replace `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml` in full with:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>66.0</apiVersion>
    <description>Internal staff flow: create a Company Account (or select an existing one), then add any number of Water/Land accounts underneath it.</description>
    <interviewLabel>Create Account Flow {!$Flow.CurrentDateTime}</interviewLabel>
    <label>Create Account Flow</label>
    <processMetadataValues>
        <name>BuilderType</name>
        <value>
            <stringValue>LightningFlowBuilder</stringValue>
        </value>
    </processMetadataValues>
    <processType>Flow</processType>
    <start>
        <locationX>50</locationX>
        <locationY>50</locationY>
        <connector>
            <targetReference>Get_RT_Company</targetReference>
        </connector>
    </start>
    <status>Active</status>

    <!-- ===================== Choices ===================== -->
    <choices>
        <name>Choice_New_Company</name>
        <choiceText>Create New Company</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>New</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Existing_Company</name>
        <choiceText>Use Existing Company</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>Existing</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Account_Type_Water</name>
        <choiceText>Water Account</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>Water</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Account_Type_Land</name>
        <choiceText>Land Account</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>Land</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Add_Another_Yes</name>
        <choiceText>Save this account and add another</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>Yes</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Add_Another_No</name>
        <choiceText>Save this account and finish</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>No</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Exemption_None</name>
        <choiceText>None</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>None</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_WEC_A</name>
        <choiceText>A</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>A</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_WEC_B</name>
        <choiceText>B</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>B</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_WEC_C</name>
        <choiceText>C</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>C</stringValue>
        </value>
    </choices>

    <!-- ===================== Dynamic Choices ===================== -->
    <dynamicChoiceGroups>
        <name>Choice_Existing_Company_Records</name>
        <dataType>String</dataType>
        <displayField>Name</displayField>
        <filterLogic>and</filterLogic>
        <filters>
            <field>RecordTypeId</field>
            <operator>EqualTo</operator>
            <value>
                <elementReference>varRTCompany.Id</elementReference>
            </value>
        </filters>
        <limit>200</limit>
        <object>Account</object>
        <sortField>Name</sortField>
        <sortOrder>Asc</sortOrder>
        <valueField>Id</valueField>
        <type>RecordChoiceSet</type>
    </dynamicChoiceGroups>

    <!-- ===================== Formulas ===================== -->
    <formulas>
        <name>frmlRowRecordTypeId</name>
        <dataType>String</dataType>
        <expression>IF({!varAccountType} = "Water", {!varRTWater.Id}, {!varRTLand.Id})</expression>
    </formulas>
    <formulas>
        <name>frmlRowSummaryLine</name>
        <dataType>String</dataType>
        <expression>IF({!varAccountType} = "Water", "Water Account: ", "Land Account: ") &amp; {!Row_Name_Field} &amp; " (LRNO " &amp; {!Row_LRNO_Field} &amp; ")" &amp; BR()</expression>
    </formulas>

    <!-- ===================== Variables ===================== -->
    <variables>
        <name>varRTCompany</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>RecordType</objectType>
    </variables>
    <variables>
        <name>varRTLand</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>RecordType</objectType>
    </variables>
    <variables>
        <name>varRTWater</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>RecordType</objectType>
    </variables>
    <variables>
        <name>varCompanyChoice</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyName</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyABN</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyACN</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyPhone</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyAccountId</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varCompanyRecord</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account</objectType>
    </variables>
    <variables>
        <name>varAccountType</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRowName</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRowLRNO</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRowWaterEntitlements</name>
        <dataType>Number</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <scale>2</scale>
    </variables>
    <variables>
        <name>varRowGovernmentEntitlement</name>
        <dataType>Boolean</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRowSnowyAdvance</name>
        <dataType>Number</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <scale>2</scale>
    </variables>
    <variables>
        <name>varRowWaterEntitlementClass</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRowArea</name>
        <dataType>Number</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <scale>4</scale>
    </variables>
    <variables>
        <name>varRowDeliveryEntitlements</name>
        <dataType>Number</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <scale>2</scale>
    </variables>
    <variables>
        <name>varRowExemption</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRowLWMPCapital</name>
        <dataType>Currency</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <scale>2</scale>
    </variables>
    <variables>
        <name>varRowTFWBPerHa</name>
        <dataType>Number</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <scale>2</scale>
    </variables>
    <variables>
        <name>varAddAnotherChoice</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varLRNODuplicateError</name>
        <dataType>Boolean</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varDuplicateLRNOMatch</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account</objectType>
    </variables>
    <variables>
        <name>varTempRow</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account</objectType>
    </variables>
    <variables>
        <name>colPendingAccounts</name>
        <dataType>SObject</dataType>
        <isCollection>true</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account</objectType>
    </variables>
    <variables>
        <name>varPendingSummaryText</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>

    <!-- ===================== Record Lookups ===================== -->
    <recordLookups>
        <name>Get_RT_Company</name>
        <label>Get Company Record Type</label>
        <locationX>50</locationX>
        <locationY>150</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Get_RT_Land</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>SObjectType</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Account</stringValue>
            </value>
        </filters>
        <filters>
            <field>DeveloperName</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Company_Account</stringValue>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>RecordType</object>
        <outputReference>varRTCompany</outputReference>
        <queriedFields>Id</queriedFields>
    </recordLookups>
    <recordLookups>
        <name>Get_RT_Land</name>
        <label>Get Land Account Record Type</label>
        <locationX>50</locationX>
        <locationY>250</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Get_RT_Water</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>SObjectType</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Account</stringValue>
            </value>
        </filters>
        <filters>
            <field>DeveloperName</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Land_Account</stringValue>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>RecordType</object>
        <outputReference>varRTLand</outputReference>
        <queriedFields>Id</queriedFields>
    </recordLookups>
    <recordLookups>
        <name>Get_RT_Water</name>
        <label>Get Water Only Account Record Type</label>
        <locationX>50</locationX>
        <locationY>350</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Screen_Company_Account</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>SObjectType</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Account</stringValue>
            </value>
        </filters>
        <filters>
            <field>DeveloperName</field>
            <operator>EqualTo</operator>
            <value>
                <stringValue>Water_Only_Account</stringValue>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>RecordType</object>
        <outputReference>varRTWater</outputReference>
        <queriedFields>Id</queriedFields>
    </recordLookups>
    <recordLookups>
        <name>Get_Company_For_Review</name>
        <label>Get Company Account For Review</label>
        <locationX>50</locationX>
        <locationY>650</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Screen_Add_Account</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Id</field>
            <operator>EqualTo</operator>
            <value>
                <elementReference>varCompanyAccountId</elementReference>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account</object>
        <outputReference>varCompanyRecord</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Name</queriedFields>
    </recordLookups>
    <recordLookups>
        <name>Get_LRNO_Duplicate_Check</name>
        <label>Check for Duplicate LRNO</label>
        <locationX>50</locationX>
        <locationY>850</locationY>
        <assignNullValuesIfNoRecordsFound>true</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>Decision_LRNO_Duplicate</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>LRNO__c</field>
            <operator>EqualTo</operator>
            <value>
                <elementReference>Row_LRNO_Field</elementReference>
            </value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account</object>
        <outputReference>varDuplicateLRNOMatch</outputReference>
        <queriedFields>Id</queriedFields>
    </recordLookups>

    <!-- ===================== Decisions ===================== -->
    <decisions>
        <name>Decision_Company_Source</name>
        <label>New or Existing Company?</label>
        <locationX>50</locationX>
        <locationY>450</locationY>
        <defaultConnector>
            <targetReference>Assign_Existing_Company_Id</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Existing Company</defaultConnectorLabel>
        <rules>
            <name>New_Company_Outcome</name>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>varCompanyChoice</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue>
                    <stringValue>New</stringValue>
                </rightValue>
            </conditions>
            <connector>
                <targetReference>Create_Company_Account</targetReference>
            </connector>
            <label>New Company</label>
        </rules>
    </decisions>
    <decisions>
        <name>Decision_LRNO_Duplicate</name>
        <label>Is LRNO Already Used?</label>
        <locationX>50</locationX>
        <locationY>950</locationY>
        <defaultConnector>
            <targetReference>Assign_Append_Row</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>No Duplicate</defaultConnectorLabel>
        <rules>
            <name>Duplicate_Found</name>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>varDuplicateLRNOMatch</leftValueReference>
                <operator>IsNull</operator>
                <rightValue>
                    <booleanValue>false</booleanValue>
                </rightValue>
            </conditions>
            <connector>
                <targetReference>Assign_LRNO_Duplicate_Flag</targetReference>
            </connector>
            <label>Duplicate Found</label>
        </rules>
    </decisions>
    <decisions>
        <name>Decision_Add_Another</name>
        <label>Add Another Account?</label>
        <locationX>50</locationX>
        <locationY>1150</locationY>
        <defaultConnector>
            <targetReference>Screen_Stage2_Placeholder</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Done</defaultConnectorLabel>
        <rules>
            <name>Add_Another_Outcome</name>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>varAddAnotherChoice</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue>
                    <stringValue>Yes</stringValue>
                </rightValue>
            </conditions>
            <connector>
                <targetReference>Screen_Add_Account</targetReference>
            </connector>
            <label>Add Another</label>
        </rules>
    </decisions>

    <!-- ===================== Assignments ===================== -->
    <assignments>
        <name>Assign_Existing_Company_Id</name>
        <label>Set Company Id From Existing Selection</label>
        <locationX>150</locationX>
        <locationY>550</locationY>
        <assignmentItems>
            <assignToReference>varCompanyAccountId</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Existing_Company_Field</elementReference>
            </value>
        </assignmentItems>
        <connector>
            <targetReference>Get_Company_For_Review</targetReference>
        </connector>
    </assignments>
    <assignments>
        <name>Assign_LRNO_Duplicate_Flag</name>
        <label>Flag Duplicate LRNO</label>
        <locationX>-50</locationX>
        <locationY>1050</locationY>
        <assignmentItems>
            <assignToReference>varLRNODuplicateError</assignToReference>
            <operator>Assign</operator>
            <value>
                <booleanValue>true</booleanValue>
            </value>
        </assignmentItems>
        <connector>
            <targetReference>Screen_Add_Account</targetReference>
        </connector>
    </assignments>
    <assignments>
        <name>Assign_Append_Row</name>
        <label>Append Row to Pending Accounts</label>
        <locationX>150</locationX>
        <locationY>1050</locationY>
        <assignmentItems>
            <assignToReference>varLRNODuplicateError</assignToReference>
            <operator>Assign</operator>
            <value>
                <booleanValue>false</booleanValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Name</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Name_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.LRNO__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_LRNO_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Water_Entitlements__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Water_Entitlements_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Government_Entitlement__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Government_Entitlement_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Snowy_Advance__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Snowy_Advance_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Water_Entitlement_Class__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Water_Entitlement_Class_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Area__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Area_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Delivery_Entitlements__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Delivery_Entitlements_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Exemption__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_Exemption_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.LWMP_Capital__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_LWMP_Capital_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.TFWB_Per_Ha__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>Row_TFWB_Per_Ha_Field</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.Status__c</assignToReference>
            <operator>Assign</operator>
            <value>
                <stringValue>Active</stringValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.ParentId</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>varCompanyAccountId</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTempRow.RecordTypeId</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>frmlRowRecordTypeId</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varPendingSummaryText</assignToReference>
            <operator>Add</operator>
            <value>
                <elementReference>frmlRowSummaryLine</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>colPendingAccounts</assignToReference>
            <operator>Add</operator>
            <value>
                <elementReference>varTempRow</elementReference>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowName</assignToReference>
            <operator>Assign</operator>
            <value>
                <stringValue></stringValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowLRNO</assignToReference>
            <operator>Assign</operator>
            <value>
                <stringValue></stringValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowWaterEntitlements</assignToReference>
            <operator>Assign</operator>
            <value>
                <numberValue>0</numberValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowGovernmentEntitlement</assignToReference>
            <operator>Assign</operator>
            <value>
                <booleanValue>false</booleanValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowSnowyAdvance</assignToReference>
            <operator>Assign</operator>
            <value>
                <numberValue>0</numberValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowWaterEntitlementClass</assignToReference>
            <operator>Assign</operator>
            <value>
                <stringValue></stringValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowArea</assignToReference>
            <operator>Assign</operator>
            <value>
                <numberValue>0</numberValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowDeliveryEntitlements</assignToReference>
            <operator>Assign</operator>
            <value>
                <numberValue>0</numberValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowExemption</assignToReference>
            <operator>Assign</operator>
            <value>
                <stringValue></stringValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowLWMPCapital</assignToReference>
            <operator>Assign</operator>
            <value>
                <numberValue>0</numberValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRowTFWBPerHa</assignToReference>
            <operator>Assign</operator>
            <value>
                <numberValue>0</numberValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varAccountType</assignToReference>
            <operator>Assign</operator>
            <value>
                <stringValue>Water</stringValue>
            </value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varAddAnotherChoice</assignToReference>
            <operator>Assign</operator>
            <value>
                <stringValue>Yes</stringValue>
            </value>
        </assignmentItems>
        <connector>
            <targetReference>Decision_Add_Another</targetReference>
        </connector>
    </assignments>

    <!-- ===================== Record Creates ===================== -->
    <recordCreates>
        <name>Create_Company_Account</name>
        <label>Create Company Account</label>
        <locationX>-50</locationX>
        <locationY>550</locationY>
        <assignRecordIdToReference>varCompanyAccountId</assignRecordIdToReference>
        <connector>
            <targetReference>Get_Company_For_Review</targetReference>
        </connector>
        <faultConnector>
            <targetReference>Screen_Company_Create_Error</targetReference>
        </faultConnector>
        <inputAssignments>
            <field>Name</field>
            <value>
                <elementReference>Company_Name_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>ABN__c</field>
            <value>
                <elementReference>Company_ABN_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>ACN__c</field>
            <value>
                <elementReference>Company_ACN_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>Phone</field>
            <value>
                <elementReference>Company_Phone_Field</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>RecordTypeId</field>
            <value>
                <elementReference>varRTCompany.Id</elementReference>
            </value>
        </inputAssignments>
        <inputAssignments>
            <field>Status__c</field>
            <value>
                <stringValue>Active</stringValue>
            </value>
        </inputAssignments>
        <object>Account</object>
    </recordCreates>

    <!-- ===================== Screens ===================== -->
    <screens>
        <name>Screen_Company_Account</name>
        <label>Company Account</label>
        <locationX>50</locationX>
        <locationY>550</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Decision_Company_Source</targetReference>
        </connector>
        <fields>
            <name>Company_Choice_Field</name>
            <choiceReferences>Choice_New_Company</choiceReferences>
            <choiceReferences>Choice_Existing_Company</choiceReferences>
            <dataType>String</dataType>
            <defaultValue>
                <stringValue>New</stringValue>
            </defaultValue>
            <fieldText>Is this a new or existing company?</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>Company_Name_Field</name>
            <dataType>String</dataType>
            <fieldText>Company Name</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Company_ABN_Field</name>
            <dataType>String</dataType>
            <fieldText>ABN</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Company_ACN_Field</name>
            <dataType>String</dataType>
            <fieldText>ACN</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Company_Phone_Field</name>
            <dataType>String</dataType>
            <fieldText>Phone</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>New</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Existing_Company_Field</name>
            <choiceReferences>Choice_Existing_Company_Records</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Select Existing Company</fieldText>
            <fieldType>DropdownBox</fieldType>
            <isRequired>true</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Company_Choice_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Existing</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
    </screens>
    <screens>
        <name>Screen_Company_Create_Error</name>
        <label>Company Account Error</label>
        <locationX>-50</locationX>
        <locationY>650</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Screen_Company_Account</targetReference>
        </connector>
        <fields>
            <name>Company_Create_Error_Display</name>
            <fieldText>&lt;p&gt;Unable to create the Company Account: {!$Flow.FaultMessage}&lt;/p&gt;&lt;p&gt;Please check the details and try again.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
    <screens>
        <name>Screen_Add_Account</name>
        <label>Add Water or Land Account</label>
        <locationX>50</locationX>
        <locationY>750</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Get_LRNO_Duplicate_Check</targetReference>
        </connector>
        <fields>
            <name>Account_Type_Field</name>
            <choiceReferences>Choice_Account_Type_Water</choiceReferences>
            <choiceReferences>Choice_Account_Type_Land</choiceReferences>
            <dataType>String</dataType>
            <defaultValue>
                <stringValue>Water</stringValue>
            </defaultValue>
            <fieldText>Account Type</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>Row_Name_Field</name>
            <dataType>String</dataType>
            <fieldText>Account Name</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>Row_LRNO_Field</name>
            <dataType>String</dataType>
            <fieldText>LRNO</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
            <validationRule>
                <formulaExpression>OR(ISBLANK({!Row_LRNO_Field}), REGEX({!Row_LRNO_Field}, "^[A-Za-z0-9]{5}$"))</formulaExpression>
                <errorMessage>LRNO must be exactly 5 alphanumeric characters.</errorMessage>
            </validationRule>
        </fields>
        <fields>
            <name>LRNO_Duplicate_Error_Display</name>
            <fieldText>&lt;p style="color:#B00020"&gt;This LRNO is already used by another account. Please enter a different LRNO.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>varLRNODuplicateError</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <booleanValue>true</booleanValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Row_Water_Entitlements_Field</name>
            <dataType>Number</dataType>
            <fieldText>Water Entitlements (ML)</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <scale>2</scale>
        </fields>
        <fields>
            <name>Row_Government_Entitlement_Field</name>
            <dataType>Boolean</dataType>
            <fieldText>Government Entitlement</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
        </fields>
        <fields>
            <name>Row_Snowy_Advance_Field</name>
            <dataType>Number</dataType>
            <fieldText>Snowy Advance</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <scale>2</scale>
        </fields>
        <fields>
            <name>Row_Water_Entitlement_Class_Field</name>
            <choiceReferences>Choice_WEC_A</choiceReferences>
            <choiceReferences>Choice_WEC_B</choiceReferences>
            <choiceReferences>Choice_WEC_C</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Water Entitlement Class</fieldText>
            <fieldType>DropdownBox</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Account_Type_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Water</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Row_Area_Field</name>
            <dataType>Number</dataType>
            <fieldText>Area (Ha)</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <scale>4</scale>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Account_Type_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Land</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Row_Delivery_Entitlements_Field</name>
            <dataType>Number</dataType>
            <fieldText>Delivery Entitlements</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <scale>2</scale>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Account_Type_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Land</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Row_Exemption_Field</name>
            <choiceReferences>Choice_Exemption_None</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Exemption Type</fieldText>
            <fieldType>DropdownBox</fieldType>
            <isRequired>false</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Account_Type_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Land</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Row_LWMP_Capital_Field</name>
            <dataType>Currency</dataType>
            <fieldText>LWMP Capital</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <scale>2</scale>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Account_Type_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Land</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Row_TFWB_Per_Ha_Field</name>
            <dataType>Number</dataType>
            <fieldText>TFWB Per Ha</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
            <scale>2</scale>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Account_Type_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Land</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Add_Another_Choice_Field</name>
            <choiceReferences>Choice_Add_Another_Yes</choiceReferences>
            <choiceReferences>Choice_Add_Another_No</choiceReferences>
            <dataType>String</dataType>
            <defaultValue>
                <stringValue>Yes</stringValue>
            </defaultValue>
            <fieldText>What next?</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>Pending_Summary_Display</name>
            <fieldText>&lt;p&gt;&lt;strong&gt;Accounts added so far:&lt;/strong&gt;&lt;/p&gt;&lt;p&gt;{!varPendingSummaryText}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
    <screens>
        <name>Screen_Stage2_Placeholder</name>
        <label>Stage 2 Complete (temporary)</label>
        <locationX>50</locationX>
        <locationY>1250</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>Stage2_Placeholder_Display</name>
            <fieldText>&lt;p&gt;Pending accounts for {!varCompanyRecord.Name}:&lt;/p&gt;&lt;p&gt;{!varPendingSummaryText}&lt;/p&gt;&lt;p&gt;Stage 3 (review and bulk create) is not built yet — this is a temporary end screen for Task 2 verification.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
</Flow>
```

- [ ] **Step 2: Deploy to MiL-Dev**

Run: `sf project deploy start -o MiL-Dev -m "Flow:Create_Account_Flow"`
Expected: `Deployed Source` table showing the flow deployed with no errors.

- [ ] **Step 3: Manually verify in the org (human required)**

Ask the user (or do this yourself in a browser) to run the flow's Debug/Run mode and:
1. Create or select a Company Account (as in Task 1)
2. On the Add Account screen: choose *Water Account*, fill in Name + a 5-character LRNO (e.g. "AB123") + Water Entitlements, choose *Save this account and add another*, click Next → confirm the same screen reappears with the running summary showing 1 line
3. Choose *Land Account*, fill in Name + a **different** LRNO + Area, choose *Save this account and finish*, click Next → confirm the placeholder screen shows both lines in the summary
4. Try entering an LRNO shorter than 5 characters → confirm the inline validation error blocks Next
5. Try re-entering the exact same LRNO used in step 2 on a new row → confirm the "already used by another account" message appears and blocks progress until changed
6. Report back: did all five scenarios behave as expected?

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/flows/Create_Account_Flow.flow-meta.xml
git commit -m "feat(create-account-flow): add Stage 2 — repeatable Water/Land account loop with LRNO validation"
```

---

### Task 3: Stage 3 — Review, bulk create, success/error screens

**Files:**
- Modify: `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml` (replace entire contents)

**Interfaces:**
- Consumes: `colPendingAccounts` (SObject collection, Account, fully populated with `ParentId`/`RecordTypeId` — from Task 2), `varCompanyRecord`, `varPendingSummaryText`

This task removes `Screen_Stage2_Placeholder`; `Decision_Add_Another`'s default connector now targets `Screen_Review`.

- [ ] **Step 1: Replace the flow file**

Take the Task 2 file and apply these changes:

1. Remove the entire `Screen_Stage2_Placeholder` screen block.
2. In `Decision_Add_Another`, change the `<defaultConnector>` target from `Screen_Stage2_Placeholder` to `Screen_Review`.
3. Add these three new `<screens>` blocks and one new `<recordCreates>` block anywhere among the other screens/recordCreates:

```xml
    <screens>
        <name>Screen_Review</name>
        <label>Review and Confirm</label>
        <locationX>50</locationX>
        <locationY>1250</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Create_Pending_Accounts</targetReference>
        </connector>
        <fields>
            <name>Review_Company_Display</name>
            <fieldText>&lt;p&gt;&lt;strong&gt;Company Account:&lt;/strong&gt; {!varCompanyRecord.Name}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>Review_Pending_Display</name>
            <fieldText>&lt;p&gt;&lt;strong&gt;Water/Land Accounts to be created:&lt;/strong&gt;&lt;/p&gt;&lt;p&gt;{!varPendingSummaryText}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
    <screens>
        <name>Screen_Create_Error</name>
        <label>Account Creation Error</label>
        <locationX>150</locationX>
        <locationY>1450</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>Create_Error_Display</name>
            <fieldText>&lt;p&gt;The Company Account "{!varCompanyRecord.Name}" was created/found successfully, but creating the Water/Land accounts failed:&lt;/p&gt;&lt;p&gt;{!$Flow.FaultMessage}&lt;/p&gt;&lt;p&gt;Please re-run this flow, choose "Use Existing Company", select "{!varCompanyRecord.Name}", and try adding the accounts again.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
    <screens>
        <name>Screen_Success</name>
        <label>Success</label>
        <locationX>50</locationX>
        <locationY>1450</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>Success_Display</name>
            <fieldText>&lt;p&gt;Success! "{!varCompanyRecord.Name}" is set up with the following accounts:&lt;/p&gt;&lt;p&gt;{!varPendingSummaryText}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
    </screens>
```

```xml
    <recordCreates>
        <name>Create_Pending_Accounts</name>
        <label>Create Water/Land Accounts</label>
        <locationX>50</locationX>
        <locationY>1350</locationY>
        <connector>
            <targetReference>Screen_Success</targetReference>
        </connector>
        <faultConnector>
            <targetReference>Screen_Create_Error</targetReference>
        </faultConnector>
        <inputReference>colPendingAccounts</inputReference>
    </recordCreates>
```

The full resulting file (for reference, so there is no ambiguity about the end state) is the Task 2 file with the `Screen_Stage2_Placeholder` block deleted, the `Decision_Add_Another` default connector updated, and the four blocks above added.

- [ ] **Step 2: Deploy to MiL-Dev**

Run: `sf project deploy start -o MiL-Dev -m "Flow:Create_Account_Flow"`
Expected: `Deployed Source` table showing the flow deployed with no errors.

- [ ] **Step 3: Manually verify in the org (human required)**

Ask the user (or do this yourself in a browser) to run the flow's Debug/Run mode end-to-end and:
1. Create a new Company Account, add one Water Account and one Land Account (different LRNOs), finish the loop → confirm the Review screen shows the Company name and both pending rows
2. Click **Confirm & Create Accounts** (Next) → confirm the Success screen appears
3. Query the results: `sf data query -o MiL-Dev -q "SELECT Id, Name, RecordType.DeveloperName, ParentId, LRNO__c, Status__c FROM Account WHERE ParentId != null ORDER BY CreatedDate DESC LIMIT 5"` → confirm both new accounts have the correct `ParentId` (the Company Account's Id), correct `RecordType.DeveloperName` (`Water_Only_Account` / `Land_Account`), and `Status__c = 'Active'`
4. Run the flow again choosing *Use Existing Company* and add zero Water/Land accounts (go straight to "finish") → confirm Review shows "No accounts added" (or an empty list) and Confirm still succeeds with no accounts created
5. Report back: did both runs behave as expected? Any issues with the review summary text or record field values?

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/flows/Create_Account_Flow.flow-meta.xml
git commit -m "feat(create-account-flow): add Stage 3 — review screen, bulk create, success/error paths"
```

---

### Task 4: Full end-to-end verification

**Files:** none (verification only)

- [ ] **Step 1: Run the full scenario matrix (human required — Claude Code cannot drive the Salesforce Setup UI)**

Ask the user to open the flow (`sf org open -o MiL-Dev -p "/lightning/setup/Flows/home"` → Create Account Flow → Debug) and run each scenario, reporting pass/fail for each:

| # | Scenario | Expected result |
|---|---|---|
| 1 | New Company + 1 Water Account | Company + Water Account created, `ParentId` set correctly |
| 2 | New Company + 1 Land Account | Company + Land Account created, `ParentId` set correctly |
| 3 | New Company + 1 Water + 1 Land | All three created, both children `ParentId` = the new Company |
| 4 | Existing Company (pick one from Task 3's test data) + 1 more Water Account | New Water Account's `ParentId` = the existing Company, no duplicate Company created |
| 5 | New Company + 0 accounts | Only the Company Account is created, flow finishes cleanly |
| 6 | Duplicate LRNO across two rows in the same run | Second row blocked with the inline error until LRNO is changed |
| 7 | Invalid LRNO (4 characters, or containing a symbol) | Blocked by the format validation error |

- [ ] **Step 2: Fix any issues found**

If any scenario fails, identify which element in the flow is responsible (the deploy/debug trace in Flow Builder's Debug panel shows the exact element and variable values at each step), fix the XML, redeploy, and re-run only the failed scenario(s).

- [ ] **Step 3: Final commit**

```bash
git add force-app/main/default/flows/Create_Account_Flow.flow-meta.xml
git commit -m "fix(create-account-flow): address issues found in end-to-end verification"
```

(Skip this commit if Task 4 found no issues — nothing to commit.)

---

## Deferred (per design spec — not part of this plan)

- Launch point (Quick Action, App Page, tab, or utility item) for staff to reach this flow without going through Setup
- Opening Shares for a new Land Account via `Share_Transaction__c`
- Row edit/remove within Stage 2 before final confirm
