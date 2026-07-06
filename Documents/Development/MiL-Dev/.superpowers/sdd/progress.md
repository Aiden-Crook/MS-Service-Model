# Portal Profile Page — SDD Progress
Branch start: af1cecb68085c41cf49e05e486036858c3268baf

## Tasks
- [x] Task 1: WEXProfileController Apex (commits af1cecb6..bc3575e7, review clean)
- [x] Task 2: milWexProfile LWC (commits bc3575e7..4981826e, review clean — 3 minors: dead CSS, clearTimeout, no client confirm-equals-new)
- [x] Task 3: Wire Profile view + header avatar link (commits 4981826e..f7c3465b, review clean)

## Final Review (a1695f80..f7c3465b)
- 0 Critical, 4 Important, 5 Minor
- Must-fix items resolved in commit 81e74487:
  - Removed dead getMyServiceRequests/getServiceRequestDetail from WEXPortalController
  - getCaseHistory now filters to customer-relevant fields (External_Status__c, Status, Subject, Description, created)
  - WEXProfileControllerTest UserRole query guarded against empty scratch orgs
- Backlog (post-merge): email conflict check on updateMyProfile, focus trap in password modal, if:true→lwc:if migration, dead CSS cleanup
- NOTE: WEX-Build scratch org expired 2026-06-13; tests unverified until new scratch org spun up
