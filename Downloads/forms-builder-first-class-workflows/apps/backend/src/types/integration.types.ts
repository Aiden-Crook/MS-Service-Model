export interface IntegrationEntity {
  id: string;
  type: string;
  name: string;
  config: any; // JSON object
  userId: string;
  tenantId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateIntegrationRequest {
  type: string;
  name: string;
  config: Record<string, any>;
  tenantId?: string;
}

export interface UpdateIntegrationRequest {
  name?: string;
  config?: Record<string, any>;
}
