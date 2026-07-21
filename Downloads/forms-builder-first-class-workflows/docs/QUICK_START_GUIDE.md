# Quick Start Guide - New Form Builder Features

## 🚀 Getting Started in 5 Minutes

### Option 1: Use the All-in-One Component (Easiest)

Replace your existing form builder canvas with the enhanced version:

```tsx
import { EnhancedFormBuilder } from '@/components/form-builder/EnhancedFormBuilder';
import { CanvasPanel } from '@/components/form-builder/CanvasPanel';

function MyFormBuilder() {
  return (
    <EnhancedFormBuilder
      showMinimap={true}
      showActivityFeed={true}
      enableAutoSave={true}
      enableBulkOperations={true}
    >
      <CanvasPanel />
    </EnhancedFormBuilder>
  );
}
```

**That's it!** You now have all 9 features enabled.

---

### Option 2: Add Features Individually

If you want more control, add features one at a time:

#### 1. Auto-Save (2 minutes)

```tsx
import { useAutoSave } from '@/hooks/useAutoSave';
import { AutoSaveIndicator } from '@/components/form-builder/AutoSaveIndicator';

function FormBuilder() {
  const { state, saveSchema } = useFormBuilder();
  
  const { scheduleAutoSave, status } = useAutoSave({
    onSave: async () => await saveSchema('Auto-save'),
    delay: 3000,
    enabled: state.isDirty && !!state.formId
  });

  useEffect(() => {
    if (state.isDirty) scheduleAutoSave();
  }, [state.schema]);

  return (
    <div>
      <AutoSaveIndicator {...status} />
      {/* Your form builder */}
    </div>
  );
}
```

#### 2. Canvas Minimap (30 seconds)

```tsx
import { CanvasMinimap } from '@/components/form-builder/CanvasMinimap';

// Add anywhere in your form builder
<CanvasMinimap />
```

#### 3. Responsive Preview (30 seconds)

```tsx
import { ResponsivePreview } from '@/components/form-builder/ResponsivePreview';

// Wrap your canvas
<ResponsivePreview>
  <CanvasPanel />
</ResponsivePreview>
```

#### 4. Activity Feed (30 seconds)

```tsx
import { ActivityFeed } from '@/components/form-builder/ActivityFeed';

// Add anywhere in your form builder
<ActivityFeed />
```

#### 5. Bulk Operations (1 minute)

```tsx
import { BulkOperations } from '@/components/form-builder/BulkOperations';

const [selectedFieldIds, setSelectedFieldIds] = useState<Set<string>>(new Set());

<BulkOperations 
  selectedFieldIds={selectedFieldIds}
  onClearSelection={() => setSelectedFieldIds(new Set())}
/>
```

#### 6. Quality Score (1 minute)

```tsx
import { FormQualityScore } from '@/components/form-builder/FormQualityScore';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';

<Dialog>
  <DialogTrigger>
    <Button>Quality Score</Button>
  </DialogTrigger>
  <DialogContent>
    <FormQualityScore />
  </DialogContent>
</Dialog>
```

---

## 🎯 Feature-Specific Integration

### Calculated Fields

Add to your **Properties Panel** when a field is selected:

```tsx
import { CalculatedFieldEditor } from '@/components/form-builder/CalculatedFieldEditor';

{selectedElement?.type === 'field' && (
  <CalculatedFieldEditor
    field={selectedField}
    allFields={getAllFields()}
    onUpdate={(updates) => updateField(updates)}
  />
)}
```

### Repeatable Sections

Add to your **Properties Panel** when a section is selected:

```tsx
import { RepeatableSectionConfig } from '@/components/form-builder/RepeatableSectionConfig';

{selectedElement?.type === 'section' && (
  <RepeatableSectionConfig
    section={selectedSection}
    onUpdate={(updates) => updateSection(updates)}
  />
)}
```

### Field Type Converter

Add a button in your field properties:

```tsx
import { FieldTypeConverter } from '@/components/form-builder/FieldTypeConverter';

const [showConverter, setShowConverter] = useState(false);

<Button onClick={() => setShowConverter(true)}>
  Convert Field Type
</Button>

<FieldTypeConverter
  field={field}
  pageId={pageId}
  sectionId={sectionId}
  columnId={columnId}
  isOpen={showConverter}
  onClose={() => setShowConverter(false)}
/>
```

---

## 🎨 Customization

### Auto-Save Settings

```tsx
useAutoSave({
  onSave: async () => await saveSchema(),
  delay: 5000,        // 5 seconds instead of 3
  enabled: true       // Always enabled
});
```

### Minimap Position

The minimap is fixed to `bottom-right` by default. To change:

```tsx
// In CanvasMinimap.tsx, modify the className:
className="fixed bottom-4 left-4 ..."  // Bottom-left
className="fixed top-4 right-4 ..."    // Top-right
```

### Quality Score Thresholds

Edit `FormQualityScore.tsx` to adjust scoring:

```tsx
// Line ~40: Adjust point deductions
accessibilityScore -= 10;  // Make stricter
accessibilityScore -= 2;   // Make more lenient
```

---

## 🔧 Troubleshooting

### Auto-save not working?

1. Check `state.isDirty` is true
2. Check `state.formId` exists
3. Verify `saveSchema()` function works

### Minimap not showing?

1. Ensure canvas has class `canvas-scroll-container`
2. Check z-index conflicts
3. Verify form has content

### TypeScript errors?

Run: `npx tsc --noEmit` to see specific errors

All type definitions are in `apps/frontend/src/types/form-builder.ts`

---

## 📊 Testing Checklist

- [ ] Auto-save triggers after 3 seconds of inactivity
- [ ] Auto-save indicator shows "Saving..." then "Saved X ago"
- [ ] Minimap shows all sections
- [ ] Clicking minimap scrolls canvas
- [ ] Responsive preview switches between devices
- [ ] Bulk select works with Ctrl+Click
- [ ] Bulk edit applies to all selected fields
- [ ] Field type conversion preserves properties
- [ ] Calculated fields update in real-time
- [ ] Repeatable sections can be added/removed
- [ ] Quality score shows accurate assessment
- [ ] Activity feed shows recent changes

---

## 🎓 Best Practices

1. **Enable auto-save** for all forms to prevent data loss
2. **Show quality score** before publishing forms
3. **Use bulk operations** for forms with 10+ fields
4. **Test responsive preview** for mobile-heavy audiences
5. **Add calculated fields** for dynamic pricing/totals
6. **Use repeatable sections** for variable-length data
7. **Monitor activity feed** in collaborative environments

---

## 🚨 Important Notes

- Auto-save only works when `formId` exists (saved forms)
- Activity feed currently uses mock data (implement real tracking)
- Bulk operations require field selection state management
- Quality score is calculated client-side (instant feedback)
- All features are opt-in (enable as needed)

---

## 📚 Next Steps

1. **Test each feature** in your development environment
2. **Customize styling** to match your design system
3. **Add keyboard shortcuts** for power users
4. **Implement real activity tracking** (optional)
5. **Create user documentation** for your team
6. **Monitor performance** with large forms (100+ fields)

---

## 💡 Pro Tips

- Use `Ctrl+Shift+A` to select all fields for bulk operations
- Click minimap sections to jump to them instantly
- Quality score updates in real-time as you edit
- Calculated fields support nested formulas
- Repeatable sections work great for addresses, contacts, etc.

---

## 🆘 Need Help?

Check the detailed documentation in `IMPLEMENTED_FEATURES.md` for:
- Complete API reference
- Type definitions
- Advanced usage examples
- Performance considerations
- Browser compatibility

---

**You're all set!** 🎉 Your form builder now has enterprise-grade features.
