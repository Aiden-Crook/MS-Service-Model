import { pluginRepository } from '../repositories/plugin.repository';
import { AppError } from '../utils/AppError';
import * as ts from 'typescript';

export class PluginService {
  public compileCode(code: string): string {
    try {
      const result = ts.transpileModule(code, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.React,
        },
        reportDiagnostics: true
      });

      if (result.diagnostics && result.diagnostics.length > 0) {
        const errors = result.diagnostics.map(diagnostic => {
          if (diagnostic.file) {
            const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start!);
            const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
            return `Line ${line + 1}, Col ${character + 1}: ${message}`;
          }
          return ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
        });
        throw new Error(errors.join('\n'));
      }

      return result.outputText;
    } catch (e) {
      throw new AppError(`Compilation failed:\n${(e as Error).message}`, 400);
    }
  }

  async getAllPlugins(params: { scope: 'store' | 'mine'; organizationId: string | null; tenantId?: string; type?: string }) {
    return pluginRepository.findAll(params);
  }

  async getPluginById(id: string, viewer?: { organizationId: string | null; isSuperadmin: boolean }) {
    const plugin = await pluginRepository.findById(id, viewer);
    if (!plugin) {
      throw new AppError('Plugin not found', 404);
    }
    return plugin;
  }

  async getEnabledFormFieldPluginsForTenant(tenantId: string) {
    return pluginRepository.findEnabledForTenantPublic(tenantId);
  }

  async getInstalledPluginsForTenant(tenantId: string) {
    return pluginRepository.findInstalledForTenant(tenantId);
  }

  private assertShareable(effectiveType: string, effectiveIsPublic: boolean, organizationId: string | null) {
    // Only a tenant-owned (organizationId set) plugin can be shared, and only if it isn't
    // a form-field plugin - those are unsandboxed client-side script injection, so letting
    // one org's form-field plugin run inside another org's forms isn't safe yet.
    if (effectiveIsPublic && organizationId !== null && effectiveType === 'form-field') {
      throw new AppError('Form-field plugins cannot be shared to the Store yet - only workflow-step plugins can be shared by their owning org', 400);
    }
  }

  async createPlugin(data: any, creator: { organizationId: string | null; isSuperadmin: boolean }) {
    // Validate key uniqueness
    const existing = await pluginRepository.findByKey(data.key);
    if (existing) {
      throw new AppError('Plugin with this key already exists', 400);
    }

    if (data.code) {
      data.compiledCode = this.compileCode(data.code);
    }

    // Only superadmin can author an official (organizationId: null) plugin - anyone
    // else's plugin is scoped to their own org regardless of what they send.
    const organizationId = creator.isSuperadmin ? (data.organizationId ?? null) : creator.organizationId;
    this.assertShareable(data.type, !!data.isPublic, organizationId);

    // Clean data
    const {
        id,
        createdAt,
        updatedAt,
        installations,
        organizationId: _ignoredOrgId,
        ...createData
    } = data;

    return pluginRepository.create({ ...createData, organizationId });
  }

  async updatePlugin(id: string, data: any, updater: { organizationId: string | null; isSuperadmin: boolean }) {
    const plugin = await pluginRepository.findById(id);
    if (!plugin) {
      throw new AppError('Plugin not found', 404);
    }
    if (!updater.isSuperadmin && plugin.organizationId !== updater.organizationId) {
      throw new AppError('You do not have permission to modify this plugin', 403);
    }

    const effectiveType = data.type ?? plugin.type;
    const effectiveIsPublic = data.isPublic ?? plugin.isPublic;
    this.assertShareable(effectiveType, effectiveIsPublic, plugin.organizationId);

    if (data.code) {
      data.compiledCode = this.compileCode(data.code);
    }

    // Clean data - ownership doesn't transfer via update
    const {
        id: _id,
        createdAt,
        updatedAt,
        installations,
        organizationId: _orgId,
        ...updateData
    } = data;

    return pluginRepository.update(id, updateData);
  }

  async deletePlugin(id: string, deleter: { organizationId: string | null; isSuperadmin: boolean }) {
    const plugin = await pluginRepository.findById(id);
    if (!plugin) {
      throw new AppError('Plugin not found', 404);
    }
    if (!deleter.isSuperadmin && plugin.organizationId !== deleter.organizationId) {
      throw new AppError('You do not have permission to delete this plugin', 403);
    }
    return pluginRepository.delete(id);
  }
  
  async togglePluginForTenant(pluginId: string, tenantId: string, isEnabled: boolean) {
    return pluginRepository.upsertInstallation(pluginId, tenantId, { isEnabled });
  }
  
  async updatePluginSettings(pluginId: string, tenantId: string, settings: any) {
    return pluginRepository.upsertInstallation(pluginId, tenantId, { settings });
  }
}

export const pluginService = new PluginService();
