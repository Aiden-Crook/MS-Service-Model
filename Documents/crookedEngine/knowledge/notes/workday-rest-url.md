# Workday REST API URL Shape

Correct pattern:
```
{host}/ccx/api/{apiName}/v{majorVersion}/{tenant}/{resource}
```

**NOT** `{host}/ccx/api/v1/{tenant}/{apiName}/...` — returns
`{"error": "not found: {apiName}", "code": "S21"}`.

OAuth token endpoint (separate shape):
```
{host}/ccx/oauth2/{tenant}/token
```

## Status Code Semantics
- `403` (code S22) → URL exists, OAuth client missing scope
- `400 Invalid request` → scope present, ISU security group missing domain
- `404` (code S21) → module/resource not enabled on tenant
- `404 Not found` (no S21) → module enabled, sub-resource not exposed

## Known apiNames
`common`, `staffing`, `customerAccounts`, `supplierAccounts`, `generalLedger`,
`financialAccounting`, `cashManagement`, `expenses`, `budgets`, `projectBilling`,
`revenue`, `taxes`, `benefits`, `compensation`, `payroll`, `recruiting`, `learning`,
`timeTracking`, `absenceManagement`, `talent`, `performanceEnablement`,
`reporting`, `settings`, `privacy`, `integration`
