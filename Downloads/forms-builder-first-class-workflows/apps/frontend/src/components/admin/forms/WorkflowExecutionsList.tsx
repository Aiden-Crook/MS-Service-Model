import React from 'react';
import { format } from '@/utils/date';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  FileText, 
  Download, 
  ChevronRight, 
  ChevronDown, 
  Terminal,
  RefreshCw,
  RotateCcw,
  StopCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { api } from '@/lib/api';

export interface WorkflowLog {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  details?: any;
}

export interface GeneratedFile {
  filename: string;
  path: string;
  url: string;
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'WAITING' | 'CANCELLED';
  startedAt: string;
  completedAt?: string;
  currentStepId?: string;
  logs: WorkflowLog[] | string; // JSON string or array
  generatedFiles: GeneratedFile[] | string; // JSON string or array
  context?: any;
  triggerType?: string;
  error?: string;
}

interface WorkflowExecutionsListProps {
  executions: WorkflowExecution[];
  isLoading: boolean;
  onRefresh?: () => void;
}

const StatusBadge = ({ status }: { status: string }) => {
  switch (status) {
    case 'SUCCESS':
      return <Badge variant="default" className="bg-green-100 text-green-800 border-green-200 hover:bg-green-100"><CheckCircle className="w-3 h-3 mr-1" /> Success</Badge>;
    case 'FAILED':
      return <Badge variant="destructive" className="bg-red-100 text-red-800 border-red-200 hover:bg-red-100"><XCircle className="w-3 h-3 mr-1" /> Failed</Badge>;
    case 'RUNNING':
      return <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-100 animate-pulse"><RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Running</Badge>;
    case 'WAITING':
      return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100"><Clock className="w-3 h-3 mr-1" /> Waiting</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const LogViewer = ({ logs }: { logs: WorkflowLog[] }) => {
  if (!logs || logs.length === 0) return <div className="text-sm text-gray-500 italic p-4">No logs available</div>;

  return (
    <ScrollArea className="h-[300px] w-full rounded-md border bg-slate-950 p-4">
      <div className="space-y-2 font-mono text-xs">
        {logs.map((log, index) => (
          <div key={index} className="flex gap-2">
            <span className="text-slate-500 shrink-0">
              {format(new Date(log.timestamp), 'HH:mm:ss.SSS')}
            </span>
            <span className={cn(
              "uppercase font-bold shrink-0 w-16",
              log.level === 'error' ? "text-red-500" : 
              log.level === 'warn' ? "text-yellow-500" : "text-blue-500"
            )}>
              [{log.level}]
            </span>
            <span className="text-slate-300 break-all">
              {log.message}
              {log.details && (
                <pre className="mt-1 text-slate-500 overflow-x-auto">
                  {JSON.stringify(log.details, null, 2)}
                </pre>
              )}
            </span>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
};

export function WorkflowExecutionsList({ executions, isLoading, onRefresh }: WorkflowExecutionsListProps) {
  const { toast } = useToast();

  const handleRetry = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.post(`/workflows/executions/${id}/retry`);
      toast({ title: 'Retrying workflow', description: 'Execution queued for retry.' });
      onRefresh?.();
    } catch (error) {
      console.error(error);
      toast({ title: 'Error', description: 'Failed to retry workflow', variant: 'destructive' });
    }
  };

  const handleCancel = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.post(`/workflows/executions/${id}/cancel`);
      toast({ title: 'Cancelled', description: 'Workflow execution cancelled.' });
      onRefresh?.();
    } catch (error) {
      console.error(error);
      toast({ title: 'Error', description: 'Failed to cancel workflow', variant: 'destructive' });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!executions || executions.length === 0) {
    return (
      <Card className="bg-gray-50 border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-10 text-center">
          <div className="p-3 bg-white rounded-full shadow-sm mb-4">
            <Terminal className="w-6 h-6 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900">No Workflow Executions</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-sm">
            No workflows have been triggered for this submission yet.
          </p>
          {onRefresh && (
            <Button variant="outline" size="sm" onClick={onRefresh} className="mt-4">
              <RefreshCw className="w-4 h-4 mr-2" />
              Check Again
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {onRefresh && (
          <Button variant="ghost" size="sm" onClick={onRefresh}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        )}
      </div>

      <Accordion type="single" collapsible className="space-y-4">
        {executions.map((execution) => {
          // Parse logs and files if they are strings
          let logs: WorkflowLog[] = [];
          let files: GeneratedFile[] = [];
          
          try {
            logs = typeof execution.logs === 'string' ? JSON.parse(execution.logs) : execution.logs || [];
          } catch (e) {
            console.error('Failed to parse logs', e);
          }

          try {
            files = typeof execution.generatedFiles === 'string' ? JSON.parse(execution.generatedFiles) : execution.generatedFiles || [];
          } catch (e) {
            console.error('Failed to parse files', e);
          }

          return (
            <AccordionItem key={execution.id} value={execution.id} className="border rounded-lg bg-white px-4">
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center justify-between w-full mr-4">
                  <div className="flex items-center gap-4">
                    <StatusBadge status={execution.status} />
                    <div className="flex flex-col items-start text-left">
                      <span className="font-medium text-sm text-gray-900">
                        Workflow Execution
                      </span>
                      <span className="text-xs text-gray-500">
                        Started {format(new Date(execution.startedAt), 'PPpp')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    {files.length > 0 && (
                      <span className="flex items-center">
                        <FileText className="w-3 h-3 mr-1" />
                        {files.length} Files
                      </span>
                    )}
                    <span>ID: {execution.id.slice(0, 8)}...</span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-0 pb-4">
                <div className="flex justify-end gap-2 mb-4 pt-2 border-b pb-2">
                    {(execution.status === 'FAILED' || execution.status === 'CANCELLED') && (
                        <Button size="sm" variant="outline" onClick={(e) => handleRetry(execution.id, e)}>
                            <RotateCcw className="w-4 h-4 mr-2" /> Retry
                        </Button>
                    )}
                    {(execution.status === 'RUNNING' || execution.status === 'WAITING' || execution.status === 'PENDING') && (
                        <Button size="sm" variant="destructive" onClick={(e) => handleCancel(execution.id, e)}>
                            <StopCircle className="w-4 h-4 mr-2" /> Cancel
                        </Button>
                    )}
                </div>

                <div className="space-y-4">
                  {execution.error && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-sm text-red-800">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                      <p>{execution.error}</p>
                    </div>
                  )}

                  {files.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-2">Generated Files</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {files.map((file, idx) => (
                          <div key={idx} className="flex items-center justify-between p-2 border rounded-md bg-gray-50 text-sm">
                            <span className="truncate mr-2 text-gray-700">{file.filename}</span>
                            <Button asChild variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                              <a href={file.url} target="_blank" rel="noopener noreferrer" download>
                                <Download className="w-4 h-4" />
                              </a>
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Execution Logs</h4>
                    <LogViewer logs={logs} />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
