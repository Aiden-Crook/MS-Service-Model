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

  async getAllPlugins(tenantId?: string) {
    return pluginRepository.findAll({ tenantId });
  }

  async getPluginById(id: string) {
    const plugin = await pluginRepository.findById(id);
    if (!plugin) {
      throw new AppError('Plugin not found', 404);
    }
    return plugin;
  }

  async createPlugin(data: any) {
    // Validate key uniqueness
    const existing = await pluginRepository.findByKey(data.key);
    if (existing) {
      throw new AppError('Plugin with this key already exists', 400);
    }

    if (data.code) {
      data.compiledCode = this.compileCode(data.code);
    }

    // Clean data
    const { 
        id, 
        createdAt, 
        updatedAt, 
        installations, 
        ...createData 
    } = data;

    return pluginRepository.create(createData);
  }

  async updatePlugin(id: string, data: any) {
    if (data.code) {
      data.compiledCode = this.compileCode(data.code);
    }

    // Clean data
    const { 
        id: _id, 
        createdAt, 
        updatedAt, 
        installations, 
        ...updateData 
    } = data;

    return pluginRepository.update(id, updateData);
  }

  async deletePlugin(id: string) {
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
