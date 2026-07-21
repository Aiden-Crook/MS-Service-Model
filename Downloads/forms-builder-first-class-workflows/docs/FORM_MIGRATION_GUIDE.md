# Form Migration Guide

## Issues Fixed

### 1. Export Error - Missing `name` Property
**Problem:** Old forms were missing the `name` property, causing `Cannot read properties of undefined (reading 'replace')` error when exporting.

**Fix Applied:** Added null check in `apps/frontend/src/app/admin/forms/builder/[id]/page.tsx`:
```typescript
const formName = state.schema.name || 'form';
const exportFileDefaultName = `${formName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_schema.json`;
```

### 2. Workflows Array Not Initialized
**Problem:** Forms without workflows would crash with React error #310 (useMemo error).

**Fix Applied:** Added array validation checks in multiple locations:
- `apps/frontend/src/app/forms/[id]/page.tsx` - All workflow access points
- `apps/frontend/src/utils/form-utils.ts` - groupColumnsByRow function

### 3. Missing Order Properties
**Problem:** Old forms missing `order` property on columns causing rendering issues.

**Fix Applied:** Added fallback to array index in `groupColumnsByRow` function.

### 4. Backwards Compatibility Issues
**Problem:** Old JSON schemas missing required properties like `name`, `workflows`, `settings`.

**Solution:** Created migration script.

## How to Fix Your Old Forms

### Option 1: Use the Migration Script (Recommended)

1. Run the migration script on your JSON files:
```bash
node apps/backend/scripts/migrate-old-forms.js path/to/your/form.json
```

2. The script will:
   - Create a backup (`.backup.json`)
   - Add missing required properties
   - Fix array structures
   - Ensure all fields have proper order values

### Option 2: Manual Fix

Add these properties to your JSON if missing:

```json
{
  "name": "Your Form Name",  // REQUIRED - add if missing
  "workflows": [],            // REQUIRED - must be array
  "variables": [],            // REQUIRED - must be array
  "settings": {               // REQUIRED
    "theme": "light",
    "layout": "single",
    "submitButtonText": "Submit",
    "showProgressBar": false,
    "allowSaveProgress": false,
    "style": {}
  }
}
```

### Option 3: Import and Re-save

1. Import your form JSON into the form builder
2. The system will now handle missing properties gracefully
3. Save the form - this will normalize the structure

## What Was Changed in the Codebase

### Files Modified:

1. **apps/frontend/src/app/admin/forms/builder/[id]/page.tsx**
   - Added null check for `schema.name` in export function

2. **apps/frontend/src/app/forms/[id]/page.tsx**
   - Added `Array.isArray()` checks for workflows
   - Initialize empty workflows array if missing
   - Added null checks for sections, columns, and fields

3. **apps/frontend/src/utils/form-utils.ts**
   - Added null/undefined checks in `groupColumnsByRow`
   - Added fallback for missing `order` property

### Files Created:

1. **apps/backend/scripts/migrate-old-forms.js**
   - Migration utility for old form schemas

## Testing Your Forms

After migration, test these scenarios:

1. ✓ Open form in builder
2. ✓ Click through all pages
3. ✓ Export form (should not crash)
4. ✓ Save draft (should work)
5. ✓ Preview form in test mode
6. ✓ Submit form

## Common Errors and Solutions

### Error: "Cannot read properties of undefined (reading 'replace')"
**Solution:** Form is missing `name` property. Run migration script or add manually.

### Error: React error #310 (useMemo)
**Solution:** Form has undefined workflows. Run migration script or add `"workflows": []`.

### Error: "Application error: a client-side exception has occurred"
**Solution:** Form has malformed sections/columns. Run migration script to fix structure.

### Form won't save
**Solution:** Check browser console for specific error. Likely missing required field.

## Prevention

Going forward, all new forms will have proper structure. The codebase now handles:
- Missing `name` gracefully (defaults to 'Untitled Form')
- Missing `workflows` (initializes as empty array)
- Missing `order` properties (uses array index)
- Undefined sections/columns/fields (skips rendering)

## Need Help?

If you encounter issues:
1. Check browser console for specific error
2. Run the migration script on your JSON
3. Try importing the form and re-saving it
4. Check that all required properties exist in your JSON
