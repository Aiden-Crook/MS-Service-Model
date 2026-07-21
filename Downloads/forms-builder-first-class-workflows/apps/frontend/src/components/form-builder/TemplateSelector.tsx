import React from 'react';
import { 
  FileText, 
  CheckSquare, 
  File, 
  ClipboardList, 
  MessageSquare,
  Briefcase,
  Calendar,
  CreditCard
} from 'lucide-react';
import { FormSchema } from '@/types/form-builder';
import { generateId } from '@/lib/utils';

export interface Template {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  category: 'general' | 'business' | 'hr' | 'it';
  createSchema: () => FormSchema;
}

export const templates: Template[] = [
  {
    id: 'blank',
    title: 'Blank Form',
    description: 'Start from scratch with an empty form',
    icon: FileText,
    category: 'general',
    createSchema: () => ({
      id: 'new-form',
      name: 'New Form',
      description: '',
      version: '1.0.0',
      pages: [
        {
          id: generateId(),
          name: 'Page 1',
          title: 'Page 1',
          order: 0,
          sections: [],
          description: ''
        }
      ],
      variables: [],
      workflows: [],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: false,
        publicAccess: true,
        submitButtonText: 'Submit',
        submitButton: {
          text: 'Submit',
          style: 'primary',
          position: 'center'
        },
        saveProgress: false,
        multiPage: false,
        showProgress: false,
        accessControl: {
          level: 'public'
        },
        versioning: {
          strictVersioning: false,
          publicVersionSelection: false
        },
        header: { enabled: false, content: '', alignment: 'center' },
        footer: { enabled: false, content: '', alignment: 'center' }
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  },
  {
    id: 'approval',
    title: 'Approval Request',
    description: 'Simple form with a manager approval workflow',
    icon: CheckSquare,
    category: 'business',
    createSchema: () => ({
      id: 'approval-form',
      name: 'Approval Request',
      description: 'Submit a request for manager approval',
      version: '1.0.0',
      pages: [
        {
          id: generateId(),
          name: 'Request Details',
          title: 'Request Details',
          description: 'Please provide details for your request',
          order: 0,
          sections: [
            {
              id: generateId(),
              name: 'Request Info',
              title: 'Request Information',
              order: 0,
              layout: { type: 'single' },
              showTitle: true,
              columns: [{
                id: generateId(),
                order: 0,
                width: '1fr',
                fields: [
                  {
                    id: generateId(),
                    name: 'requestTitle',
                    label: 'Request Title',
                    type: 'text',
                    required: true,
                    order: 0,
                    properties: {},
                    validation: {}
                  },
                  {
                    id: generateId(),
                    name: 'description',
                    label: 'Description',
                    type: 'textarea',
                    required: true,
                    order: 1,
                    textRows: 4,
                    properties: {},
                    validation: {}
                  },
                  {
                    id: generateId(),
                    name: 'department',
                    label: 'Department',
                    type: 'select',
                    required: true,
                    order: 2,
                    properties: {
                      options: [
                        { label: 'IT', value: 'it' },
                        { label: 'HR', value: 'hr' },
                        { label: 'Sales', value: 'sales' },
                        { label: 'Marketing', value: 'marketing' }
                      ]
                    },
                    validation: {}
                  }
                ]
              }]
            }
          ]
        }
      ],
      variables: [],
      workflows: [
        {
          id: generateId(),
          name: 'Manager Approval',
          enabled: true,
          trigger: {
            type: 'form_submit',
            config: {}
          },
          actions: [
            {
              id: generateId(),
              type: 'approval_request',
              config: {
                approverRole: 'manager',
                notificationSubject: 'New Request for Approval',
                notificationBody: 'A new request has been submitted and requires your approval.'
              }
            }
          ]
        }
      ],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: false,
        publicAccess: true,
        submitButtonText: 'Submit Request',
        submitButton: { text: 'Submit Request', style: 'primary', position: 'center' },
        saveProgress: true,
        multiPage: false,
        showProgress: false,
        accessControl: { level: 'members' },
        versioning: {
          strictVersioning: false,
          publicVersionSelection: false
        },
        header: { enabled: false, content: '', alignment: 'center' },
        footer: { enabled: false, content: '', alignment: 'center' }
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  },
  {
    id: 'document-gen',
    title: 'Document Generation',
    description: 'Collect data to generate a PDF document',
    icon: File,
    category: 'business',
    createSchema: () => ({
      id: 'doc-gen-form',
      name: 'Document Generator',
      description: 'Generate a document from form data',
      version: '1.0.0',
      pages: [
        {
          id: generateId(),
          name: 'Document Data',
          title: 'Document Information',
          order: 0,
          sections: [
            {
              id: generateId(),
              name: 'Recipient Info',
              title: 'Recipient Information',
              order: 0,
              layout: { type: 'columns' },
              showTitle: true,
              columns: [
                {
                  id: generateId(),
                  order: 0,
                  width: '1fr',
                  fields: [
                    {
                      id: generateId(),
                      name: 'recipientName',
                      label: 'Recipient Name',
                      type: 'text',
                      required: true,
                      order: 0,
                      properties: {},
                      validation: {}
                    }
                  ]
                },
                {
                  id: generateId(),
                  order: 1,
                  width: '1fr',
                  fields: [
                    {
                      id: generateId(),
                      name: 'recipientEmail',
                      label: 'Recipient Email',
                      type: 'email',
                      required: true,
                      order: 0,
                      properties: {},
                      validation: {}
                    }
                  ]
                }
              ]
            },
            {
              id: generateId(),
              name: 'Content',
              title: 'Document Content',
              order: 1,
              layout: { type: 'single' },
              showTitle: true,
              columns: [{
                id: generateId(),
                order: 0,
                width: '1fr',
                fields: [
                  {
                    id: generateId(),
                    name: 'subject',
                    label: 'Subject',
                    type: 'text',
                    required: true,
                    order: 0,
                    properties: {},
                    validation: {}
                  },
                  {
                    id: generateId(),
                    name: 'body',
                    label: 'Content Body',
                    type: 'rich_text',
                    required: true,
                    order: 1,
                    properties: { height: 300 },
                    validation: {}
                  }
                ]
              }]
            }
          ]
        }
      ],
      variables: [],
      workflows: [
        {
          id: generateId(),
          name: 'Generate PDF',
          enabled: true,
          trigger: {
            type: 'form_submit',
            config: {}
          },
          actions: [
            {
              id: generateId(),
              type: 'pdf_generate',
              config: {
                templateId: 'default-template',
                filename: 'generated-document.pdf',
                emailTo: '{{recipientEmail}}'
              }
            }
          ]
        }
      ],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: false,
        publicAccess: true,
        submitButtonText: 'Generate Document',
        successMessage: 'Document generated successfully',
        submitButton: { text: 'Generate Document', style: 'primary', position: 'center' },
        saveProgress: false,
        multiPage: false,
        showProgress: false,
        accessControl: { level: 'members' },
        versioning: {
          strictVersioning: false,
          publicVersionSelection: false
        },
        header: { enabled: false, content: '', alignment: 'center' },
        footer: { enabled: false, content: '', alignment: 'center' }
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  },
  {
    id: 'incident-report',
    title: 'Incident Report',
    description: 'Report workplace incidents or safety concerns',
    icon: ClipboardList,
    category: 'hr',
    createSchema: () => ({
      id: 'incident-report',
      name: 'Incident Report',
      description: 'Report a safety incident or concern',
      version: '1.0.0',
      pages: [
        {
          id: generateId(),
          name: 'Incident Details',
          title: 'Incident Details',
          order: 0,
          sections: [
            {
              id: generateId(),
              name: 'Basic Info',
              title: 'Basic Information',
              order: 0,
              layout: { type: 'columns' },
              showTitle: true,
              columns: [
                {
                  id: generateId(),
                  order: 0,
                  width: '1fr',
                  fields: [
                    {
                      id: generateId(),
                      name: 'date',
                      label: 'Date of Incident',
                      type: 'date',
                      required: true,
                      order: 0,
                      properties: {},
                      validation: {}
                    }
                  ]
                },
                {
                  id: generateId(),
                  order: 1,
                  width: '1fr',
                  fields: [
                    {
                      id: generateId(),
                      name: 'location',
                      label: 'Location',
                      type: 'text',
                      required: true,
                      order: 0,
                      properties: {},
                      validation: {}
                    }
                  ]
                }
              ]
            },
            {
              id: generateId(),
              name: 'Description',
              title: 'Description',
              order: 1,
              layout: { type: 'single' },
              showTitle: true,
              columns: [{
                id: generateId(),
                order: 0,
                width: '1fr',
                fields: [
                  {
                    id: generateId(),
                    name: 'severity',
                    label: 'Severity Level',
                    type: 'radio',
                    required: true,
                    order: 0,
                    properties: {
                      options: [
                        { label: 'Low', value: 'low' },
                        { label: 'Medium', value: 'medium' },
                        { label: 'High', value: 'high' },
                        { label: 'Critical', value: 'critical' }
                      ]
                    },
                    validation: {}
                  },
                  {
                    id: generateId(),
                    name: 'description',
                    label: 'Detailed Description',
                    type: 'textarea',
                    required: true,
                    order: 1,
                    textRows: 5,
                    properties: {},
                    validation: {}
                  },
                  {
                    id: generateId(),
                    name: 'photos',
                    label: 'Upload Photos',
                    type: 'file',
                    required: false,
                    order: 2,
                    properties: { multiple: true, accept: 'image/*' },
                    validation: {}
                  }
                ]
              }]
            }
          ]
        }
      ],
      variables: [],
      workflows: [
        {
          id: generateId(),
          name: 'Notify Safety Officer',
          enabled: true,
          trigger: {
            type: 'form_submit',
            config: {}
          },
          actions: [
            {
              id: generateId(),
              type: 'send_email',
              config: {
                to: 'safety@example.com',
                subject: 'New Incident Report - {{severity}}',
                body: 'A new incident report has been submitted.'
              }
            }
          ]
        }
      ],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: false,
        publicAccess: true,
        submitButtonText: 'Submit Report',
        successMessage: 'Incident reported successfully',
        submitButton: { text: 'Submit Report', style: 'danger', position: 'center' },
        saveProgress: true,
        multiPage: false,
        showProgress: false,
        accessControl: { level: 'members' },
        versioning: {
          strictVersioning: false,
          publicVersionSelection: false
        },
        header: { enabled: false, content: '', alignment: 'center' },
        footer: { enabled: false, content: '', alignment: 'center' }
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  },
  {
    id: 'feedback',
    title: 'Feedback Form',
    description: 'Collect user feedback and ratings',
    icon: MessageSquare,
    category: 'general',
    createSchema: () => ({
      id: 'feedback-form',
      name: 'Feedback Form',
      description: 'We value your feedback',
      version: '1.0.0',
      pages: [
        {
          id: generateId(),
          name: 'Feedback',
          title: 'Your Feedback',
          order: 0,
          sections: [
            {
              id: generateId(),
              name: 'Rating',
              title: 'Rating',
              order: 0,
              layout: { type: 'single' },
              showTitle: false,
              columns: [{
                id: generateId(),
                order: 0,
                width: '1fr',
                fields: [
                  {
                    id: generateId(),
                    name: 'rating',
                    label: 'How would you rate your experience?',
                    type: 'radio',
                    required: true,
                    order: 0,
                    properties: {
                      options: [
                        { label: 'Excellent', value: '5' },
                        { label: 'Good', value: '4' },
                        { label: 'Average', value: '3' },
                        { label: 'Poor', value: '2' },
                        { label: 'Very Poor', value: '1' }
                      ]
                    },
                    validation: {}
                  },
                  {
                    id: generateId(),
                    name: 'comments',
                    label: 'Comments',
                    type: 'textarea',
                    required: false,
                    order: 1,
                    textRows: 4,
                    properties: { placeholder: 'Tell us more...' },
                    validation: {}
                  }
                ]
              }]
            }
          ]
        }
      ],
      variables: [],
      workflows: [],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: true,
        publicAccess: true,
        submitButtonText: 'Submit Feedback',
        successMessage: 'Thank you for your feedback!',
        submitButton: { text: 'Submit Feedback', style: 'primary', position: 'center' },
        saveProgress: false,
        multiPage: false,
        showProgress: false,
        accessControl: { level: 'public' },
        versioning: {
          strictVersioning: false,
          publicVersionSelection: false
        },
        header: { enabled: false, content: '', alignment: 'center' },
        footer: { enabled: false, content: '', alignment: 'center' }
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  }
];

interface TemplateSelectorProps {
  onSelect: (schema: FormSchema) => void;
  onCancel: () => void;
}

export function TemplateSelector({ onSelect, onCancel }: TemplateSelectorProps) {
  const [selectedCategory, setSelectedCategory] = React.useState<string>('all');

  const filteredTemplates = selectedCategory === 'all' 
    ? templates 
    : templates.filter(t => t.category === selectedCategory);

  return (
    <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Create New Form</h2>
            <p className="text-gray-600 mt-1">Choose a template to get started quickly</p>
          </div>
          <button 
            onClick={onCancel}
            className="text-gray-500 hover:text-gray-700 p-2 rounded-full hover:bg-gray-200"
          >
            <span className="text-2xl">×</span>
          </button>
        </div>

        {/* Categories */}
        <div className="flex border-b border-gray-200 bg-white px-6 py-3 space-x-6">
          {['all', 'general', 'business', 'hr', 'it'].map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`text-sm font-medium pb-2 -mb-3.5 border-b-2 transition-colors ${
                selectedCategory === category 
                  ? 'text-blue-600 border-blue-600' 
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              } capitalize`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Templates Grid */}
        <div className="flex-1 overflow-y-auto p-8 bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTemplates.map((template) => (
              <div 
                key={template.id}
                onClick={() => onSelect(template.createSchema())}
                className="bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md hover:border-blue-400 transition-all cursor-pointer group flex flex-col h-full"
              >
                <div className="p-6 flex-1">
                  <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-100 transition-colors">
                    <template.icon className="h-6 w-6 text-blue-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{template.title}</h3>
                  <p className="text-sm text-gray-500 line-clamp-3">{template.description}</p>
                </div>
                <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-lg group-hover:bg-blue-50 transition-colors">
                  <span className="text-sm font-medium text-blue-600 group-hover:text-blue-700 flex items-center">
                    Use Template <span className="ml-1">→</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
