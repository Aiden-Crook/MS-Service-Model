import { FormSchema } from '@/types/form-builder';

export const exampleSchema: FormSchema = {
  id: 'contact-form-example',
  name: 'Contact Form',
  description: 'A comprehensive contact form with multiple sections and field types',
  version: '1.0.0',
  pages: [
    {
      id: 'personal-info-page',
      name: 'Personal Information',
      title: 'Tell us about yourself',
      description: 'Please provide your basic contact information',
      order: 0,
      sections: [
        {
          id: 'contact-details-section',
          name: 'Contact Details',
          title: 'Contact Information',
          description: 'Your basic contact details',
          order: 0,
          layout: 'single',
          columns: [
            {
              id: 'column-1',
              title: 'Personal Info',
              width: '1fr',
              fields: [
                {
                  id: 'first-name-field',
                  name: 'firstName',
                  label: 'First Name',
                  type: 'text',
                  placeholder: 'Enter your first name',
                  required: true,
                  order: 0,
                  properties: {},
                  validation: {
                    rules: [
                      { type: 'required', message: 'First Name is required' },
                      { type: 'min', value: 2, message: 'Must be at least 2 characters' },
                      { type: 'max', value: 50, message: 'Must be at most 50 characters' }
                    ]
                  }
                },
                {
                  id: 'last-name-field',
                  name: 'lastName',
                  label: 'Last Name',
                  type: 'text',
                  placeholder: 'Enter your last name',
                  required: true,
                  order: 1,
                  properties: {},
                  validation: {
                    rules: [
                      { type: 'required', message: 'Last Name is required' },
                      { type: 'min', value: 2, message: 'Must be at least 2 characters' },
                      { type: 'max', value: 50, message: 'Must be at most 50 characters' }
                    ]
                  }
                }
              ],
              order: 0
            }
          ]
        }
      ],
      navigation: {
        prevLabel: 'Previous',
        nextLabel: 'Continue'
      }
    },
    {
      id: 'additional-info-page',
      name: 'Additional Information',
      title: 'Additional Details',
      description: 'Tell us more about your inquiry',
      order: 1,
      sections: [
        {
          id: 'inquiry-details-section',
          name: 'Inquiry Details',
          title: 'Inquiry Details',
          order: 0,
          layout: 'single',
          columns: [
            {
              id: 'column-1',
              title: 'Inquiry',
              width: '1fr',
              fields: [
            {
              id: 'subject-field',
              name: 'subject',
              label: 'Subject',
              type: 'select',
              placeholder: 'Select a subject',
              required: true,
              order: 0,
              properties: {
                options: [
                  { label: 'General Inquiry', value: 'general' },
                  { label: 'Technical Support', value: 'support' },
                  { label: 'Sales Question', value: 'sales' },
                  { label: 'Partnership', value: 'partnership' },
                  { label: 'Other', value: 'other' }
                ]
              },
              validation: {
                rules: [
                  { type: 'required', message: 'Subject is required' }
                ]
              }
            },
            {
              id: 'priority-field',
              name: 'priority',
              label: 'Priority Level',
              type: 'radio',
              required: true,
              order: 1,
              properties: {
                options: [
                  { label: 'Low', value: 'low' },
                  { label: 'Medium', value: 'medium' },
                  { label: 'High', value: 'high' },
                  { label: 'Urgent', value: 'urgent' }
                ]
              },
              validation: {
                rules: [
                  { type: 'required', message: 'Priority is required' }
                ]
              }
            },
            {
              id: 'message-field',
              name: 'message',
              label: 'Message',
              type: 'textarea',
              placeholder: 'Please describe your inquiry in detail...',
              required: true,
              textRows: 4,
              properties: {},
              order: 2,
              validation: {
                rules: [
                  { type: 'required', message: 'Message is required' },
                  { type: 'min', value: 10, message: 'Message must be at least 10 characters' },
                  { type: 'max', value: 1000, message: 'Message must be at most 1000 characters' }
                ]
              }
            },
            {
              id: 'newsletter-field',
              name: 'newsletter',
              label: 'Subscribe to our newsletter',
              type: 'checkbox',
              required: false,
              order: 3,
              properties: {},
              validation: {
                rules: []
              }
            }
              ],
              order: 0
            }
          ]
        },
        {
          id: 'attachments-section',
          name: 'Attachments',
          title: 'File Attachments',
          description: 'Optional file attachments',
          order: 1,
          layout: 'single',
          columns: [
            {
              id: 'column-1',
              title: 'Attachments',
              width: '1fr',
              fields: [
            {
              id: 'attachments-field',
              name: 'attachments',
              label: 'Attach Files',
              type: 'file',
              description: 'Upload relevant documents (max 10MB each)',
              required: false,
              order: 0,
              properties: {
                multiple: true,
                accept: '.pdf,.doc,.docx,.txt,.jpg,.png'
              },
              validation: {
                rules: [
                  { type: 'max', value: 10485760, message: 'File size must be less than 10MB' }
                ]
              }
            }
              ],
              order: 0
            }
          ]
        }
      ],
      navigation: {
        prevLabel: 'Back',
        nextLabel: 'Submit'
      }
    },
    {
      id: 'preferences-page',
      name: 'Preferences',
      title: 'Tell us more',
      description: 'Additional details to complete your submission',
      order: 2,
      sections: [
        {
          id: 'preferences-section',
          name: 'Preferences',
          title: 'Your Preferences',
          description: 'Let us know your preferences',
          order: 0,
          layout: 'two_col',
          columns: [
            {
              id: 'column-preferences-1',
              title: 'Communication',
              width: '1fr',
              fields: [
                {
                  id: 'newsletter-pref-field',
                  name: 'subscribeNewsletter',
                  label: 'Subscribe to Newsletter',
                  type: 'checkbox',
                  required: false,
                  order: 0,
                  properties: {},
                  validation: {
                    rules: []
                  }
                },
                {
                  id: 'feedback-field',
                  name: 'feedback',
                  label: 'How did you hear about us?',
                  type: 'select',
                  required: false,
                  order: 1,
                  properties: {
                    options: [
                      { label: 'Search Engine', value: 'search' },
                      { label: 'Social Media', value: 'social' },
                      { label: 'Friend/Colleague', value: 'referral' },
                      { label: 'Advertisement', value: 'ad' },
                      { label: 'Other', value: 'other' }
                    ]
                  },
                  validation: {
                    rules: []
                  }
                }
              ],
              order: 0
            },
            {
              id: 'column-2',
              title: 'Comments',
              width: '1fr',
              fields: [
                {
                  id: 'comments-field',
                  name: 'comments',
                  label: 'Additional Comments',
                  type: 'textarea',
                  placeholder: 'Any additional comments or questions?',
                  required: false,
                  order: 0,
                  textRows: 4,
                  properties: {},
                  validation: {
                    rules: [
                      { type: 'max', value: 500, message: 'Comments must be less than 500 characters' }
                    ]
                  }
                }
              ],
              order: 1
            }
          ]
        }
      ],
      navigation: {
        prevLabel: 'Back',
        nextLabel: 'Submit'
      }
    }
  ],
  variables: [],
  workflows: [],
  settings: {
    theme: 'light',
    layout: 'standard',
    submitButtonText: 'Send Message',
    saveProgress: false,
    publicAccess: true,
    allowAnonymous: true,
    versioning: {
      strictVersioning: false,
      publicVersionSelection: false
    }
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
