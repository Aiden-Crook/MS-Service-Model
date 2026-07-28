'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, API_BASE_URL } from '@/lib/api';
import { approvalApi } from '@/lib/approval-api';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, CheckCircle, XCircle, Clock, Download, Trash2, Printer, Copy, FileJson, ChevronRight, ChevronDown, Zap, GitBranch, FileText, User, Home, ChevronRight as BreadcrumbSeparator, Calendar, Globe, Shield, Image as ImageIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';

import { WorkflowExecutionsList } from '@/components/admin/forms/WorkflowExecutionsList';

// --- Types ---

interface Approval {
  id: string;
  stepName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED';
  assignedTo?: string;
  comments?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

interface Submission {
  id: string;
  formId: string;
  formVersionId?: string;
  data: Record<string, any>;
  submittedAt: string;
  status: 'SUBMITTED' | 'PENDING_APPROVAL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SPAM';
  ipAddress?: string;
  userAgent?: string;
  isTest?: boolean;
  approvals?: Approval[];
}

interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'WAITING';
  startedAt: string;
  completedAt?: string;
  logs?: WorkflowLog[];
  generatedFiles?: GeneratedFile[];
  context?: { variables: Record<string, any> };
  error?: string;
}

interface WorkflowLog {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  details?: any;
}

interface GeneratedFile {
  filename: string;
  url: string;
  size?: number;
}

// --- Components ---

const Badge = ({ children, variant = 'default', className }: { children: React.ReactNode, variant?: 'default' | 'success' | 'destructive' | 'warning' | 'outline' | 'secondary', className?: string }) => {
  const variants = {
    default: 'bg-slate-900 text-slate-50 hover:bg-slate-900/80',
    success: 'bg-green-100 text-green-800 border-green-200',
    destructive: 'bg-red-100 text-red-800 border-red-200',
    warning: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    outline: 'text-slate-950 border-slate-200 hover:bg-slate-100',
    secondary: 'bg-slate-100 text-slate-900 hover:bg-slate-100/80',
  };
  
  return (
    <div className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2", variants[variant], className)}>
      {children}
    </div>
  );
};

const JsonViewer = ({ data, title }: { data: any, title?: string }) => {
  const [expanded, setExpanded] = useState<boolean>(true);
  
  if (typeof data !== 'object' || data === null) {
    return <span className="text-gray-800 break-all">{String(data)}</span>;
  }

  return (
    <div className="font-mono text-xs md:text-sm">
      {title && (
        <div 
          className="flex items-center cursor-pointer text-gray-500 hover:text-gray-900 mb-2 select-none"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <ChevronDown className="w-3 h-3 mr-1" /> : <ChevronRight className="w-3 h-3 mr-1" />}
          <span className="font-semibold uppercase tracking-tight text-[10px]">{title}</span>
        </div>
      )}
      
      {expanded && (
        <div className={cn("space-y-2", title ? "pl-4 border-l-2 border-blue-100" : "")}>
          {Object.entries(data).map(([key, value]) => (
            <div key={key} className="flex flex-col sm:flex-row sm:items-start border-b border-gray-50 pb-1 last:border-0">
              <span className="text-blue-700 font-semibold mr-2 shrink-0 min-w-[120px]">{key}:</span>
              <div className="text-gray-700 break-all sm:break-word flex-1">
                {typeof value === 'object' && value !== null ? (
                   <JsonViewer data={value} />
                ) : (
                   <span className="text-gray-900">{String(value)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const StatusBadge = ({ status }: { status: string }) => {
  switch (status) {
    case 'APPROVED':
    case 'SUCCESS':
      return <Badge variant="success" className="px-3 py-1"><CheckCircle className="w-3 h-3 mr-1" /> {status}</Badge>;
    case 'REJECTED':
    case 'FAILED':
      return <Badge variant="destructive" className="px-3 py-1"><XCircle className="w-3 h-3 mr-1" /> {status}</Badge>;
    case 'PENDING':
    case 'PENDING_APPROVAL':
    case 'RUNNING':
      return <Badge variant="warning" className="px-3 py-1"><Clock className="w-3 h-3 mr-1" /> {status.replace('_', ' ')}</Badge>;
    default:
      return <Badge variant="outline" className="px-3 py-1">{status}</Badge>;
  }
};

const getFileUrl = (fileUrl: string) => {
  if (!fileUrl) return '';
  if (fileUrl.startsWith('http')) return fileUrl;
  
  let apiUrl = API_BASE_URL;
  
  // Remove trailing slash from API URL
  if (apiUrl.endsWith('/')) {
    apiUrl = apiUrl.slice(0, -1);
  }

  // If fileUrl starts with /api and apiUrl ends with /api, avoid duplication
  if (fileUrl.startsWith('/api') && apiUrl.endsWith('/api')) {
    return `${apiUrl.replace(/\/api$/, '')}${fileUrl}`;
  }
  
  // If fileUrl starts with /uploads (static files), it should be relative to domain root
  // If apiUrl ends with /api, we strip /api to get domain root
  if (fileUrl.startsWith('/uploads') && apiUrl.endsWith('/api')) {
    return `${apiUrl.replace(/\/api$/, '')}${fileUrl}`;
  }

  return `${apiUrl}${fileUrl}`;
};

const UploadedFiles = ({ data }: { data: Record<string, any> }) => {
  const findFiles = (obj: any, files: any[] = []) => {
    if (!obj) return files;
    
    if (typeof obj === 'string') {
       // Simple heuristic for file URLs
       if (obj.includes('/uploads/') || obj.match(/^https?:\/\/.*\.(pdf|docx?|xlsx?|png|jpg|jpeg|gif|webp|svg|zip)$/i)) {
          files.push({ url: obj, name: obj.split('/').pop() || 'File' });
       }
    } else if (typeof obj === 'object') {
       if (obj.url && typeof obj.url === 'string') {
           files.push({ url: obj.url, name: obj.name || obj.filename || obj.url.split('/').pop() || 'File' });
       } else {
           Object.values(obj).forEach(val => findFiles(val, files));
       }
    }
    return files;
  };

  const files = findFiles(data);

  const isImage = (filename: string) => {
    if (!filename) return false;
    return !!filename.match(/\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i);
  };

  if (files.length === 0) {
    return (
      <Card className="border-dashed">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Uploaded Documents</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-gray-500 flex flex-col items-center justify-center py-6">
            <FileText className="w-8 h-8 mb-2 text-gray-300" />
            <p>No files found in this submission.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium">Uploaded Documents</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4">
        {files.map((file, i) => {
          const isImg = isImage(file.url) || isImage(file.name);
          const fileUrl = getFileUrl(file.url);
          
          return (
            <div key={i} className="group border rounded-lg bg-white overflow-hidden transition-all hover:border-blue-300 hover:shadow-sm">
               {isImg && (
                 <div className="bg-gray-100 border-b border-gray-100 flex items-center justify-center p-4 min-h-[160px]">
                   <img 
                     src={fileUrl} 
                     alt={file.name} 
                     className="max-w-full h-auto max-h-[300px] object-contain shadow-sm rounded-sm"
                     loading="lazy"
                   />
                 </div>
               )}
               
               <a 
                 href={fileUrl}
                 target="_blank"
                 rel="noopener noreferrer"
                 className="flex items-center p-3 hover:bg-gray-50 transition-colors"
               >
                 <div className={cn(
                   "p-2 rounded-md border mr-3 transition-colors",
                   isImg ? "bg-purple-50 border-purple-100 text-purple-600 group-hover:bg-purple-100" : "bg-blue-50 border-blue-100 text-blue-600 group-hover:bg-blue-100"
                 )}>
                    {isImg ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                 </div>
                 <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate" title={file.name}>{file.name}</p>
                    <p className="text-xs text-gray-500">Click to download</p>
                 </div>
                 <Download className="w-4 h-4 text-gray-400 group-hover:text-blue-600" />
               </a>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};

const ApprovalTimeline = ({ approvals }: { approvals?: Approval[] }) => {
  if (!approvals || approvals.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium">Approval History</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative pl-6 border-l-2 border-gray-100 space-y-8 my-2">
           {approvals.map((approval, i) => (
              <div key={approval.id} className="relative">
                 <div className={cn(
                    "absolute -left-[31px] top-0 w-6 h-6 rounded-full border-4 border-white shadow-sm flex items-center justify-center",
                    approval.status === 'APPROVED' ? "bg-green-500" :
                    approval.status === 'REJECTED' ? "bg-red-500" :
                    "bg-gray-200"
                 )}>
                    {approval.status === 'APPROVED' && <CheckCircle className="w-3 h-3 text-white" />}
                    {approval.status === 'REJECTED' && <XCircle className="w-3 h-3 text-white" />}
                 </div>
                 
                 <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between">
                       <div>
                         <span className="font-semibold text-gray-900 block">{approval.stepName}</span>
                         <span className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            {new Date(approval.createdAt).toLocaleString()}
                         </span>
                       </div>
                       <StatusBadge status={approval.status} />
                    </div>
                    
                    {approval.reviewedBy && (
                       <div className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 px-3 py-1.5 rounded-full w-fit">
                          <User className="w-3.5 h-3.5" />
                          <span>Reviewed by <span className="font-medium text-gray-900">{approval.reviewedBy}</span></span>
                       </div>
                    )}

                    {approval.comments && (
                       <div className="mt-1 text-sm bg-amber-50 border border-amber-100 p-3 rounded-md text-amber-900">
                          <span className="font-medium text-xs uppercase tracking-wider text-amber-700 block mb-1">Comment</span>
                          "{approval.comments}"
                       </div>
                    )}
                 </div>
              </div>
           ))}
        </div>
      </CardContent>
    </Card>
  );
};

const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn("animate-pulse rounded-md bg-slate-200/80", className)} />
);

// --- Main Page ---

export default function SubmissionDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [form, setForm] = useState<any>(null);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [loading, setLoading] = useState(true);
  const [isJsonView, setIsJsonView] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [processingApproval, setProcessingApproval] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const fieldLabelsMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    if (form?.schema?.pages) {
      form.schema.pages.forEach((page: any) => {
        page.sections?.forEach((section: any) => {
          section.columns?.forEach((column: any) => {
            column.fields?.forEach((field: any) => {
              map[field.name] = field.label;
              if (field.children) {
                field.children.forEach((child: any) => {
                  map[child.name] = child.label;
                });
              }
            });
          });
        });
      });
    }
    return map;
  }, [form]);

  const fetchData = async () => {
    if (!isAuthenticated) return;

    try {
      // Don't set global loading on refresh, only if it's initial load
      if (!submission) setLoading(true);

      const [subRes, execRes, formRes] = await Promise.all([
        api.get(`/forms/submissions/${params.submissionId}`),
        api.get(`/workflows/submissions/${params.submissionId}/executions`).catch(() => ({ data: [] })),
        api.get(`/forms/${params.id}`).catch(() => ({ data: { title: 'Unknown Form' } }))
      ]);
      setSubmission(subRes.data);
      setExecutions(execRes.data);
      setForm(formRes.data);
    } catch (error) {
      console.error('Failed to fetch data', error);
      toast({
        title: "Error",
        description: "Failed to load submission details. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (user) {
        const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner';
        if (!isAdmin) {
          router.push('/admin/submissions');
        }
      }
    }
  }, [user, isAuthenticated, authLoading, router]);

  useEffect(() => {
    if (params.submissionId && isAuthenticated) {
      fetchData();
    }
  }, [params.submissionId, params.id, toast, isAuthenticated]);

  const handleApproval = async (status: 'APPROVED' | 'REJECTED') => {
    if (!submission) return;

    try {
      setProcessingApproval(true);
      
      // Find the pending approval for this submission
      const pendingApproval = submission.approvals?.find((a: any) => a.status === 'PENDING');
      
      if (!pendingApproval) {
        toast({
          title: 'Error',
          description: 'No pending approval found for this submission.',
          variant: 'destructive'
        });
        return;
      }

      await approvalApi.updateStatus(pendingApproval.id, status);
      
      toast({
        title: status === 'APPROVED' ? 'Submission Approved' : 'Submission Rejected',
        description: `The submission has been ${status.toLowerCase()}.`,
      });

      // Refresh data
      const [subRes, execRes] = await Promise.all([
        api.get(`/forms/submissions/${params.submissionId}`),
        api.get(`/workflows/submissions/${params.submissionId}/executions`).catch(() => ({ data: [] }))
      ]);
      setSubmission(subRes.data);
      setExecutions(execRes.data);
    } catch (error) {
      console.error('Failed to update status:', error);
      toast({
        title: 'Error',
        description: 'Failed to update submission status.',
        variant: 'destructive'
      });
    } finally {
      setProcessingApproval(false);
    }
  };

  const handleDelete = async () => {
    if (!submission) return;
    
    setDeleteLoading(true);
    try {
      await api.delete(`/forms/submissions/${submission.id}`);
      toast({
        title: "Success",
        description: "Submission deleted successfully.",
      });
      router.push(`/admin/forms/${params.id}/submissions`);
    } catch (error) {
      console.error('Failed to delete submission', error);
      toast({
        title: "Error",
        description: "Failed to delete submission.",
        variant: "destructive"
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopyId = () => {
    if (submission?.id) {
      navigator.clipboard.writeText(submission.id);
      toast({
        title: "Copied",
        description: "Submission ID copied to clipboard.",
      });
    }
  };

  if (loading) {
    return (
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div className="space-y-4">
          <Skeleton className="h-6 w-64" />
          <div className="flex items-center justify-between">
            <Skeleton className="h-12 w-96" />
            <Skeleton className="h-10 w-48" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
           <div className="lg:col-span-3 space-y-6">
             <Skeleton className="h-12 w-full" />
             <Skeleton className="h-96 w-full" />
           </div>
           <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[600px] text-center bg-gray-50/50">
        <div className="bg-white p-6 rounded-full mb-6 shadow-sm border">
          <FileText className="w-12 h-12 text-gray-300" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Submission Not Found</h2>
        <p className="text-gray-500 max-w-md mx-auto mb-8">The submission you are looking for does not exist, has been deleted, or you do not have permission to view it.</p>
        <Button onClick={() => router.back()} className="gap-2">
          <ArrowLeft className="w-4 h-4" /> Go Back
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-gray-50/50">
      {/* Top Navigation Bar */}
      <div className="bg-white border-b sticky top-16 md:top-0 z-10 print:hidden -mx-4 md:-mx-8 -mt-4 md:-mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-14 text-sm">
             <nav className="flex items-center text-gray-500 space-x-2">
                <Link href="/admin" className="hover:text-gray-900 flex items-center">
                  <Home className="w-4 h-4" />
                </Link>
                <BreadcrumbSeparator className="w-4 h-4 text-gray-300" />
                <Link href="/admin/forms" className="hover:text-gray-900">
                  Forms
                </Link>
                <BreadcrumbSeparator className="w-4 h-4 text-gray-300" />
                <Link href={`/admin/forms/${params.id}/submissions`} className="hover:text-gray-900">
                  {form?.title || 'Form'}
                </Link>
                <BreadcrumbSeparator className="w-4 h-4 text-gray-300" />
                <span className="font-medium text-gray-900 truncate max-w-[200px]">
                  {submission.id.substring(0, 8)}...
                </span>
             </nav>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 print:p-0">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 print:hidden">
          <div className="space-y-1.5">
             <div className="flex items-center gap-3">
               <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Submission Details</h1>
               <StatusBadge status={submission.status} />
             </div>
             <div className="flex items-center gap-4 text-sm text-gray-500">
                <span className="flex items-center gap-1.5 bg-white px-2 py-1 rounded border shadow-sm">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  {new Date(submission.submittedAt).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                  <span className="text-gray-300">|</span>
                  {new Date(submission.submittedAt).toLocaleTimeString()}
                </span>
                <span className="flex items-center gap-1.5 font-mono text-xs text-gray-400 hover:text-gray-600 cursor-pointer transition-colors" onClick={handleCopyId} title="Click to copy ID">
                   #{submission.id}
                   <Copy className="w-3 h-3" />
                </span>
             </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            {submission.status === 'PENDING_APPROVAL' && (
              <div className="flex items-center mr-2 bg-blue-50 p-1 rounded-lg border border-blue-100">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleApproval('APPROVED')}
                  disabled={processingApproval}
                  className="text-green-700 hover:text-green-800 hover:bg-green-100"
                >
                  {processingApproval ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4 mr-2" />
                  )}
                  Approve
                </Button>
                <div className="w-px h-4 bg-blue-200 mx-1"></div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleApproval('REJECTED')}
                  disabled={processingApproval}
                  className="text-red-700 hover:text-red-800 hover:bg-red-100"
                >
                  {processingApproval ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <XCircle className="w-4 h-4 mr-2" />
                  )}
                  Reject
                </Button>
              </div>
            )}
            
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsJsonView(!isJsonView)} className="bg-white">
                <FileJson className="w-4 h-4 mr-2 text-gray-500" />
                {isJsonView ? 'Formatted View' : 'Raw JSON'}
              </Button>
              <Button variant="outline" size="sm" onClick={handlePrint} className="bg-white">
                <Printer className="w-4 h-4 mr-2 text-gray-500" />
                Print
              </Button>
              
              <Button 
                variant="destructive" 
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            </div>

            <Sheet open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
              <SheetContent side="right" className="w-[450px] max-w-[95vw] sm:max-w-[450px]">
                <SheetHeader>
                  <SheetTitle>Delete Submission?</SheetTitle>
                  <SheetDescription>
                    This action cannot be undone. This will permanently delete the submission and its associated data.
                  </SheetDescription>
                </SheetHeader>
                <SheetFooter>
                  <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>Cancel</Button>
                  <Button variant="destructive" onClick={handleDelete} disabled={deleteLoading}>
                    {deleteLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Delete
                  </Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Content - Tabs */}
          <div className="lg:col-span-3 space-y-6">
            <Tabs defaultValue="data" className="w-full">
              <div className="bg-white p-1 rounded-lg border inline-flex mb-6 shadow-sm">
                <TabsList className="bg-transparent h-auto p-0 gap-1">
                  <TabsTrigger value="data" className="data-[state=active]:bg-gray-100 data-[state=active]:text-gray-900 text-gray-500 px-4 py-2 rounded-md transition-all">
                    Form Data
                  </TabsTrigger>
                  <TabsTrigger value="approvals" className="data-[state=active]:bg-gray-100 data-[state=active]:text-gray-900 text-gray-500 px-4 py-2 rounded-md transition-all">
                    Approvals
                    {submission.approvals && submission.approvals.length > 0 && (
                      <span className="ml-2 bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full text-[10px] font-bold">{submission.approvals.length}</span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="workflows" className="data-[state=active]:bg-gray-100 data-[state=active]:text-gray-900 text-gray-500 px-4 py-2 rounded-md transition-all">
                    Workflows
                    {executions.length > 0 && (
                      <span className="ml-2 bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full text-[10px] font-bold">{executions.length}</span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="files" className="data-[state=active]:bg-gray-100 data-[state=active]:text-gray-900 text-gray-500 px-4 py-2 rounded-md transition-all">
                    Files
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="data" className="mt-0 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <Card className="print:shadow-none print:border-none overflow-hidden border-gray-200 shadow-sm">
                  <CardHeader className="bg-gray-50/50 border-b px-6 py-4">
                    <div className="flex items-center justify-between">
                      <div>
                         <CardTitle className="text-lg font-semibold text-gray-900">Submission Data</CardTitle>
                         <CardDescription className="mt-1">
                           Captured data from the form submission
                         </CardDescription>
                      </div>
                      {submission.isTest && <Badge variant="warning">Test Data</Badge>}
                    </div>
                  </CardHeader>
                  <CardContent className="p-6 print:p-0">
                    {isJsonView ? (
                      <div className="bg-slate-950 text-slate-50 p-4 rounded-lg overflow-x-auto border border-slate-800 shadow-inner">
                        <pre className="text-xs font-mono leading-relaxed">
                          {JSON.stringify(submission.data, null, 2)}
                        </pre>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {Object.entries(submission.data).map(([key, value]) => (
                          <div key={key} className="group flex flex-col md:flex-row md:items-start border-b border-gray-100 pb-6 last:border-0 last:pb-0">
                            <div className="md:w-1/3 mb-2 md:mb-0 pr-4">
                              <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                                {fieldLabelsMap[key] || key.replace(/_/g, ' ')}
                              </label>
                              <span className="text-[10px] text-gray-400 font-mono uppercase tracking-tight">
                                {key}
                              </span>
                            </div>
                            <div className="md:w-2/3">
                              <div className="text-sm text-gray-900 break-words">
                                {typeof value === 'object' && value !== null ? (
                                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 shadow-sm">
                                    <JsonViewer data={value} />
                                  </div>
                                ) : (
                                  <div className="bg-white p-3 rounded-lg border border-gray-100 shadow-sm group-hover:border-blue-100 group-hover:bg-blue-50/30 transition-all duration-200">
                                    <span className="whitespace-pre-wrap leading-relaxed">{String(value)}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="approvals" className="mt-0 animate-in fade-in slide-in-from-bottom-4 duration-500">
                 <div className="space-y-6">
                    {(!submission.approvals || submission.approvals.length === 0) ? (
                      <Card className="border-dashed">
                        <CardContent className="py-12 text-center text-gray-500 flex flex-col items-center">
                          <Shield className="w-10 h-10 text-gray-300 mb-3" />
                          <p>No approval history found for this submission.</p>
                        </CardContent>
                      </Card>
                    ) : (
                      <ApprovalTimeline approvals={submission.approvals} />
                    )}
                 </div>
              </TabsContent>

              <TabsContent value="workflows" className="mt-0 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <Card className="shadow-sm border-gray-200">
                  <CardHeader className="px-6 py-4 border-b bg-gray-50/50 flex flex-row items-center justify-between space-y-0">
                    <div>
                       <CardTitle className="text-lg font-semibold text-gray-900">Workflow Executions</CardTitle>
                       <CardDescription>Automated processes triggered by this submission</CardDescription>
                    </div>
                    <Badge variant="secondary" className="px-3">{executions.length} Total</Badge>
                  </CardHeader>
                  <CardContent className="p-6">
                    <WorkflowExecutionsList 
                      executions={executions as any} 
                      isLoading={loading} 
                      onRefresh={fetchData} 
                    />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="files" className="mt-0 animate-in fade-in slide-in-from-bottom-4 duration-500">
                 <UploadedFiles data={submission.data} />
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar - Metadata */}
          <div className="lg:col-span-1 space-y-6 print:hidden">
            <Card className="shadow-sm border-gray-200">
              <CardHeader className="pb-3 bg-gray-50/50 border-b">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider text-gray-500">Technical Metadata</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="space-y-1">
                  <span className="text-xs text-gray-500 font-medium flex items-center gap-1">
                     <Globe className="w-3 h-3" /> IP Address
                  </span>
                  <div className="text-sm font-mono bg-gray-100 px-2 py-1 rounded border border-gray-200 w-fit">
                     {submission.ipAddress || 'N/A'}
                  </div>
                </div>

                <Separator />
                
                {submission.formVersionId && (
                  <div className="space-y-1">
                    <span className="text-xs text-gray-500 font-medium flex items-center gap-1">
                       <GitBranch className="w-3 h-3" /> Form Version
                    </span>
                    <div className="text-xs text-gray-700 font-mono break-all bg-gray-50 p-2 rounded border">
                      {submission.formVersionId}
                    </div>
                  </div>
                )}
                
                <Separator />

                {submission.userAgent && (
                  <div className="space-y-1">
                    <span className="text-xs text-gray-500 font-medium">User Agent</span>
                    <div className="text-xs text-gray-600 break-words bg-gray-50 p-2 rounded border leading-tight">
                      {submission.userAgent}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-blue-50 border-blue-100 shadow-sm">
              <CardContent className="p-4">
                 <h4 className="text-blue-900 font-semibold text-sm mb-2">Need Help?</h4>
                 <p className="text-blue-700 text-xs mb-3">
                   If you need to audit this submission or report an issue, please reference the ID below.
                 </p>
                 <code className="block bg-white px-2 py-1 rounded border border-blue-200 text-xs text-blue-800 font-mono break-all cursor-pointer hover:bg-blue-50" onClick={handleCopyId}>
                    {submission.id}
                 </code>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
