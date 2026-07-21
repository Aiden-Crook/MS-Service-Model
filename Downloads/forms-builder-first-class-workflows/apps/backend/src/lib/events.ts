import { eventBus } from './event-bus';
import { logger } from '../utils/logger';

export type AppEventData = {
  'user.created': { userId: string; email: string; tenantId?: string };
  'user.updated': { userId: string; changes: Record<string, any>; tenantId?: string };
  'user.deleted': { userId: string; tenantId?: string };
  'user.login': { userId: string; ip: string; userAgent: string };
  'user.logout': { userId: string };
  
  'document.created': { documentId: string; title: string; userId: string; tenantId?: string };
  'document.updated': { documentId: string; changes: Record<string, any>; userId: string; tenantId?: string };
  'document.deleted': { documentId: string; userId: string; tenantId?: string };
  'document.shared': { documentId: string; sharedWith: string[]; userId: string; tenantId?: string };
  
  'form.created': { formId: string; title: string; userId: string; tenantId?: string };
  'form.updated': { formId: string; changes: Record<string, any>; userId: string; tenantId?: string };
  'form.submitted': { formId: string; submissionId: string; data: Record<string, any>; tenantId?: string };
  'form.deleted': { formId: string; userId: string; tenantId?: string };
  
  'folder.created': { folderId: string; name: string; parentId?: string; userId: string; tenantId?: string };
  'folder.updated': { folderId: string; changes: Record<string, any>; userId: string; tenantId?: string };
  'folder.deleted': { folderId: string; userId: string; tenantId?: string };
  
  'workflow.started': { workflowId: string; definitionId: string; userId: string; tenantId?: string };
  'workflow.completed': { workflowId: string; userId: string; tenantId?: string };
  'workflow.failed': { workflowId: string; error: string; userId: string; tenantId?: string };
  
  'approval.requested': { approvalId: string; approverId: string; requestedBy: string; tenantId?: string };
  'approval.approved': { approvalId: string; approverId: string; tenantId?: string };
  'approval.rejected': { approvalId: string; approverId: string; reason: string; tenantId?: string };
  
  'integration.synced': { integrationId: string; source: string; records: number; tenantId?: string };
  'integration.failed': { integrationId: string; source: string; error: string; tenantId?: string };
  
  'system.backup.created': { backupId: string; size: number; path: string };
  'system.backup.restored': { backupId: string; path: string };
  'system.error': { error: string; context?: Record<string, any> };
};

export type AppEventType = keyof AppEventData;

export function emitEvent<K extends AppEventType>(
  event: K,
  data: AppEventData[K],
  metadata?: Record<string, any>
): void {
  eventBus.emit(event, data, metadata);
  logger.debug('Event emitted', { event, data, metadata });
}

export function onEvent<K extends AppEventType>(
  event: K,
  handler: (data: AppEventData[K]) => void | Promise<void>
): () => void {
  return eventBus.on(event, async (data, metadata) => {
    try {
      await handler(data);
    } catch (error) {
      logger.error('Event handler error', error as Error, { event, data, metadata });
    }
  });
}

export function onceEvent<K extends AppEventType>(
  event: K,
  handler: (data: AppEventData[K]) => void | Promise<void>
): () => void {
  return eventBus.once(event, async (data, metadata) => {
    try {
      await handler(data);
    } catch (error) {
      logger.error('Event handler error', error as Error, { event, data, metadata });
    }
  });
}

export function getEventListeners(event: AppEventType): number {
  return eventBus.listenerCount(event);
}
