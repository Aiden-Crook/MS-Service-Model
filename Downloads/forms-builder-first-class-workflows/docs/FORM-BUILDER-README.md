# Form Builder - Complete Drag & Drop Form Designer

A sophisticated form builder built with React, TypeScript, and Tailwind CSS, featuring a clean, modular architecture and comprehensive form design capabilities.

## 🎯 Features

### **Three-Panel Layout**
- **Left Panel**: Hierarchy tree + Actions (workflows, webhooks)
- **Middle Panel**: Visual drag-and-drop canvas
- **Right Panel**: Properties editor with conditions & validation

### **Form Elements**
- Text, Email, Number, Password, URL
- Textarea, Select, Multi-select, Radio, Checkbox
- Date, DateTime, File Upload, Image Upload
- Phone, Currency, Percentage, Switch

### **Advanced Features**
- Multi-page forms with navigation
- Conditional logic (show/hide based on field values)
- Custom validation rules & regex patterns
- Drag-and-drop field reordering
- Form variables and computed expressions
- Workflows and webhook integration
- Responsive design support

## 🚀 Quick Start

### **Installation**
```bash
cd apps/frontend
npm install
```

### **Access Form Builder**
Navigate to: `http://localhost:3000/form-builder`

### **Basic Usage**

1. **Create Structure**:
   - Click "Add Page" in hierarchy panel
   - Select page → Click "Add Section"
   - Select section → Click "Add Field"

2. **Design Form**:
   - Drag field types from palette onto sections
   - Click fields to edit properties in right panel
   - Rearrange elements by dragging in hierarchy

3. **Configure Logic**:
   - Add validation rules
   - Set up conditional display
   - Configure workflows

4. **Save & Export**:
   - Save to browser storage
   - Export as JSON schema

## 📋 Architecture

### **Core Components**

```
FormBuilderProvider
├── FormBuilderContext (global state)
├── Toolbar (save/export/preview)
├── HierarchyPanel (tree + actions)
├── CanvasPanel (drag-drop canvas)
├── PropertiesPanel (settings editor)
└── FieldPalette (draggable field types)
```

### **State Management**

**FormSchema Structure**:
```typescript
interface FormSchema {
  id: string;
  name: string;
  pages: FormPage[];
  variables: FormVariable[];
  workflows: FormWorkflow[];
  settings: FormSettings;
}
```

**State Flow**:
```
User Action → Context Dispatch → Reducer → Component Re-render
    ↓              ↓              ↓              ↓
Hierarchy    Canvas      Properties    Field Updates
```

### **Key Features**

#### **Hierarchy Panel**
- Tree view of Pages → Sections → Fields
- Drag-and-drop reordering
- Quick actions (add page/section/field)
- Workflow and webhook configuration

#### **Canvas Panel**
- Visual form designer
- Grid-based layout
- Multi-page navigation preview
- Real-time field rendering
- Drop zones for new fields

#### **Properties Panel**
- Contextual settings based on selection
- Field properties (label, validation, etc.)
- Conditional logic builder
- Advanced settings (CSS, variables)

#### **Drag & Drop System**
- DnD Kit integration
- Field palette with 16+ field types
- Hierarchical reordering
- Visual feedback and ghost outlines

## 🎨 Form Schema Format

### **Complete Example**
```json
{
  "id": "contact-form",
  "name": "Contact Form",
  "pages": [
    {
      "id": "page-1",
      "name": "Contact Info",
      "sections": [
        {
          "id": "section-1",
          "name": "Details",
          "fields": [
            {
              "id": "field-1",
              "name": "email",
              "label": "Email",
              "type": "email",
              "required": true,
              "validation": {
                "required": true,
                "customRegex": "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"
              }
            }
          ]
        }
      ]
    }
  ],
  "workflows": [
    {
      "name": "Email Notification",
      "trigger": { "type": "form_submit" },
      "actions": [
        {
          "type": "send_email",
          "config": {
            "to": "{{email}}",
            "subject": "Form submission received"
          }
        }
      ]
    }
  ]
}
```

### **Field Types**
- `text`, `email`, `number`, `password`, `url`, `phone`
- `textarea`, `select`, `multiselect`, `radio`, `checkbox`
- `switch`, `date`, `datetime`, `file`, `image`
- `currency`, `percentage`

### **Validation Options**
```typescript
interface FieldValidation {
  required?: boolean;
  customRegex?: string;
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  customMessage?: string;
  fileTypes?: string[];
  maxFileSize?: number;
}
```

### **Conditional Logic**
```typescript
interface FormCondition {
  type: 'show' | 'hide' | 'require';
  rules: [
    {
      field: 'otherField',
      operator: 'equals',
      value: 'specificValue'
    }
  ];
}
```

## 🛠️ Advanced Usage

### **Custom Field Types**
```typescript
// Add to types/form-builder.ts
export type CustomFieldType = 'rating' | 'signature' | 'address';

// Extend FieldType union
export type FieldType = BaseFieldType | CustomFieldType;
```

### **Workflow Actions**
```typescript
interface WorkflowAction {
  type: 'send_email' | 'api_call' | 'update_variable' | 'webhook';
  config: {
    // Action-specific configuration
  };
}
```

### **Form Variables**
```typescript
interface FormVariable {
  name: 'userName';
  type: 'string';
  scope: 'global' | 'page' | 'workflow';
  defaultValue?: any;
}
```

## 🔧 API Integration

### **Save Schema**
```typescript
const saveSchema = async (schema: FormSchema) => {
  const response = await fetch('/api/forms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(schema)
  });
  return response.json();
};
```

### **Load Schema**
```typescript
const loadSchema = async (formId: string): Promise<FormSchema> => {
  const response = await fetch(`/api/forms/${formId}`);
  return response.json();
};
```

### **Form Submission**
```typescript
const submitForm = async (formData: Record<string, any>) => {
  const response = await fetch('/api/forms/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formData)
  });
  return response.json();
};
```

## 🎯 Best Practices

### **Form Design**
- Use logical page/section breaks
- Group related fields together
- Provide clear labels and descriptions
- Test conditional logic thoroughly

### **Performance**
- Limit fields per section (max 10-15)
- Use pagination for long forms
- Optimize validation rules
- Implement proper error handling

### **Accessibility**
- Keyboard navigation support
- Screen reader compatibility
- High contrast mode support
- Clear error messaging

## 🚀 Deployment

### **Build Commands**
```bash
npm run build  # Production build
npm run start  # Production server
```

### **Environment Variables**
```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
FORM_BUILDER_API_KEY=your-api-key
```

## 📚 Resources

- **DnD Kit**: https://dndkit.com
- **React**: https://reactjs.org
- **TypeScript**: https://typescriptlang.org
- **Tailwind CSS**: https://tailwindcss.com

---

**Built with ❤️ using React, TypeScript, and Tailwind CSS**

Experience the power of visual form building with our comprehensive drag-and-drop interface! 🎨✨
