import { logger } from '../utils/logger';

export interface Plugin {
  name: string;
  version: string;
  description?: string;
  author?: string;
  dependencies?: string[];
  onLoad?: (context: PluginContext) => Promise<void> | void;
  onUnload?: (context: PluginContext) => Promise<void> | void;
  onEnable?: (context: PluginContext) => Promise<void> | void;
  onDisable?: (context: PluginContext) => Promise<void> | void;
}

export interface PluginContext {
  name: string;
  version: string;
  config: Record<string, any>;
  events: EventManager;
  hooks: HookManager;
  storage: StorageManager;
}

export interface PluginInfo {
  name: string;
  version: string;
  description?: string;
  author?: string;
  state: 'unloaded' | 'loaded' | 'enabled' | 'disabled' | 'error';
  error?: string;
  loadedAt?: Date;
  enabledAt?: Date;
  dependencies: string[];
}

class EventManager {
  private listeners: Map<string, Set<Function>> = new Map();

  on(event: string, listener: Function): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    this.listeners.get(event)!.add(listener);

    return () => this.off(event, listener);
  }

  off(event: string, listener: Function): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(listener);
    }
  }

  async emit(event: string, data?: any): Promise<void> {
    const eventListeners = this.listeners.get(event);
    if (!eventListeners) return;

    const promises = Array.from(eventListeners).map(async (listener) => {
      try {
        await listener(data);
      } catch (error) {
        logger.error('Plugin event listener error', error, { event });
      }
    });

    await Promise.all(promises);
  }

  removeAllListeners(event?: string): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}

class HookManager {
  private hooks: Map<string, Set<Function>> = new Map();

  addHook(name: string, hook: Function): () => void {
    if (!this.hooks.has(name)) {
      this.hooks.set(name, new Set());
    }

    this.hooks.get(name)!.add(hook);

    return () => this.removeHook(name, hook);
  }

  removeHook(name: string, hook: Function): void {
    const hooks = this.hooks.get(name);
    if (hooks) {
      hooks.delete(hook);
    }
  }

  async executeHook(name: string, data: any): Promise<any> {
    const hooks = this.hooks.get(name);
    if (!hooks) return data;

    let result = data;

    for (const hook of hooks) {
      try {
        result = await hook(result);
      } catch (error) {
        logger.error('Plugin hook error', error, { hook: name });
      }
    }

    return result;
  }
}

class StorageManager {
  private storage: Map<string, any> = new Map();

  set(key: string, value: any): void {
    this.storage.set(key, value);
  }

  get(key: string): any {
    return this.storage.get(key);
  }

  has(key: string): boolean {
    return this.storage.has(key);
  }

  delete(key: string): boolean {
    return this.storage.delete(key);
  }

  clear(): void {
    this.storage.clear();
  }

  getAll(): Record<string, any> {
    return Object.fromEntries(this.storage);
  }
}

export class PluginSystem {
  private plugins: Map<string, Plugin> = new Map();
  private pluginContexts: Map<string, PluginContext> = new Map();
  private pluginInfo: Map<string, PluginInfo> = new Map();

  async register(plugin: Plugin, config: Record<string, any> = {}): Promise<void> {
    if (this.plugins.has(plugin.name)) {
      throw new Error(`Plugin '${plugin.name}' is already registered`);
    }

    this.plugins.set(plugin.name, plugin);
    this.pluginInfo.set(plugin.name, {
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
      author: plugin.author,
      state: 'unloaded',
      dependencies: plugin.dependencies || [],
    });

    logger.info('Plugin registered', {
      name: plugin.name,
      version: plugin.version,
    });
  }

  async load(pluginName: string): Promise<void> {
    const plugin = this.plugins.get(pluginName);

    if (!plugin) {
      throw new Error(`Plugin '${pluginName}' not found`);
    }

    const info = this.pluginInfo.get(pluginName)!;

    if (info.state !== 'unloaded') {
      throw new Error(`Plugin '${pluginName}' is already loaded`);
    }

    if (plugin.dependencies && plugin.dependencies.length > 0) {
      await this.checkDependencies(plugin.dependencies);
    }

    const context: PluginContext = {
      name: plugin.name,
      version: plugin.version,
      config: {},
      events: new EventManager(),
      hooks: new HookManager(),
      storage: new StorageManager(),
    };

    this.pluginContexts.set(pluginName, context);

    try {
      if (plugin.onLoad) {
        await plugin.onLoad(context);
      }

      info.state = 'loaded';
      info.loadedAt = new Date();

      logger.info('Plugin loaded', { name: pluginName });
    } catch (error) {
      info.state = 'error';
      info.error = (error as Error).message;

      logger.error('Failed to load plugin', error, { name: pluginName });
      throw error;
    }
  }

  async enable(pluginName: string): Promise<void> {
    const plugin = this.plugins.get(pluginName);
    const info = this.pluginInfo.get(pluginName);

    if (!plugin || !info) {
      throw new Error(`Plugin '${pluginName}' not found`);
    }

    if (info.state === 'unloaded') {
      await this.load(pluginName);
    }

    if (info.state === 'enabled') {
      return;
    }

    const context = this.pluginContexts.get(pluginName);

    try {
      if (plugin.onEnable) {
        await plugin.onEnable(context!);
      }

      info.state = 'enabled';
      info.enabledAt = new Date();

      logger.info('Plugin enabled', { name: pluginName });
    } catch (error) {
      info.state = 'error';
      info.error = (error as Error).message;

      logger.error('Failed to enable plugin', error, { name: pluginName });
      throw error;
    }
  }

  async disable(pluginName: string): Promise<void> {
    const plugin = this.plugins.get(pluginName);
    const info = this.pluginInfo.get(pluginName);

    if (!plugin || !info) {
      throw new Error(`Plugin '${pluginName}' not found`);
    }

    if (info.state !== 'enabled') {
      return;
    }

    const context = this.pluginContexts.get(pluginName);

    try {
      if (plugin.onDisable) {
        await plugin.onDisable(context!);
      }

      info.state = 'loaded';
      info.enabledAt = undefined;

      logger.info('Plugin disabled', { name: pluginName });
    } catch (error) {
      logger.error('Failed to disable plugin', error, { name: pluginName });
      throw error;
    }
  }

  async unload(pluginName: string): Promise<void> {
    const plugin = this.plugins.get(pluginName);
    const info = this.pluginInfo.get(pluginName);

    if (!plugin || !info) {
      throw new Error(`Plugin '${pluginName}' not found`);
    }

    if (info.state === 'enabled') {
      await this.disable(pluginName);
    }

    const context = this.pluginContexts.get(pluginName);

    try {
      if (plugin.onUnload) {
        await plugin.onUnload(context!);
      }

      this.pluginContexts.delete(pluginName);
      info.state = 'unloaded';
      info.loadedAt = undefined;
      info.error = undefined;

      logger.info('Plugin unloaded', { name: pluginName });
    } catch (error) {
      logger.error('Failed to unload plugin', error, { name: pluginName });
      throw error;
    }
  }

  async unregister(pluginName: string): Promise<void> {
    const plugin = this.plugins.get(pluginName);

    if (!plugin) {
      throw new Error(`Plugin '${pluginName}' not found`);
    }

    await this.unload(pluginName);

    this.plugins.delete(pluginName);
    this.pluginInfo.delete(pluginName);

    logger.info('Plugin unregistered', { name: pluginName });
  }

  getPlugin(pluginName: string): Plugin | undefined {
    return this.plugins.get(pluginName);
  }

  getPluginInfo(pluginName: string): PluginInfo | undefined {
    return this.pluginInfo.get(pluginName);
  }

  getPluginContext(pluginName: string): PluginContext | undefined {
    return this.pluginContexts.get(pluginName);
  }

  getAllPlugins(): Plugin[] {
    return Array.from(this.plugins.values());
  }

  getAllPluginInfo(): PluginInfo[] {
    return Array.from(this.pluginInfo.values());
  }

  getEnabledPlugins(): Plugin[] {
    return this.getAllPlugins().filter((plugin) => {
      const info = this.pluginInfo.get(plugin.name);
      return info?.state === 'enabled';
    });
  }

  async reload(pluginName: string): Promise<void> {
    await this.unload(pluginName);
    await this.load(pluginName);
    await this.enable(pluginName);
  }

  private async checkDependencies(dependencies: string[]): Promise<void> {
    for (const dep of dependencies) {
      const info = this.pluginInfo.get(dep);

      if (!info) {
        throw new Error(`Dependency plugin '${dep}' not found`);
      }

      if (info.state !== 'enabled') {
        throw new Error(`Dependency plugin '${dep}' is not enabled`);
      }
    }
  }
}

export const pluginSystem = new PluginSystem();

export default PluginSystem;
