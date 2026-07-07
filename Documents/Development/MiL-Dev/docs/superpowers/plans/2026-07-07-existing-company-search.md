# Existing Company Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the plain, unfiltered "pick an existing company" dropdown (capped at 200, no search) with a search-first flow supporting both Company Name and Contact Name search modes, so it scales past 200 companies and lets staff find a company via a person who works there.

**Architecture:** One new screen (search term entry) inserted between the existing "New or Existing Company?" decision and the existing-company resolution step; the existing dynamic choice list gains a name filter and a sibling Contact-based choice list is added; a small formula resolves whichever of the two dropdowns was used into the single `varCompanyAccountId` the rest of the flow already consumes.

**Tech Stack:** Salesforce Flow (Screen Flow), same file as the existing build: `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml`.

## Global Constraints

- This org has `enableFlowReactiveScreens = false` — a dynamic choice list's filter cannot reference another field on the *same* screen and live-update. The search term must be entered on a screen, then the filtered dropdown appears on the *next* screen.
- No hardcoded Record Type Ids — resolve via the existing `varRTCompany` variable (already populated earlier in the flow), never a literal Id.
- Deploy/test target is MiL-Dev (standing exception already in effect for this feature).
- `dynamicChoiceSets` is the correct Metadata API tag for a Get-Records-style choice list in this org — **not** `dynamicChoiceGroups`, and it takes **no** `<type>` element. (Confirmed the hard way earlier in this project — see the SDD ledger at `.superpowers/sdd/progress.md` if you want the full story.)
- Spec: `docs/superpowers/specs/2026-07-07-existing-company-search-design.md`

---

## File Structure

One file, one task: `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml` — this is a set of interconnected changes to the existing "select an existing company" mechanism; none of the pieces below are independently useful, so they're one task.

---

### Task 1: Search-first existing-company resolution

**Files:**
- Modify: `force-app/main/default/flows/Create_Account_Flow.flow-meta.xml`

**Interfaces:**
- Consumes: `varRTCompany` (SObject RecordType, already populated by `Get_RT_Company` earlier in the flow — unchanged)
- Produces: `varCompanyAccountId` (Text) — same variable and same downstream consumer (`Get_Company_For_Review`) as before; this task only changes *how* it gets set on the Existing-company path

This task modifies the current live file. Apply these changes in order:

- [ ] **Step 1: Rewire `Decision_Company_Source`'s default connector**

Find this block (currently the `defaultConnector` points straight at `Assign_Existing_Company_Id`):

```xml
    <decisions>
        <name>Decision_Company_Source</name>
        <label>New or Existing Company?</label>
        <locationX>50</locationX>
        <locationY>450</locationY>
        <defaultConnector>
            <targetReference>Assign_Existing_Company_Id</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Existing Company</defaultConnectorLabel>
```

Change the `defaultConnector`'s target to the new search screen:

```xml
    <decisions>
        <name>Decision_Company_Source</name>
        <label>New or Existing Company?</label>
        <locationX>50</locationX>
        <locationY>450</locationY>
        <defaultConnector>
            <targetReference>Screen_Existing_Company_Search</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Existing Company</defaultConnectorLabel>
```

(Leave the `rules` block under this decision — the New Company outcome — completely unchanged.)

- [ ] **Step 2: Remove `Existing_Company_Field` from `Screen_Company_Account`**

Find and delete this entire `<fields>` block (it currently sits right after `Company_Phone_Field` and right before the closing `</screens>` tag of `Screen_Company_Account`):

```xml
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
```

After deletion, `Screen_Company_Account` should end with `Company_Phone_Field`'s `</fields>` immediately followed by `</screens>`.

- [ ] **Step 3: Rename and refilter the existing dynamic choice list**

Find:

```xml
    <dynamicChoiceSets>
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
    </dynamicChoiceSets>
```

Replace it with (renamed, name-filtered, lower limit):

```xml
    <dynamicChoiceSets>
        <name>Choice_Existing_Company_By_Name</name>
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
        <filters>
            <field>Name</field>
            <operator>Contains</operator>
            <value>
                <elementReference>Search_Term_Field</elementReference>
            </value>
        </filters>
        <limit>50</limit>
        <object>Account</object>
        <sortField>Name</sortField>
        <sortOrder>Asc</sortOrder>
        <valueField>Id</valueField>
    </dynamicChoiceSets>
```

- [ ] **Step 4: Add the new Contact-based dynamic choice list**

Add this new `<dynamicChoiceSets>` block immediately after the one from Step 3 (same section):

```xml
    <dynamicChoiceSets>
        <name>Choice_Existing_Company_By_Contact</name>
        <dataType>String</dataType>
        <displayField>Name</displayField>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Account.RecordTypeId</field>
            <operator>EqualTo</operator>
            <value>
                <elementReference>varRTCompany.Id</elementReference>
            </value>
        </filters>
        <filters>
            <field>Name</field>
            <operator>Contains</operator>
            <value>
                <elementReference>Search_Term_Field</elementReference>
            </value>
        </filters>
        <limit>50</limit>
        <object>Contact</object>
        <sortField>Name</sortField>
        <sortOrder>Asc</sortOrder>
        <valueField>AccountId</valueField>
    </dynamicChoiceSets>
```

Note two things: (1) the `valueField` is `AccountId`, not `Id` — picking a Contact resolves directly to their Company Account's Id, which is exactly the value `varCompanyAccountId` needs. (2) the filter uses `Account.RecordTypeId` (one relationship hop from Contact to Account, then a plain field) compared against the already-resolved `varRTCompany.Id` variable, rather than a two-hop `Account.RecordType.DeveloperName` traversal with a hardcoded developer-name string — both safer (fewer relationship hops for the filter engine to support) and consistent with this project's "no hardcoded Record Type references" rule.

- [ ] **Step 5: Add the resolver formula**

Add this new `<formulas>` block (create a `<!-- ===================== Formulas ===================== -->` comment section if the file doesn't already have one from an earlier build; if it does — check for an existing `<!-- ===================== Formulas ===================== -->` comment — add this alongside whatever formulas are already there):

```xml
    <formulas>
        <name>frmlResolvedCompanyId</name>
        <dataType>String</dataType>
        <expression>IF({!Search_Mode_Field} = "Company", {!Existing_Company_Field}, {!Existing_Company_By_Contact_Field})</expression>
    </formulas>
```

- [ ] **Step 6: Update `Assign_Existing_Company_Id` to use the resolver formula**

Find:

```xml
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
```

Change only the `<value>` inside the `assignmentItems`:

```xml
    <assignments>
        <name>Assign_Existing_Company_Id</name>
        <label>Set Company Id From Existing Selection</label>
        <locationX>150</locationX>
        <locationY>550</locationY>
        <assignmentItems>
            <assignToReference>varCompanyAccountId</assignToReference>
            <operator>Assign</operator>
            <value>
                <elementReference>frmlResolvedCompanyId</elementReference>
            </value>
        </assignmentItems>
        <connector>
            <targetReference>Get_Company_For_Review</targetReference>
        </connector>
    </assignments>
```

- [ ] **Step 7: Add the two new screens**

Add both of these `<screens>` blocks anywhere among the other `<screens>` elements:

```xml
    <screens>
        <name>Screen_Existing_Company_Search</name>
        <label>Search for Existing Company</label>
        <locationX>250</locationX>
        <locationY>550</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Screen_Existing_Company_Results</targetReference>
        </connector>
        <fields>
            <name>Search_Mode_Field</name>
            <choiceReferences>Choice_Search_Mode_Company</choiceReferences>
            <choiceReferences>Choice_Search_Mode_Contact</choiceReferences>
            <dataType>String</dataType>
            <defaultValue>
                <stringValue>Company</stringValue>
            </defaultValue>
            <fieldText>How would you like to search?</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>Search_Term_Field</name>
            <dataType>String</dataType>
            <fieldText>Search term</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
    </screens>
    <screens>
        <name>Screen_Existing_Company_Results</name>
        <label>Select Existing Company</label>
        <locationX>250</locationX>
        <locationY>650</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>Assign_Existing_Company_Id</targetReference>
        </connector>
        <fields>
            <name>Results_Hint_Display</name>
            <fieldText>&lt;p&gt;Showing up to 50 matches — if you don't see who you're looking for, go back and narrow your search term.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>Existing_Company_Field</name>
            <choiceReferences>Choice_Existing_Company_By_Name</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Select Existing Company</fieldText>
            <fieldType>DropdownBox</fieldType>
            <isRequired>true</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Search_Mode_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Company</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
        <fields>
            <name>Existing_Company_By_Contact_Field</name>
            <choiceReferences>Choice_Existing_Company_By_Contact</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Select Company (by Contact)</fieldText>
            <fieldType>DropdownBox</fieldType>
            <isRequired>true</isRequired>
            <visibilityRule>
                <conditionLogic>and</conditionLogic>
                <conditions>
                    <leftValueReference>Search_Mode_Field</leftValueReference>
                    <operator>EqualTo</operator>
                    <rightValue>
                        <stringValue>Contact</stringValue>
                    </rightValue>
                </conditions>
            </visibilityRule>
        </fields>
    </screens>
```

Note: only ONE of `Existing_Company_Field` / `Existing_Company_By_Contact_Field` is visible at a time (driven by `Search_Mode_Field`), and `isRequired>true<` on a hidden field does not block Next — this is the same pattern already used throughout this flow for Water vs. Land conditional fields, so it's a proven approach in this exact file.

- [ ] **Step 8: Add the two new static choices for the search-mode radio**

Add these two `<choices>` blocks anywhere among the other `<choices>` elements:

```xml
    <choices>
        <name>Choice_Search_Mode_Company</name>
        <choiceText>Company Name</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>Company</stringValue>
        </value>
    </choices>
    <choices>
        <name>Choice_Search_Mode_Contact</name>
        <choiceText>Contact Name</choiceText>
        <dataType>String</dataType>
        <value>
            <stringValue>Contact</stringValue>
        </value>
    </choices>
```

- [ ] **Step 9: Deploy to MiL-Dev**

Run: `sf project deploy start -o MiL-Dev -m "Flow:Create_Account_Flow" --ignore-conflicts`

(`--ignore-conflicts` is needed because of a known, harmless source-tracking artifact this org exhibits after every deploy of this Active flow — not a real competing edit. Fix any genuine schema errors the same way as the rest of this project: read the exact error, fix the specific element named, redeploy.)

Expected: `Deployed Source` table showing `Create_Account_Flow` as `Changed`, `Status: Succeeded`.

- [ ] **Step 10: Verify no dangling references**

Run this Python check (same script used throughout this project to catch dangling references before they reach a human tester):

```bash
cd /Users/bds-aidenc/Documents/Development/MiL-Dev && python3 << 'EOF'
import xml.etree.ElementTree as ET
tree = ET.parse('force-app/main/default/flows/Create_Account_Flow.flow-meta.xml')
ns = {'f': 'http://soap.sforce.com/2006/04/metadata'}
root = tree.getroot()

referenceable = set()
for tag in ['assignments','choices','decisions','dynamicChoiceSets','formulas','loops','recordCreates','recordLookups','screens','variables']:
    for el in root.findall(f'f:{tag}', ns):
        n = el.find('f:name', ns)
        if n is not None:
            referenceable.add(n.text)
for scr in root.findall('f:screens', ns):
    for fld in scr.findall('f:fields', ns):
        n = fld.find('f:name', ns)
        if n is not None:
            referenceable.add(n.text)

bad_refs = []
for tag_name in ['targetReference','elementReference','leftValueReference','choiceReferences','assignToReference','collectionReference','assignNextValueToReference','outputReference']:
    for el in root.iter(f'{{http://soap.sforce.com/2006/04/metadata}}{tag_name}'):
        if el.text:
            base = el.text.split('.')[0]
            if base not in referenceable:
                bad_refs.append((tag_name, el.text))
print("Dangling references:", bad_refs if bad_refs else "none")
EOF
```

Expected output: `Dangling references: none`

- [ ] **Step 11: Manually verify in the org (human required — cannot drive the Setup UI)**

Ask the user to run the flow's Debug/Run mode and:
1. Choose *Use Existing Company* → confirm the new "How would you like to search?" screen appears (not the old inline dropdown)
2. Choose *Company Name*, type a partial name of a known Company Account (e.g. "Smith") → Next → confirm the results screen shows the hint text and a dropdown filtered to matching Company Accounts only
3. Select one, proceed → confirm the flow continues exactly as before (Company name shows correctly on the temporary end/review screen)
4. Run again, choose *Use Existing Company* → *Contact Name*, type a partial name of a known Contact who belongs to a Company Account (e.g. "John Doe") → Next → confirm the results screen shows a dropdown of matching Contacts
5. Select one, proceed → confirm the flow resolves to **that Contact's Company Account** (check the company name shown matches the Contact's actual employer, not the Contact's own name)
6. Try a search term with zero matches in either mode → confirm the dropdown is empty and Next is blocked (required field, can't proceed) rather than erroring
7. Try going Back from the results screen → confirm you can return to the search screen and change your search term/mode
8. Report back: did all six scenarios behave as expected?

- [ ] **Step 12: Commit**

```bash
git add force-app/main/default/flows/Create_Account_Flow.flow-meta.xml
git commit -m "feat(create-account-flow): search-first existing-company resolution by name or contact"
```

---

## Deferred (per design spec — not part of this plan)

- An exact "N more results exist" count (using an always-visible hint instead — see spec's Simplification note)
- Searching by any field other than Name (ABN, phone, etc.)
- Portal User search (this is Contact-name search, not login/User search)
