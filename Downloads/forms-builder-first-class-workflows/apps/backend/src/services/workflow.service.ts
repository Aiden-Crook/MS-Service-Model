import axios from 'axios';
import * as crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { formRepository } from '../repositories/form.repository';
import { integrationRepository } from '../repositories/integration.repository';
import { assignmentRepository } from '../repositories/assignment.repository';
import { logger } from '../utils/logger';
import { FormSubmissionEntity, FormEntity } from '../types/form.types';
import * as fs from 'fs';
import * as path from 'path';
import { Parser, transforms } from 'json2csv';
import { sanitizeCsvRecord } from '../utils/csv-sanitize';
import { assertSafeExternalUrl, assertSafeExternalHost } from '../utils/ssrf-guard';
import * as ftp from 'basic-ftp';
import SftpClient from 'ssh2-sftp-client';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
// @ts-ignore
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';

import * as nodemailer from 'nodemailer';
import PDFKitDocument from 'pdfkit';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import Handlebars from 'handlebars';
import { google } from 'googleapis';

import { DocumentService } from './document.service';
import { getStorageService, IStorageService } from './storage.service';
import { Readable } from 'stream';
import { workflowQueue } from '../lib/queue';
import { type WorkflowExecutionJobData } from '../jobs/job.types';
import { pluginRepository } from '../repositories/plugin.repository';
import * as vm from 'vm';
import { circuitBreakerRegistry } from '../lib/circuit-breaker';

// Types from frontend (should be shared or duplicated)
interface WorkflowAction {
  id: string;
  type: string;
  config: Record<string, any>;
  children?: WorkflowAction[];
  elseChildren?: WorkflowAction[];
  conditions?: any[];
}

interface Workflow {
  id: string;
  trigger: {
    type: string;
    config: Record<string, any>;
  };
  actions: WorkflowAction[];
  enabled: boolean;
  sync?: boolean;
}

interface WorkflowContext {
  files: { path: string; filename: string; sourceActionId?: string; url?: string; key?: string }[];
  variables: Record<string, any>;
  lastResult?: any;
  isPaused?: boolean;
  ui?: string;
  uiProps?: any;
  uiPlugin?: string;
  uiScriptUrl?: string;
  tenantId?: string;
  userId?: string;
}

interface WorkflowLogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  details?: any;
}

export interface WorkflowExecutionResult {
  executed: boolean;
  generatedFiles?: { filename: string; path: string; url?: string; key?: string }[];
  executedSync?: boolean;
  ui?: string;
  uiProps?: any;
  uiPlugin?: string;
  uiScriptUrl?: string;
}

import { docGenKernel } from '../lib/docgen/DocGenKernel';
import { DocGenFormat } from '../types/docgen.types';

export class WorkflowService {
  private storageService: IStorageService;
  private documentService: DocumentService;
  private scriptCache: Map<string, vm.Script> = new Map();
  private readonly MAX_SCRIPT_CACHE_SIZE = 100;
  private readonly MAX_LOGS_PER_EXECUTION = 500;

  private static googleSheetsBreaker = circuitBreakerRegistry.create('workflow-google-sheets', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 30000,
    resetTimeout: 60000,
  });

  private static googleDriveBreaker = circuitBreakerRegistry.create('workflow-google-drive', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 30000,
    resetTimeout: 60000,
  });

  private static hubSpotBreaker = circuitBreakerRegistry.create('workflow-hubspot', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 20000,
    resetTimeout: 60000,
  });

  private static slackBreaker = circuitBreakerRegistry.create('workflow-slack', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 15000,
    resetTimeout: 60000,
  });

  private static salesforceBreaker = circuitBreakerRegistry.create('workflow-salesforce', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 20000,
    resetTimeout: 60000,
  });

  private static microsoftBreaker = circuitBreakerRegistry.create('workflow-microsoft', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 20000,
    resetTimeout: 60000,
  });

  private static webhookBreaker = circuitBreakerRegistry.create('workflow-webhook', {
    failureThreshold: 3,
    successThreshold: 2,
    timeout: 10000,
    resetTimeout: 30000,
  });

  private static httpRequestBreaker = circuitBreakerRegistry.create('workflow-http-request', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 30000,
    resetTimeout: 60000,
  });

  private static ftpFetchBreaker = circuitBreakerRegistry.create('workflow-ftp-fetch', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 30000,
    resetTimeout: 60000,
  });

  // LLM completions are slower than a typical webhook/API call, hence the longer timeout.
  private static llmBreaker = circuitBreakerRegistry.create('workflow-llm', {
    failureThreshold: 5,
    successThreshold: 2,
    timeout: 45000,
    resetTimeout: 60000,
  });

  constructor() {
    this.storageService = getStorageService();
    this.documentService = new DocumentService();
  }

  async dispatchWorkflow(
    submissionId: string,
    eventType: string = 'form_submit',
    eventContext?: any,
    formEntity?: FormEntity,
    isTest: boolean = false
  ): Promise<WorkflowExecutionResult> {
    const result: WorkflowExecutionResult = {
      executed: false,
      generatedFiles: [],
      executedSync: false
    };

    try {
      const excludeWorkflowIds: string[] = [];

      // Optimization: If formEntity is provided, check for synchronous workflows (e.g. PDF generation)
      // and execute them immediately to return the file URL to the user.
      if (formEntity && eventType === 'form_submit') {
        try {
          let schema;
          if (isTest && formEntity.draftSchema) {
            schema = typeof formEntity.draftSchema === 'string' ? JSON.parse(formEntity.draftSchema) : formEntity.draftSchema;
          } else {
            schema = typeof formEntity.schema === 'string' ? JSON.parse(formEntity.schema) : formEntity.schema;
          }
          const workflows: Workflow[] = schema.workflows || [];

          // Identify if ANY workflow is sync-critical
          const hasSyncRequirement = workflows.some(w => {
            if (w.enabled === false) return false;
            const triggerType = typeof w.trigger === 'string' ? w.trigger : w.trigger.type;
            if (triggerType !== 'form_submit') return false;

            // Check for sync flag or pdf_generate action
            if (w.sync) return true;

            // Heuristic: Auto-sync PDF generation for immediate download or UI plugins
            return w.actions.some(a =>
              a.type === 'pdf_generate' ||
              a.type === 'generate_document' ||
              a.type === 'custom_finish_page' ||
              a.type === 'com.grok.stripe'
            );
          });

          if (hasSyncRequirement) {
            // Identify last sync-critical workflow index to determine cutoff
            let absoluteLastSyncIndex = -1;

            workflows.forEach((w, index) => {
              if (w.enabled === false) return;
              const triggerType = typeof w.trigger === 'string' ? w.trigger : w.trigger.type;
              if (triggerType !== 'form_submit') return;

              const isSync = w.sync || w.actions.some(a =>
                a.type === 'pdf_generate' ||
                a.type === 'generate_document' ||
                a.type === 'custom_finish_page' ||
                a.type === 'com.grok.stripe'
              );
              if (isSync) {
                absoluteLastSyncIndex = index;
              }
            });

            const workflowsToRunSync: Workflow[] = [];

            if (absoluteLastSyncIndex >= 0) {
              workflows.forEach((w, index) => {
                if (index <= absoluteLastSyncIndex) {
                  if (w.enabled !== false) {
                    const triggerType = typeof w.trigger === 'string' ? w.trigger : w.trigger.type;
                    if (triggerType === 'form_submit') {
                      workflowsToRunSync.push(w);
                    }
                  }
                }
              });
            }

            if (workflowsToRunSync.length > 0) {
              logger.info(`[WorkflowService] Found ${workflowsToRunSync.length} sync workflows (cascade) for submission ${submissionId}`);

              // Create minimal context for sync execution
              const submission = {
                id: submissionId,
                data: eventContext?.submissionData || {},
                formId: formEntity.id
              } as any;

              // If we don't have data, we must fetch the submission
              const realSubmission = await formRepository.findSubmissionById(submissionId);
              if (realSubmission) {
                const syncResult = await this.runWorkflowList(workflowsToRunSync, realSubmission, formEntity, eventType, eventContext);

                if (syncResult.generatedFiles) {
                  result.generatedFiles = syncResult.generatedFiles;
                }

                // Propagate UI metadata from sync execution
                if (syncResult.ui) {
                  result.ui = syncResult.ui;
                  result.uiProps = syncResult.uiProps;
                  result.uiPlugin = syncResult.uiPlugin;
                  result.uiScriptUrl = syncResult.uiScriptUrl;
                }

                result.executedSync = true;

                // Add executed IDs to exclude list
                workflowsToRunSync.forEach(w => excludeWorkflowIds.push(w.id));
              }
            }
          }
        } catch (e) {
          logger.warn(`[WorkflowService] Failed to process sync workflows: ${e}`);
          // Continue to queue all workflows if sync fails
        }
      }

      await workflowQueue.add('execute-workflow', {
        submissionId,
        eventType,
        eventContext,
        excludeWorkflowIds
      });
      logger.info(`Dispatched workflow execution for submission ${submissionId} (Excluded: ${excludeWorkflowIds.length})`);
      result.executed = true;
      return result;
    } catch (error) {
      logger.error('Failed to dispatch workflow job:', error);
      return result;
    }
  }

  // ...

  async runWorkflowList(
    workflows: Workflow[],
    submission: FormSubmissionEntity,
    formEntity: FormEntity,
    eventType: string,
    eventContext?: any
  ): Promise<WorkflowExecutionResult> {
    const result: WorkflowExecutionResult = {
      executed: false,
      generatedFiles: []
    };

    const data = typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data;

    let schema: any;
    try {
      if (submission.isTest && formEntity.draftSchema) {
        schema = typeof formEntity.draftSchema === 'string' ? JSON.parse(formEntity.draftSchema) : formEntity.draftSchema;
      } else {
        schema = typeof formEntity.schema === 'string' ? JSON.parse(formEntity.schema) : formEntity.schema;
      }
    } catch (e) {
      logger.error(`Invalid schema for form ${formEntity.id}`);
      return result;
    }

    for (const workflow of workflows) {
      const triggerType = typeof workflow.trigger === 'string' ? workflow.trigger : workflow.trigger.type;
      const triggerConfig = typeof workflow.trigger === 'string' ? {} : workflow.trigger.config;

      logger.info(`Checking workflow ${workflow.id} (Trigger: ${triggerType}, Enabled: ${workflow.enabled})`);

      if (workflow.enabled === false) continue;

      let shouldRun = false;

      // Determine if workflow should run based on eventType
      if (eventType === 'form_submit') {
        if (triggerType === 'form_submit') {
          shouldRun = true;
        }
      } else if (eventType === 'approval_event' && eventContext) {
        const { status, stepName } = eventContext;

        if (triggerType === 'on_approve' && status === 'APPROVED') {
          if (eventContext.stepId && this.containsAction(workflow.actions, eventContext.stepId)) {
            logger.info(`Skipping workflow ${workflow.id} - Triggered by its own approval step ${eventContext.stepId}`);
            shouldRun = false;
          } else {
            shouldRun = true;
          }
        } else if (triggerType === 'on_reject' && status === 'REJECTED') {
          if (eventContext.stepId && this.containsAction(workflow.actions, eventContext.stepId)) {
            logger.info(`Skipping workflow ${workflow.id} - Triggered by its own rejection step ${eventContext.stepId}`);
            shouldRun = false;
          } else {
            shouldRun = true;
          }
        } else if (triggerType === 'approval_status_changed') {
          const configStatus = triggerConfig?.status;
          const configStep = triggerConfig?.stepName;
          // Match if config is empty (any) or matches specific value
          shouldRun = (!configStatus || configStatus === status) &&
            (!configStep || configStep === stepName);
        }
      } else if (eventType === 'page_complete' && eventContext) {
        if (triggerType === 'page_complete' && triggerConfig?.pageId === eventContext.pageId) {
          shouldRun = true;
        }
      }

      if (shouldRun) {
        logger.info(`Executing workflow ${workflow.id} for submission ${submission.id}`);

        // Initialize execution log
        const logs: WorkflowLogEntry[] = [];
        const logCallback = (entry: WorkflowLogEntry) => this.appendLog(logs, entry);

        let executionRecord;
        try {
          logger.info(`[WorkflowService] Creating execution record for submission ${submission.id}`);
          executionRecord = await prisma.workflowExecution.create({
            data: {
              submissionId: submission.id,
              workflowId: workflow.id,
              triggerType: triggerType,
              status: 'RUNNING',
              logs: [],
              generatedFiles: [],
              context: {
                files: [],
                variables: {
                  timestamp: new Date().toISOString(),
                  submissionId: submission.id,
                  formId: submission.formId,
                  formVersionId: submission.formVersionId || '',
                  ...eventContext
                }
              }
            }
          });
          logger.info(`[WorkflowService] Execution record created: ${executionRecord.id}`);
        } catch (err) {
          logger.error('[WorkflowService] Failed to create workflow execution record', err);
        }

        result.executed = true;
        // Add eventContext to the variables if available
        const initialContext: WorkflowContext = {
          files: [],
          variables: {
            timestamp: new Date().toISOString(),
            submissionId: submission.id,
            formId: submission.formId,
            formVersionId: submission.formVersionId || '',
            ...eventContext // Add approval info (status, stepName, etc)
          },
          tenantId: formEntity.tenantId || undefined,
          userId: submission.userId || undefined
        };

        const context = await this.executeActions(workflow.actions, data, submission, schema, logCallback, initialContext, executionRecord?.id);

        logger.info(`[WorkflowService] Workflow ${workflow.id} context result: files=${context?.files?.length || 0}`);
        if (context?.files) {
          logger.info(`[WorkflowService] Context files: ${JSON.stringify(context.files)}`);
        }

        const workflowGeneratedFiles: { filename: string; path: string; url: string }[] = [];

        if (context && context.files) {
          context.files.forEach(f => {
            const generatedFile = {
              filename: f.filename,
              path: f.path,
              url: `/api/workflows/download/${f.filename}` // Use API route for download
            };
            logger.info(`[WorkflowService] Adding generated file to result: ${JSON.stringify(generatedFile)}`);
            result.generatedFiles?.push(generatedFile);
            workflowGeneratedFiles.push(generatedFile);
          });
        }

        if (context && context.ui) {
          result.ui = context.ui;
          result.uiProps = context.uiProps;
          result.uiPlugin = context.uiPlugin;
          result.uiScriptUrl = context.uiScriptUrl;
        }

        // Update execution record
        if (executionRecord && !context.isPaused) {
          try {
            const hasErrors = logs.some(l => l.level === 'error');
            logger.info(`[WorkflowService] Updating execution record ${executionRecord.id} with ${workflowGeneratedFiles.length} files`);

            await prisma.workflowExecution.update({
              where: { id: executionRecord.id },
              data: {
                status: hasErrors ? 'FAILED' : 'SUCCESS',
                completedAt: new Date(),
                logs: logs as any,
                generatedFiles: workflowGeneratedFiles as any,
                context: context as any
              }
            });
            logger.info(`[WorkflowService] Execution record updated successfully`);
          } catch (err) {
            logger.error('[WorkflowService] Failed to update workflow execution record', err);
          }
        } else {
          logger.warn('[WorkflowService] No execution record to update or workflow paused');
        }
      }
    }

    return result;
  }

  async executeStandaloneWorkflow(
    workflowId: string,
    data: any,
    triggerType: string = 'manual',
    eventContext?: any
  ): Promise<WorkflowExecutionResult> {
    const result: WorkflowExecutionResult = {
      executed: false,
      generatedFiles: [],
      executedSync: false
    };

    try {
      const workflow = await prisma.workflow.findUnique({ where: { id: workflowId } });
      if (!workflow || !workflow.isActive) {
        logger.warn(`Workflow ${workflowId} not found or inactive`);
        return result;
      }

      logger.info(`Executing standalone workflow ${workflow.name} (${workflow.id})`);

      // Initialize execution log
      const logs: WorkflowLogEntry[] = [];
      const logCallback = (entry: WorkflowLogEntry) => this.appendLog(logs, entry);

      // Create execution record
      const executionRecord = await prisma.workflowExecution.create({
        data: {
          workflowDefinitionId: workflow.id,
          triggerType,
          status: 'RUNNING',
          logs: [],
          generatedFiles: [],
          context: {
            files: [],
            variables: {
              timestamp: new Date().toISOString(),
              ...eventContext
            }
          }
        }
      });

      const initialContext: WorkflowContext = {
        files: [],
        variables: {
          timestamp: new Date().toISOString(),
          ...eventContext
        }
      };

      // Execute actions
      const actions = workflow.steps as unknown as WorkflowAction[];

      const context = await this.executeActions(
        actions,
        data,
        null, // No submission
        null, // No form schema
        logCallback,
        initialContext,
        executionRecord.id
      );

      // Update execution record
      if (executionRecord && !context.isPaused) {
        const hasErrors = logs.some(l => l.level === 'error');

        // Process generated files
        const workflowGeneratedFiles: { filename: string; path: string; url: string }[] = [];
        if (context && context.files) {
          context.files.forEach(f => {
            workflowGeneratedFiles.push({
              filename: f.filename,
              path: f.path,
              url: `/api/workflows/download/${f.filename}`
            });
          });
        }
        result.generatedFiles = workflowGeneratedFiles;

        await prisma.workflowExecution.update({
          where: { id: executionRecord.id },
          data: {
            status: hasErrors ? 'FAILED' : 'SUCCESS',
            completedAt: new Date(),
            logs: logs as any,
            generatedFiles: workflowGeneratedFiles as any,
            context: context as any
          }
        });
      }

      result.executed = true;

    } catch (error) {
      logger.error(`Error executing standalone workflow ${workflowId}:`, error);
    }

    return result;
  }

  async executeWorkflowsBySubmissionId(
    submissionId: string,
    eventType: string = 'form_submit',
    eventContext?: any,
    excludeWorkflowIds: string[] = [],
    isTest: boolean = false
  ): Promise<WorkflowExecutionResult> {
    const submission = await formRepository.findSubmissionById(submissionId);
    if (!submission) {
      logger.error(`Submission ${submissionId} not found for workflow execution`);
      return { executed: false };
    }

    return this.executeWorkflows(submission, undefined, eventType, eventContext, excludeWorkflowIds);
  }

  // Helper to append logs safely with limit
  private appendLog(logs: WorkflowLogEntry[], entry: WorkflowLogEntry) {
    if (logs.length >= this.MAX_LOGS_PER_EXECUTION) {
      if (logs.length === this.MAX_LOGS_PER_EXECUTION) {
        logs.push({
          timestamp: new Date().toISOString(),
          level: 'warn',
          message: 'Log limit reached. Further logs suppressed to save memory.'
        });
      }
      return;
    }
    logs.push(entry);
  }

  async executeWorkflows(
    submission: FormSubmissionEntity,
    formEntity?: FormEntity,
    eventType: string = 'form_submit',
    eventContext?: any,
    excludeWorkflowIds: string[] = []
  ): Promise<WorkflowExecutionResult> {
    const result: WorkflowExecutionResult = {
      executed: false,
      generatedFiles: []
    };

    try {
      logger.info(`Starting workflow execution for submission ${submission.id} (Form: ${submission.formId}, Event: ${eventType})`);

      let form = formEntity;
      if (!form) {
        form = await formRepository.findById(submission.formId) || undefined;
      }

      if (!form) {
        logger.error(`Form not found for submission ${submission.id}`);
        return result;
      }

      // Parse schema to get workflows
      let schema: any;
      try {
        // If this is a test submission, use the draft schema if available
        if (submission.isTest && form.draftSchema) {
          logger.info(`[WorkflowService] Using DRAFT schema for test submission ${submission.id}`);
          schema = typeof form.draftSchema === 'string' ? JSON.parse(form.draftSchema) : form.draftSchema;
        } else {
          schema = typeof form.schema === 'string' ? JSON.parse(form.schema) : form.schema;
        }
      } catch (e) {
        logger.error(`Invalid schema for form ${form.id}`);
        return result;
      }

      const workflows: Workflow[] = schema.workflows || [];
      logger.info(`Found ${workflows.length} workflows for form ${form.id}. Event: ${eventType}`);

      // Filter out excluded workflows
      const filteredWorkflows = workflows.filter(w => !excludeWorkflowIds.includes(w.id));

      if (excludeWorkflowIds.length > 0) {
        logger.info(`Skipping ${workflows.length - filteredWorkflows.length} workflows (IDs: ${excludeWorkflowIds.join(', ')})`);
      }

      return await this.runWorkflowList(filteredWorkflows, submission, form, eventType, eventContext);

    } catch (error) {
      logger.error(`Error executing workflows for submission ${submission.id}:`, error);
    }

    logger.info(`Final Workflow Result: ${JSON.stringify(result)}`);
    return result;
  }


  private findFieldNameById(schema: any, fieldId: string): string | undefined {
    if (!schema || !schema.pages) return undefined;
    for (const page of schema.pages) {
      for (const section of page.sections) {
        for (const column of section.columns) {
          const field = column.fields.find((f: any) => f.id === fieldId);
          if (field) return field.name;
        }
      }
    }
    return undefined;
  }

  private checkConditions(conditions: any[], data: any, context: WorkflowContext, schema?: any): boolean {
    if (!conditions || conditions.length === 0) return true;

    return conditions.every(group => {
      const { operator, rules } = group;
      if (!rules || rules.length === 0) return true;

      const checkRule = (rule: any) => {
        let fieldValue;

        // Check variables first if it looks like a variable path or exists in variables
        if (context.variables && (rule.field in context.variables || rule.field.startsWith('variables.'))) {
          const key = rule.field.replace('variables.', '');
          fieldValue = context.variables[key];
        } else {
          // Resolve field name from ID
          const fieldName = schema ? (this.findFieldNameById(schema, rule.field) || rule.field) : rule.field;
          fieldValue = data[fieldName];

          // Fallback: check variables if not found in data
          if (fieldValue === undefined && context.variables) {
            if (rule.field in context.variables) {
              fieldValue = context.variables[rule.field];
            }
          }
        }

        // Resolve condition value based on valueType
        let conditionValue;

        if (rule.valueType === 'field') {
          // If comparing against another field
          const fieldName = schema ? (this.findFieldNameById(schema, rule.value) || rule.value) : rule.value;
          conditionValue = data[fieldName];

          // Fallback to variables
          if (conditionValue === undefined && context.variables && rule.value in context.variables) {
            conditionValue = context.variables[rule.value];
          }
        } else if (rule.valueType === 'variable') {
          // If comparing against a variable directly
          conditionValue = context.variables ? context.variables[rule.value] : undefined;
        } else {
          // Default: 'value' or 'expression' (treated as string with potential variables)
          conditionValue = this.resolveValue(rule.value, data, context);
        }

        switch (rule.operator) {
          case 'equals': return String(fieldValue) === String(conditionValue);
          case 'not_equals': return String(fieldValue) !== String(conditionValue);
          case 'contains': return String(fieldValue || '').includes(String(conditionValue));
          case 'not_contains': return !String(fieldValue || '').includes(String(conditionValue));
          case 'starts_with': return String(fieldValue || '').startsWith(String(conditionValue));
          case 'ends_with': return String(fieldValue || '').endsWith(String(conditionValue));
          case 'greater_than': return Number(fieldValue) > Number(conditionValue);
          case 'less_than': return Number(fieldValue) < Number(conditionValue);
          case 'greater_equal': return Number(fieldValue) >= Number(conditionValue);
          case 'less_equal': return Number(fieldValue) <= Number(conditionValue);
          case 'is_empty': return !fieldValue || fieldValue === '' || (Array.isArray(fieldValue) && fieldValue.length === 0);
          case 'is_not_empty': return !!fieldValue && fieldValue !== '' && (!Array.isArray(fieldValue) || fieldValue.length > 0);
          default: return false;
        }
      };

      if (operator === 'or') {
        return rules.some(checkRule);
      } else {
        return rules.every(checkRule);
      }
    });
  }

  async retryExecution(executionId: string): Promise<WorkflowExecutionResult> {
    const execution = await prisma.workflowExecution.findUnique({
      where: { id: executionId },
      include: { submission: true }
    });

    if (!execution) {
      throw new Error('Execution not found');
    }

    const { submission, workflowId } = execution;

    if (!submission) {
      throw new Error('Cannot retry execution: Submission not found');
    }

    // Fetch form to get all workflow IDs
    const form = await formRepository.findById(submission.formId);
    if (!form) {
      throw new Error('Form not found');
    }

    const schema = typeof form.schema === 'string' ? JSON.parse(form.schema) : form.schema;
    const allWorkflows: Workflow[] = schema.workflows || [];

    // Calculate excluded workflow IDs (all except the one we are retrying)
    const excludeWorkflowIds = allWorkflows
      .map(w => w.id)
      .filter(id => id !== workflowId);

    // Dispatch job
    await workflowQueue.add('execute-workflow', {
      submissionId: submission.id,
      eventType: execution.triggerType || 'form_submit',
      eventContext: execution.context ? (typeof execution.context === 'string' ? JSON.parse(execution.context) : execution.context) : {},
      excludeWorkflowIds
    });

    return { executed: true };
  }

  async cancelExecution(executionId: string): Promise<void> {
    const execution = await prisma.workflowExecution.findUnique({
      where: { id: executionId }
    });

    if (!execution) throw new Error('Execution not found');

    if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(execution.status)) {
      throw new Error('Cannot cancel a finished execution');
    }

    await prisma.workflowExecution.update({
      where: { id: executionId },
      data: {
        status: 'CANCELLED',
        completedAt: new Date(),
        logs: [
          ...(typeof execution.logs === 'string' ? JSON.parse(execution.logs) : (execution.logs as unknown as any[]) || []),
          {
            timestamp: new Date().toISOString(),
            level: 'warn',
            message: 'Execution cancelled by user'
          }
        ]
      }
    });
  }

  private containsAction(actions: WorkflowAction[], targetId: string): boolean {
    if (!actions) return false;
    for (const action of actions) {
      if (action.id === targetId) return true;
      if (action.children && this.containsAction(action.children, targetId)) return true;
      if (action.elseChildren && this.containsAction(action.elseChildren, targetId)) return true;
    }
    return false;
  }

  public async executeActions(
    actions: WorkflowAction[],
    data: any,
    submission: FormSubmissionEntity | null,
    schema?: any,
    logCallback?: (entry: WorkflowLogEntry) => void,
    initialContext?: WorkflowContext,
    executionId?: string,
    resumeState?: { targetId: string; found: boolean }
  ): Promise<WorkflowContext> {
    const context: WorkflowContext = initialContext || {
      files: [],
      variables: {
        timestamp: new Date().toISOString(),
        submissionId: submission?.id,
        formId: submission?.formId,
        formVersionId: submission?.formVersionId || ''
      }
    };

    // Load global variables from schema if available
    if (schema && schema.variables && Array.isArray(schema.variables)) {
      schema.variables.forEach((v: any) => {
        if (v.name && v.value !== undefined) {
          // Only set if not already set (allow overrides from initialContext)
          if (context.variables[v.name] === undefined) {
            context.variables[v.name] = v.value;
          }
        }
      });
    }

    for (const action of actions) {
      try {
        // Resume Logic
        if (resumeState && !resumeState.found) {
          if (action.id === resumeState.targetId) {
            resumeState.found = true;
            if (logCallback) logCallback({ timestamp: new Date().toISOString(), level: 'info', message: `Resuming workflow from step: ${(action as any).label || action.id}` });
            continue;
          }

          const isTargetInside = (action.children && this.containsAction(action.children, resumeState.targetId)) ||
            (action.elseChildren && this.containsAction(action.elseChildren, resumeState.targetId));

          if (!isTargetInside) {
            continue;
          }
        }

        // Check conditions
        // For 'condition' type actions (branching), we ALWAYS execute the action, 
        // because the action itself handles the True/False logic.
        if (action.type !== 'condition' && action.conditions && action.conditions.length > 0) {
          const conditionsMet = this.checkConditions(action.conditions, data, context, schema);
          if (!conditionsMet) {
            const msg = `Skipping action ${action.type} (${action.id}) - conditions not met`;
            logger.info(msg);
            if (logCallback) logCallback({ timestamp: new Date().toISOString(), level: 'info', message: msg });
            continue;
          }
        }

        if (logCallback) logCallback({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `Executing action ${action.type}`,
          details: { actionId: action.id, type: action.type }
        });

        const result = await this.executeAction(action, data, submission, context, schema, logCallback, executionId, resumeState);

        // Check for PAUSE signal
        if (result && result.pause === true) {
          logger.info(`[WorkflowService] Workflow execution paused at action ${action.id}`);

          if (result.ui) {
            context.ui = result.ui;
            context.uiProps = result.props;
            context.uiPlugin = result.pluginKey;
            context.uiScriptUrl = result.uiScriptUrl;
          }

          if (executionId) {
            await prisma.workflowExecution.update({
              where: { id: executionId },
              data: {
                status: 'WAITING',
                currentStepId: action.id,
                context: context as any
              }
            });
          } else {
            // Find execution record to update context and currentStepId
            if (submission) {
              const executionRecord = await prisma.workflowExecution.findFirst({
                where: {
                  submissionId: submission.id,
                  workflowId: actions[0]?.id ? undefined : undefined
                },
                orderBy: { startedAt: 'desc' }
              });

              if (executionRecord) {
                await prisma.workflowExecution.update({
                  where: { id: executionRecord.id },
                  data: {
                    status: 'WAITING',
                    currentStepId: action.id,
                    context: context as any
                  }
                });
              }
            }
          }

          // Stop execution
          context.isPaused = true;
          return context;
        }

        if (result) {
          if (result.file) {
            // Track file origin for explicit selection
            result.file.sourceActionId = action.id;
            context.files.push(result.file);
          }
          if (result.variables) {
            Object.assign(context.variables, result.variables);
          }
          context.lastResult = result;
        }

        const hasFile = result && result.file;
        let message = `Action ${action.type} completed`;

        if (action.type === 'update_variable' && result?.updated) {
          message = `Variable '${result.variable}' updated`;
        } else if (hasFile) {
          message = `Action ${action.type} completed (File generated)`;
        } else if (result?.branchExecuted !== undefined) {
          // Condition already logged its own message, but we can log completion of the node
          message = `Condition node processed`;
        } else if (result?.loopExecuted !== undefined) {
          message = `Loop processing completed`;
        }

        if (logCallback) logCallback({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: message,
          details: result
        });

      } catch (error) {
        const msg = `Error executing action ${action.type} (${action.id})`;
        logger.error(msg, error);
        if (logCallback) logCallback({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: msg,
          details: error instanceof Error ? error.message : String(error)
        });
        // Continue with next action? Or stop? usually continue best effort
      }
    }

    return context;
  }

  // Test Workflow (and any other isTest submission) must never mutate a real external system
  // using fabricated test data - e.g. a real supabase_delete_row would delete a real row. Only
  // Salesforce had a safety mechanism (forcing sandbox); every other external action executed
  // for real regardless of test mode. This is the shared guard for all of them: skip the real
  // call, log what would have happened, and return a simulated result so the rest of the
  // workflow (variables, branching) still runs the same way it would for real.
  private testModeSkip(
    submission: FormSubmissionEntity | null,
    actionType: string,
    description: string,
    logCallback?: (entry: WorkflowLogEntry) => void
  ): { simulated: true; skipped: true; actionType: string } | null {
    if (!submission?.isTest) return null;

    const message = `Test mode: skipped real ${actionType} (${description})`;
    logger.info(`[WorkflowService] ${message}`);
    if (logCallback) {
      logCallback({
        timestamp: new Date().toISOString(),
        level: 'info',
        message,
        details: { actionType, testMode: true }
      });
    }
    return { simulated: true, skipped: true, actionType };
  }

  public async executeAction(
    action: WorkflowAction,
    data: any,
    submission: FormSubmissionEntity | null,
    context?: WorkflowContext,
    schema?: any,
    logCallback?: (entry: WorkflowLogEntry) => void,
    executionId?: string,
    resumeState?: { targetId: string; found: boolean }
  ): Promise<any> {
    switch (action.type) {
      case 'condition':
        let conditionMet = false;
        const condContext = context || { files: [], variables: {} };
        if (action.conditions && action.conditions.length > 0) {
          conditionMet = this.checkConditions(action.conditions, data, condContext, schema);
        } else {
          conditionMet = true;
        }

        logger.info(`[WorkflowService] Condition Node ${action.id} evaluated to ${conditionMet}`);

        const branchActions = conditionMet ? action.children : action.elseChildren;

        if (logCallback) {
          logCallback({
            timestamp: new Date().toISOString(),
            level: 'info',
            message: `Condition evaluated to ${conditionMet ? 'TRUE' : 'FALSE'}`,
            details: { conditionMet, branch: conditionMet ? 'then' : 'else', actionCount: branchActions?.length || 0 }
          });
        }

        if (branchActions && branchActions.length > 0) {
          logger.info(`[WorkflowService] Executing ${branchActions.length} actions in ${conditionMet ? 'TRUE' : 'FALSE'} branch`);

          // Recursively execute branch actions with the shared context
          await this.executeActions(branchActions, data, submission, schema, logCallback, context, executionId, resumeState);

          return { branchExecuted: true };
        }

        return { branchExecuted: false };

      case 'loop':
        const { variable } = action.config;
        const loopItems = this.resolveValueRaw(variable, data, context);

        const children = action.children || [];
        if (Array.isArray(loopItems) && children.length > 0) {
          logger.info(`[WorkflowService] Looping over ${loopItems.length} items`);

          if (logCallback) {
            logCallback({
              timestamp: new Date().toISOString(),
              level: 'info',
              message: `Starting loop over ${loopItems.length} items`,
              details: { itemCount: loopItems.length }
            });
          }

          // Ensure context exists
          const currentContext = context || { files: [], variables: {} };
          if (!currentContext.variables) currentContext.variables = {};

          // Save previous values of loop vars if they existed
          const previousItem = currentContext.variables.item;
          const previousIndex = currentContext.variables.loopIndex;

          // Loop Resumption Logic
          let startIndex = 0;
          if (resumeState && !resumeState.found && this.containsAction(children, resumeState.targetId)) {
            if (currentContext.variables.loopIndex !== undefined) {
              startIndex = Number(currentContext.variables.loopIndex);
              if (logCallback) logCallback({ timestamp: new Date().toISOString(), level: 'info', message: `Resuming loop at index ${startIndex}` });
            }
          }

          let index = 0;
          for (const item of loopItems) {
            if (index < startIndex) {
              index++;
              continue;
            }

            // Set loop variables
            currentContext.variables.item = item;
            currentContext.variables.loopIndex = index;

            if (logCallback) {
              logCallback({
                timestamp: new Date().toISOString(),
                level: 'info',
                message: `Loop iteration ${index + 1}`,
                details: { index, item: typeof item === 'object' ? 'Object' : item }
              });
            }

            // Execute children with the SAME context object to allow mutation
            await this.executeActions(children, data, submission, schema, logCallback, currentContext, executionId, resumeState);
            index++;
          }

          // Restore or clean up
          if (previousItem === undefined) delete currentContext.variables.item;
          else currentContext.variables.item = previousItem;

          if (previousIndex === undefined) delete currentContext.variables.loopIndex;
          else currentContext.variables.loopIndex = previousIndex;

          return { loopExecuted: true, count: loopItems.length };
        }
        return { loopExecuted: false };

      case 'update_variable':
        const { name, value } = action.config;
        if (name && context) {
          const resolvedValue = this.resolveValue(value, data, context);
          context.variables[name] = resolvedValue;
          return { updated: true, variable: name, value: resolvedValue };
        }
        return null;


      case 'create_salesforce_record':
        return await this.handleSalesforceAction(action, data, submission, context);
      case 'create_dynamics_record': {
        const skip = this.testModeSkip(submission, action.type, 'would create a Dynamics record', logCallback);
        if (skip) return skip;
        return await this.handleDynamicsAction(action, data, context);
      }
      case 'generate_csv':
        logger.info(`[WorkflowService] Executing generate_csv action ${action.id}`);
        return await this.handleGenerateCSV(action, data, context);
      case 'ftp_upload': {
        logger.info(`[WorkflowService] Executing ftp_upload action ${action.id}`);
        const skip = this.testModeSkip(submission, action.type, 'would upload a file via FTP', logCallback);
        if (skip) return skip;
        return await this.handleFTPUpload(action, data, context);
      }
      case 'send_email':
        logger.info(`[WorkflowService] Executing send_email action ${action.id}`);
        return await this.handleSendEmail(action, data, context);
      case 'pdf_generate':
        logger.info(`[WorkflowService] Executing pdf_generate action ${action.id}`);
        return await this.handleGeneratePDF(action, data, context);
      case 'generate_document':
        logger.info(`[WorkflowService] Executing generate_document action ${action.id}`);
        return await this.handleGenerateDocument(action, data, context);
      case 'send_slack':
      case 'send_discord':
      case 'send_teams': {
        const skip = this.testModeSkip(submission, action.type, `would post a real message to ${action.type.replace('send_', '')}`, logCallback);
        if (skip) return skip;
        return await this.handleWebhookMessage(action, data, context);
      }
      case 'telegram_notification': {
        const skip = this.testModeSkip(submission, action.type, 'would send a real Telegram message', logCallback);
        if (skip) return skip;
        return await this.handleTelegramNotification(action, data, context);
      }
      case 'whatsapp_notification': {
        const skip = this.testModeSkip(submission, action.type, 'would send a real WhatsApp message', logCallback);
        if (skip) return skip;
        return await this.handleWhatsAppNotification(action, data, context);
      }
      case 'outlook_operation': {
        const skip = this.testModeSkip(submission, action.type, 'would perform a real Outlook operation', logCallback);
        if (skip) return skip;
        return await this.handleOutlookOperation(action, data, context);
      }
      case 'api_call':
      case 'webhook': {
        logger.info(`[WorkflowService] Executing http request action ${action.id}`);
        const skip = this.testModeSkip(submission, action.type, 'would send a real HTTP request to the configured URL', logCallback);
        if (skip) return skip;
        return await this.handleHttpRequest(action, data, context);
      }
      case 'ai_generate': {
        logger.info(`[WorkflowService] Executing ai_generate action ${action.id}`);
        // Real API credit cost (OpenAI/Anthropic) and would send real submission data to a
        // third-party LLM, so this is gated like send_email/send_slack rather than treated
        // as a free read.
        const skip = this.testModeSkip(submission, action.type, 'would send a prompt to the configured LLM and consume real API credits', logCallback);
        if (skip) return skip;
        return await this.handleAiGenerate(action, data, context);
      }
      case 'approval_request':
        return await this.handleApprovalRequest(action, data, submission, context, executionId);
      case 'wait_for_approval':
        return await this.handleWaitForApproval(action);
      case 'assign_form':
        return await this.handleAssignForm(action, data, submission, context);
      case 'google_sheets_append': {
        const skip = this.testModeSkip(submission, action.type, 'would append a real row to the configured Google Sheet', logCallback);
        if (skip) return skip;
        return await this.handleGoogleSheetsAppend(action, data, context);
      }
      case 'transform_data':
        return await this.handleTransformData(action, data, context);
      // get_row/get_many_rows are read-only - safe to actually run in test mode so the user
      // sees real data flow through the rest of the workflow. create/update/delete mutate a
      // real external table, so those get the same test-mode guard as everything else here.
      case 'supabase_get_row':
      case 'supabase_get_many_rows':
        return await this.handleSupabaseAction(action, data, context);
      case 'supabase_action': {
        const operation = action.config?.operation;
        if (operation === 'select') {
          return await this.handleSupabaseAction(action, data, context);
        }
        const skip = this.testModeSkip(submission, action.type, `would perform a real Supabase ${operation || 'write'} operation`, logCallback);
        if (skip) return skip;
        return await this.handleSupabaseAction(action, data, context);
      }
      case 'supabase_create_row':
      case 'supabase_update_row':
      case 'supabase_delete_row': {
        const skip = this.testModeSkip(submission, action.type, 'would mutate a real row in the configured Supabase table', logCallback);
        if (skip) return skip;
        return await this.handleSupabaseAction(action, data, context);
      }
      case 'wait':
        logger.info(`[WorkflowService] Executing wait action ${action.id}`);
        return await this.handleWaitAction(action);
      default:
        // Check if it's a plugin action (e.g. com.grok.stripe-charge)
        if (action.type.includes('.') || action.type.startsWith('plugin:')) {
          return this.executePluginAction(action, data, submission, context);
        }

        logger.warn(`Unknown action type: ${action.type}`);
        return null;
    }
  }

  private async executePluginAction(
    action: WorkflowAction,
    data: any,
    submission: FormSubmissionEntity | null,
    context?: WorkflowContext
  ): Promise<any> {
    try {
      const plugin = await pluginRepository.findByKey(action.type);
      if (!plugin) {
        throw new Error(`Plugin ${action.type} not found`);
      }

      if (!plugin.compiledCode) {
        throw new Error(`Plugin ${action.type} has no compiled code`);
      }

      // Create a sandbox context
      const sandboxContext = {
        data,
        submission,
        context: context?.variables || {},
        console: {
          log: (...args: any[]) => logger.info(`[Plugin ${plugin.key}]`, ...args),
          error: (...args: any[]) => logger.error(`[Plugin ${plugin.key}]`, ...args),
          warn: (...args: any[]) => logger.warn(`[Plugin ${plugin.key}]`, ...args),
        },
        // Helper to return UI instruction
        showUI: (component: string, props?: any) => ({
          pause: true,
          ui: component,
          props,
          pluginKey: plugin.key
        }),
      };

      const sandbox = {
        exports: {},
        require: (moduleName: string) => {
          if (moduleName === 'axios') return require('axios');
          throw new Error(`Module ${moduleName} not allowed`);
        },
        ...sandboxContext
      };
      vm.createContext(sandbox);

      // Wrap code in a module wrapper
      const wrappedCode = `
        (async function() {
           const module = { exports: {} };
           const exports = module.exports;
           ${plugin.compiledCode}
           return module.exports;
        })()
      `;

      // Use a strict timeout for plugin execution
      const timeoutMs = 5000;

      let script = this.scriptCache.get(plugin.key);
      if (!script) {
        script = new vm.Script(wrappedCode);
        // Cache the compiled script with size limit
        if (this.scriptCache.size >= this.MAX_SCRIPT_CACHE_SIZE) {
          const firstKey = this.scriptCache.keys().next().value;
          if (firstKey) this.scriptCache.delete(firstKey);
        }
        this.scriptCache.set(plugin.key, script);
      }

      const moduleExports = await script.runInContext(sandbox, { timeout: timeoutMs });

      // Memory cleanup: clear sandbox references after runInContext
      // This helps release memory if script.runInContext finished but moduleExports.execute is about to run
      // @ts-ignore
      vm.createContext(undefined); // Hint to VM to release context if possible

      if (moduleExports && typeof moduleExports.execute === 'function') {
        // We also need to race the execution itself against a timeout
        let timeoutHandle: NodeJS.Timeout;
        const executePromise = moduleExports.execute(sandboxContext);
        const timeoutPromise = new Promise((_, reject) =>
          timeoutHandle = setTimeout(() => reject(new Error(`Plugin execution timed out after ${timeoutMs}ms`)), timeoutMs)
        );

        try {
          const result = await Promise.race([executePromise, timeoutPromise]);

          if (result && result.ui && plugin.scriptUrl) {
            result.uiScriptUrl = plugin.scriptUrl;
          }

          return result;
        } finally {
          // @ts-ignore - timeoutHandle is assigned in the promise executor
          if (timeoutHandle) clearTimeout(timeoutHandle);
        }
      }

      return null;
    } catch (error) {
      logger.error(`Error executing plugin ${action.type}`, error);
      throw error;
    }
  }

  private async handleWaitAction(action: WorkflowAction) {
    const { duration, unit } = action.config;
    let ms = 0;
    const value = parseInt(duration);

    if (isNaN(value) || value <= 0) return;

    switch (unit) {
      case 'seconds': ms = value * 1000; break;
      case 'minutes': ms = value * 60 * 1000; break;
      case 'hours': ms = value * 60 * 60 * 1000; break;
      case 'days': ms = value * 24 * 60 * 60 * 1000; break;
      default: ms = value * 1000; // Default to seconds
    }

    logger.info(`[WorkflowService] Waiting for ${ms}ms...`);

    // Arbitrary cap to prevent forever hanging requests (e.g., 5 minutes)
    // Real "Wait" should be handled by a background job processor.
    if (ms > 300000) {
      logger.warn(`[WorkflowService] Wait duration ${ms}ms exceeds limit of 5 minutes. Clamping to 5s to prevent timeout.`);
      ms = 5000;
    }

    await new Promise(resolve => setTimeout(resolve, ms));
    logger.info(`[WorkflowService] Wait complete.`);
    return { waited: true, duration: ms };
  }

  private async handleAssignForm(action: WorkflowAction, data: any, submission: FormSubmissionEntity | null, context?: WorkflowContext) {
    const { formId, assignee } = action.config;

    const resolvedFormId = this.resolveValue(formId, data, context);
    const resolvedAssignee = this.resolveValue(assignee, data, context);

    if (!resolvedFormId || !resolvedAssignee) {
      throw new Error('Missing formId or assignee for assign_form action');
    }

    // Create assignment
    // We might want to pass metadata about *this* execution
    await assignmentRepository.create({
      formId: resolvedFormId,
      assignee: resolvedAssignee,
      metadata: {
        parentSubmissionId: submission?.id,
        triggeredByWorkflowExecutionId: context?.variables?.executionId, // If we had it
        sourceActionId: action.id
      }
    });

    logger.info(`[WorkflowService] Assigned form ${resolvedFormId} to ${resolvedAssignee}`);
    return { assigned: true, assignee: resolvedAssignee };
  }

  private async handleApprovalRequest(action: WorkflowAction, data: any, submission: FormSubmissionEntity | null, context?: WorkflowContext, executionId?: string) {
    const { assigneeEmail, visiblePages } = action.config;

    if (!submission) {
      throw new Error('Approval requests require a valid form submission.');
    }

    const email = this.resolveValue(assigneeEmail, data, context);

    // Generate unique token. This grants approve/reject authority over the submission via a
    // public, unauthenticated link, so it must be unguessable — not Math.random().
    const token = crypto.randomBytes(32).toString('hex');

    // Create Approval record. We stamp the owning executionId here (rather than relying on
    // stepId matching later) because the actual pause happens at a separate, later
    // wait_for_approval node — its action.id is not this action's id, so matching on stepId
    // alone would never find the right execution to resume.
    const approval = await prisma.approval.create({
      data: {
        submissionId: submission.id,
        stepId: action.id,
        stepName: action.type, // or config.label if available
        assignedTo: email,
        token: token,
        status: 'PENDING',
        // pageId is present in context.variables whenever this ran off a page_complete trigger
        // (see runWorkflowList's eventContext merge) — carried here purely so the page-approval
        // status endpoint can look this Approval up by page without re-walking the workflow tree.
        metadata: {
          ...(visiblePages ? { visiblePages } : {}),
          executionId,
          ...(context?.variables?.pageId ? { pageId: context.variables.pageId } : {})
        }
      }
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const approveLink = `${baseUrl}/approval/${token}?action=approve`;
    const rejectLink = `${baseUrl}/approval/${token}?action=reject`;

    logger.info(`[WorkflowService] Created approval request ${approval.id} for ${email}. Token: ${token}`);

    // Return variables for use in subsequent actions (e.g. send_email)
    // We DO NOT pause here anymore, to allow sending email with the token.
    // A separate 'wait_for_approval' action should be used to pause.
    return {
      pause: false,
      variables: {
        approval_token: token,
        approval_link: approveLink,
        reject_link: rejectLink,
        approval_id: approval.id
      }
    };
  }

  private async handleWaitForApproval(action: WorkflowAction) {
    logger.info(`[WorkflowService] Pausing execution to wait for approval at step ${action.id}`);
    return { pause: true };
  }

  // Finds every enabled workflow triggered by this page (trigger: page_complete, config.pageId)
  // and runs any that aren't already in flight for this submission. These are ordinary,
  // user-authored workflows built in the Workflow Builder canvas (e.g. approval_request ->
  // send_email -> wait_for_approval) — there is no synthetic action involved.
  public async runPageApproval(
    formEntity: FormEntity,
    pageId: string,
    submission: FormSubmissionEntity
  ): Promise<{ requiresApproval: boolean; status?: 'WAITING'; executionId?: string; waitMode?: 'live' | 'async' }> {
    let schema: any;
    try {
      schema = typeof formEntity.schema === 'string' ? JSON.parse(formEntity.schema) : formEntity.schema;
    } catch {
      return { requiresApproval: false };
    }

    const workflows: Workflow[] = (schema.workflows || []).filter((w: Workflow) => {
      if (w.enabled === false) return false;
      const triggerType = typeof w.trigger === 'string' ? w.trigger : w.trigger?.type;
      const triggerConfig = typeof w.trigger === 'string' ? {} : w.trigger?.config;
      return triggerType === 'page_complete' && triggerConfig?.pageId === pageId;
    });

    if (workflows.length === 0) {
      return { requiresApproval: false };
    }

    const existingExecution = await prisma.workflowExecution.findFirst({
      where: { submissionId: submission.id, workflowId: { in: workflows.map(w => w.id) }, status: 'WAITING' },
      orderBy: { startedAt: 'desc' }
    });

    const execution = existingExecution || await (async () => {
      await this.runWorkflowList(workflows, submission, formEntity, 'page_complete', { pageId });
      return prisma.workflowExecution.findFirst({
        where: { submissionId: submission.id, workflowId: { in: workflows.map(w => w.id) } },
        orderBy: { startedAt: 'desc' }
      });
    })();

    if (!execution || execution.status !== 'WAITING') {
      return { requiresApproval: false };
    }

    // Read the waitMode straight off the wait_for_approval action that's actually paused,
    // so it's configured on the node that owns the behavior rather than duplicated elsewhere.
    const workflow = workflows.find(w => w.id === execution.workflowId);
    const pausedAction = workflow ? this.findActionById(workflow.actions, execution.currentStepId || '') : undefined;
    const waitMode: 'live' | 'async' = pausedAction?.config?.waitMode === 'async' ? 'async' : 'live';

    return { requiresApproval: true, status: 'WAITING', executionId: execution.id, waitMode };
  }

  // Used by the approval decision handler to decide whether to email the submitter directly
  // (async wait) rather than rely on them actively polling (live wait). Derived from the real
  // workflow definition — the paused wait_for_approval action's own config — not a side record.
  public async getWaitModeForPausedAction(
    workflowId: string | null,
    stepId: string | null,
    submission: FormSubmissionEntity
  ): Promise<{ isPageApproval: boolean; waitMode: 'live' | 'async' }> {
    if (!workflowId || !stepId) return { isPageApproval: false, waitMode: 'live' };

    const form = await formRepository.findById(submission.formId);
    const schema = typeof form?.schema === 'string' ? JSON.parse(form.schema) : form?.schema;
    const workflow: Workflow | undefined = (schema?.workflows || []).find((w: Workflow) => w.id === workflowId);
    if (!workflow) return { isPageApproval: false, waitMode: 'live' };

    const triggerType = typeof workflow.trigger === 'string' ? workflow.trigger : workflow.trigger?.type;
    if (triggerType !== 'page_complete') return { isPageApproval: false, waitMode: 'live' };

    const pausedAction = this.findActionById(workflow.actions, stepId);
    return { isPageApproval: true, waitMode: pausedAction?.config?.waitMode === 'async' ? 'async' : 'live' };
  }

  private findActionById(actions: WorkflowAction[], id: string): WorkflowAction | undefined {
    for (const action of actions) {
      if (action.id === id) return action;
      if (action.children) {
        const found = this.findActionById(action.children, id);
        if (found) return found;
      }
      if (action.elseChildren) {
        const found = this.findActionById(action.elseChildren, id);
        if (found) return found;
      }
    }
    return undefined;
  }

  public async resumeWorkflow(executionId: string, status: 'APPROVED' | 'REJECTED', comment?: string) {
    logger.info(`[WorkflowService] Resuming execution ${executionId} with status ${status}`);

    const execution = await prisma.workflowExecution.findUnique({
      where: { id: executionId },
      include: { submission: true }
    });

    if (!execution || execution.status !== 'WAITING') {
      throw new Error('Execution not found or not in WAITING state');
    }

    const submission = execution.submission;
    if (!submission) throw new Error('Submission not found');

    const currentStepId = execution.currentStepId;

    if (!currentStepId) throw new Error('No current step ID found in execution');

    // Load context. It's stored via JSON.stringify() into a Json column, so a plain
    // cast here would leave `context` as a raw string at runtime (no `.variables` to write to).
    let context: WorkflowContext;
    if (execution.context) {
      const rawContext = execution.context as unknown;
      context = typeof rawContext === 'string' ? JSON.parse(rawContext) : (rawContext as WorkflowContext);
    } else {
      context = { files: [], variables: {} };
    }
    if (!context.variables) context.variables = {};

    // Update context with approval result
    context.variables[`approval_${currentStepId}_status`] = status;
    context.variables[`approval_${currentStepId}_comment`] = comment;
    context.variables['last_approval_status'] = status;

    // Load workflow definition
    const form = await formRepository.findById(submission.formId);
    const schema = typeof form?.schema === 'string' ? JSON.parse(form.schema) : form?.schema;
    const workflow = schema.workflows.find((w: Workflow) => w.id === execution.workflowId);

    if (!workflow) throw new Error('Workflow definition not found');

    // We execute from the ROOT, but with resumeState
    const resumeState = { targetId: currentStepId, found: false };

    logger.info(`[WorkflowService] Resuming execution ${executionId} from step ${currentStepId}`);

    // Continue execution
    const newLogs: WorkflowLogEntry[] = [];
    const logCallback = (entry: WorkflowLogEntry) => this.appendLog(newLogs, entry);

    // We need to pass 'data' from submission
    const data = typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data;

    const resultContext = await this.executeActions(workflow.actions, data, submission, schema, logCallback, context, executionId, resumeState);

    // Merge logs
    const existingLogs = (execution.logs as unknown as any[]) || [];
    const finalLogs = [...existingLogs, ...newLogs];

    if (resultContext.isPaused) {
      // It paused again. We just need to update logs.
      // executeActions already updated status to WAITING and context.
      await prisma.workflowExecution.update({
        where: { id: executionId },
        data: {
          logs: finalLogs
        }
      });
      return;
    }

    // If it didn't pause, it finished.
    const generatedFiles: { filename: string; path: string; url: string }[] = [];
    if (resultContext && resultContext.files) {
      resultContext.files.forEach(f => {
        generatedFiles.push({
          filename: f.filename,
          path: f.path,
          url: `/api/workflows/download/${f.filename}`
        });
      });
    }

    await prisma.workflowExecution.update({
      where: { id: executionId },
      data: {
        status: 'SUCCESS',
        completedAt: new Date(),
        logs: finalLogs,
        generatedFiles: generatedFiles
      }
    });
  }

  /** No control-flow action needed here: the execution simply stays WAITING at its
   * current step until the submitter resubmits, at which point `rewindWorkflow` re-fires
   * that same step. This hook exists for future notification/audit hooks.
   */
  public async markExecutionAwaitingRevision(submissionId: string, comment?: string) {
    logger.info(`[WorkflowService] Submission ${submissionId} parked awaiting revision.${comment ? ` Comment: ${comment}` : ''}`);
  }

  /** id of whatever action immediately follows `targetActionId` in its own actions array
   * (used to find the 'wait_for_approval' node paired with an 'approval_request' node). */
  private findNextSiblingId(actions: WorkflowAction[], targetActionId: string): string | undefined {
    for (let i = 0; i < actions.length; i++) {
      if (actions[i].id === targetActionId) return actions[i + 1]?.id;
      if (actions[i].children) {
        const found = this.findNextSiblingId(actions[i].children!, targetActionId);
        if (found) return found;
      }
      if (actions[i].elseChildren) {
        const found = this.findNextSiblingId(actions[i].elseChildren!, targetActionId);
        if (found) return found;
      }
    }
    return undefined;
  }

  /**
   * Sends a submission back to an earlier approval_request step (identified by that
   * action's own id, e.g. "act-num"), re-notifying its original assignee with the
   * current (possibly revised) submission data.
   *
   * Reuses the same root-walk-and-skip resume mechanism as `resumeWorkflow`: rather than
   * inventing a "jump backward" primitive, we compute the step that comes immediately
   * BEFORE the target in this submission's approval history and resume as if we'd just
   * finished THAT step — which naturally re-executes the target (and everything after it)
   * fresh, while correctly skipping anything already-approved before it.
   */
  public async rewindWorkflow(submissionId: string, targetStepId: string, comment?: string) {
    logger.info(`[WorkflowService] Rewinding submission ${submissionId} to step ${targetStepId}`);

    const execution = await prisma.workflowExecution.findFirst({
      where: { submissionId, status: 'WAITING' },
      include: { submission: true }
    });

    if (!execution) throw new Error('No waiting execution found for this submission');

    const submission = execution.submission;
    if (!submission) throw new Error('Submission not found');

    let context: WorkflowContext;
    if (execution.context) {
      const rawContext = execution.context as unknown;
      context = typeof rawContext === 'string' ? JSON.parse(rawContext) : (rawContext as WorkflowContext);
    } else {
      context = { files: [], variables: {} };
    }
    if (!context.variables) context.variables = {};
    context.variables['return_comment'] = comment;

    const form = await formRepository.findById(submission.formId);
    const schema = typeof form?.schema === 'string' ? JSON.parse(form.schema) : form?.schema;
    const workflow = schema.workflows.find((w: Workflow) => w.id === execution.workflowId);
    if (!workflow) throw new Error('Workflow definition not found');

    // History of concluded steps for this submission, in the order they happened. Must
    // include RETURNED (not just APPROVED) so a step can find its own position when the
    // rewind target is itself the step that triggered a "return to submitter".
    const history = await prisma.approval.findMany({
      where: { submissionId, status: { in: ['APPROVED', 'RETURNED'] }, NOT: { stepId: 'submission_approval' } },
      orderBy: { createdAt: 'asc' }
    });

    const targetIndex = history.findIndex(h => h.stepId === targetStepId);
    const predecessor = targetIndex > 0 ? history[targetIndex - 1] : undefined;

    const resumeState = predecessor
      ? { targetId: this.findNextSiblingId(workflow.actions, predecessor.stepId) || predecessor.stepId, found: false }
      : undefined;

    const newLogs: WorkflowLogEntry[] = [];
    const logCallback = (entry: WorkflowLogEntry) => this.appendLog(newLogs, entry);
    const data = typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data;

    const resultContext = await this.executeActions(workflow.actions, data, submission, schema, logCallback, context, execution.id, resumeState);

    const existingLogs = (execution.logs as unknown as any[]) || [];
    const finalLogs = [...existingLogs, ...newLogs];

    if (resultContext.isPaused) {
      await prisma.workflowExecution.update({ where: { id: execution.id }, data: { logs: finalLogs } });
      return;
    }

    await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: { status: 'SUCCESS', completedAt: new Date(), logs: finalLogs }
    });
  }

  private async handleGoogleSheetsAppend(action: WorkflowAction, data: any, context?: WorkflowContext) {
    let { connection, spreadsheetId, range, values, integrationId } = action.config;

    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration && integration.type === 'google_sheets') {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;

        // Handle structure from IntegrationDialog (serviceAccountJson property)
        if (config.serviceAccountJson) {
          connection = config.serviceAccountJson;
        } else {
          // Fallback: assume the config itself is the credentials or 'connection' property
          connection = config.connection || config;
        }

        // Also allow overriding spreadsheetId from integration if not set in action
        if (!spreadsheetId && config.spreadsheetId) {
          spreadsheetId = config.spreadsheetId;
        }
      }
    }

    if (!connection) throw new Error('Missing Google Cloud Connection (Service Account JSON)');
    if (!spreadsheetId) throw new Error('Missing Spreadsheet ID');
    if (!values) throw new Error('Missing Values to append');

    // Resolve variables
    const resolvedSpreadsheetId = this.resolveValue(spreadsheetId, data, context);
    const resolvedRange = this.resolveValue(range || 'Sheet1!A1', data, context);
    const resolvedValuesStr = this.resolveValue(values, data, context);

    let resolvedValues: any[][] = [];
    try {
      resolvedValues = typeof resolvedValuesStr === 'string' ? JSON.parse(resolvedValuesStr) : resolvedValuesStr;
    } catch (e) {
      throw new Error('Values must be a valid JSON array of arrays (e.g. [["val1", "val2"]])');
    }

    if (!Array.isArray(resolvedValues)) throw new Error('Values must be an array');

    // Authenticate
    let authClient;
    try {
      const credentials = typeof connection === 'string' ? JSON.parse(connection) : connection;
      authClient = new google.auth.GoogleAuth({
        credentials,
        scopes: ['https://www.googleapis.com/auth/spreadsheets']
      });
    } catch (e) {
      throw new Error('Invalid Service Account JSON: ' + (e instanceof Error ? e.message : String(e)));
    }

    const client = await authClient.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client as any });

    return WorkflowService.googleSheetsBreaker.execute(async () => {
      const response = await sheets.spreadsheets.values.append({
        spreadsheetId: resolvedSpreadsheetId,
        range: resolvedRange,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: resolvedValues
        }
      });

      return {
        updatedCells: response.data.updates?.updatedCells,
        updatedRange: response.data.updates?.updatedRange
      };
    }).catch((error: any) => {
      logger.error('Google Sheets Append Failed', { error: error.message });
      throw new Error(`Google Sheets Error: ${error.message}`);
    });
  }

  private async handleTransformData(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { variableName, code } = action.config;

    if (!variableName) throw new Error('Missing Output Variable Name');
    if (!code) throw new Error('Missing Transformation Code');

    try {
      // Safe-ish evaluation using Function constructor (Node.js vm module would be safer but this is internal admin tool)
      // We resolve variables in code string first? No, let's pass data as object.
      // But users might use {{var}} in the code string itself?
      // Better to pass `data` and `context` objects to the function.

      const resolvedCode = this.resolveValue(code, data, context);

      // Create a function from the code
      // Signature: (data, context, moment, _) -> result
      // We can inject helper libraries if needed

      const func = new Function('data', 'context', `
            "use strict";
            try {
                ${resolvedCode.includes('return') ? resolvedCode : 'return ' + resolvedCode}
            } catch (e) {
                throw e;
            }
        `);

      const result = func(data, context?.variables || {});

      if (context) {
        context.variables[variableName] = result;
      }

      return { result };
    } catch (error: any) {
      logger.error('Data Transformation Failed', error);
      throw new Error(`Transformation Error: ${error.message}`);
    }
  }

  // Calls out to whichever LLM provider the selected Integration is configured for
  // (openai / anthropic / ollama), resolves {{variable}} references in the prompt against
  // the current submission + workflow variables, and stores the model's text response into
  // a named workflow variable so later steps (or the success message) can reference it.
  private async handleAiGenerate(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { integrationId, model, prompt, systemPrompt, maxTokens, targetVariable } = action.config;

    if (!integrationId) throw new Error('No LLM integration selected for this step');
    if (!prompt) throw new Error('Missing prompt for AI Generate step');

    const integration = await integrationRepository.findById(integrationId);
    if (!integration) throw new Error('LLM integration not found');

    const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
    const resolvedPrompt = this.resolveValue(prompt, data, context);
    const resolvedSystemPrompt = systemPrompt ? this.resolveValue(systemPrompt, data, context) : undefined;
    const tokenLimit = typeof maxTokens === 'number' && maxTokens > 0 ? maxTokens : 1024;
    const outputVariable = targetVariable || 'ai_result';

    let resultText: string;

    try {
      resultText = await WorkflowService.llmBreaker.execute(async () => {
        switch (integration.type) {
          case 'openai': {
            if (!config.apiKey) throw new Error('OpenAI integration is missing an API key');
            const messages = [
              ...(resolvedSystemPrompt ? [{ role: 'system', content: resolvedSystemPrompt }] : []),
              { role: 'user', content: resolvedPrompt },
            ];
            const response = await axios.post(
              'https://api.openai.com/v1/chat/completions',
              { model: model || 'gpt-4o-mini', messages, max_tokens: tokenLimit },
              { headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' } }
            );
            return response.data?.choices?.[0]?.message?.content ?? '';
          }
          case 'anthropic': {
            if (!config.apiKey) throw new Error('Anthropic integration is missing an API key');
            const response = await axios.post(
              'https://api.anthropic.com/v1/messages',
              {
                model: model || 'claude-3-5-sonnet-20241022',
                max_tokens: tokenLimit,
                ...(resolvedSystemPrompt ? { system: resolvedSystemPrompt } : {}),
                messages: [{ role: 'user', content: resolvedPrompt }],
              },
              {
                headers: {
                  'x-api-key': config.apiKey,
                  'anthropic-version': '2023-06-01',
                  'Content-Type': 'application/json',
                },
              }
            );
            return response.data?.content?.[0]?.text ?? '';
          }
          case 'ollama': {
            // No SSRF check here (unlike handleHttpRequest/handleWebhookMessage): this URL
            // comes from an admin-configured Integration record, not from submission data
            // or variable interpolation, so it can't be steered by an end-user submitting
            // the form - same trust level as the Slack/Salesforce integration URLs above.
            const baseUrl = (config.baseUrl || 'http://localhost:11434').replace(/\/$/, '');
            const response = await axios.post(`${baseUrl}/api/generate`, {
              model: model || 'llama3.2',
              prompt: resolvedSystemPrompt ? `${resolvedSystemPrompt}\n\n${resolvedPrompt}` : resolvedPrompt,
              stream: false,
            });
            return response.data?.response ?? '';
          }
          default:
            throw new Error(`Unsupported LLM integration type: ${integration.type}`);
        }
      });
    } catch (error: any) {
      const upstreamMessage = error.response?.data?.error?.message || error.response?.data?.error || error.message;
      logger.error(`[WorkflowService] AI Generate step failed (${integration.type}):`, upstreamMessage);
      throw new Error(`AI Generate step failed: ${upstreamMessage}`);
    }

    return { variables: { [outputVariable]: resultText } };
  }

  private async handleHttpRequest(action: WorkflowAction, data: any, context?: WorkflowContext) {
    let { method, url, headers, body, integrationId } = action.config;

    let authHeaders: Record<string, string> = {};

    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration && integration.type === 'rest_api') {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;

        // Handle Base URL
        if (config.baseUrl) {
          // If action URL is relative (doesn't start with http), prepend base URL
          if (url && !url.startsWith('http')) {
            const base = config.baseUrl.endsWith('/') ? config.baseUrl.slice(0, -1) : config.baseUrl;
            const path = url.startsWith('/') ? url : `/${url}`;
            url = `${base}${path}`;
          } else if (!url) {
            url = config.baseUrl;
          }
        }

        // Handle Auth
        if (config.authType === 'bearer' && config.token) {
          authHeaders['Authorization'] = `Bearer ${config.token}`;
        } else if (config.authType === 'basic' && config.username && config.password) {
          const encoded = Buffer.from(`${config.username}:${config.password}`).toString('base64');
          authHeaders['Authorization'] = `Basic ${encoded}`;
        } else if (config.authType === 'apikey' && config.keyName && config.keyValue) {
          authHeaders[config.keyName] = config.keyValue;
        }
      }
    }

    if (!url) throw new Error('Missing URL for HTTP Request');

    const resolvedUrl = this.resolveValue(url, data, context);
    const resolvedBody = body ? this.resolveValue(body, data, context) : undefined;

    // Parse headers
    let resolvedHeaders: Record<string, string> = { ...authHeaders };
    if (headers) {
      if (typeof headers === 'string') {
        try {
          // Check if it contains variables
          const resolvedHeaderString = this.resolveValue(headers, data, context);
          const parsed = JSON.parse(resolvedHeaderString);
          Object.assign(resolvedHeaders, parsed);
        } catch (e) {
          logger.warn('Failed to parse headers JSON', { error: e });
        }
      } else if (typeof headers === 'object') {
        Object.keys(headers).forEach(key => {
          resolvedHeaders[key] = this.resolveValue(headers[key], data, context);
        });
      }
    }

    // Handle Body
    let payload = resolvedBody;
    if (typeof resolvedBody === 'string') {
      try {
        // If it parses as JSON, send as object (axios handles content-type)
        payload = JSON.parse(resolvedBody);
      } catch (e) {
        // Not JSON, send as string
      }
    }

    logger.info(`[WorkflowService] HTTP ${method || 'GET'} ${resolvedUrl}`);

    await assertSafeExternalUrl(resolvedUrl);

    return WorkflowService.httpRequestBreaker.execute(async () => {
      const response = await axios({
        method: method || 'GET',
        url: resolvedUrl,
        headers: resolvedHeaders,
        data: payload,
        maxRedirects: 0 // a redirect to an internal address would bypass the check above
      });

      return {
        status: response.status,
        data: response.data,
        headers: response.headers
      };
    }).catch((error: any) => {
      logger.error(`[WorkflowService] HTTP Request failed: ${error.message}`);
      if (error.response) {
        return {
          status: error.response.status,
          error: error.message,
          data: error.response.data
        };
      }
      throw error;
    });
  }

  private async handleGenerateCSV(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { filename, includeAllFields, selectedFields, delimiter = ',', includeHeaders = true, columns, useColumnMapping } = action.config;

    logger.info(`[WorkflowService] CSV Config: useColumnMapping=${useColumnMapping}, columnsCount=${columns?.length}`);

    let records: any[] = [];

    // Support for Column Mapping (columns: [{ header: string, value: string }])
    // Only use if useColumnMapping is explicitly true, OR if it's undefined but columns exist (legacy/migration support if needed, but safer to rely on flag if new UI uses it)
    if (useColumnMapping && columns && Array.isArray(columns) && columns.length > 0) {
      const record: Record<string, any> = {};
      columns.forEach(col => {
        // Resolve value using template engine (supports {{field}} and {{variable}})
        record[col.header] = this.resolveValueRaw(col.value, data, context);
      });
      records = [record];
    } else {
      // Legacy behavior: use selectedFields or includeAllFields
      let dataToExport = data;

      // Filter fields if not including all
      if (!includeAllFields && selectedFields && Array.isArray(selectedFields)) {
        dataToExport = {};
        selectedFields.forEach((field: string) => {
          if (data[field] !== undefined) {
            dataToExport[field] = data[field];
          }
        });
      }
      records = Array.isArray(dataToExport) ? dataToExport : [dataToExport];
    }

    try {
      // Auto-detect array fields to unwind
      const unwindFields: string[] = [];
      if (records.length > 0) {
        const firstRecord = records[0];
        Object.keys(firstRecord).forEach(key => {
          if (Array.isArray(firstRecord[key])) {
            unwindFields.push(key);
          }
        });
      }

      const opts: any = {
        delimiter,
        header: includeHeaders,
      };

      if (unwindFields.length > 0) {
        opts.transforms = [transforms.unwind({ paths: unwindFields })];
      }

      const parser = new Parser(opts);
      const csv = parser.parse(sanitizeCsvRecord(records));

      const safeFilename = (this.resolveValue(filename, data, context) || `export-${Date.now()}.csv`).replace(/[^a-z0-9.-]/gi, '_');

      const buffer = Buffer.from(csv);
      const document = await this.documentService.saveDocument(
        buffer,
        safeFilename,
        'text/csv',
        context?.userId,
        context?.tenantId,
        undefined,
        {
          submissionId: context?.variables?.submissionId,
          type: 'Submission'
        }
      );
      const { url, filename: key } = document;

      logger.info(`CSV generated and uploaded: ${safeFilename}`);

      // Resolve absolute path for local storage to ensure Nodemailer and other local tools can find it
      let filePath = key;
      if (process.env.STORAGE_DRIVER !== 's3' && !key.startsWith('http') && !path.isAbsolute(key)) {
        filePath = path.join(process.cwd(), 'uploads', key);
      }

      return {
        file: { path: filePath, filename: safeFilename, url, key },
        variables: { last_csv_url: url }
      };
    } catch (err) {
      logger.error('Error generating CSV', err);
      throw err;
    }
  }

  private async handleFTPUpload(action: WorkflowAction, data: any, context?: WorkflowContext) {
    let { host, port, username, password, path: remotePath, integrationId, secure, type = 'ftp', privateKey } = action.config;

    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration) {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
        host = config.host;
        port = config.port;
        username = config.username;
        password = config.password;
        secure = config.secure;
        privateKey = config.privateKey;
        type = integration.type === 'sftp_upload' ? 'sftp' : 'ftp';
        if (!remotePath && config.remotePath) remotePath = config.remotePath;
      }
    }

    if (!host || !username || (!password && !privateKey)) {
      throw new Error(`Missing ${type.toUpperCase()} credentials`);
    }

    await assertSafeExternalHost(host);

    // Determine file to upload
    let fileToUpload = null;
    if (context && context.files.length > 0) {
      fileToUpload = context.files[context.files.length - 1];
    }

    if (!fileToUpload) {
      throw new Error('No file to upload found in workflow context');
    }

    const remoteFilename = path.join(remotePath || '/', fileToUpload.filename).replace(/\\/g, '/');

    if (type === 'sftp') {
      const sftp = new SftpClient();
      try {
        logger.info(`[WorkflowService] Connecting to SFTP ${host}:${port || 22}`);
        await sftp.connect({
          host,
          port: port ? parseInt(port) : 22,
          username,
          password: password || undefined,
          privateKey: privateKey || undefined,
        });

        // Get content as stream or buffer
        let source: any;
        if (fileToUpload.url && (fileToUpload.url.startsWith('http') || fileToUpload.url.startsWith('https'))) {
          const response = await axios.get(fileToUpload.url, { responseType: 'arraybuffer' });
          source = Buffer.from(response.data);
        } else if (fileToUpload.path && fs.existsSync(fileToUpload.path)) {
          source = fs.createReadStream(fileToUpload.path);
        } else {
          throw new Error('File source not available for SFTP upload');
        }

        await sftp.put(source, remoteFilename);
        logger.info(`File uploaded to SFTP: ${remoteFilename}`);
        return { success: true, path: remoteFilename };
      } catch (err: any) {
        logger.error(`SFTP upload failed: ${err.message}`);
        throw err;
      } finally {
        await sftp.end();
      }
    } else {
      const client = new ftp.Client();
      try {
        await client.access({
          host,
          port: port ? parseInt(port) : 21,
          user: username,
          password,
          secure: secure === true || secure === 'true'
        });

        // Determine source stream/buffer
        if (fileToUpload.url && (fileToUpload.url.startsWith('http') || fileToUpload.url.startsWith('https'))) {
          // Fetch from URL
          logger.info(`Fetching file from URL for FTP upload: ${fileToUpload.url}`);
          const url = fileToUpload.url;
          const response = await WorkflowService.ftpFetchBreaker.execute(async () => {
            return await axios.get(url, { responseType: 'stream' });
          });
          await client.uploadFrom(response.data, remoteFilename);
        } else if (fileToUpload.path && fs.existsSync(fileToUpload.path)) {
          // Fallback to local file
          await client.uploadFrom(fileToUpload.path, remoteFilename);
        } else if (fileToUpload.key) {
          let url = this.storageService.getUrl(fileToUpload.key);

          const appUrl = process.env.NEXT_PUBLIC_API_URL || process.env.BACKEND_URL || process.env.API_URL || 'http://localhost:3001/api';
          if (url.startsWith(appUrl)) {
            url = url.replace(appUrl, '');
          }

          if (url.startsWith('/')) {
            let localPath;
            if (url.startsWith('/api/workflows/download/')) {
              const filename = url.replace('/api/workflows/download/', '');
              localPath = path.join(process.cwd(), 'uploads', filename);
            } else {
              localPath = path.join(process.cwd(), url);
            }

            if (fs.existsSync(localPath)) {
              await client.uploadFrom(localPath, remoteFilename);
            } else {
              const explicitPath = path.join(process.cwd(), 'uploads', path.basename(url));
              if (fs.existsSync(explicitPath)) {
                await client.uploadFrom(explicitPath, remoteFilename);
              } else {
                throw new Error(`Local file not found for FTP upload: ${localPath}`);
              }
            }
          } else if (url.startsWith('http')) {
            const response = await axios.get(url, { responseType: 'stream' });
            await client.uploadFrom(response.data, remoteFilename);
          }
        } else {
          throw new Error('File source not available (no URL, local path, or key)');
        }

        logger.info(`File uploaded to FTP: ${remoteFilename}`);
        return { success: true, path: remoteFilename };
      } catch (err: any) {
        logger.error(`FTP upload failed: ${err.message}`);
        throw err;
      } finally {
        client.close();
      }
    }
  }

  private async handleSendEmail(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { to, subject, body, includeAttachments, attachmentSources, integrationId } = action.config;

    if (!to || !subject || !body) throw new Error('Missing email details');

    // Basic template replacement
    const resolve = (str: string) => this.resolveValue(str, data, context);

    const resolvedTo = resolve(to);
    const resolvedSubject = resolve(subject);
    const resolvedBody = resolve(body);

    let transporter: nodemailer.Transporter | null = null;
    let fromEmail = process.env.SMTP_FROM || 'noreply@example.com';
    let fromName = process.env.SMTP_FROM_NAME || 'System';

    // 1. Resolve Integration if provided
    if (integrationId && integrationId !== 'default') {
      const integration = await integrationRepository.findById(integrationId);
      if (integration) {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;

        if (integration.type === 'smtp') {
          transporter = nodemailer.createTransport({
            host: config.host,
            port: parseInt(config.port || '587'),
            secure: config.secure === true || config.secure === 'true',
            auth: {
              user: config.username,
              pass: config.password
            }
          });
          if (config.fromEmail) fromEmail = config.fromEmail;
          if (config.fromName) fromName = config.fromName;

        } else if (integration.type === 'gmail') {
          // Gmail OAuth2 via Nodemailer
          transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
              type: 'OAuth2',
              user: config.fromEmail,
              clientId: config.clientId,
              clientSecret: config.clientSecret,
              refreshToken: config.refreshToken
            }
          });
          if (config.fromEmail) fromEmail = config.fromEmail;

        } else if (integration.type === 'microsoft') {
          // Microsoft Graph API
          // This is different from nodemailer, so we handle it separately and return
          try {
            await this.sendMicrosoftEmail(config, resolvedTo, resolvedSubject, resolvedBody, context, includeAttachments, attachmentSources);
            return { sent: true, provider: 'microsoft' };
          } catch (err: any) {
            logger.error('[WorkflowService] Microsoft Email Failed', err);
            throw new Error(`Microsoft Email Failed: ${err.message}`);
          }
        }
      }
    }

    // 2. Fallback to Default SMTP if no transporter yet (and not Microsoft)
    if (!transporter) {
      // Check if SMTP is configured
      if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
        logger.warn(`[WorkflowService] SMTP not configured. MOCKING email send.`);
        logger.info(`[MOCK EMAIL] To: ${resolvedTo}`);
        logger.info(`[MOCK EMAIL] Subject: ${resolvedSubject}`);
        logger.info(`[MOCK EMAIL] Body: ${resolvedBody}`);

        return {
          sent: true,
          mocked: true,
          details: { to: resolvedTo, subject: resolvedSubject }
        };
      }

      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.ethereal.email',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
    }

    // 3. Prepare Attachments
    let attachments: any[] = [];

    if (context?.files) {
      if (attachmentSources && Array.isArray(attachmentSources) && attachmentSources.length > 0) {
        attachments = context.files
          .filter(f => f.sourceActionId && attachmentSources.includes(f.sourceActionId))
          .map(f => ({ path: f.path, filename: f.filename }));
      } else if (includeAttachments) {
        attachments = context.files.map(f => ({ path: f.path, filename: f.filename }));
      }
    }

    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: resolvedTo,
      subject: resolvedSubject,
      html: resolvedBody,
      text: resolvedBody.replace(/<[^>]*>?/gm, ''), // Strip HTML for text version
      attachments
    });

    logger.info(`Message sent: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  }

  private async sendMicrosoftEmail(config: any, to: string, subject: string, body: string, context?: WorkflowContext, includeAttachments?: boolean, attachmentSources?: string[]) {
    const { tenantId, clientId, clientSecret, fromEmail } = config;

    // 1. Get Access Token (Client Credentials Flow)
    // Note: For "me" access we need Delegated permissions and a refresh token. 
    // If using Client Credentials, we must send as a user in the org (fromEmail).

    const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    const tokenData = new URLSearchParams();
    tokenData.append('client_id', clientId);
    tokenData.append('client_secret', clientSecret);
    tokenData.append('scope', 'https://graph.microsoft.com/.default');
    tokenData.append('grant_type', 'client_credentials');

    const tokenRes = await axios.post(tokenUrl, tokenData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    const accessToken = tokenRes.data.access_token;

    // 2. Prepare Attachments
    const attachments: any[] = [];
    if (context?.files) {
      let filesToAttach: typeof context.files = [];
      if (attachmentSources && Array.isArray(attachmentSources) && attachmentSources.length > 0) {
        filesToAttach = context.files.filter(f => f.sourceActionId && attachmentSources.includes(f.sourceActionId));
      } else if (includeAttachments) {
        filesToAttach = context.files;
      }

      for (const f of filesToAttach) {
        try {
          const content = fs.readFileSync(f.path, { encoding: 'base64' });
          attachments.push({
            "@odata.type": "#microsoft.graph.fileAttachment",
            "name": f.filename,
            "contentBytes": content
          });
        } catch (e) {
          logger.warn(`[WorkflowService] Failed to read attachment ${f.path} for Microsoft Email: ${e}`);
        }
      }
    }

    // 3. Send Mail
    const sendUrl = `https://graph.microsoft.com/v1.0/users/${fromEmail}/sendMail`;

    const emailPayload = {
      message: {
        subject: subject,
        body: {
          contentType: "HTML",
          content: body
        },
        toRecipients: [
          {
            emailAddress: {
              address: to
            }
          }
        ],
        attachments: attachments.length > 0 ? attachments : undefined
      },
      saveToSentItems: "false"
    };

    await axios.post(sendUrl, emailPayload, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    logger.info(`[WorkflowService] Microsoft Email sent to ${to}`);
  }

  private async handleWebhookMessage(action: WorkflowAction, data: any, context?: WorkflowContext) {
    let { webhookUrl, message, integrationId, data: payloadData } = action.config;

    // Prefer payloadData (from 'data' field in UI) over 'message'
    let messageContent = payloadData || message;

    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration) {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;

        if (integration.type === 'slack' && config.botToken) {
          // Slack Bot Token Flow
          const resolvedJson = this.resolveValue(messageContent || '{}', data, context);
          let payload: any = {};
          try {
            payload = JSON.parse(resolvedJson);
          } catch (e) {
            // If not JSON, treat as text property
            payload = { text: resolvedJson };
          }

          await WorkflowService.slackBreaker.execute(async () => {
            return await axios.post('https://slack.com/api/chat.postMessage', payload, {
              headers: {
                Authorization: `Bearer ${config.botToken}`,
                'Content-Type': 'application/json'
              }
            });
          });
          return;
        }

        if (config.webhookUrl) webhookUrl = config.webhookUrl;
        else if (config.url) webhookUrl = config.url;
      }
    }

    if (!webhookUrl) throw new Error('Missing webhook URL');

    const resolvedMessage = this.resolveValue(messageContent || '', data, context);

    // Attempt to parse as JSON for flexible webhook payloads
    let payload: any = { text: resolvedMessage, content: resolvedMessage };
    try {
      const json = JSON.parse(resolvedMessage);
      if (typeof json === 'object') {
        payload = json;
      }
    } catch (e) {
      // Not JSON, send as text wrapper
    }

    await assertSafeExternalUrl(webhookUrl);
    await WorkflowService.webhookBreaker.execute(async () => {
      return await axios.post(webhookUrl, payload, { maxRedirects: 0 });
    });
  }

  private async handleTelegramNotification(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { chatId, message, integrationId } = action.config;

    let botToken: string | undefined;
    let targetChatId = this.resolveValue(chatId, data, context);
    let resolvedMessage = this.resolveValue(message, data, context);

    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration && integration.type === 'telegram') {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
        botToken = config.botToken;
      }
    }

    if (!botToken) throw new Error('Telegram Bot Token not configured (Integration required)');
    if (!targetChatId) throw new Error('Telegram Chat ID not provided');

    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    const payload = {
      chat_id: targetChatId,
      text: resolvedMessage,
      parse_mode: 'HTML'
    };

    await axios.post(url, payload);
    logger.info(`[WorkflowService] Telegram notification sent to ${targetChatId}`);
  }

  private async handleWhatsAppNotification(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { to, templateName, languageCode = 'en_US', integrationId, message } = action.config;

    let accessToken: string | undefined;
    let phoneNumberId: string | undefined;
    let targetPhone = this.resolveValue(to, data, context);

    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration && integration.type === 'whatsapp') {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
        accessToken = config.accessToken;
        phoneNumberId = config.phoneNumberId;
      }
    }

    if (!accessToken || !phoneNumberId) throw new Error('WhatsApp configuration missing (Integration required)');
    if (!targetPhone) throw new Error('WhatsApp recipient phone not provided');

    const url = `https://graph.facebook.com/v17.0/${phoneNumberId}/messages`;

    // Support both template messages and free-text (if session is open)
    let payload: any;
    if (templateName) {
      payload = {
        messaging_product: "whatsapp",
        to: targetPhone,
        type: "template",
        template: {
          name: templateName,
          language: { code: languageCode }
        }
      };
    } else {
      const resolvedMessage = this.resolveValue(message, data, context);
      payload = {
        messaging_product: "whatsapp",
        to: targetPhone,
        type: "text",
        text: { body: resolvedMessage }
      };
    }

    await axios.post(url, payload, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });
    logger.info(`[WorkflowService] WhatsApp notification sent to ${targetPhone}`);
  }

  private async handleOutlookOperation(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { operation = 'send_email', integrationId } = action.config;

    if (!integrationId) throw new Error('Outlook operation requires a Microsoft integration');

    const integration = await integrationRepository.findById(integrationId);
    if (!integration || integration.type !== 'microsoft') {
      throw new Error('Invalid Microsoft integration');
    }

    const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;

    switch (operation) {
      case 'send_email':
        const { to, subject, body } = action.config;
        const resolvedTo = this.resolveValue(to, data, context);
        const resolvedSubject = this.resolveValue(subject, data, context);
        const resolvedBody = this.resolveValue(body, data, context);
        return await this.sendMicrosoftEmail(config, resolvedTo, resolvedSubject, resolvedBody, context, action.config.includeAttachments, action.config.attachmentSources);

      default:
        throw new Error(`Outlook operation ${operation} not yet implemented in backend`);
    }
  }

  private async handleGenerateDocument(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { templateFile, templateName, mappings } = action.config;

    logger.info(`[GenerateDocument] Starting for action ${action.id}. Template: ${templateName}`);

    if (!templateFile) {
      logger.error('[GenerateDocument] No template file provided in config');
      throw new Error('No template file provided');
    }

    // Prepare data for substitution
    const substitutionData: Record<string, any> = {};
    if (mappings) {
      for (const [key, value] of Object.entries(mappings)) {
        const strValue = String(value);

        // 1. Expression (starts with =)
        if (strValue.startsWith('=')) {
          substitutionData[key] = this.evaluateExpression(strValue.substring(1), data, context);
        }
        // 2. Template (contains {{ }})
        else if (strValue.includes('{{')) {
          // Check for exact match like "{{variable}}" to preserve types (Arrays, Objects)
          const exactMatch = strValue.match(/^\{\{\s*([^}]+)\s*\}\}$/);
          if (exactMatch) {
            const varKey = exactMatch[1].trim();
            let val = this.getNestedValue(data, varKey);
            if ((val === undefined || val === null) && context?.variables) {
              val = this.getNestedValue(context.variables, varKey);
            }
            substitutionData[key] = val;
          } else {
            substitutionData[key] = this.resolveValueRaw(strValue, data, context);
          }
        }
        // 3. Direct Field Access
        else {
          const rawValue = this.getNestedValue(data, strValue);

          if (rawValue !== undefined && rawValue !== null) {
            substitutionData[key] = rawValue;
          } else {
            // 4. Fallback: try context variables or treat as simple field name
            // We wrap in {{}} to use resolveValue's lookup logic
            substitutionData[key] = this.resolveValueRaw(`{{${strValue}}}`, data, context);
          }
        }
      }
    } else {
      // Fallback: use all data if no mapping provided
      Object.assign(substitutionData, data);
    }

    // Add context variables
    if (context?.variables) {
      Object.assign(substitutionData, context.variables);
    }

    logger.info(`[GenerateDocument] Substitution Data keys: ${Object.keys(substitutionData).join(', ')}`);

    try {
      // Handle base64 string with or without prefix
      let base64Data = templateFile;
      if (templateFile.includes(',')) {
        base64Data = templateFile.split(',')[1];
      }
      const buffer = Buffer.from(base64Data, 'base64');

      // Determine format from templateName
      let format: DocGenFormat = 'txt';
      if (templateName) {
        const ext = path.extname(templateName).toLowerCase().substring(1);
        if (['docx', 'pdf', 'html', 'txt', 'json', 'xml', 'md'].includes(ext)) {
          format = ext as DocGenFormat;
        }
      }

      logger.info(`[GenerateDocument] Using Aspose-like DocGenKernel API for format: ${format}`);

      // Use Aspose-like API: Load -> Save
      const doc = docGenKernel.load(buffer, format, templateName || 'document');

      // Discover variables (optional, could be used for validation)
      const discoveredVars = await doc.getVariables();
      logger.info(`[GenerateDocument] Discovered variables in template: ${discoveredVars.join(', ')}`);

      const result = await doc.save(substitutionData, {
        tenantId: context?.tenantId,
        userId: context?.userId,
        submissionId: context?.variables?.submissionId,
        filename: `generated-${Date.now()}-${templateName}`
      });

      logger.info(`[GenerateDocument] Success! Document generated and uploaded: ${result.filename}`);

      // Resolve absolute path for local storage
      let filePath = result.key;
      if (process.env.STORAGE_DRIVER !== 's3' && !result.key.startsWith('http') && !path.isAbsolute(result.key)) {
        filePath = path.join(process.cwd(), 'uploads', result.key);
      }

      return {
        file: {
          path: filePath,
          filename: result.filename,
          url: result.url,
          key: result.key
        },
        variables: {
          last_document_url: result.url,
          _debug_doc_keys: Object.keys(substitutionData)
        }
      };
    } catch (err) {
      logger.error('[GenerateDocument] Error generating document:', err);
      throw err;
    }

    return { executed: false };
  }

  private async handleSalesforceAction(
    action: WorkflowAction,
    data: any,
    submission: FormSubmissionEntity | null,
    context?: WorkflowContext
  ) {
    let { instanceUrl, clientId, clientSecret, username, password, objectType, objectName, fieldMapping, integrationId, operation, recordId, externalIdField, externalIdValue, soqlQuery, targetVariable, data: dataPayload } = action.config;

    // Alias objectName to objectType (frontend uses objectName)
    objectType = objectType || objectName;

    // Default operation to 'create' for backward compatibility
    operation = operation || 'create';

    let access_token: string;
    let baseUrl: string;

    // Fetch integration if ID provided
    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration && integration.type === 'salesforce') {
        const config = JSON.parse(integration.config);

        // Use integration service to get fresh token
        // We can't import integrationService directly if it causes circular dependency, 
        // but assuming we can or we duplicate the token logic here.
        // Ideally: access_token = await integrationService.getSalesforceAccessToken(config);
        // For now, let's duplicate the refresh logic to be safe or try to import if available.
        // Actually, integration.service.ts is already imported as type? No, let's use the repository to get config and refresh manually.

        if (!config.refresh_token) {
          throw new Error('Salesforce integration is not connected (missing refresh token). Please reconnect in Integrations settings.');
        }

        instanceUrl = config.instanceUrl;

        // Refresh Token Flow
        let isSandbox = config.environment === 'sandbox';

        // If submission is in test mode, force sandbox environment for safety
        if (submission?.isTest) {
          logger.info(`[WorkflowService] Submission is in Test Mode, forcing Salesforce sandbox environment.`);
          isSandbox = true;
        }

        const authHost = isSandbox ? 'https://test.salesforce.com' : 'https://login.salesforce.com';
        const tokenUrl = `${authHost}/services/oauth2/token`;

        const params = new URLSearchParams();
        params.append('grant_type', 'refresh_token');
        params.append('client_id', config.clientId);
        params.append('client_secret', config.clientSecret);
        params.append('refresh_token', config.refresh_token);

        try {
          const tokenResponse = await WorkflowService.salesforceBreaker.execute(async () => {
            return await axios.post(tokenUrl, params, {
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            });
          });
          access_token = tokenResponse.data.access_token;
          // Update instance URL if changed
          if (tokenResponse.data.instance_url) {
            instanceUrl = tokenResponse.data.instance_url;
          }
        } catch (err: any) {
          logger.error('Failed to refresh Salesforce token', err.response?.data || err.message);
          throw new Error('Failed to authenticate with Salesforce. Please check integration settings.');
        }

      } else {
        throw new Error('Integration not found or not of type Salesforce');
      }
    } else {
      // Fallback to legacy config (if any) or error
      if (!instanceUrl || !clientId || !clientSecret || !username || !password) {
        throw new Error('Missing Salesforce configuration (Integration ID required)');
      }
      // Legacy password flow (Removed support but keeping error for clarity)
      throw new Error('Legacy password authentication is no longer supported. Please use an Integration ID.');
    }

    const apiVersion = 'v58.0';
    baseUrl = `${instanceUrl}/services/data/${apiVersion}`;

    // 2. Prepare Data (Map fields or use JSON payload)
    let recordData = {};
    if (dataPayload) {
      // Resolve variables in the JSON string
      const resolvedJson = this.resolveValue(dataPayload, data, context);
      try {
        recordData = JSON.parse(resolvedJson);
      } catch (e: any) {
        throw new Error('Invalid JSON in Data Fields: ' + e.message);
      }
    } else {
      // Legacy field mapping
      recordData = this.mapFields(fieldMapping, data);
    }

    // 3. Execute Operation
    logger.info(`Executing Salesforce ${operation} on ${objectType}...`);

    let response;
    switch (operation) {
      case 'create':
        if (!objectType) throw new Error('Object Type is required for Create');
        response = await WorkflowService.salesforceBreaker.execute(async () => {
          return await axios.post(
            `${baseUrl}/sobjects/${objectType}`,
            recordData,
            { headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' } }
          );
        });
        logger.info(`Salesforce record created: ${response.data.id}`);
        return { variables: { salesforce_id: response.data.id, salesforce_response: response.data } };

      case 'update':
        if (!objectType) throw new Error('Object Type is required for Update');
        // Resolve recordId from data if it's a variable or template
        const resolvedRecordId = this.resolveValue(recordId, data, context);
        if (!resolvedRecordId) throw new Error('Record ID is required for Update');

        await WorkflowService.salesforceBreaker.execute(async () => {
          return await axios.patch(
            `${baseUrl}/sobjects/${objectType}/${resolvedRecordId}`,
            recordData,
            { headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' } }
          );
        });
        logger.info(`Salesforce record updated: ${resolvedRecordId}`);
        return { variables: { salesforce_id: resolvedRecordId } };

      case 'upsert':
        if (!objectType) throw new Error('Object Type is required for Upsert');
        if (!externalIdField) throw new Error('External ID Field is required for Upsert');
        const resolvedExternalId = this.resolveValue(externalIdValue, data, context);
        if (!resolvedExternalId) throw new Error('External ID Value is required for Upsert');

        await WorkflowService.salesforceBreaker.execute(async () => {
          return await axios.patch(
            `${baseUrl}/sobjects/${objectType}/${externalIdField}/${resolvedExternalId}`,
            recordData,
            { headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' } }
          );
        });
        logger.info(`Salesforce record upserted: ${resolvedExternalId}`);
        return { variables: { salesforce_external_id: resolvedExternalId } };

      case 'delete':
        if (!objectType) throw new Error('Object Type is required for Delete');
        const idToDelete = this.resolveValue(recordId, data, context);
        if (!idToDelete) throw new Error('Record ID is required for Delete');

        await WorkflowService.salesforceBreaker.execute(async () => {
          return await axios.delete(
            `${baseUrl}/sobjects/${objectType}/${idToDelete}`,
            { headers: { Authorization: `Bearer ${access_token}` } }
          );
        });
        logger.info(`Salesforce record deleted: ${idToDelete}`);
        return { variables: { salesforce_deleted_id: idToDelete } };

      case 'get':
        if (!objectType) throw new Error('Object Type is required for Get');
        const idToGet = this.resolveValue(recordId, data, context);
        if (!idToGet) throw new Error('Record ID is required for Get');

        response = await WorkflowService.salesforceBreaker.execute(async () => {
          return await axios.get(
            `${baseUrl}/sobjects/${objectType}/${idToGet}`,
            { headers: { Authorization: `Bearer ${access_token}` } }
          );
        });
        logger.info(`Salesforce record retrieved: ${idToGet}`);

        if (targetVariable) {
          return { variables: { [targetVariable]: response.data } };
        }
        return { variables: { salesforce_record: response.data } };

      case 'select':
        const query = this.resolveValue(soqlQuery, data, context);
        if (!query) throw new Error('SOQL Query is required for Select');

        response = await WorkflowService.salesforceBreaker.execute(async () => {
          return await axios.get(
            `${baseUrl}/query`,
            {
              params: { q: query },
              headers: { Authorization: `Bearer ${access_token}` }
            }
          );
        });
        logger.info(`Salesforce query executed. Records found: ${response.data.totalSize}`);

        if (targetVariable) {
          return { variables: { [targetVariable]: response.data.records } };
        }
        return { variables: { salesforce_records: response.data.records } };

      default:
        throw new Error(`Unsupported Salesforce operation: ${operation}`);
    }
  }

  private evaluateExpression(expression: string, data: any, context?: WorkflowContext): any {
    try {
      // 1. Replace {{variable}} pattern with QUOTED values
      let processedExpr = expression.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, key) => {
        key = key.trim();
        let val = this.getNestedValue(data, key);
        if ((val === undefined || val === null) && context?.variables) {
          val = this.getNestedValue(context.variables, key);
        }

        if (val === undefined || val === null) return '0';

        // Check number
        if (typeof val === 'number') return String(val);
        if (!isNaN(Number(val)) && val !== '') return String(val);

        return `"${val}"`;
      });

      // 2. Replace known field names if used without braces
      // Combine data and context variables
      const allData = { ...data, ...(context?.variables || {}) };
      const keys = Object.keys(allData).sort((a, b) => b.length - a.length);

      keys.forEach(key => {
        // Regex to match whole word
        if (processedExpr.includes(key)) {
          const val = allData[key];
          // Quote strings if not already quoted
          const isNum = typeof val === 'number' || (!isNaN(Number(val)) && val !== '');
          const replacement = isNum ? val : `"${val}"`;

          processedExpr = processedExpr.replace(new RegExp(`\\b${key}\\b`, 'g'), String(replacement));
        }
      });

      // Evaluate
      // eslint-disable-next-line no-new-func
      const func = new Function('return ' + processedExpr);
      return func();
    } catch (error) {
      logger.warn(`Expression evaluation failed: ${expression}`, { error });
      return null;
    }
  }

  private resolveValueRaw(value: string, data: any, context?: WorkflowContext): any {
    if (!value) return null;

    // Handle {{variable}} syntax for raw object retrieval
    const match = value.match(/^\{\{([^}]+)\}\}$/);
    if (match) {
      const key = match[1].trim();

      // Handle explicit 'variables.' prefix
      if (key.startsWith('variables.')) {
        const varKey = key.substring(10);
        const val = this.getNestedValue(context?.variables, varKey);
        return val;
      }

      // Check data first
      let val = this.getNestedValue(data, key);

      // If not found in data, check variables
      if ((val === undefined || val === null) && context?.variables) {
        val = this.getNestedValue(context.variables, key);
      }

      return val;
    }

    // Fallback to string resolution if not a simple variable reference
    return this.resolveValue(value, data, context);
  }

  private resolveValue(value: string, data: any, context?: WorkflowContext): string {
    if (!value) return '';
    // Template replacement {{field}} or {{nested.field}}
    return value.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
      key = key.trim();

      // Handle explicit 'variables.' prefix
      if (key.startsWith('variables.')) {
        const varKey = key.substring(10);
        const val = this.getNestedValue(context?.variables, varKey);
        return val !== undefined && val !== null ? String(val) : '';
      }

      // Check data first
      let val = this.getNestedValue(data, key);

      // If not found in data, check variables
      if ((val === undefined || val === null) && context?.variables) {
        val = this.getNestedValue(context.variables, key);
      }

      if (val !== undefined && val !== null) {
        if (typeof val === 'object') return JSON.stringify(val);
        return String(val);
      }
      return '';
    });
  }

  private getNestedValue(obj: any, path: string): any {
    if (!path) return undefined;
    return path.split('.').reduce((acc, part) => acc && acc[part], obj);
  }

  private setNestedValue(obj: any, path: string, value: any): void {
    const parts = path.split('.');
    let current = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current[part] || typeof current[part] !== 'object') {
        current[part] = {};
      }
      current = current[part];
    }
    current[parts[parts.length - 1]] = value;
  }

  private mapFields(fieldMapping: any, data: any): Record<string, any> {
    if (!fieldMapping) return {};

    // fieldMapping is likely an array or object from the frontend
    // Assuming format: { "crmField": "formField" } or { "crm.nested": "form.nested" }

    let mapping: Record<string, string> = {};
    if (typeof fieldMapping === 'string') {
      try {
        mapping = JSON.parse(fieldMapping);
      } catch (e) {
        logger.warn('Invalid field mapping JSON');
        return {};
      }
    } else {
      mapping = fieldMapping;
    }

    const result: Record<string, any> = {};

    for (const [crmField, formField] of Object.entries(mapping)) {
      // Support nested keys e.g. "address.city" -> "MailingCity"
      const value = this.getNestedValue(data, formField as string);

      if (value !== undefined) {
        this.setNestedValue(result, crmField, value);
      }
    }

    return result;
  }
  private async handleDynamicsAction(action: WorkflowAction, data: any, context?: WorkflowContext) {
    let { resourceUrl, tenantId, clientId, clientSecret, entityName, objectName, fieldMapping, integrationId, operation, recordId, odataQuery, targetVariable, data: dataPayload } = action.config;

    // Alias objectName to entityName (frontend uses objectName)
    entityName = entityName || objectName;

    operation = operation || 'create';

    // Fetch integration if ID provided
    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration && integration.type === 'dynamics') {
        const config = JSON.parse(integration.config);
        resourceUrl = config.resourceUrl;
        tenantId = config.tenantId;
        clientId = config.clientId;
        clientSecret = config.clientSecret;
      }
    }

    if (!resourceUrl || !tenantId || !clientId || !clientSecret) {
      throw new Error('Missing Dynamics configuration');
    }

    // 1. Authenticate (Client Credentials Flow)
    logger.info('Authenticating with Dynamics 365...');
    const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    const params = new URLSearchParams();
    params.append('grant_type', 'client_credentials');
    params.append('client_id', clientId);
    params.append('client_secret', clientSecret);
    params.append('scope', `${resourceUrl}/.default`);

    const tokenResponse = await WorkflowService.microsoftBreaker.execute(async () => {
      return await axios.post(tokenUrl, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });
    });

    const { access_token } = tokenResponse.data;
    const baseUrl = `${resourceUrl}/api/data/v9.2`;

    // 2. Prepare Data
    let recordData = {};
    if (dataPayload) {
      const resolvedJson = this.resolveValue(dataPayload, data, context);
      try {
        recordData = JSON.parse(resolvedJson);
      } catch (e: any) {
        throw new Error('Invalid JSON in Data Fields: ' + e.message);
      }
    } else {
      recordData = this.mapFields(fieldMapping, data);
    }

    // 3. Execute Operation
    logger.info(`Executing Dynamics ${operation} on ${entityName}...`);

    let response;
    switch (operation) {
      case 'create':
        if (!entityName) throw new Error('Entity Name is required for Create');
        response = await WorkflowService.microsoftBreaker.execute(async () => {
          return await axios.post(
            `${baseUrl}/${entityName}`,
            recordData,
            {
              headers: {
                Authorization: `Bearer ${access_token}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
              }
            }
          );
        });
        logger.info(`Dynamics record created.`);
        return { variables: { dynamics_response: response.data } };

      case 'update':
      case 'upsert': // Dynamics supports upsert via PATCH if key is provided
        if (!entityName) throw new Error('Entity Name is required for Update/Upsert');
        const resolvedRecordId = this.resolveValue(recordId, data, context);
        if (!resolvedRecordId) throw new Error('Record ID (or Key) is required for Update/Upsert');

        await WorkflowService.microsoftBreaker.execute(async () => {
          return await axios.patch(
            `${baseUrl}/${entityName}(${resolvedRecordId})`,
            recordData,
            {
              headers: {
                Authorization: `Bearer ${access_token}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
              }
            }
          );
        });
        logger.info(`Dynamics record updated/upserted: ${resolvedRecordId}`);
        return { variables: { dynamics_id: resolvedRecordId } };

      case 'delete':
        if (!entityName) throw new Error('Entity Name is required for Delete');
        const idToDelete = this.resolveValue(recordId, data, context);
        if (!idToDelete) throw new Error('Record ID is required for Delete');

        await WorkflowService.microsoftBreaker.execute(async () => {
          return await axios.delete(
            `${baseUrl}/${entityName}(${idToDelete})`,
            { headers: { Authorization: `Bearer ${access_token}` } }
          );
        });
        logger.info(`Dynamics record deleted: ${idToDelete}`);
        return { variables: { dynamics_deleted_id: idToDelete } };

      case 'get':
        if (!entityName) throw new Error('Entity Name is required for Get');
        const idToGet = this.resolveValue(recordId, data, context);
        if (!idToGet) throw new Error('Record ID is required for Get');

        response = await WorkflowService.microsoftBreaker.execute(async () => {
          return await axios.get(
            `${baseUrl}/${entityName}(${idToGet})`,
            { headers: { Authorization: `Bearer ${access_token}` } }
          );
        });
        logger.info(`Dynamics record retrieved: ${idToGet}`);

        if (targetVariable) {
          return { variables: { [targetVariable]: response.data } };
        }
        return { variables: { dynamics_record: response.data } };

      case 'select':
        if (!entityName) throw new Error('Entity Name is required for Select');
        const query = this.resolveValue(odataQuery, data, context); // e.g. ?$filter=firstname eq 'John'

        response = await WorkflowService.microsoftBreaker.execute(async () => {
          return await axios.get(
            `${baseUrl}/${entityName}${query}`,
            { headers: { Authorization: `Bearer ${access_token}` } }
          );
        });
        logger.info(`Dynamics query executed. Records found: ${response.data.value?.length}`);

        if (targetVariable) {
          return { variables: { [targetVariable]: response.data.value } };
        }
        return { variables: { dynamics_records: response.data.value } };

      default:
        throw new Error(`Unsupported Dynamics operation: ${operation}`);
    }
  }

  private async handleGeneratePDF(action: WorkflowAction, data: any, context?: WorkflowContext) {
    const { filename, content } = action.config;

    const resolvedFilename = (this.resolveValue(filename, data, context) || `document-${Date.now()}.pdf`).replace(/[^a-z0-9.-]/gi, '_');
    const resolvedContent = this.resolveValue(content || '', data, context);

    try {
      // Prepare data for generation
      const genData = { content: resolvedContent, ...data };

      const result = await docGenKernel.generate(
        {
          name: resolvedFilename,
          buffer: Buffer.from([]), // PdfEngine for kernel doesn't need a template for scratch generation
          format: 'pdf'
        },
        genData,
        {
          tenantId: context?.tenantId,
          userId: context?.userId,
          filename: resolvedFilename
        }
      );

      // Memory cleanup: explicitly clear large data reference
      // @ts-ignore
      genData = null;

      logger.info(`PDF generated and uploaded: ${resolvedFilename}`);
      return {
        file: {
          path: result.key,
          filename: resolvedFilename,
          url: result.url,
          key: result.key
        },
        variables: { last_pdf_url: result.url }
      };
    } catch (err) {
      logger.error('Error generating PDF', err);
      // Wrap error to ensure it's caught by the workflow engine instead of crashing
      throw err instanceof Error ? err : new Error(`PDF Generation failed: ${String(err)}`);
    }
  }

  private async handleSupabaseAction(action: WorkflowAction, data: any, context?: WorkflowContext) {
    let {
      integrationId,
      host,
      serviceRoleSecret,
      operation,
      table,
      tableName,
      payload,
      data: configData,
      filters,
      filter: configFilter,
      targetVariable,
      responseVariable
    } = action.config;

    // Map frontend fields to backend internal names
    const resolvedTable = this.resolveValue(tableName || table, data, context);
    const resolvedTargetVar = responseVariable || targetVariable;
    const rawPayload = configData || payload;
    const rawFilter = configFilter || filters;

    // Determine operation from action type if not explicitly set
    if (!operation) {
      if (action.type === 'supabase_create_row') operation = 'insert';
      else if (action.type === 'supabase_get_row') operation = 'select';
      else if (action.type === 'supabase_get_many_rows') operation = 'select';
      else if (action.type === 'supabase_update_row') operation = 'update';
      else if (action.type === 'supabase_delete_row') operation = 'delete';
    }

    let supabaseUrl = host;
    let supabaseKey = serviceRoleSecret;

    // 1. Fetch credentials from integration if provided
    if (integrationId) {
      const integration = await integrationRepository.findById(integrationId);
      if (integration && integration.type === 'supabase') {
        const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
        supabaseUrl = config.url || config.host;
        supabaseKey = config.serviceRoleSecret || config.anonKey;

        logger.info(`[WorkflowService] Using managed Supabase integration: ${integration.name}`);
      } else {
        throw new Error(`Supabase integration ${integrationId} not found or invalid type`);
      }
    }

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Supabase URL and Service Role Key are required');
    }

    if (!resolvedTable) throw new Error('Supabase table name is required');

    const baseUrl = supabaseUrl.replace(/\/$/, '');
    await assertSafeExternalUrl(baseUrl);

    // 2. Prepare payload
    let resolvedPayload = {};
    if (rawPayload) {
      const payloadStr = typeof rawPayload === 'string' ? rawPayload : JSON.stringify(rawPayload);
      const resolvedPayloadStr = this.resolveValue(payloadStr, data, context);
      try {
        resolvedPayload = JSON.parse(resolvedPayloadStr);
      } catch (e) {
        throw new Error('Invalid JSON in Supabase payload: ' + (e as Error).message);
      }
    }

    // 3. Execute operation
    logger.info(`[WorkflowService] Executing Supabase ${operation} on ${resolvedTable}...`);

    let response;
    const headers = {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    };

    switch (operation) {
      case 'insert':
        response = await axios.post(`${baseUrl}/rest/v1/${resolvedTable}`, resolvedPayload, { headers });
        break;

      case 'update':
        if (!rawFilter || (Array.isArray(rawFilter) && rawFilter.length === 0)) {
          throw new Error('Update operation requires filters to prevent accidental full-table updates');
        }
        const updateParams = this.buildSupabaseFilters(rawFilter, data, context);
        response = await axios.patch(`${baseUrl}/rest/v1/${resolvedTable}`, resolvedPayload, {
          headers,
          params: updateParams
        });
        break;

      case 'upsert':
        response = await axios.post(`${baseUrl}/rest/v1/${resolvedTable}`, resolvedPayload, {
          headers: { ...headers, 'Prefer': 'resolution=merge-duplicates,return=representation' }
        });
        break;

      case 'select':
        const selectParams = this.buildSupabaseFilters(rawFilter, data, context);
        // Handle limit for get_many
        const limit = action.config.limit || (action.type === 'supabase_get_row' ? 1 : undefined);
        const params: any = { ...selectParams, select: action.config.select || '*' };
        if (limit) params.limit = limit;

        response = await axios.get(`${baseUrl}/rest/v1/${resolvedTable}`, {
          headers,
          params
        });
        break;

      case 'delete':
        if (!rawFilter || (Array.isArray(rawFilter) && rawFilter.length === 0)) {
          throw new Error('Delete operation requires filters');
        }
        const deleteParams = this.buildSupabaseFilters(rawFilter, data, context);
        response = await axios.delete(`${baseUrl}/rest/v1/${resolvedTable}`, {
          headers,
          params: deleteParams
        });
        break;

      default:
        throw new Error(`Unsupported Supabase operation: ${operation}`);
    }

    // Handle single row vs many rows for select
    let result = response.data;
    if (operation === 'select' && action.type === 'supabase_get_row' && Array.isArray(result)) {
      result = result[0] || null;
    }

    if (resolvedTargetVar) {
      return { variables: { [resolvedTargetVar]: result } };
    }
    return { variables: { supabase_result: result } };
  }

  private buildSupabaseFilters(filters: any, data: any, context?: WorkflowContext): Record<string, string> {
    const params: Record<string, string> = {};
    if (!filters) return params;

    // Handle string filter (e.g. "id=eq.123&status=eq.active")
    if (typeof filters === 'string') {
      const resolvedFilter = this.resolveValue(filters, data, context);
      const pairs = resolvedFilter.split('&');
      pairs.forEach(pair => {
        const [key, value] = pair.split('=');
        if (key && value) {
          params[key] = value;
        }
      });
      return params;
    }

    // Handle array of objects filter
    if (Array.isArray(filters)) {
      filters.forEach(f => {
        const field = f.field;
        const operator = f.operator || 'eq';
        const value = this.resolveValue(String(f.value), data, context);

        if (field && value !== undefined) {
          params[field] = `${operator}.${value}`;
        }
      });
    }

    return params;
  }

  async getExecutions(submissionId: string) {
    return await prisma.workflowExecution.findMany({
      where: { submissionId },
      orderBy: { startedAt: 'desc' }
    });
  }
}

export const workflowService = new WorkflowService();
