interface RequestContextData {
  correlationId: string;
  requestId: string;
  userId?: string;
  tenantId?: string;
  startTime: number;
  [key: string]: any;
}

class RequestContext {
  private static instance: RequestContext;
  private storage: Map<string, RequestContextData> = new Map();
  private currentContextId: string | null = null;

  private constructor() {}

  static getInstance(): RequestContext {
    if (!RequestContext.instance) {
      RequestContext.instance = new RequestContext();
    }
    return RequestContext.instance;
  }

  private generateId(): string {
    return crypto.randomUUID();
  }

  createContext(data?: Partial<RequestContextData>): string {
    const contextId = this.generateId();
    const contextData: RequestContextData = {
      correlationId: data?.correlationId || this.generateId(),
      requestId: data?.requestId || this.generateId(),
      startTime: Date.now(),
      ...data,
    };

    this.storage.set(contextId, contextData);
    this.currentContextId = contextId;

    return contextId;
  }

  getContext(): RequestContextData | null {
    if (!this.currentContextId) {
      return null;
    }

    return this.storage.get(this.currentContextId) || null;
  }

  updateContext(data: Partial<RequestContextData>): void {
    if (!this.currentContextId) {
      return;
    }

    const existing = this.storage.get(this.currentContextId);
    if (existing) {
      const updated = { ...existing, ...data };
      this.storage.set(this.currentContextId, updated);
    }
  }

  clearContext(): void {
    if (this.currentContextId) {
      this.storage.delete(this.currentContextId);
      this.currentContextId = null;
    }
  }

  getDuration(): number {
    const context = this.getContext();
    if (!context) {
      return 0;
    }
    return Date.now() - context.startTime;
  }

  setContext(contextId: string): boolean {
    if (this.storage.has(contextId)) {
      this.currentContextId = contextId;
      return true;
    }
    return false;
  }

  getMetadata(): Record<string, any> {
    const context = this.getContext();
    if (!context) {
      return {};
    }

    const { startTime, ...metadata } = context;
    return metadata;
  }
}

export const requestContext = RequestContext.getInstance();

export default requestContext;
