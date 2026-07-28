export interface Plugin {
  id: string;
  name: string;
  key: string;
  description: string;
  version: string;
  type: string;
  category: string;
  configSchema: any;
  scriptUrl: string;
  code?: string;
  manifest: any;
  isPublic: boolean;
  isVerified: boolean;
  organizationId: string | null;
  installations?: PluginInstallation[];
}

export interface PluginInstallation {
  id: string;
  pluginId: string;
  tenantId: string;
  settings: any;
  isEnabled: boolean;
}
