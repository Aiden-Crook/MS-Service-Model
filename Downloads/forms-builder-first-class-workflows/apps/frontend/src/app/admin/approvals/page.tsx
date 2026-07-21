'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle, XCircle, Clock, FileText, ArrowLeft, ExternalLink } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { approvalApi, Approval, Assignment } from '@/lib/approval-api';

import { RequireFeature } from '@/components/RequireFeature';

export default function ApprovalsPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t, language } = useI18n();
  const router = useRouter();
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [activeTab, setActiveTab] = useState<'approvals' | 'assignments'>('approvals');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [approvalsData, assignmentsData] = await Promise.all([
        approvalApi.getMyApprovals(),
        approvalApi.getMyAssignments()
      ]);
      setApprovals(approvalsData);
      setAssignments(assignmentsData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const tenantId = localStorage.getItem('currentTenantId');
    if (isAuthenticated && tenantId) {
      fetchData();
    } else if (isAuthenticated && !tenantId) {
      // If authenticated but no tenant, we stop loading (it was false initially anyway)
      // But if we want to be sure:
      setLoading(false);
    }
  }, [isAuthenticated]);

  const handleApprovalAction = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await approvalApi.updateStatus(id, status);
      // Refresh data
      fetchData();
    } catch (error) {
      console.error('Failed to update status:', error);
    }
  };

  if (isLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <RequireFeature feature="approvals">
      <div className="h-full space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">{t('approvals_assignments')}</h1>
        </div>

        <div className="h-full">
          {/* Tabs */}
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8">
              <button
                onClick={() => setActiveTab('approvals')}
                className={`${activeTab === 'approvals'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center`}
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                {t('pending_approvals')}
                {approvals.filter(a => a.status === 'PENDING').length > 0 && (
                  <span className="ml-2 bg-red-100 text-red-600 py-0.5 px-2 rounded-full text-xs">
                    {approvals.filter(a => a.status === 'PENDING').length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('assignments')}
                className={`${activeTab === 'assignments'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center`}
              >
                <FileText className="w-4 h-4 mr-2" />
                {t('my_assignments')}
                {assignments.filter(a => a.status === 'PENDING').length > 0 && (
                  <span className="ml-2 bg-blue-100 text-blue-600 py-0.5 px-2 rounded-full text-xs">
                    {assignments.filter(a => a.status === 'PENDING').length}
                  </span>
                )}
              </button>
            </nav>
          </div>

          {/* Content */}
          {activeTab === 'approvals' && (
            <div className="space-y-4">
              {approvals.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                  <CheckCircle className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">{t('no_approvals')}</h3>
                  <p className="mt-1 text-sm text-gray-500">{t('no_pending_approvals')}</p>
                </div>
              ) : (
                approvals.map((approval) => (
                  <div
                    key={approval.id}
                    className={`bg-white rounded-lg shadow-sm border p-6 ${approval.status === 'PENDING' ? 'border-l-4 border-l-yellow-400' :
                        approval.status === 'APPROVED' ? 'border-l-4 border-l-green-500' :
                          'border-l-4 border-l-red-500'
                      }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center space-x-2">
                          <h3 className="text-lg font-medium text-gray-900">{approval.stepName}</h3>
                          <span className={`px-2 py-1 text-xs font-semibold rounded-full ${approval.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                              approval.status === 'APPROVED' ? 'bg-green-100 text-green-800' :
                                'bg-red-100 text-red-800'
                            }`}>
                            {t(approval.status.toLowerCase())}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-gray-500">
                          {t('submission_for')} <strong>{approval.submission?.form?.title || t('unknown_form')}</strong>
                        </p>
                        <div className="mt-4 bg-gray-50 p-4 rounded-md text-sm text-gray-700 font-mono overflow-auto max-h-40">
                          {JSON.stringify(approval.submission?.data || {}, null, 2)}
                        </div>
                        <div className="mt-2 text-xs text-gray-400 flex items-center">
                          <Clock className="w-3 h-3 mr-1" />
                          {new Date(approval.createdAt).toLocaleString(language)}
                        </div>
                      </div>

                      {approval.status === 'PENDING' && (
                        <div className="flex flex-col space-y-2 ml-4">
                          <button
                            onClick={() => handleApprovalAction(approval.id, 'APPROVED')}
                            className="flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 shadow-sm"
                          >
                            <CheckCircle className="w-4 h-4 mr-2" />
                            {t('approve')}
                          </button>
                          <button
                            onClick={() => handleApprovalAction(approval.id, 'REJECTED')}
                            className="flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 shadow-sm"
                          >
                            <XCircle className="w-4 h-4 mr-2" />
                            {t('reject')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'assignments' && (
            <div className="space-y-4">
              {assignments.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                  <FileText className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">{t('no_assignments')}</h3>
                  <p className="mt-1 text-sm text-gray-500">{t('no_pending_assignments')}</p>
                </div>
              ) : (
                assignments.map((assignment) => (
                  <div key={assignment.id} className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">{assignment.form?.title || t('untitled_form')}</h3>
                        <p className="text-sm text-gray-500 mt-1">
                          {t('assigned_on')} {new Date(assignment.createdAt).toLocaleDateString(language)}
                          {assignment.dueDate && ` • ${t('due')} ${new Date(assignment.dueDate).toLocaleDateString(language)}`}
                        </p>
                        {assignment.metadata && (
                          <p className="text-xs text-gray-400 mt-2">
                            {t('context')}: {JSON.stringify(assignment.metadata)}
                          </p>
                        )}
                      </div>
                      <div>
                        <button
                          onClick={() => window.open(`/forms/${assignment.formId}?assignmentId=${assignment.id}`, '_blank')}
                          className="flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          {t('complete_form')}
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </RequireFeature>
  );
}
