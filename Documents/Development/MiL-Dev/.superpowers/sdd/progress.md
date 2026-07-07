# Service Request Start Picker — SDD Progress

Plan: docs/superpowers/plans/2026-07-07-ac-service-request-start.md
Branch start: ed00b423086a6c603b5277657ab48888dd0c52f2
Target org: MiL-Dev (explicit user override of CLAUDE.md's "never deploy to MiL-Dev" rule, for this build only)

## Tasks
- [x] Task 1: Service_Request_Form__mdt custom metadata type (commits ed00b423..ccb5fe53, review clean)
- [x] Task 2: Seed 8 custom metadata records (commits ccb5fe53..cdef32d2, review clean)
- [x] Task 3: ACServiceRequestFormController Apex + test (commits cdef32d2..d8699c58, review clean — implementer added Active__c to SELECT, a necessary fix since the brief's test asserted the field)
- [x] Task 4: acServiceRequestStartlwc LWC (commits d8699c58..c5060386, review clean — 4 minors: search input lacks accessible name/label, redundant @track on primitives, ambiguous empty-state copy (zero-forms vs no-search-match), unvalidated navigation target if Url__c ever held an absolute/external URL)
- [x] Task 5: /create-service-request portal route (commit e796639c, review clean — minor: hand-crafted sequential UUIDs vs. random-style siblings, no live collision)
- [ ] Task 6: Stub routes for /form-29 and /form-9
- [ ] Task 7: Create Service Request button on My Service Requests
- [ ] Task 8: End-to-end verification (manual QA — no subagent, requires portal login)

## Ad-hoc fixes (outside plan tasks)
- User feedback: remove icon badges from card/row UI (commit 13c216c2). Icon_Name__c field/data left intact for possible future use. Small view-toggle icons (utility:tile_card_list/richtextbulletedlist) were left as-is — only the per-form icon badges were removed.

## Notes
- Prior ledger content (Portal Profile Page, fully complete) superseded — see git log for that history.
- Portal1 DXP bundle has ~100 paths of pre-existing uncommitted local state (unrelated in-progress work). User confirmed (2026-07-07) it's fine for Tasks 5-6's full-bundle deploy to carry that along to MiL-Dev.
- Tasks 6-8 still pending — not superseded by the section below, just a separate concurrent plan.

---

# Create Account Flow — SDD Progress

Plan: docs/superpowers/plans/2026-07-07-create-account-flow.md
Spec: docs/superpowers/specs/2026-07-07-create-account-flow-design.md
Branch start: c11dc8103 (commit adding the plan doc)
Target org: MiL-Dev (explicit user override of CLAUDE.md's "never deploy to MiL-Dev" rule, for this build only)
Worktree: skipped by user consent (2026-07-07) — repo root is $HOME with many unrelated sibling projects; working in place on feat/auto-mapping-payload-ui.

## Tasks
- [x] Task 1: Stage 1 — Company Account create/select (commits 0f436c50, 8121566c; review Approved after 1 fix round — Critical: Decision_Company_Source branched on unassigned `varCompanyChoice` instead of `Company_Choice_Field`, unreachable "New Company" path, root cause traced to the plan's own literal XML and fixed there too (commit 34ab5865) so Tasks 2/3 don't inherit it. Also: `dynamicChoiceGroups` (RecordChoiceSet) is rejected outright by this org's Flow metadata schema regardless of naming/position — substituted with native `flowruntime:lookup` + post-selection RecordType validation decision/screen. Minor open item: unverified whether Screen_Company_Account's field state persists correctly when looped back to from Screen_Wrong_Record_Type_Error — check during Task 4 human walkthrough.)
- [x] Task 2: Stage 2 — repeatable Water/Land account loop with LRNO validation (commits fecda370, bd82c70a; review Approved after 1 fix round — 3 Criticals + 1 Important, same root-cause pattern as Task 1: `varAccountType`/`varAddAnotherChoice` shadow variables never assigned from their live screen fields (`Account_Type_Field`/`Add_Another_Choice_Field`), making "finish adding accounts" unreachable and RecordTypeId always wrong. Also fixed: zero-accounts was unreachable (added Screen_Add_Account_Prompt yes/no gate) and LRNO dup check didn't cover in-session pending rows (added Loop_Check_Pending_LRNO). Standing Important item carried through, NOT blocking (reviewer approved anyway): Row_Government_Entitlement_Field.isRequired=true, deviates from spec's "optional" — implementer cites a real deploy-time platform error ("isRequired can't be false for Boolean screen fields") but reviewer couldn't independently confirm the constraint either direction. Verify in Task 4. Minor: screen field values (Name/LRNO/etc.) likely don't reset between loop iterations — accepted Flow platform limitation, watch for in Task 4.)
- [x] Task 3: Stage 3 — review screen, bulk create, success/error paths (commit 19cc05ba, review Approved first pass, no fix round needed — brief followed exactly. Coordinator resolved the reviewer's one ⚠️ item (full whole-flow connectivity) via a script-based trace of the actual deployed file: all 25 elements reachable from start, zero dangling references of any kind, confirmed complete path start→...→Screen_Success.)
- [ ] Task 4: Full end-to-end verification (manual QA — no subagent, requires Setup UI click-through)

## Notes
- Verification of interactive flow behavior (Debug/Run mode) requires the human at the keyboard — no browser/UI automation tool available in this session. Handed off full Task 4 checklist to the user; awaiting results.
- ~~`dynamicChoiceGroups`/RecordChoiceSet is unusable in this org~~ — **CORRECTED, see below**: this was a wrong tag name, not an unsupported feature. Correct tag is `dynamicChoiceSets`, no `<type>` element needed. Worth a crookedEngine cross-project decision note on the CORRECTED finding (deferred per project isolation rules — flag to user).
- Flow-type QuickActions cannot be added to a Layout's `quickActionList` (legacy Chatter mechanism) — confirmed via deploy error when adding the global action below. Only `platformActionList` accepts them.
- This branch has concurrent unrelated activity landing from another session throughout the whole build (water-orders, my-accounts, service-request-start commits, and now an unstaged CLAUDE.md policy update covering WEX-Build retirement + a new mandatory `WEXAccountAccessUtil` Apex pattern for portal controllers — none of it touched by this work) — review packages must be path-scoped to the flow file, not raw BASE..HEAD, or they pick up unrelated commits.

## Post-build addition: New Customer Setup global action
- [x] Added Global Quick Action (`New_Customer_Setup`, type Flow → Create_Account_Flow) to the org's "+" global actions menu, per user's follow-up request after confirming deployment (commit 53926b55). Retrieved the existing `Global-Global Layout` from the org first to avoid wiping its 9 existing default actions on deploy (a Layout deploy is a full replacement, not additive).

## Bug found during Task 4 human verification (fixed, 2 rounds)
- [x] "Existing Company" lookup search returned zero results for any search term (commits dd5d158d, then 6510cd8d for the real fix). Round 1 fix (`fieldApiName` Name→ParentId) did NOT resolve it — user re-tested with "James Smith" (a Person Account) and confirmed nothing shows for ANY term, including business accounts. Round 2: traced to the actual root cause — **`dynamicChoiceGroups` (used in Task 1) was simply the wrong tag name all along**, not an unsupported feature as the whole flowruntime:lookup pivot assumed. The correct Metadata API tag is `dynamicChoiceSets`, requiring no `<type>` discriminator element in this API version — confirmed via the official Metadata API reference doc plus an empirical throwaway-flow test (`ZZ_Test_Choice_Tag`, deployed via dry-run only, never committed). Restored the original pre-filtered Dropdown design (RecordTypeId = Company_Account, sorted by Name) in place of the broken Lookup component. Verified via full dangling-reference cross-check (79 elements, zero dangling refs) and successful dry-run + real deploy.
- **Lesson for any future Flow work in this org:** the original `dynamicChoiceGroups`/RecordChoiceSet approach was never actually broken — only its tag name was wrong. Don't re-attempt `flowruntime:lookup` as a workaround without first double-checking the exact tag/schema via the Metadata API reference or a throwaway test deploy.

## Bug found during Task 4 human verification: ABN/ACN validation rules (fixed)
- [x] "Unable to create the Company Account: FIELD_CUSTOM_VALIDATION_EXCEPTION: ABN is required..." (commit 2bf43da6). Root cause: pre-existing org validation rules `Account.ABN_Checksum` and `Account.ACN_Format` (Chuck Martin, 2026-06-03) require ABN/ACN presence + strict format on Company_Account (and Customer_Account for ABN) — never previously tracked in this repo, discovered via `sf org list metadata -m ValidationRule`. Not every company has an ABN captured yet or an ACN at all (sole traders/trusts). Per user direction, deactivated both (`active=false`) rather than deleting — org-wide change, affects all Account creation/edit paths, not just this flow. Reversible any time.

## Follow-up feature requested: search-by-user + scale (design done, now building)
- User asked, after confirming the dropdown fix: (1) what happens as the Company Account list grows past the 200-record dynamicChoiceSets limit / becomes unwieldy as a plain dropdown, and (2) wants to search for an existing company **via a person/user** and attach new Water/Land accounts to that person's company. Resolved: "user" = Contact name (confirmed via question); Contact.AccountId → Company Account confirmed to exist as a plain standard relationship in this org's data (queried directly). Spec: `docs/superpowers/specs/2026-07-07-existing-company-search-design.md`. Plan: `docs/superpowers/plans/2026-07-07-existing-company-search.md`.

---

# Existing Company Search — SDD Progress

Plan: docs/superpowers/plans/2026-07-07-existing-company-search.md
Spec: docs/superpowers/specs/2026-07-07-existing-company-search-design.md
Branch start: d5197cc5 (commit adding this plan doc)
Target org: MiL-Dev (same standing exception)

## Tasks
- [x] Task 1: Search-first existing-company resolution (commit 92348ace; review Approved first pass, no fix round needed — clean deploy first attempt, dangling-reference check clean, brief followed exactly including a deliberate constraint-driven deviation from the spec's suggested filter field (RecordTypeId via elementReference instead of RecordType.DeveloperName string, to satisfy the no-hardcoded-RT-reference rule). Only Minor finding: cosmetic canvas coordinate overlap in Flow Builder, no runtime effect.)
- [ ] Task 2 (human, no subagent): manual verification of both search modes + zero-match + back-navigation — see report's Step 11 checklist for hand-off
