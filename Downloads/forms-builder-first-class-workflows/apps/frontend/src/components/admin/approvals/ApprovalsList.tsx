import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Clock, CheckCircle, XCircle, Loader2, ExternalLink, Eye } from 'lucide-react';
import { Approval, approvalApi } from '@/lib/approval-api';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useI18n } from '@/lib/i18n-context';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"

interface ApprovalsListProps {
  approvals: Approval[];
  onRefresh: () => void;
  isLoading?: boolean;
}

export function ApprovalsList({ approvals, onRefresh, isLoading }: ApprovalsListProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { t, language } = useI18n();
  const [processingId, setProcessingId] = useState<string | null>(null);

  const handleApprovalAction = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      setProcessingId(id);
      await approvalApi.updateStatus(id, status);
      
      toast({
        title: status === 'APPROVED' ? (t('approved') || 'Approved') : (t('rejected') || 'Rejected'),
        description: status === 'APPROVED' ? (t('approval_success') || 'Request approved successfully') : (t('rejection_success') || 'Request rejected successfully'),
      });

      onRefresh();
    } catch (error) {
      console.error('Failed to update status:', error);
      toast({
        title: t('error') || 'Error',
        description: t('status_update_failed') || 'Failed to update status.',
        variant: 'destructive'
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (approvals.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
        <CheckCircle className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">{t('no_approvals') || 'No approvals'}</h3>
        <p className="mt-1 text-sm text-gray-500">{t('no_pending_approvals') || "You don't have any pending approvals."}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-md border">
      <Table>
        <TableHeader>
          <TableRow className="bg-gray-50">
            <TableHead>{t('step_name') || 'Step Name'}</TableHead>
            <TableHead>{t('form') || 'Form'}</TableHead>
            <TableHead>{t('submitted_data') || 'Data'}</TableHead>
            <TableHead>{t('submitted_at') || 'Submitted At'}</TableHead>
            <TableHead>{t('status') || 'Status'}</TableHead>
            <TableHead className="text-right">{t('actions') || 'Actions'}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {approvals.map((approval) => (
            <TableRow key={approval.id} className="hover:bg-gray-50">
              <TableCell className="font-medium text-gray-900">
                {approval.stepName}
              </TableCell>
              <TableCell>
                <span className="text-sm text-gray-700">
                    {approval.submission?.form?.title || t('unknown_form') || 'Unknown Form'}
                </span>
              </TableCell>
              <TableCell>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <div className="max-w-[200px] truncate text-sm text-gray-500 cursor-help font-mono bg-gray-50 px-2 py-1 rounded">
                                {JSON.stringify(approval.submission?.data || {}, null, 0)}
                            </div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-[400px] max-h-[300px] overflow-auto p-4">
                            <pre className="text-xs">{JSON.stringify(approval.submission?.data || {}, null, 2)}</pre>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
              </TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="text-sm text-gray-900">
                    {new Date(approval.createdAt).toLocaleDateString(language)}
                  </span>
                  <span className="text-xs text-gray-500">
                    {new Date(approval.createdAt).toLocaleTimeString(language)}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  approval.status === 'APPROVED' ? 'bg-green-100 text-green-800' :
                  approval.status === 'REJECTED' ? 'bg-red-100 text-red-800' :
                  approval.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {t(approval.status.toLowerCase()) || approval.status}
                </span>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  {approval.status === 'PENDING' && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleApprovalAction(approval.id, 'APPROVED')}
                        disabled={!!processingId}
                        className="text-green-600 hover:text-green-900 hover:bg-green-50"
                      >
                        {processingId === approval.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle className="h-4 w-4 mr-1" />
                        )}
                        {t('approve') || 'Approve'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleApprovalAction(approval.id, 'REJECTED')}
                        disabled={!!processingId}
                        className="text-red-600 hover:text-red-900 hover:bg-red-50"
                      >
                         {processingId === approval.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <XCircle className="h-4 w-4 mr-1" />
                        )}
                        {t('reject') || 'Reject'}
                      </Button>
                    </>
                  )}
                  {approval.token && (
                     <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(`/approval/${approval.token}`, '_blank')}
                        className="text-blue-600 hover:text-blue-900 hover:bg-blue-50"
                     >
                        <ExternalLink className="h-4 w-4" />
                     </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
