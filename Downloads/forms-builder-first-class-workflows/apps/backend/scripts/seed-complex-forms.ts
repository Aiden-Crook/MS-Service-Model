import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substring(2, 15);

// Helper to create a valid FormSchema
const createValidSchema = (
  id: string,
  title: string,
  description: string,
  pages: any[],
  workflows: any[]
) => {
  return {
    id: id,
    name: title,
    description: description,
    version: '1.0.0',
    pages: pages,
    variables: [],
    workflows: workflows,
    settings: {
      theme: 'light',
      layout: 'standard',
      allowAnonymous: true,
      submitButton: {
        text: 'Submit',
        position: 'right'
      }
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
};

async function main() {
  console.log('Starting seed of 5 complex forms...');

  // 1. Ensure User/Org/Tenant exists
  let organization = await prisma.organization.findFirst();
  if (!organization) {
    organization = await prisma.organization.create({
      data: {
        name: 'Demo Organization',
        slug: 'demo-org-' + generateId(),
        domain: 'demo.com',
      }
    });
    console.log('Created Organization:', organization.id);
  }

  let tenant = await prisma.tenant.findFirst({ where: { organizationId: organization.id } });
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: {
        name: 'Demo Tenant',
        slug: 'demo-tenant-' + generateId(),
        organizationId: organization.id,
      }
    });
    console.log('Created Tenant:', tenant.id);
  }

  let user = await prisma.user.findFirst();
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: 'demo@example.com',
        name: 'Demo User',
        password: 'hashedpassword123', // In real app use bcrypt
        organizationId: organization.id,
        role: 'superadmin'
      }
    });
    console.log('Created User:', user.id);
  }

  // 2. Define the 5 Complex Forms
  const forms = [
    // --- Form 1: HR Onboarding ---
    {
      title: 'HR Onboarding Request',
      slug: 'hr-onboarding',
      description: 'Initiate onboarding for new hires. Triggers contract generation and approval workflows.',
      schema: createValidSchema(
        'form-hr-onboarding',
        'HR Onboarding Request',
        'Initiate onboarding for new hires.',
        [
          {
            id: generateId(),
            name: 'Candidate Information',
            title: 'Candidate Information',
            order: 0,
            sections: [
              {
                id: generateId(),
                name: 'Personal Details',
                title: 'Personal Details',
                order: 0,
                layout: 'two_col',
                columns: [
                  {
                    id: generateId(),
                    order: 0,
                    width: '1fr',
                    fields: [
                      { id: 'firstName', name: 'firstName', label: 'First Name', type: 'text', required: true, order: 0, properties: {}, validation: { required: true } },
                      { id: 'lastName', name: 'lastName', label: 'Last Name', type: 'text', required: true, order: 1, properties: {}, validation: { required: true } }
                    ]
                  },
                  {
                    id: generateId(),
                    order: 1,
                    width: '1fr',
                    fields: [
                      { id: 'email', name: 'email', label: 'Email Address', type: 'email', required: true, order: 0, properties: {}, validation: { required: true, email: true } },
                      { id: 'phone', name: 'phone', label: 'Phone Number', type: 'phone', required: false, order: 1, properties: {}, validation: {} }
                    ]
                  }
                ]
              },
              {
                id: generateId(),
                name: 'Job Details',
                title: 'Job Details',
                order: 1,
                layout: 'single',
                columns: [
                  {
                    id: generateId(),
                    order: 0,
                    width: '1fr',
                    fields: [
                      { 
                        id: 'department', name: 'department', label: 'Department', type: 'select', required: true, order: 0, 
                        properties: { options: [{label: 'Engineering', value: 'eng'}, {label: 'Sales', value: 'sales'}, {label: 'Marketing', value: 'mkt'}, {label: 'HR', value: 'hr'}] },
                        validation: { required: true }
                      },
                      { id: 'startDate', name: 'startDate', label: 'Start Date', type: 'date', required: true, order: 1, properties: {}, validation: { required: true } },
                      { 
                        id: 'contractType', name: 'contractType', label: 'Contract Type', type: 'radio', required: true, order: 2,
                        properties: { options: [{label: 'Full-time', value: 'full_time'}, {label: 'Part-time', value: 'part_time'}, {label: 'Contractor', value: 'contractor'}] },
                        validation: { required: true }
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ],
        [
          {
            id: generateId(),
            name: 'Onboarding Process',
            enabled: true,
            trigger: { type: 'form_submit' },
            actions: [
              {
                id: 'step_approval',
                type: 'approval_request',
                config: {
                  stepName: 'Manager Approval',
                  assignee: user.id, // Assign to current user for demo
                  description: 'Please review the new hire details.'
                }
              },
              {
                id: 'step_wait',
                type: 'wait_for_approval',
                config: {}
              },
              {
                id: 'step_check_status',
                type: 'condition',
                config: {
                  fieldId: 'last_approval_status',
                  operator: 'equals',
                  value: 'APPROVED'
                },
                children: [
                  {
                    id: 'step_pdf',
                    type: 'generate_document',
                    config: {
                      templateId: 'contract_template',
                      outputFormat: 'pdf',
                      filename: 'Contract_{{lastName}}.pdf',
                      content: '<h1>Employment Contract</h1><p>Welcome {{firstName}} {{lastName}} to the {{department}} department.</p>'
                    }
                  },
                  {
                    id: 'step_email_candidate',
                    type: 'send_email',
                    config: {
                      to: '{{email}}',
                      subject: 'Your Offer Letter',
                      body: 'Dear {{firstName}}, please find your contract attached.',
                      attachments: ['Contract_{{lastName}}.pdf']
                    }
                  },
                  {
                    id: 'step_slack',
                    type: 'send_slack',
                    config: {
                      channel: '#hr-alerts',
                      message: 'New hire approved: {{firstName}} {{lastName}} ({{department}})'
                    }
                  }
                ],
                elseChildren: [
                  {
                    id: 'step_reject_email',
                    type: 'send_email',
                    config: {
                      to: '{{email}}',
                      subject: 'Update on your application',
                      body: 'We regret to inform you...'
                    }
                  }
                ]
              }
            ]
          }
        ]
      )
    },

    // --- Form 2: Expense Reimbursement ---
    {
      title: 'Expense Reimbursement',
      slug: 'expense-reimbursement',
      description: 'Submit expenses for reimbursement. High value expenses require Director approval.',
      schema: createValidSchema(
        'form-expense',
        'Expense Reimbursement',
        'Submit expenses for reimbursement.',
        [
          {
            id: generateId(),
            name: 'Expense Details',
            title: 'Expense Details',
            order: 0,
            sections: [
              {
                id: generateId(),
                name: 'Main',
                title: 'Expense Information',
                order: 0,
                layout: 'single',
                columns: [
                  {
                    id: generateId(),
                    order: 0,
                    width: '1fr',
                    fields: [
                      { id: 'employeeId', name: 'employeeId', label: 'Employee ID', type: 'text', required: true, order: 0, properties: {}, validation: { required: true } },
                      { 
                        id: 'category', name: 'category', label: 'Category', type: 'select', required: true, order: 1,
                        properties: { options: [{label: 'Travel', value: 'travel'}, {label: 'Meals', value: 'meals'}, {label: 'Software', value: 'software'}, {label: 'Equipment', value: 'equipment'}] },
                        validation: { required: true }
                      },
                      { id: 'amount', name: 'amount', label: 'Amount (USD)', type: 'number', required: true, order: 2, properties: {}, validation: { required: true, min: 0 } },
                      { id: 'description', name: 'description', label: 'Description', type: 'textarea', required: true, order: 3, properties: {}, validation: { required: true } },
                      { id: 'receipt', name: 'receipt', label: 'Receipt Upload', type: 'file', required: true, order: 4, properties: { accept: '.pdf,.jpg,.png' }, validation: { required: true } }
                    ]
                  }
                ]
              }
            ]
          }
        ],
        [
          {
            id: generateId(),
            name: 'Expense Approval Logic',
            enabled: true,
            trigger: { type: 'form_submit' },
            actions: [
              {
                id: 'check_amount',
                type: 'condition',
                config: {
                  fieldId: 'amount',
                  operator: 'greater_than',
                  value: 1000
                },
                children: [
                  {
                    id: 'approval_director',
                    type: 'approval_request',
                    config: {
                      stepName: 'Director Approval',
                      description: 'High value expense requires director approval.',
                      assignee: user.id // Mock director
                    }
                  }
                ],
                elseChildren: [
                  {
                    id: 'approval_manager',
                    type: 'approval_request',
                    config: {
                      stepName: 'Manager Approval',
                      description: 'Standard expense approval.',
                      assignee: user.id // Mock manager
                    }
                  }
                ]
              },
              {
                id: 'wait_approval',
                type: 'wait_for_approval',
                config: {}
              },
              {
                id: 'post_approval',
                type: 'condition',
                config: {
                  fieldId: 'last_approval_status',
                  operator: 'equals',
                  value: 'APPROVED'
                },
                children: [
                  {
                    id: 'api_finance',
                    type: 'api_call',
                    config: {
                      method: 'POST',
                      url: 'https://api.mockfinance.com/expenses',
                      headers: { 'Authorization': 'Bearer token123' },
                      body: {
                        empId: '{{employeeId}}',
                        amt: '{{amount}}',
                        cat: '{{category}}'
                      }
                    }
                  },
                  {
                    id: 'email_success',
                    type: 'send_email',
                    config: {
                      to: 'user@example.com', // Should be dynamic
                      subject: 'Expense Approved',
                      body: 'Your expense of ${{amount}} has been approved and processed.'
                    }
                  }
                ],
                elseChildren: [
                   {
                    id: 'email_rejected',
                    type: 'send_email',
                    config: {
                      to: 'user@example.com',
                      subject: 'Expense Rejected',
                      body: 'Your expense request was rejected. Reason: {{approval_comment}}'
                    }
                  }
                ]
              }
            ]
          }
        ]
      )
    },

    // --- Form 3: IT Support Ticket ---
    {
      title: 'IT Support Ticket',
      slug: 'it-support',
      description: 'Report technical issues. Automatically routes to correct team and alerts on high priority.',
      schema: createValidSchema(
        'form-it-support',
        'IT Support Ticket',
        'Report technical issues.',
        [
          {
            id: generateId(),
            name: 'Issue Details',
            title: 'Report an Issue',
            order: 0,
            sections: [
              {
                id: generateId(),
                name: 'Main',
                title: 'Ticket Info',
                order: 0,
                layout: 'single',
                columns: [
                  {
                    id: generateId(),
                    order: 0,
                    width: '1fr',
                    fields: [
                      { 
                        id: 'issueType', name: 'issueType', label: 'Issue Category', type: 'select', required: true, order: 0,
                        properties: { options: [{label: 'Hardware', value: 'hw'}, {label: 'Software', value: 'sw'}, {label: 'Network', value: 'net'}, {label: 'Access/Login', value: 'access'}] },
                        validation: { required: true }
                      },
                      { 
                        id: 'priority', name: 'priority', label: 'Priority', type: 'radio', required: true, order: 1,
                        properties: { options: [{label: 'Low', value: 'low'}, {label: 'Medium', value: 'medium'}, {label: 'High', value: 'high'}, {label: 'Critical', value: 'critical'}] },
                        validation: { required: true }
                      },
                      { id: 'subject', name: 'subject', label: 'Subject', type: 'text', required: true, order: 2, properties: {}, validation: { required: true } },
                      { id: 'details', name: 'details', label: 'Detailed Description', type: 'textarea', required: true, order: 3, properties: { rows: 5 }, validation: { required: true } }
                    ]
                  }
                ]
              }
            ]
          }
        ],
        [
          {
            id: generateId(),
            name: 'Ticket Routing',
            enabled: true,
            trigger: { type: 'form_submit' },
            actions: [
              {
                id: 'ack_email',
                type: 'send_email',
                config: {
                  to: '{{user.email}}', // Assuming auth context
                  subject: 'Ticket Received: {{subject}}',
                  body: 'We have received your ticket. Priority: {{priority}}.'
                }
              },
              {
                id: 'check_critical',
                type: 'condition',
                config: {
                  fieldId: 'priority',
                  operator: 'equals',
                  value: 'critical'
                },
                children: [
                  {
                    id: 'slack_alert',
                    type: 'send_slack',
                    config: {
                      channel: '#it-emergency',
                      message: 'CRITICAL TICKET: {{subject}} by {{user.name}}'
                    }
                  }
                ]
              },
              {
                id: 'route_hw',
                type: 'condition',
                config: {
                  fieldId: 'issueType',
                  operator: 'equals',
                  value: 'hw'
                },
                children: [
                  {
                    id: 'assign_hw',
                    type: 'assign_form',
                    config: {
                      assignee: user.id, // Mock Hardware Lead
                      message: 'New Hardware Ticket'
                    }
                  }
                ]
              },
              {
                id: 'route_sw',
                type: 'condition',
                config: {
                  fieldId: 'issueType',
                  operator: 'equals',
                  value: 'sw'
                },
                children: [
                  {
                    id: 'assign_sw',
                    type: 'assign_form',
                    config: {
                      assignee: user.id, // Mock Software Lead
                      message: 'New Software Ticket'
                    }
                  }
                ]
              }
            ]
          }
        ]
      )
    },

    // --- Form 4: Event Registration ---
    {
      title: 'Annual Tech Conference Registration',
      slug: 'tech-conf-reg',
      description: 'Register for the annual conference. Generates a PDF ticket and calendar invite.',
      schema: createValidSchema(
        'form-conf-reg',
        'Annual Tech Conference Registration',
        'Register for the annual conference.',
        [
          {
            id: generateId(),
            name: 'Attendee Info',
            title: 'Registration',
            order: 0,
            sections: [
              {
                id: generateId(),
                name: 'Details',
                title: 'Your Details',
                order: 0,
                layout: 'two_col',
                columns: [
                  {
                    id: generateId(),
                    order: 0,
                    width: '1fr',
                    fields: [
                      { id: 'fullName', name: 'fullName', label: 'Full Name', type: 'text', required: true, order: 0, properties: {}, validation: { required: true } },
                      { id: 'email', name: 'email', label: 'Email', type: 'email', required: true, order: 1, properties: {}, validation: { required: true } }
                    ]
                  },
                  {
                    id: generateId(),
                    order: 1,
                    width: '1fr',
                    fields: [
                      { id: 'company', name: 'company', label: 'Company', type: 'text', required: false, order: 0, properties: {}, validation: {} },
                      { id: 'jobTitle', name: 'jobTitle', label: 'Job Title', type: 'text', required: false, order: 1, properties: {}, validation: {} }
                    ]
                  }
                ]
              },
              {
                id: generateId(),
                name: 'Preferences',
                title: 'Preferences',
                order: 1,
                layout: 'single',
                columns: [
                  {
                    id: generateId(),
                    order: 0,
                    width: '1fr',
                    fields: [
                      { 
                        id: 'days', name: 'days', label: 'Attending Days', type: 'checkbox', required: true, order: 0,
                        properties: { options: [{label: 'Day 1 (Workshops)', value: 'day1'}, {label: 'Day 2 (Keynotes)', value: 'day2'}, {label: 'Day 3 (Networking)', value: 'day3'}] },
                        validation: { required: true }
                      },
                      { id: 'dietary', name: 'dietary', label: 'Dietary Requirements', type: 'text', required: false, order: 1, properties: {}, validation: {} }
                    ]
                  }
                ]
              }
            ]
          }
        ],
        [
          {
            id: generateId(),
            name: 'Registration Fulfillment',
            enabled: true,
            trigger: { type: 'form_submit' },
            actions: [
              {
                id: 'gen_ticket',
                type: 'generate_document',
                config: {
                  templateId: 'ticket_template',
                  outputFormat: 'pdf',
                  filename: 'Ticket_{{fullName}}.pdf',
                  content: '<div style="border: 1px solid black; padding: 20px;"><h1>Conference Ticket</h1><p>Name: {{fullName}}</p><p>Company: {{company}}</p><p>Days: {{days}}</p></div>'
                }
              },
              {
                id: 'append_sheet',
                type: 'google_sheets_append',
                config: {
                  spreadsheetId: 'mock-sheet-id',
                  range: 'Attendees!A:E',
                  values: ['{{fullName}}', '{{email}}', '{{company}}', '{{days}}', '{{dietary}}']
                }
              },
              {
                id: 'send_conf',
                type: 'send_email',
                config: {
                  to: '{{email}}',
                  subject: 'Registration Confirmed',
                  body: 'See you there! Ticket attached.',
                  attachments: ['Ticket_{{fullName}}.pdf']
                }
              }
            ]
          }
        ]
      )
    },

    // --- Form 5: Customer Feedback Survey ---
    {
      title: 'Product Feedback Survey',
      slug: 'product-feedback',
      description: 'Collect user feedback. Negative feedback triggers a support case.',
      schema: createValidSchema(
        'form-feedback',
        'Product Feedback Survey',
        'Collect user feedback.',
        [
          {
            id: generateId(),
            name: 'Feedback',
            title: 'Tell us what you think',
            order: 0,
            sections: [
              {
                id: generateId(),
                name: 'Survey',
                title: 'Survey',
                order: 0,
                layout: 'single',
                columns: [
                  {
                    id: generateId(),
                    order: 0,
                    width: '1fr',
                    fields: [
                      { 
                        id: 'product', name: 'product', label: 'Product Used', type: 'select', required: true, order: 0,
                        properties: { options: [{label: 'Analytics Dashboard', value: 'analytics'}, {label: 'Mobile App', value: 'mobile'}, {label: 'API', value: 'api'}] },
                        validation: { required: true }
                      },
                      { id: 'rating', name: 'rating', label: 'Overall Rating', type: 'rating', required: true, order: 1, properties: { max: 5 }, validation: { required: true } },
                      { id: 'feedback', name: 'feedback', label: 'What can we improve?', type: 'textarea', required: false, order: 2, properties: {}, validation: {} },
                      { id: 'contactMe', name: 'contactMe', label: 'Would you like to be contacted?', type: 'switch', required: false, order: 3, properties: {}, validation: {} }
                    ]
                  }
                ]
              }
            ]
          }
        ],
        [
          {
            id: generateId(),
            name: 'Feedback Processor',
            enabled: true,
            trigger: { type: 'form_submit' },
            actions: [
              {
                id: 'analyze_sentiment',
                type: 'transform_data',
                config: {
                  operation: 'sentiment_analysis', // Mock operation
                  input: '{{feedback}}',
                  outputVar: 'sentiment_score'
                }
              },
              {
                id: 'check_negative',
                type: 'condition',
                config: {
                  logic: 'OR',
                  rules: [
                    { fieldId: 'rating', operator: 'less_than', value: 3 },
                    { fieldId: 'sentiment_score', operator: 'equals', value: 'negative' } // Mock result check
                  ]
                },
                children: [
                  {
                    id: 'create_case',
                    type: 'create_salesforce_record',
                    config: {
                      object: 'Case',
                      fields: {
                        Subject: 'Negative Feedback: {{product}}',
                        Description: '{{feedback}}',
                        Origin: 'Web'
                      }
                    }
                  },
                  {
                    id: 'check_contact',
                    type: 'condition',
                    config: {
                      fieldId: 'contactMe',
                      operator: 'equals',
                      value: true
                    },
                    children: [
                      {
                        id: 'assign_cx',
                        type: 'assign_form',
                        config: {
                          assignee: user.id, // Mock CX agent
                          message: 'Please follow up with unhappy customer'
                        }
                      }
                    ]
                  }
                ]
              },
              {
                id: 'thank_email',
                type: 'send_email',
                config: {
                  to: '{{user.email}}', // Assuming logged in or collected email
                  subject: 'Thank you for your feedback',
                  body: 'We appreciate your input.'
                }
              }
            ]
          }
        ]
      )
    }
  ];


  // 3. Insert Forms
  for (const formData of forms) {
    const existing = await prisma.form.findFirst({ where: { slug: formData.slug } });
    if (existing) {
      console.log(`Updating existing form: ${formData.title}`);
      await prisma.form.update({
        where: { id: existing.id },
        data: {
          title: formData.title,
          description: formData.description,
          schema: formData.schema as Prisma.InputJsonValue,
          workflowCount: formData.schema.workflows.length
        }
      });
    } else {
      console.log(`Creating form: ${formData.title}`);
      await prisma.form.create({
        data: {
          title: formData.title,
          slug: formData.slug,
          description: formData.description,
          schema: formData.schema as Prisma.InputJsonValue,
          userId: user.id,
          tenantId: tenant.id,
          isPublished: true,
          accessType: 'public', // Make it easy to test
          workflowCount: formData.schema.workflows.length
        }
      });
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch(e => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
