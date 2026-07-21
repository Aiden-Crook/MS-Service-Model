import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Clock, Eye, AlertCircle, Loader2, CheckCircle, XCircle, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { formsApi } from '@/lib/forms-service';
import { approvalApi } from '@/lib/approval-api';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFeatures } from '@/hooks/useFeatures';

interface FormSubmissionsListProps {
  formId: string;
}

export function FormSubmissionsList({ formId }: FormSubmissionsListProps) {
  const router = useRouter();
  const { logUsage } = useFeatures();
  const { toast } = useToast();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  
  // Pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [total, setTotal] = useState(0);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const offset = (page - 1) * limit;
      
      // Fetch submissions
      const response = await formsApi.getFormSubmissions(formId, { limit, offset });
      
      setSubmissions(response.data);
      setTotal(response.total);
    } catch (err) {
      console.error('Failed to fetch submissions:', err);
      setError('Failed to load submissions. Please try again.');
      toast({
        title: 'Error',
        description: 'Failed to load submissions',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (formId) {
      fetchSubmissions();
    }
  }, [formId, page, limit]);

  const totalPages = Math.ceil(total / limit);

  const handleViewSubmission = (submissionId: string) => {
    // Navigate to the detail view of the submission
    // Assuming the route is /admin/forms/[formId]/submissions/[submissionId]
    logUsage('form-submission', 'view_submission', { formId, submissionId });
    router.push(`/admin/forms/${formId}/submissions/${submissionId}`);
  };

  const handleApproval = async (submission: any, status: 'APPROVED' | 'REJECTED') => {
    try {
      setProcessingId(submission.id);
      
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
      
      logUsage('approvals-workflow', 'update_status', { 
        formId, 
        submissionId: submission.id,
        status 
      });

      toast({
        title: status === 'APPROVED' ? 'Submission Approved' : 'Submission Rejected',
        description: `The submission has been ${status.toLowerCase()}.`,
      });

      // Refresh list
      fetchSubmissions();
    } catch (error) {
      console.error('Failed to update status:', error);
      toast({
        title: 'Error',
        description: 'Failed to update submission status.',
        variant: 'destructive'
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (submissionId: string) => {
    if (!confirm('Are you sure you want to delete this submission? This action cannot be undone.')) {
      return;
    }

    try {
      setProcessingId(submissionId);
      await formsApi.deleteSubmission(submissionId);
      
      toast({
        title: 'Submission Deleted',
        description: 'The submission has been successfully deleted.',
      });

      fetchSubmissions();
    } catch (error) {
      console.error('Failed to delete submission:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete submission.',
        variant: 'destructive'
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
        <h3 className="text-lg font-medium text-gray-900">Error Loading Submissions</h3>
        <p className="text-sm text-gray-500 mt-2 mb-4">{error}</p>
        <Button onClick={fetchSubmissions} variant="outline">
          Try Again
        </Button>
      </div>
    );
  }

  if (submissions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center bg-white rounded-lg border border-dashed border-gray-300">
        <FileText className="h-12 w-12 text-gray-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-900">No Submissions Yet</h3>
        <p className="text-sm text-gray-500 mt-2">
          This form hasn't received any submissions yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">
          Submissions ({submissions.length})
        </h3>
        <Button variant="outline" size="sm" onClick={fetchSubmissions}>
          Refresh
        </Button>
      </div>

      <div className="bg-white rounded-md border shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead>Submission ID</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {submissions.map((submission) => (
              <TableRow key={submission.id} className="hover:bg-gray-50">
                <TableCell className="font-medium text-gray-900">
                  {submission.id.substring(0, 8)}...
                </TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="text-sm text-gray-900">
                      {new Date(submission.submittedAt).toLocaleDateString()}
                    </span>
                    <span className="text-xs text-gray-500">
                      {new Date(submission.submittedAt).toLocaleTimeString()}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    submission.status === 'APPROVED' ? 'bg-green-100 text-green-800' :
                    submission.status === 'REJECTED' ? 'bg-red-100 text-red-800' :
                    submission.status === 'PENDING_APPROVAL' ? 'bg-orange-100 text-orange-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {submission.status ? submission.status.replace(/_/g, ' ') : 'PENDING'}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {(submission.status === 'PENDING_APPROVAL' || submission.approvals?.some((a: any) => a.status === 'PENDING')) && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleApproval(submission, 'APPROVED')}
                          disabled={!!processingId}
                          className="text-green-600 hover:text-green-900 hover:bg-green-50"
                        >
                          {processingId === submission.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle className="h-4 w-4 mr-1" />
                          )}
                          Approve
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleApproval(submission, 'REJECTED')}
                          disabled={!!processingId}
                          className="text-red-600 hover:text-red-900 hover:bg-red-50"
                        >
                          {processingId === submission.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <XCircle className="h-4 w-4 mr-1" />
                          )}
                          Reject
                        </Button>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleViewSubmission(submission.id)}
                      className="text-blue-600 hover:text-blue-900"
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      View
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(submission.id)}
                      disabled={!!processingId}
                      className="text-red-600 hover:text-red-900 hover:bg-red-50"
                    >
                      {processingId === submission.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4 mr-1" />
                      )}
                      Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between py-2">
        <div className="text-sm text-gray-500">
          Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, total)} of {total} results
        </div>
        <div className="flex items-center space-x-2">
          <Select
            value={limit.toString()}
            onValueChange={(val) => {
              setLimit(Number(val));
              setPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-[70px]">
              <SelectValue placeholder={limit.toString()} />
            </SelectTrigger>
            <SelectContent side="top">
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-gray-600">
              Page {page} of {totalPages || 1}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages || totalPages === 0}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
