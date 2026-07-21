'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle, XCircle, Loader2, AlertCircle } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

export default function ApprovalPage() {
  const params = useParams();
  const token = params.token as string;
  const [approval, setApproval] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  useEffect(() => {
    const fetchApproval = async () => {
      try {
        const apiUrl = API_BASE_URL;
        const res = await fetch(`${apiUrl}/approvals/public/${token}`);
        
        if (!res.ok) {
          throw new Error('Approval request not found or expired');
        }
        
        const data = await res.json();
        setApproval(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchApproval();
    }
  }, [token]);

  const handleAction = async (status: 'APPROVED' | 'REJECTED') => {
    setProcessing(true);
    setMessage(null);
    try {
      const apiUrl = API_BASE_URL;
      const res = await fetch(`${apiUrl}/approvals/public/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, comments })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to process approval');
      }

      const updated = await res.json();
      setApproval(updated);
      setMessage({ type: 'success', text: `Request successfully ${status.toLowerCase()}.` });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 p-4">
        <div className="w-full max-w-md bg-white p-6 rounded-lg shadow-md border border-red-200">
          <div className="flex items-center gap-3 text-red-600 mb-2">
            <AlertCircle className="h-6 w-6" />
            <h2 className="text-lg font-semibold">Error</h2>
          </div>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  if (approval.status !== 'PENDING') {
    return (
       <div className="flex items-center justify-center min-h-screen bg-gray-50 p-4">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md text-center">
          <div className="mx-auto mb-4 flex justify-center">
            {approval.status === 'APPROVED' ? (
              <CheckCircle className="h-16 w-16 text-green-500" />
            ) : (
              <XCircle className="h-16 w-16 text-red-500" />
            )}
          </div>
          <h2 className="text-2xl font-bold mb-2 text-gray-900">
            Request {approval.status === 'APPROVED' ? 'Approved' : 'Rejected'}
          </h2>
          <p className="text-gray-500">
            This request was processed on {new Date(approval.reviewedAt).toLocaleString()}
          </p>
          {approval.comments && (
             <div className="mt-4 p-4 bg-gray-50 rounded text-left">
               <span className="text-xs font-semibold text-gray-500 uppercase">Comments</span>
               <p className="text-gray-700 mt-1">{approval.comments}</p>
             </div>
          )}
        </div>
      </div>
    );
  }

  const submissionData = approval.submission?.data ? 
    (typeof approval.submission.data === 'string' ? JSON.parse(approval.submission.data) : approval.submission.data) 
    : {};

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-gray-900">Approval Required</h1>
              <p className="text-sm text-gray-500 mt-1">
                For step: <span className="font-medium text-gray-900">{approval.stepName}</span>
              </p>
            </div>
            <div className="text-sm text-gray-500">
              {new Date(approval.createdAt).toLocaleDateString()}
            </div>
          </div>
          
          <div className="p-6 space-y-6">
            {message && (
              <div className={`p-4 rounded-md flex items-start gap-3 ${
                message.type === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
              }`}>
                {message.type === 'success' ? <CheckCircle className="h-5 w-5 shrink-0" /> : <AlertCircle className="h-5 w-5 shrink-0" />}
                <p>{message.text}</p>
              </div>
            )}

            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Submission Details</h3>
              <div className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
                <dl className="divide-y divide-gray-200">
                  {Object.entries(submissionData).map(([key, value], index) => (
                    <div key={key} className={`grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                      <dt className="text-sm font-medium text-gray-500 capitalize">{key.replace(/_/g, ' ')}</dt>
                      <dd className="text-sm text-gray-900 sm:col-span-2 break-words">
                         {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                      </dd>
                    </div>
                  ))}
                  {Object.keys(submissionData).length === 0 && (
                    <div className="p-4 text-center text-gray-500 italic">No submission data available</div>
                  )}
                </dl>
              </div>
            </div>

            <div>
              <label htmlFor="comments" className="block text-sm font-medium text-gray-700 mb-2">
                Comments (Optional)
              </label>
              <textarea
                id="comments"
                rows={4}
                className="shadow-sm focus:ring-blue-500 focus:border-blue-500 block w-full sm:text-sm border-gray-300 rounded-md p-3 border"
                placeholder="Add any comments or reasoning for your decision..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                disabled={processing}
              />
            </div>
          </div>

          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row gap-3 sm:justify-end">
            <button
              type="button"
              onClick={() => handleAction('REJECTED')}
              disabled={processing}
              className="inline-flex justify-center items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 w-full sm:w-auto"
            >
              {processing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
              Reject
            </button>
            <button
              type="button"
              onClick={() => handleAction('APPROVED')}
              disabled={processing}
              className="inline-flex justify-center items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 w-full sm:w-auto"
            >
              {processing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
              Approve
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
