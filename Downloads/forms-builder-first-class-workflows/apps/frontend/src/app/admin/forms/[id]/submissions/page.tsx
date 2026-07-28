"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, Eye } from 'lucide-react';

interface Submission {
  id: string;
  data: any;
  submittedAt: string;
  status: string;
  isTest?: boolean;
}

export default function SubmissionsPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [formTitle, setFormTitle] = useState('');
  const [viewMode, setViewMode] = useState<'all' | 'production' | 'test'>('all');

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
    const fetchSubmissions = async () => {
      try {
        if (!isAuthenticated) return;

        const [formRes, subsRes] = await Promise.all([
          api.get(`/forms/${params.id}`),
          api.get(`/forms/${params.id}/submissions`)
        ]);
        setFormTitle(formRes.data.title);
        
        // Handle paginated response { data: [], total: 0 }
        const submissionsData = Array.isArray(subsRes.data) ? subsRes.data : (subsRes.data?.data || []);
        setSubmissions(submissionsData);
        setFilteredSubmissions(submissionsData);
      } catch (error) {
        console.error('Failed to fetch data', error);
      } finally {
        setLoading(false);
      }
    };

    if (params.id && isAuthenticated) {
      fetchSubmissions();
    }
  }, [params.id, isAuthenticated]);

  useEffect(() => {
    const safeSubmissions = Array.isArray(submissions) ? submissions : [];
    if (viewMode === 'all') {
      setFilteredSubmissions(safeSubmissions);
    } else if (viewMode === 'test') {
      setFilteredSubmissions(safeSubmissions.filter(s => s.isTest));
    } else {
      setFilteredSubmissions(safeSubmissions.filter(s => !s.isTest));
    }
  }, [viewMode, submissions]);

  if (loading) {
    return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
            <Button variant="ghost" onClick={() => router.back()} className="mr-4">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            <h1 className="text-2xl font-bold">Submissions: {formTitle}</h1>
        </div>
        <div className="flex bg-gray-100 p-1 rounded-lg">
            <button
                onClick={() => setViewMode('all')}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                    viewMode === 'all' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
                }`}
            >
                All
            </button>
            <button
                onClick={() => setViewMode('production')}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                    viewMode === 'production' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
                }`}
            >
                Production
            </button>
            <button
                onClick={() => setViewMode('test')}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                    viewMode === 'test' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
                }`}
            >
                Test
            </button>
        </div>
      </div>

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Mode</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredSubmissions.map((sub) => (
              <tr key={sub.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{sub.id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {sub.isTest ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                            Test
                        </span>
                    ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            Prod
                        </span>
                    )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(sub.submittedAt).toLocaleString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        sub.status === 'APPROVED' ? 'bg-green-100 text-green-800' : 
                        sub.status === 'REJECTED' ? 'bg-red-100 text-red-800' : 
                        'bg-yellow-100 text-yellow-800'
                    }`}>
                        {sub.status}
                    </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <Button variant="outline" size="sm" onClick={() => router.push(`/admin/forms/${params.id}/submissions/${sub.id}`)}>
                    <Eye className="w-4 h-4 mr-2" /> View Details
                  </Button>
                </td>
              </tr>
            ))}
            {filteredSubmissions.length === 0 && (
                <tr>
                    <td colSpan={5} className="px-6 py-4 text-center text-gray-500">No submissions found.</td>
                </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
