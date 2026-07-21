'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Clock, Eye, CheckCircle, XCircle, Search, ChevronLeft, ChevronRight, Mail } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { formsApi } from '@/lib/forms-service';
import { approvalApi } from '@/lib/approval-api';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Input } from '@/components/ui/input';

export default function SubmissionsPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t, language } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'all' | 'production' | 'test'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

  // ... (lines 27-29)

  const isSuperAdmin = user?.role === 'superadmin';

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  // Handle search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Reset page when debounced search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: any = {
        limit: pageSize,
        offset: (currentPage - 1) * pageSize,
        status: filterStatus,
        search: debouncedSearchTerm || undefined,
      };

      if (viewMode === 'test') {
        params.isTest = true;
      } else if (viewMode === 'production') {
        params.isTest = false;
      }

      const response = await formsApi.getMySubmissions(params);
      setSubmissions(response.data);
      setTotalSubmissions(response.total);
    } catch (error) {
      console.error('Failed to fetch submissions:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch submissions.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchData();
    }
  }, [isAuthenticated, currentPage, filterStatus, viewMode, debouncedSearchTerm]);

  const handleViewSubmission = (submission: any) => {
    if (submission.formId && submission.id) {
      router.push(`/admin/forms/${submission.formId}/submissions/${submission.id}`);
    } else {
      console.error('Missing formId or submissionId', submission);
    }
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

      toast({
        title: status === 'APPROVED' ? 'Submission Approved' : 'Submission Rejected',
        description: `The submission has been ${status.toLowerCase()}.`,
      });

      // Refresh list
      fetchData();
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

  const totalPages = Math.ceil(totalSubmissions / pageSize);

  if (isLoading || (loading && submissions.length === 0)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="h-full space-y-6">
      <div className="flex flex-col space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('submissions_approvals') || 'Submissions & Approvals'}</h1>
            <p className="text-sm text-gray-500">{t('submissions_desc') || 'View and manage form submissions and approvals.'}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder={t('search_submissions') || 'Search submissions...'}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 w-full sm:w-64"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => { setViewMode('all'); setCurrentPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${viewMode === 'all'
                  ? 'bg-white text-gray-900 shadow'
                  : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {t('all') || 'All Environments'}
            </button>
            <button
              onClick={() => { setViewMode('production'); setCurrentPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${viewMode === 'production'
                  ? 'bg-white text-gray-900 shadow'
                  : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {t('production') || 'Production'}
            </button>
            <button
              onClick={() => { setViewMode('test'); setCurrentPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${viewMode === 'test'
                  ? 'bg-white text-gray-900 shadow'
                  : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {t('test') || 'Test'}
            </button>
          </div>

          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => { setFilterStatus('ALL'); setCurrentPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${filterStatus === 'ALL'
                  ? 'bg-white text-gray-900 shadow'
                  : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {t('all_status') || 'All Status'}
            </button>
            <button
              onClick={() => { setFilterStatus('PENDING_APPROVAL'); setCurrentPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${filterStatus === 'PENDING_APPROVAL'
                  ? 'bg-white text-blue-600 shadow'
                  : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {t('pending_approval') || 'Pending Approval'}
            </button>
            <button
              onClick={() => { setFilterStatus('APPROVED'); setCurrentPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${filterStatus === 'APPROVED'
                  ? 'bg-white text-green-600 shadow'
                  : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {t('approved') || 'Approved'}
            </button>
            <button
              onClick={() => { setFilterStatus('REJECTED'); setCurrentPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${filterStatus === 'REJECTED'
                  ? 'bg-white text-red-600 shadow'
                  : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {t('rejected') || 'Rejected'}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden border border-gray-200 relative">
        {loading && submissions.length > 0 && (
          <div className="absolute inset-0 bg-white/50 flex items-center justify-center z-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('form_submission') || 'Form / ID'}
                </th>
                {isSuperAdmin && (
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('tenant') || 'Tenant'}
                  </th>
                )}
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('submitter') || 'Submitter'}
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('env_version') || 'Env / Ver'}
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('status') || 'Status'}
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('date') || 'Date'}
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('actions') || 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 7 : 6} className="px-6 py-12 text-center">
                    <FileText className="mx-auto h-12 w-12 text-gray-400" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900">{t('no_submissions') || 'No submissions found'}</h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {filterStatus === 'PENDING_APPROVAL'
                        ? (t('no_pending_approvals') || 'No submissions currently require approval.')
                        : (t('no_submissions_desc') || 'No submissions found.')}
                    </p>
                  </td>
                </tr>
              ) : (
                submissions.map((submission) => (
                  <tr key={submission.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div className={`flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-lg ${submission.isTest ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-600'}`}>
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900 truncate max-w-[180px]" title={submission.formTitle}>
                            {submission.formTitle || t('untitled_form') || 'Untitled Form'}
                          </div>
                          <div className="text-[10px] text-gray-400 font-mono flex items-center">
                            ID: {submission.id.substring(0, 8)}...
                          </div>
                          {submission.data && (
                            <div className="text-[10px] text-gray-400 italic mt-1 truncate max-w-[180px]">
                              {Object.entries(submission.data)
                                .filter(([k, v]) => typeof v !== 'object' && k !== 'id')
                                .slice(0, 2)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    {isSuperAdmin && (
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-600">
                          {submission.tenantId || 'Default'}
                        </div>
                      </td>
                    )}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <div className="flex items-center text-sm text-gray-900">
                          <Mail className="h-3.5 w-3.5 mr-1.5 text-gray-400" />
                          <span className="truncate max-w-[150px]" title={submission.guestEmail || submission.userId}>
                            {submission.guestEmail || submission.userId || t('anonymous') || 'Anonymous'}
                          </span>
                        </div>
                        {submission.userId && submission.guestEmail && (
                          <span className="text-[10px] text-gray-400 ml-5">
                            User ID: {submission.userId.substring(0, 8)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col space-y-1">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase w-fit ${submission.isTest
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-green-100 text-green-700'
                          }`}>
                          {submission.isTest ? 'Test' : 'Prod'}
                        </span>
                        {submission.formVersionId && (
                          <span className="text-[10px] text-gray-500">
                            v{submission.formVersionId.split('-').pop() || submission.formVersionId.substring(0, 4)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col space-y-1">
                        <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full w-fit ${submission.status === 'APPROVED' ? 'bg-green-100 text-green-800 border border-green-200' :
                            submission.status === 'REJECTED' ? 'bg-red-100 text-red-800 border border-red-200' :
                              submission.status === 'PENDING_APPROVAL' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                submission.status === 'SUBMITTED' ? 'bg-gray-100 text-gray-800 border border-gray-200' :
                                  'bg-yellow-100 text-yellow-800 border border-yellow-200'
                          }`}>
                          {submission.status}
                        </span>
                        {submission.status === 'PENDING_APPROVAL' && submission.approvals?.length > 0 && (
                          <span className="text-[10px] text-blue-600 font-medium ml-1">
                            {submission.approvals.find((a: any) => a.status === 'PENDING')?.stepName || 'Pending Approval'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 flex items-center">
                        <Clock className="h-3.5 w-3.5 mr-1.5 text-gray-400" />
                        {new Date(submission.submittedAt).toLocaleDateString(language, { month: 'short', day: 'numeric' })}
                      </div>
                      <div className="text-[10px] text-gray-500 ml-5">
                        {new Date(submission.submittedAt).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        {submission.status === 'PENDING_APPROVAL' && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleApproval(submission, 'APPROVED')}
                              disabled={!!processingId}
                              className="h-8 text-green-600 hover:text-green-700 hover:bg-green-50 border-green-200"
                            >
                              {processingId === submission.id ? (
                                <span className="animate-spin h-3.5 w-3.5 border-b-2 border-green-600 rounded-full" />
                              ) : (
                                <CheckCircle className="h-3.5 w-3.5" />
                              )}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleApproval(submission, 'REJECTED')}
                              disabled={!!processingId}
                              className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                            >
                              {processingId === submission.id ? (
                                <span className="animate-spin h-3.5 w-3.5 border-b-2 border-red-600 rounded-full" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewSubmission(submission)}
                          className="h-8 text-blue-600 hover:text-blue-900"
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          {t('view') || 'View'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalSubmissions > 0 && (
          <div className="bg-gray-50 px-6 py-4 flex items-center justify-between border-t border-gray-200">
            <div className="flex-1 flex justify-between sm:hidden">
              <Button
                variant="outline"
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1 || loading}
              >
                {t('previous') || 'Previous'}
              </Button>
              <Button
                variant="outline"
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages || loading}
              >
                {t('next') || 'Next'}
              </Button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  {t('showing') || 'Showing'}{' '}
                  <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span>{' '}
                  {t('to') || 'to'}{' '}
                  <span className="font-medium">
                    {Math.min(currentPage * pageSize, totalSubmissions)}
                  </span>{' '}
                  {t('of') || 'of'}{' '}
                  <span className="font-medium">{totalSubmissions}</span>{' '}
                  {t('results') || 'results'}
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1 || loading}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <span className="sr-only">Previous</span>
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  {[...Array(totalPages)].map((_, i) => (
                    <button
                      key={i + 1}
                      onClick={() => setCurrentPage(i + 1)}
                      disabled={loading}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${currentPage === i + 1
                          ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                          : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                        }`}
                    >
                      {i + 1}
                    </button>
                  )).slice(Math.max(0, currentPage - 3), Math.min(totalPages, currentPage + 2))}
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages || loading}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <span className="sr-only">Next</span>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
