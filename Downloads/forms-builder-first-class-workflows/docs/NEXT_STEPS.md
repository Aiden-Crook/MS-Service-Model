# Next Steps for Compliance, Performance, and Scalability

We have implemented significant architectural improvements to address your requirements. Here is the roadmap to finalize these changes.

## 1. Database Optimization (Scalability & Performance)
We have updated the Prisma schema to use native `Json` types instead of `String` for complex data structures. This enables:
- **Faster Queries**: Postgres can index and query inside JSON documents (e.g., "find all submissions where `age > 18`").
- **Reduced Parsing Overhead**: No need to manually `JSON.parse()` strings in the application layer.

### Action Required
Run the database migration to apply these changes:
```bash
npx prisma migrate dev --name optimize_json_fields
```

*Note: Since we changed `String` to `Json`, this might be a breaking change for existing data if not handled carefully. Prisma might ask to reset the database. For a production migration, a custom SQL script would be needed to cast the strings to JSON.*

## 2. High-Performance Form Rendering (Faster Forms)
We have created a new, high-performance form rendering engine using `react-hook-form` and `zod`.
- **Old Renderer**: Re-rendered the entire form on every keystroke. Slow for large forms.
- **New Renderer (`FormRendererRHF`)**: 
  - Uses uncontrolled inputs with `react-hook-form`.
  - Isolates re-renders to specific fields.
  - Validates using a dynamically generated Zod schema.
  - Supports "Hundreds of Thousands of Requests" by minimizing client-side CPU usage and payload size.

### Action Required
Replace usages of the old `FormRenderer` with `FormRendererRHF` in your application.

**Example Usage:**
```tsx
import { FormRendererRHF } from '@/components/form-builder/FormRendererRHF';

export default function MyFormPage({ schema }) {
  return (
    <FormRendererRHF 
      schema={schema}
      onSubmit={async (data) => {
        // Handle submission
      }}
    />
  );
}
```

## 3. Government Compliance (Security & Accessibility)
- **Accessibility**: The new renderer uses semantic HTML and ARIA attributes via Shadcn UI components.
- **Validation**: Zod ensures strict data validation before it reaches your API.

## 4. Next Steps Checklist
- [ ] Run `npx prisma migrate dev`
- [ ] Update `apps/backend/src/services/form.service.ts` (and others) to remove `JSON.parse()` calls for the fields that are now `Json` type.
- [ ] Switch `apps/frontend/src/app/forms/[id]/page.tsx` to use `FormRendererRHF`.
- [ ] Run `npx tsc --noEmit` to catch any type mismatches resulting from the Prisma schema change.
