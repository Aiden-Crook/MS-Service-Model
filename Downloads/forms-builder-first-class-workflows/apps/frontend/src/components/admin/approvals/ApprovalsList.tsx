import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Clock, CheckCircle, XCircle, Loader2, ExternalLink, Eye, Undo2 } from 'lucide-react';
import { Approval, ReturnTarget, approvalApi } from '@/lib/approval-api';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function ReturnPopover({
  approval,
  onReturned,
  disabled
}: {
  approval: Approval;
  onReturned: () => void;
  disabled: boolean;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loadingTargets, setLoadingTargets] = useState(false);
  const [targets, setTargets] = useState<ReturnTarget[] | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState<string | null>(null);

  const loadTargets = async () => {
    setLoadingTargets(true);
    try {
      const result = await approvalApi.getReturnTargets(approval.submissionId, approval.stepId);
      setTargets(result);
    } catch (error) {
      console.error('Failed to load return targets:', error);
      setTargets([]);
    } finally {
      setLoadingTargets(false);
    }
  };

  const sendBack = async (returnToStepId: string) => {
    try {
      setSubmitting(returnToStepId);
      await approvalApi.updateStatus(approval.id, 'RETURNED', comment, returnToStepId);
      toast({ title: 'Returned', description: 'This submission has been sent back.' });
      setOpen(false);
      setComment('');
      onReturned();
    } catch (error) {
      console.error('Failed to return submission:', error);
      toast({ title: 'Error', description: 'Failed to return this submission.', variant: 'destructive' });
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (next) loadTargets(); }}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          className="text-amber-600 hover:text-amber-900 hover:bg-amber-50"
        >
          <Undo2 className="h-4 w-4 mr-1" />
          Return
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end">
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-gray-700 block mb-1">Reason (visible to whoever receives it)</label>
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What needs to change?"
              className="text-sm"
              rows={2}
            />
          </div>

          <div>
            <label className="text-xs font-medium text-gray-700 block mb-1">Send back to</label>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              <button
                onClick={() => sendBack('submitter')}
                disabled={!!submitting}
                className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-gray-100 flex items-center justify-between disabled:opacity-50"
              >
                <span>Original submitter</span>
                {submitting === 'submitter' && <Loader2 className="h-3 w-3 animate-spin" />}
              </button>

              {loadingTargets && (
                <div className="flex justify-center py-2"><Loader2 className="h-4 w-4 animate-spin text-gray-400" /></div>
              )}

              {!loadingTargets && targets?.map((target) => (
                <button
                  key={target.stepId}
                  onClick={() => sendBack(target.stepId)}
                  disabled={!!submitting}
                  className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-gray-100 flex items-center justify-between disabled:opacity-50"
                >
                  <span className="truncate">{target.assignedTo || target.stepName}</span>
                  {submitting === target.stepId && <Loader2 className="h-3 w-3 animate-spin flex-shrink-0" />}
                </button>
              ))}

              {!loadingTargets && targets?.length === 0 && (
                <p className="text-xs text-gray-400 px-2 py-1">No earlier approval steps for this submission yet.</p>
              )}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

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
                  approval.status === 'RETURNED' ? 'bg-amber-100 text-amber-800' :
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
                      <ReturnPopover approval={approval} onReturned={onRefresh} disabled={!!processingId} />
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
