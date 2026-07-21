'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle, XCircle, Clock, FileText, ExternalLink } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { approvalApi, Approval, Assignment } from '@/lib/approval-api';
import { Button } from '@/components/ui/button';
import { ApprovalsList } from '@/components/admin/approvals/ApprovalsList';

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
      router.push('/login?redirect=/approvals');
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
    if (isAuthenticated) {
      fetchData();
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
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">{t('approvals_assignments') || 'Approvals & Assignments'}</h1>
        </div>

        <div className="bg-white rounded-lg shadow p-6 min-h-[600px]">
          {/* Tabs */}
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8">
              <button
                onClick={() => setActiveTab('approvals')}
                className={`${
                  activeTab === 'approvals'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center`}
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                {t('pending_approvals') || 'Pending Approvals'}
                {approvals.filter(a => a.status === 'PENDING').length > 0 && (
                  <span className="ml-2 bg-red-100 text-red-600 py-0.5 px-2 rounded-full text-xs">
                    {approvals.filter(a => a.status === 'PENDING').length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('assignments')}
                className={`${
                  activeTab === 'assignments'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center`}
              >
                <FileText className="w-4 h-4 mr-2" />
                {t('my_assignments') || 'My Assignments'}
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
            <ApprovalsList 
              approvals={approvals} 
              onRefresh={fetchData} 
              isLoading={loading} 
            />
          )}

          {activeTab === 'assignments' && (
            <div className="space-y-4">
              {assignments.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                  <FileText className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">{t('no_assignments') || 'No assignments'}</h3>
                  <p className="mt-1 text-sm text-gray-500">{t('no_pending_assignments') || "You don't have any pending form assignments."}</p>
                </div>
              ) : (
                assignments.map((assignment) => (
                  <div key={assignment.id} className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">{assignment.form?.title || t('untitled_form') || 'Untitled Form'}</h3>
                        <p className="text-sm text-gray-500 mt-1">
                          {t('assigned_on') || 'Assigned on'} {new Date(assignment.createdAt).toLocaleDateString(language)}
                          {assignment.dueDate && ` • ${t('due') || 'Due'} ${new Date(assignment.dueDate).toLocaleDateString(language)}`}
                        </p>
                        {assignment.metadata && (
                          <p className="text-xs text-gray-400 mt-2">
                            {t('context') || 'Context'}: {JSON.stringify(assignment.metadata)}
                          </p>
                        )}
                      </div>
                      <div>
                        <Button
                          onClick={() => window.open(`/forms/${assignment.formId}?assignmentId=${assignment.id}`, '_blank')}
                          variant="outline"
                          size="sm"
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          {t('complete_form') || 'Complete Form'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}