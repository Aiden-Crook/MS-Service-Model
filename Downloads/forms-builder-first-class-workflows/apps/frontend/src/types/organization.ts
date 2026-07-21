export interface Feature {
  id: string;
  name: string;
  key: string;
  description?: string;
  category?: string;
  isEnabled?: boolean;
  settings?: Record<string, any>;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  phoneNumber?: string;
  email?: string;
  supportEmail?: string;
  logo?: string;
  features?: Record<string, boolean>; // Legacy JSON features
  enabledFeatures?: Feature[]; // Structured features
  auditLogsEnabled?: boolean;
  maxForms?: number;
  maxSubmissions?: number;
  maxUsers?: number;
  maxWorkflows?: number;
  _count?: {
    tenants: number;
    users: number;
    forms: number;
    workflows: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  organizationId: string;
  features?: Record<string, boolean>; // Legacy JSON features
  logo?: string;
  phoneNumber?: string;
  email?: string;
  supportEmail?: string;
  customDomain?: string;
  companyName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  favicon?: string;
  ssoConfig?: {
    isEnabled: boolean;
    provider: string;
    clientId?: string;
    clientSecret?: string;
    issuerUrl?: string;
    authorizationUrl?: string;
    tokenUrl?: string;
    userInfoUrl?: string;
  };
  createdAt: string;
  updatedAt: string;
}
