import React, { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/components/ui/use-toast';
import { Play, Loader2, CheckCircle, XCircle, AlertTriangle, Terminal, Sparkles, RefreshCcw } from 'lucide-react';
import { FormWorkflow, FormField } from '@/types/form-builder';
import { api } from '@/lib/api';

interface WorkflowTestDialogProps {
  isOpen: boolean;
  onClose: () => void;
  workflow: FormWorkflow;
  fields: FormField[];
  schema?: any;
}

/**
 * Dialog component for testing form workflows with custom test data.
 * Supports AI-generated test data and displays execution logs.
 * @param isOpen - Controls dialog visibility
 * @param onClose - Callback when dialog is closed
 * @param workflow - Workflow configuration to test
 * @param fields - Form field definitions for generating test data
 * @param schema - Optional schema for validation
 */
export function WorkflowTestDialog({ isOpen, onClose, workflow, fields, schema }: WorkflowTestDialogProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  const generateDefaultMock = React.useCallback(() => {
    const mock: Record<string, any> = {};
    fields.forEach(f => {
      if (f.type === 'text' && f.dataType === 'number') mock[f.name] = 123;
      else if (f.type === 'text' || f.type === 'textarea') mock[f.name] = `Test ${f.label}`;
      else if (f.type === 'checkbox') mock[f.name] = true;
      else if (f.type === 'date') mock[f.name] = new Date().toISOString().split('T')[0];
      else if (f.type === 'select' || f.type === 'multiselect') mock[f.name] = f.properties.options?.[0]?.value || 'option1';
      else mock[f.name] = 'test-value';
    });
    return JSON.stringify(mock, null, 2);
  }, [fields]);

  const getMergedData = React.useCallback((savedJson: string) => {
    try {
      const saved = JSON.parse(savedJson);
      const defaults = JSON.parse(generateDefaultMock());
      // Merge defaults with saved data to ensure new fields appear
      const merged = { ...defaults, ...saved };
      return JSON.stringify(merged, null, 2);
    } catch (e) {
      return savedJson;
    }
  }, [generateDefaultMock]);

  const [testData, setTestData] = useState(() => {
    if (typeof window !== 'undefined' && workflow.id) {
      const saved = localStorage.getItem(`workflow-test-data-${workflow.id}`);
      if (saved) return getMergedData(saved);
    }
    return generateDefaultMock();
  });
  
  const [logs, setLogs] = useState<any[] | null>(null);
  const [result, setResult] = useState<any>(null);

  // Save to localStorage whenever testData changes
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (workflow.id) {
        localStorage.setItem(`workflow-test-data-${workflow.id}`, testData);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [testData, workflow.id]);

  // Reload data when workflow ID changes
  React.useEffect(() => {
    if (typeof window !== 'undefined' && workflow.id) {
      const saved = localStorage.getItem(`workflow-test-data-${workflow.id}`);
      if (saved) {
        setTestData(getMergedData(saved));
      } else {
        setTestData(generateDefaultMock());
      }
    }
  }, [workflow.id, getMergedData, generateDefaultMock]);

  const handleGenerateAI = async () => {
    try {
      setIsGenerating(true);
      
      // Create a description of the form fields for the AI
      const fieldsDescription = fields.map(f => 
        `- ${f.name} (${f.type}): ${f.label} ${f.required ? '(required)' : '(optional)'} ${f.properties.options ? `Options: ${f.properties.options.map(o => o.value).join(', ')}` : ''}`
      ).join('\n');

      const prompt = `You are a QA testing assistant. Generate realistic JSON test data for a form with the following fields:
${fieldsDescription}

Return ONLY the valid JSON object matching these fields. No markdown, no explanations.
Ensure the data is realistic and varied.`;

      const aiEndpoint = process.env.NEXT_PUBLIC_AI_GENERATION_URL || 'https://ollama.eskemo.net/api/generate';
      const response = await fetch(aiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'mistral:latest',
          prompt: prompt,
          stream: false
        }),
      });

      if (!response.ok) throw new Error('Failed to generate data');

      const data = await response.json();
      let generatedText = data.response.trim();
      
      // Clean up markdown if present
      let cleanJson = generatedText;
      
      // Remove markdown code blocks
      if (cleanJson.includes('```json')) {
        cleanJson = cleanJson.split('```json')[1].split('```')[0];
      } else if (cleanJson.includes('```')) {
        cleanJson = cleanJson.split('```')[1].split('```')[0];
      }

      // Attempt to find the first { and last }
      const firstBrace = cleanJson.indexOf('{');
      const lastBrace = cleanJson.lastIndexOf('}');
      
      if (firstBrace !== -1 && lastBrace !== -1) {
        cleanJson = cleanJson.substring(firstBrace, lastBrace + 1);
      }

      // Validate JSON
      try {
        const parsed = JSON.parse(cleanJson);
        setTestData(JSON.stringify(parsed, null, 2));
      } catch (e) {
        toast({
          title: "Invalid Data",
          description: "AI generated invalid data. Please try again.",
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate test data",
        variant: "destructive"
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunTest = async () => {
    try {
      setIsLoading(true);
      setLogs(null);
      setResult(null);
      
      let parsedData;
      try {
        parsedData = JSON.parse(testData);
      } catch (e) {
        toast({
          title: "Invalid JSON",
          description: "Invalid JSON data",
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      const response = await api.post('/workflows/test', {
        actions: workflow.actions,
        data: parsedData,
        schema
      });

      const data = response.data;
      
      if (data.success) {
        setLogs(data.logs || []);
        setResult(data.context);
      } else {
        setLogs([{ level: 'error', message: data.error || 'Unknown error', timestamp: new Date().toISOString() }]);
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Network error or server failure';
      setLogs([{ level: 'error', message: errorMessage, timestamp: new Date().toISOString() }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="max-w-[900px] h-full flex flex-col">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Play className="h-5 w-5 text-green-600" />
            Test Workflow: {workflow.name}
          </SheetTitle>
          <SheetDescription>
            Provide test data and run the workflow to see execution logs. Actions will be executed (e.g. emails sent).
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4 py-4">
          <div className="flex flex-col gap-4 h-full overflow-y-auto pr-2">
            <div className="flex flex-col gap-2 flex-none h-[300px]">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium text-gray-700">Input Data (JSON)</div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setTestData(generateDefaultMock())}
                    className="h-6 text-xs gap-1 text-slate-600 hover:text-slate-900"
                  >
                    <RefreshCcw className="h-3 w-3" />
                    Reset
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleGenerateAI} 
                    disabled={isGenerating}
                    className="h-6 text-xs gap-1 text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                  >
                    {isGenerating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                    Generate with AI
                  </Button>
                </div>
              </div>
              <Textarea 
                value={testData}
                onChange={(e) => setTestData(e.target.value)}
                className="flex-1 font-mono text-xs resize-none"
                placeholder="{ ... }"
              />
            </div>

            <div className="flex flex-col gap-2 flex-1 border rounded-md bg-slate-900 text-slate-100 overflow-hidden min-h-[400px]">
              <div className="px-4 py-2 bg-slate-800 border-b border-slate-700 flex items-center gap-2">
                <Terminal className="h-4 w-4" />
                <span className="text-sm font-medium">Execution Logs</span>
              </div>
              <ScrollArea className="flex-1 p-4">
                {isLoading ? (
                  <div className="flex items-center justify-center h-full text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin mr-2" />
                    Running...
                  </div>
                ) : logs ? (
                  <div className="space-y-3 font-mono text-xs">
                    {logs.length === 0 && <div className="text-slate-500 italic">No logs generated</div>}
                    {logs.map((log, i) => {
                       const isError = log.level === 'error';
                       const isCondition = log.message.includes('Condition evaluated');
                       const isLoop = log.message.includes('Loop');
                       
                       return (
                        <div key={i} className={`p-3 rounded border ${
                          isError ? 'bg-red-950/30 border-red-900/50' :
                          isCondition ? 'bg-blue-950/30 border-blue-900/50' :
                          isLoop ? 'bg-purple-950/30 border-purple-900/50' :
                          'bg-slate-800/50 border-slate-700'
                        }`}>
                          <div className="flex flex-col gap-1">
                             <div className="flex items-center justify-between gap-2">
                               <span className={
                                  isError ? 'text-red-400 font-bold' :
                                  isCondition ? 'text-blue-400 font-bold' :
                                  isLoop ? 'text-purple-400 font-bold' :
                                  'text-green-400 font-bold'
                               }>
                                 {log.message}
                               </span>
                               <span className="text-slate-500 text-[10px]">{new Date(log.timestamp).toLocaleTimeString()}</span>
                             </div>
                             
                             {log.level === 'error' && <Badge variant="destructive" className="w-fit mt-1">Error</Badge>}
                          </div>
                          
                          {log.details && (
                            <div className="mt-2">
                               <details className="group">
                                  <summary className="cursor-pointer text-slate-500 hover:text-slate-400 select-none flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold">
                                     <span className="group-open:hidden">▶ Show Data</span>
                                     <span className="hidden group-open:inline">▼ Hide Data</span>
                                  </summary>
                                  <div className="mt-2 bg-slate-950 p-2 rounded overflow-x-auto border border-slate-800">
                                    <pre className="text-slate-300">{JSON.stringify(log.details, null, 2)}</pre>
                                  </div>
                               </details>
                            </div>
                          )}
                        </div>
                       );
                    })}
                    {result && (
                      <div className="mt-4 pt-4 border-t border-slate-700">
                        <div className="text-slate-400 mb-1 font-semibold">Final Workflow Context:</div>
                        <div className="bg-slate-950 p-3 rounded border border-slate-800">
                          <pre className="text-slate-300 overflow-x-auto">
                            {JSON.stringify(result, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-slate-500 italic">
                    Ready to start
                  </div>
                )}
              </ScrollArea>
            </div>
          </div>
        </div>

        <SheetFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={handleRunTest} disabled={isLoading} className="gap-2">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run Test
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
