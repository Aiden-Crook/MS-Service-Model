import React, { useEffect, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useDebug, LogEntry } from './DebugContext';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger 
} from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  Bug, 
  X, 
  Trash2, 
  Activity, 
  Database, 
  AlertTriangle, 
  FileJson,
  Maximize2,
  Minimize2,
  Variable,
  CheckCircle,
  ChevronRight
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function FormDebugLayer({ 
  values: propValues, 
  errors: propErrors,
  isSubmitting: propIsSubmitting,
  version: propVersion,
  embedded = false
}: { 
  values?: any, 
  errors?: any,
  isSubmitting?: boolean,
  version?: string,
  embedded?: boolean
} = {}) {
  const { isEnabled, toggle, logs, addLog, clearLogs, layoutMode, setLayoutMode } = useDebug();
  const formContext = useFormContext();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  
  const values = propValues || (formContext ? (formContext as any).watch() : {});
  const errors = propErrors || (formContext ? formContext.formState.errors : {});
  const isSubmitting = propIsSubmitting || (formContext ? formContext.formState.isSubmitting : false);

  const isDirty = formContext ? formContext.formState.isDirty : Object.keys(values).length > 0;
  const isValid = formContext ? formContext.formState.isValid : Object.keys(errors).length === 0;

  // Watch for form changes (RHF)
  useEffect(() => {
    if (!isEnabled || !formContext) return;
    
    const subscription = formContext.watch((value, { name, type }) => {
      if (name) {
        addLog('change', `Field: ${name}`, `Value changed via ${type}`, { value: value[name] });
      } else {
        addLog('change', 'Form', 'Multiple values changed', value);
      }
    });
    
    return () => subscription.unsubscribe();
  }, [formContext, isEnabled, addLog]);

  // Watch for prop value changes (Manual)
  useEffect(() => {
    if (!isEnabled || !propValues) return;
    // Simple log for manual updates
    addLog('change', 'Form', 'Values updated', propValues);
  }, [propValues, isEnabled, addLog]);

  // Log validation errors when they change
  useEffect(() => {
    if (!isEnabled) return;
    if (Object.keys(errors).length > 0) {
      addLog('validation', 'Form', 'Validation errors detected', errors);
    }
  }, [errors, isEnabled, addLog]);

  if (!isEnabled) {
    return (
      <Button
        variant="default"
        size="lg"
        className="!fixed bottom-4 right-4 z-50 shadow-xl bg-slate-900 hover:bg-slate-800 text-white rounded-full pr-6 pl-4 h-14 flex items-center gap-3 transition-all hover:scale-105"
        onClick={() => {
          toggle();
          setLayoutMode('side-panel');
        }}
      >
        <div className="relative h-8 w-8">
          <img src="/images/logo.png" alt="Quokka" className="object-contain w-full h-full" />
        </div>
        <div className="flex flex-col items-start leading-none">
          <span className="font-semibold text-base">Quokka Helper</span>
          {propVersion && <span className="text-[10px] opacity-70 mt-0.5">Version: {propVersion}</span>}
        </div>
      </Button>
    );
  }

  if (!isOpen && !embedded) {
    return (
      <Button
        variant="default"
        size="lg"
        className="!fixed bottom-4 right-4 z-50 shadow-xl bg-slate-900 hover:bg-slate-800 text-white rounded-full pr-6 pl-4 h-14 flex items-center gap-3 transition-all hover:scale-105"
        onClick={() => setIsOpen(true)}
      >
        <div className="relative h-8 w-8">
          <img src="/images/logo.png" alt="Quokka" className="object-contain w-full h-full" />
        </div>
        <div className="flex flex-col items-start">
          <span className="font-semibold text-base leading-none">Quokka Helper</span>
          <span className="text-[10px] text-slate-300 uppercase tracking-wider font-medium mt-0.5">Debug Active</span>
        </div>
        {Object.keys(errors).length > 0 && (
          <span className="absolute top-0 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
            {Object.keys(errors).length}
          </span>
        )}
      </Button>
    );
  }

  const getLayoutClasses = () => {
    if (embedded) return "h-full w-full border-none shadow-none";
    if (isMinimized) return "bottom-4 right-4 w-80 h-14";
    
    // Default floating mode (bottom right)
    return "bottom-20 right-4 w-[600px] h-[600px] max-h-[80vh] max-w-[90vw]";
  };

  return (
    <div className={cn(
      embedded ? "relative flex flex-col bg-white h-full" : "!fixed z-50 bg-white border shadow-2xl overflow-hidden flex flex-col transition-all duration-300",
      !embedded && "rounded-2xl",
      getLayoutClasses()
    )}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 flex items-center justify-center">
             <img src="/images/logo.png" alt="Quokka" className="object-contain w-full h-full" />
          </div>
          <span className="font-bold text-base text-white">Quokka Helper</span>
          {Object.keys(errors).length > 0 && (
            <Badge variant="destructive" className="h-5 text-[10px] px-1.5 bg-red-500 hover:bg-red-600 border-0">
              {Object.keys(errors).length} Errors
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1">
          {!isMinimized && (
            <Button 
              variant="ghost" 
              size="icon" 
              className={cn("h-7 w-7 text-slate-300 hover:text-white hover:bg-white/10", embedded && "text-blue-400 bg-white/10")} 
              onClick={() => setLayoutMode(layoutMode === 'floating' ? 'side-panel' : 'floating')}
              title={layoutMode === 'floating' ? "Dock to right" : "Float window"}
            >
              {layoutMode === 'floating' ? <ChevronRight className="h-4 w-4" /> : <Minimize2 className="h-4 w-4 rotate-90" />}
            </Button>
          )}
          {!embedded && (
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7 text-slate-300 hover:text-white hover:bg-white/10" 
              onClick={() => setIsMinimized(!isMinimized)}
            >
              {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
            </Button>
          )}
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-7 w-7 text-slate-300 hover:text-white hover:bg-white/10" 
            onClick={() => embedded ? toggle() : setIsOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {!isMinimized && (
        <Tabs defaultValue="state" className="flex-1 flex flex-col overflow-hidden">
          <div className="border-b bg-slate-50">
            <TabsList className="h-9 bg-transparent p-0">
              <TabsTrigger value="state" className="data-[state=active]:bg-white data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none h-9 px-4">
                <FileJson className="h-3.5 w-3.5 mr-2" />
                State
              </TabsTrigger>
              <TabsTrigger value="variables" className="data-[state=active]:bg-white data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none h-9 px-4">
                <Variable className="h-3.5 w-3.5 mr-2" />
                Variables
              </TabsTrigger>
              <TabsTrigger value="logs" className="data-[state=active]:bg-white data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none h-9 px-4">
                <Activity className="h-3.5 w-3.5 mr-2" />
                Logs ({logs.length})
              </TabsTrigger>
              <TabsTrigger value="errors" className="data-[state=active]:bg-white data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none h-9 px-4">
                <AlertTriangle className="h-3.5 w-3.5 mr-2" />
                Errors
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="state" className="flex-1 overflow-hidden p-0 m-0 relative">
            <ScrollArea className="h-full">
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2 bg-slate-50 rounded border">
                    <span className="text-slate-500 block">Dirty</span>
                    <span className={isDirty ? "text-amber-600 font-medium" : "text-slate-900"}>{isDirty ? 'Yes' : 'No'}</span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded border">
                    <span className="text-slate-500 block">Valid</span>
                    <span className={isValid ? "text-green-600 font-medium" : "text-red-600 font-medium"}>{isValid ? 'Yes' : 'No'}</span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded border">
                    <span className="text-slate-500 block">Submitting</span>
                    <span className={isSubmitting ? "text-blue-600 font-medium" : "text-slate-900"}>{isSubmitting ? 'Yes' : 'No'}</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">Raw State</h4>
                  <pre className="text-xs font-mono bg-slate-50 p-3 rounded border overflow-auto max-h-[300px]">
                    {JSON.stringify(values, null, 2)}
                  </pre>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="variables" className="flex-1 overflow-hidden p-0 m-0">
             <ScrollArea className="h-full">
               <div className="p-4">
                 <div className="text-xs text-slate-500 mb-4">
                   These variables can be used in dynamic content using <code className="bg-slate-100 px-1 rounded">{'{{variable_name}}'}</code> syntax.
                 </div>
                 <div className="space-y-1">
                   {Object.entries(values).map(([key, value]) => (
                     <div key={key} className="flex items-center justify-between p-2 hover:bg-slate-50 rounded border border-transparent hover:border-slate-200 group">
                       <div className="flex items-center gap-2 min-w-0">
                         <code className="text-xs font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 select-all">
                           {key}
                         </code>
                         <span className="text-xs text-slate-400">
                           {typeof value}
                         </span>
                       </div>
                       <div className="text-xs font-mono text-slate-600 truncate max-w-[200px]">
                         {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                       </div>
                     </div>
                   ))}
                   {Object.keys(values).length === 0 && (
                     <div className="text-center py-8 text-slate-400 text-sm">
                       No variables found
                     </div>
                   )}
                 </div>
               </div>
             </ScrollArea>
          </TabsContent>

          <TabsContent value="logs" className="flex-1 overflow-hidden p-0 m-0 flex flex-col">
            <div className="flex items-center justify-between px-4 py-2 border-b bg-slate-50/50">
              <span className="text-xs text-slate-500">Real-time events</span>
              <Button variant="ghost" size="sm" onClick={clearLogs} className="h-6 text-xs hover:bg-slate-200 px-2">
                <Trash2 className="h-3 w-3 mr-1" /> Clear
              </Button>
            </div>
            <ScrollArea className="flex-1">
              <div className="divide-y">
                {logs.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-sm">No logs recorded yet</div>
                ) : (
                  logs.map((log) => (
                    <LogItem key={log.id} log={log} />
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="errors" className="flex-1 overflow-hidden p-0 m-0">
             <ScrollArea className="h-full">
              <div className="p-4">
                {Object.keys(errors).length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-slate-400">
                    <CheckCircle className="h-8 w-8 mb-2 opacity-20" />
                    <span className="text-sm">No validation errors</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {Object.entries(errors).map(([key, error]: [string, any]) => (
                      <div key={key} className="p-3 bg-red-50 border border-red-100 rounded-md">
                        <div className="flex items-center gap-2 mb-1">
                          <AlertTriangle className="h-4 w-4 text-red-500" />
                          <span className="font-medium text-sm text-red-700">{key}</span>
                        </div>
                        <p className="text-xs text-red-600 pl-6">{error.message?.toString() || 'Unknown error'}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function LogItem({ log }: { log: LogEntry }) {
  const [expanded, setExpanded] = useState(false);
  
  const getIcon = (type: string) => {
    switch (type) {
      case 'error': return <AlertTriangle className="h-3 w-3 text-red-500" />;
      case 'data-source': return <Database className="h-3 w-3 text-blue-500" />;
      case 'change': return <Activity className="h-3 w-3 text-purple-500" />;
      default: return <div className="h-1.5 w-1.5 rounded-full bg-slate-400" />;
    }
  };

  return (
    <div className="text-xs hover:bg-slate-50 group">
      <div 
        className="flex items-start gap-2 p-2 cursor-pointer"
        onClick={() => log.data && setExpanded(!expanded)}
      >
        <div className="mt-0.5 shrink-0">{getIcon(log.type)}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="font-semibold text-slate-700">{log.source}</span>
            <span className="text-slate-400 text-[10px]">{new Date(log.timestamp).toLocaleTimeString()}</span>
          </div>
          <p className="text-slate-600 truncate">{log.message}</p>
        </div>
        {log.data && (
          <ChevronRight className={cn("h-3 w-3 text-slate-300 transition-transform", expanded && "rotate-90")} />
        )}
      </div>
      {expanded && log.data && (
        <div className="px-8 pb-2">
          <pre className="bg-slate-100 p-2 rounded text-[10px] font-mono overflow-auto max-h-[200px]">
            {JSON.stringify(log.data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
