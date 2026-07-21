
import React from 'react';
import { Layout, Type, Database, GitBranch, Settings, Play, Save, MousePointer, Plus, Palette, FileText, Globe, Code, Zap } from 'lucide-react';

export interface HelpTopic {
  id: string;
  title: string;
  category: 'general' | 'components' | 'workflow' | 'settings' | 'advanced';
  description: string;
  content: React.ReactNode;
  relatedTopics?: string[];
  icon?: React.ElementType;
}

export const helpTopics: Record<string, HelpTopic> = {
  'introduction': {
    id: 'introduction',
    title: 'Getting Started',
    category: 'general',
    description: 'Learn the basics of the Form Builder',
    icon: Play,
    content: (
      <div className="space-y-4">
        <p>Welcome to the Form Builder! This tool allows you to create complex forms with ease.</p>
        <h3 className="font-semibold">Key Concepts:</h3>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Pages:</strong> Forms can have multiple pages. Use the "+" button in the hierarchy to add more.</li>
          <li><strong>Sections:</strong> Pages contain sections. Sections group related fields together.</li>
          <li><strong>Columns:</strong> Sections can be divided into columns for layout control.</li>
          <li><strong>Fields:</strong> The actual input elements (Text, Select, Date, etc.).</li>
        </ul>
        <p>Use the <strong>Hierarchy Panel</strong> on the left to navigate your form structure.</p>
      </div>
    )
  },
  'layout-grid': {
    id: 'layout-grid',
    title: 'Understanding Layouts',
    category: 'general',
    description: 'How to structure your form using sections and columns',
    icon: Layout,
    content: (
      <div className="space-y-4">
        <p>Layouts are controlled by Sections and Columns.</p>
        <h3 className="font-semibold">Column Options:</h3>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Single Column:</strong> Fields stack vertically.</li>
          <li><strong>Two Columns:</strong> 50/50 split. Good for side-by-side inputs (e.g., First Name / Last Name).</li>
          <li><strong>Three Columns:</strong> 33/33/33 split. Good for compact data entry.</li>
        </ul>
        <p>You can drag and drop fields between columns.</p>
      </div>
    )
  },
  'field-text': {
    id: 'field-text',
    title: 'Text Fields',
    category: 'components',
    description: 'Single line text input',
    icon: Type,
    content: (
      <div className="space-y-4">
        <p>The Text Field is the most basic input type.</p>
        <h3 className="font-semibold">Properties:</h3>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Label:</strong> The text shown above the input.</li>
          <li><strong>Placeholder:</strong> Text shown inside the empty input.</li>
          <li><strong>Required:</strong> Whether the user must fill this out.</li>
          <li><strong>Validation:</strong> You can add regex patterns for email, phone, etc.</li>
        </ul>
      </div>
    )
  },
  'workflows': {
    id: 'workflows',
    title: 'Workflows',
    category: 'workflow',
    description: 'Automate actions when forms are submitted',
    icon: GitBranch,
    content: (
      <div className="space-y-4">
        <p>Workflows allow you to define what happens after a form is submitted or when a field changes.</p>
        <h3 className="font-semibold">Common Actions:</h3>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Send Email:</strong> Notify someone about the submission.</li>
          <li><strong>Generate PDF:</strong> Create a document from the form data.</li>
          <li><strong>Approval:</strong> Send a request for approval.</li>
        </ul>
        <p>Switch to the <strong>Workflow View</strong> to manage these.</p>
      </div>
    )
  },
  'variables': {
    id: 'variables',
    title: 'Variables & Logic',
    category: 'settings',
    description: 'Using dynamic data in your forms',
    icon: Database,
    content: (
      <div className="space-y-4">
        <p>You can use variables to make your forms dynamic.</p>
        <h3 className="font-semibold">Syntax:</h3>
        <p>Use <code>{'{{variableName}}'}</code> to insert a value.</p>
        <h3 className="font-semibold">Example:</h3>
        <p>If you have a field named <code>firstName</code>, you can use <code>{'Hello, {{firstName}}'}</code> in a label or email subject.</p>
      </div>
    )
  },
  'conditional-logic': {
    id: 'conditional-logic',
    title: 'Conditional Logic',
    category: 'settings',
    description: 'Show or hide fields based on user input',
    icon: GitBranch,
    content: (
      <div className="space-y-4">
        <p>Control the visibility of fields and sections dynamically.</p>
        <h3 className="font-semibold">How to setup:</h3>
        <ol className="list-decimal pl-5 space-y-2">
          <li>Select a field or section.</li>
          <li>Go to the <strong>Properties Panel</strong> on the right.</li>
          <li>Find the <strong>Visibility</strong> or <strong>Logic</strong> section.</li>
          <li>Add a condition (e.g., "Show if <code>role</code> equals <code>manager</code>").</li>
        </ol>
      </div>
    )
  },
  'styling': {
    id: 'styling',
    title: 'Styling & Branding',
    category: 'settings',
    description: 'Customize the look and feel of your form',
    icon: Palette,
    content: (
      <div className="space-y-4">
        <p>Make your form match your brand identity.</p>
        <h3 className="font-semibold">Style Options:</h3>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Themes:</strong> Choose from predefined color schemes.</li>
          <li><strong>Custom CSS:</strong> Advanced users can inject custom CSS.</li>
          <li><strong>Layout Density:</strong> Control the spacing between elements.</li>
        </ul>
        <p>Switch to the <strong>Style View</strong> (Palette icon) in the toolbar.</p>
      </div>
    )
  },
  'drag-drop': {
    id: 'drag-drop',
    title: 'Drag & Drop',
    category: 'general',
    description: 'Reordering fields and sections',
    icon: MousePointer,
    content: (
      <div className="space-y-4">
        <p>The Form Builder is fully drag-and-drop enabled.</p>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Canvas:</strong> Drag fields directly on the form preview.</li>
          <li><strong>Hierarchy:</strong> Drag items in the tree view for precise placement.</li>
          <li><strong>New Fields:</strong> Drag from the add menu (if available) or use the "+" buttons.</li>
        </ul>
      </div>
    )
  },
  'workflow-advanced': {
    id: 'workflow-advanced',
    title: 'Advanced Workflows',
    category: 'workflow',
    description: 'Triggers, Actions, and Conditions',
    icon: Zap,
    content: (
      <div className="space-y-4">
        <p>Create powerful automation sequences that trigger when forms are submitted.</p>
        
        <h3 className="font-semibold text-blue-600">1. Triggers</h3>
        <p>Events that start a workflow:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Form Submitted:</strong> Runs every time a user submits.</li>
          <li><strong>Status Changed:</strong> Runs when a submission status is updated (e.g., Pending → Approved).</li>
        </ul>

        <h3 className="font-semibold text-blue-600 mt-4">2. Conditions (Logic)</h3>
        <p>Add decision points to your workflow:</p>
        <div className="bg-gray-50 p-3 rounded border border-gray-200">
          <code>If {'{{totalAmount}}'} &gt; 1000 THEN Request Manager Approval</code>
        </div>

        <h3 className="font-semibold text-blue-600 mt-4">3. Actions</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Email:</strong> Send custom emails to users or admins.</li>
          <li><strong>Approval:</strong> Create an approval task for a specific user.</li>
          <li><strong>PDF:</strong> Generate a PDF document (see Document Generation).</li>
          <li><strong>Webhook:</strong> Send data to external systems (Zapier, Slack, etc.).</li>
        </ul>
      </div>
    )
  },
  'document-generation': {
    id: 'document-generation',
    title: 'Document Generation',
    category: 'advanced',
    description: 'Create PDFs from form submissions',
    icon: FileText,
    content: (
      <div className="space-y-4">
        <p>Turn form submissions into professional PDF documents automatically.</p>
        
        <h3 className="font-semibold">How it works:</h3>
        <ol className="list-decimal pl-5 space-y-2">
          <li>Upload a PDF template with form fields (AcroForm).</li>
          <li>Map your form fields to the PDF fields.</li>
          <li>Add a "Generate PDF" action to your workflow.</li>
        </ol>

        <div className="bg-blue-50 p-3 rounded border border-blue-100 mt-2">
          <p className="text-sm text-blue-800"><strong>Tip:</strong> Use clear naming for your PDF fields (e.g., <code>client_name</code>) to make mapping easier.</p>
        </div>
      </div>
    )
  },
  'integrations': {
    id: 'integrations',
    title: 'Integrations & Webhooks',
    category: 'advanced',
    description: 'Connect to third-party services',
    icon: Globe,
    content: (
      <div className="space-y-4">
        <p>Send form data to any external service using Webhooks/APIs.</p>

        <h3 className="font-semibold">Setting up a Webhook:</h3>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>URL:</strong> The endpoint to send data to.</li>
          <li><strong>Method:</strong> POST, PUT, GET.</li>
          <li><strong>Headers:</strong> Add authentication tokens (e.g., <code>Authorization: Bearer ...</code>).</li>
          <li><strong>Body:</strong> JSON payload. You can use variables here.</li>
        </ul>

        <h3 className="font-semibold mt-2">Example Payload:</h3>
        <pre className="bg-gray-800 text-white p-3 rounded text-xs overflow-x-auto">
{`{
  "customer": "{{firstName}} {{lastName}}",
  "email": "{{email}}",
  "order_date": "{{submissionDate}}"
}`}
        </pre>
      </div>
    )
  },
  'variables-advanced': {
    id: 'variables-advanced',
    title: 'Variables Masterclass',
    category: 'advanced',
    description: 'Deep dive into dynamic data',
    icon: Database,
    content: (
      <div className="space-y-4">
        <p>Variables allow you to reference data dynamically throughout your form, emails, and integrations.</p>

        <h3 className="font-semibold">System Variables:</h3>
        <ul className="list-disc pl-5 space-y-1 text-sm">
          <li><code>{'{{submission.id}}'}</code>: Unique ID of the submission.</li>
          <li><code>{'{{submission.date}}'}</code>: Date/Time of submission.</li>
          <li><code>{'{{user.email}}'}</code>: Email of the logged-in user.</li>
          <li><code>{'{{user.name}}'}</code>: Name of the logged-in user.</li>
        </ul>

        <h3 className="font-semibold mt-4">Form Variables:</h3>
        <p>Reference any field by its <strong>Field ID</strong> (found in the Properties panel).</p>
        <p>Example: <code>{'{{reason_for_leave}}'}</code></p>
      </div>
    )
  },
  'scripts': {
    id: 'scripts',
    title: 'Custom Scripts',
    category: 'advanced',
    description: 'Advanced logic with JavaScript',
    icon: Code,
    content: (
      <div className="space-y-4">
        <p>For complex logic that standard rules can't handle, use Custom Scripts.</p>

        <h3 className="font-semibold">Calculated Fields:</h3>
        <p>Return a value to populate a field automatically.</p>
        <pre className="bg-gray-800 text-white p-3 rounded text-xs overflow-x-auto">
{`// Calculate total cost
const quantity = data.quantity || 0;
const price = 19.99;
return (quantity * price).toFixed(2);`}
        </pre>

        <h3 className="font-semibold mt-4">Validation Scripts:</h3>
        <p>Return <code>true</code> if valid, or an error message string if invalid.</p>
        <pre className="bg-gray-800 text-white p-3 rounded text-xs overflow-x-auto">
{`if (data.age < 18 && data.consent !== true) {
  return "Parental consent is required for minors.";
}
return true;`}
        </pre>
      </div>
    )
  }
};

export const helpCategories = [
  { id: 'general', label: 'General', icon: Play },
  { id: 'components', label: 'Components', icon: Type },
  { id: 'workflow', label: 'Workflow', icon: GitBranch },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'advanced', label: 'Advanced', icon: Zap }
];
