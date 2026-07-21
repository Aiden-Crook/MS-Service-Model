import React, { createContext, useContext, useState, useCallback } from 'react';

export type LogType = 'info' | 'error' | 'warning' | 'data-source' | 'validation' | 'change';

export interface LogEntry {
  id: string;
  timestamp: number;
  type: LogType;
  source: string; // e.g., "Field: q1", "DataSource: Employees"
  message: string;
  data?: any;
}

interface DebugContextType {
  isEnabled: boolean;
  toggle: () => void;
  logs: LogEntry[];
  addLog: (type: LogType, source: string, message: string, data?: any) => void;
  clearLogs: () => void;
  layoutMode: 'floating' | 'side-panel';
  setLayoutMode: (mode: 'floating' | 'side-panel') => void;
}

const DebugContext = createContext<DebugContextType | undefined>(undefined);

export function DebugProvider({ children }: { children: React.ReactNode }) {
  const [isEnabled, setIsEnabled] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [layoutMode, setLayoutMode] = useState<'floating' | 'side-panel'>('floating');

  const toggle = useCallback(() => setIsEnabled(prev => !prev), []);

  const addLog = useCallback((type: LogType, source: string, message: string, data?: any) => {
    // Only keep last 100 logs to prevent memory issues
    setLogs(prev => {
      const newEntry: LogEntry = {
        id: Math.random().toString(36).substring(7),
        timestamp: Date.now(),
        type,
        source,
        message,
        data: data ? JSON.parse(JSON.stringify(data)) : undefined // Deep copy to freeze state
      };
      return [newEntry, ...prev].slice(0, 100);
    });
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  return (
    <DebugContext.Provider value={{ isEnabled, toggle, logs, addLog, clearLogs, layoutMode, setLayoutMode }}>
      {children}
    </DebugContext.Provider>
  );
}

export function useDebug() {
  const context = useContext(DebugContext);
  if (!context) {
    // Return a dummy implementation if used outside provider (e.g. in tests or non-debug areas)
    return {
      isEnabled: false,
      toggle: () => {},
      logs: [],
      addLog: () => {},
      clearLogs: () => {},
      layoutMode: 'floating' as const,
      setLayoutMode: () => {}
    };
  }
  return context;
}
