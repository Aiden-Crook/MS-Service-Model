'use client';

/**
 * OfflineService handles persistence of form schemas and submission data
 * when the user is offline. It provides mechanisms for queuing submissions
 * and syncing them once connectivity is restored.
 */

export interface QueuedSubmission {
  id: string;
  formId: string;
  data: Record<string, any>;
  timestamp: number;
  retryCount: number;
}

class OfflineService {
  private static instance: OfflineService;
  private STORAGE_KEYS = {
    SCHEMAS: 'offline_form_schemas',
    SUBMISSIONS: 'offline_submissions_queue',
  };

  private constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.syncSubmissions());
      // Check on startup
      if (navigator.onLine) {
        this.syncSubmissions();
      }
    }
  }

  static getInstance(): OfflineService {
    if (!OfflineService.instance) {
      OfflineService.instance = new OfflineService();
    }
    return OfflineService.instance;
  }

  /**
   * Caches a form schema for offline use
   */
  async cacheSchema(formId: string, schema: any): Promise<void> {
    const schemas = this.getStoredSchemas();
    schemas[formId] = {
      schema,
      timestamp: Date.now()
    };
    localStorage.setItem(this.STORAGE_KEYS.SCHEMAS, JSON.stringify(schemas));
  }

  /**
   * Retrieves a cached schema
   */
  getCachedSchema(formId: string): any | null {
    const schemas = this.getStoredSchemas();
    return schemas[formId]?.schema || null;
  }

  /**
   * Queues a submission for later syncing
   */
  async queueSubmission(formId: string, data: Record<string, any>): Promise<string> {
    const submissions = this.getQueuedSubmissions();
    const id = `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const submission: QueuedSubmission = {
      id,
      formId,
      data,
      timestamp: Date.now(),
      retryCount: 0
    };

    submissions.push(submission);
    localStorage.setItem(this.STORAGE_KEYS.SUBMISSIONS, JSON.stringify(submissions));
    
    return id;
  }

  /**
   * Gets all queued submissions
   */
  getQueuedSubmissions(): QueuedSubmission[] {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(this.STORAGE_KEYS.SUBMISSIONS);
    return stored ? JSON.parse(stored) : [];
  }

  /**
   * Attempts to sync all queued submissions
   */
  async syncSubmissions(): Promise<void> {
    if (typeof window === 'undefined' || !navigator.onLine) return;

    const submissions = this.getQueuedSubmissions();
    if (submissions.length === 0) return;

    // console.log(`[OfflineService] Attempting to sync ${submissions.length} submissions`);

    const remainingSubmissions: QueuedSubmission[] = [];

    for (const sub of submissions) {
      try {
        // We will need to import formsApi dynamically to avoid circular dependencies
        const { formsApi } = await import('./forms-api');
        await formsApi.submitForm(sub.formId, sub.data);
        // console.log(`[OfflineService] Successfully synced submission ${sub.id}`);
      } catch (error) {
        console.error(`[OfflineService] Failed to sync submission ${sub.id}:`, error);
        sub.retryCount++;
        if (sub.retryCount < 5) {
          remainingSubmissions.push(sub);
        }
      }
    }

    localStorage.setItem(this.STORAGE_KEYS.SUBMISSIONS, JSON.stringify(remainingSubmissions));
  }

  private getStoredSchemas(): Record<string, { schema: any, timestamp: number }> {
    if (typeof window === 'undefined') return {};
    const stored = localStorage.getItem(this.STORAGE_KEYS.SCHEMAS);
    return stored ? JSON.parse(stored) : {};
  }

  isOffline(): boolean {
    if (typeof window === 'undefined') return false;
    return !navigator.onLine;
  }
}

export const offlineService = OfflineService.getInstance();
