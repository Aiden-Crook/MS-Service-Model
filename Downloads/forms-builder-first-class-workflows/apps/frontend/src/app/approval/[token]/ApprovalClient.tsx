'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CheckCircle, XCircle, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { BACKEND_URL } from '@/lib/api';

// Import FormRenderer to show actual form
import { FormRenderer } from '@/components/form-builder/FormRenderer';

export default function ApprovalClient({ params }: { params: { token: string } }) {
  const [approval, setApproval] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [comment, setComment] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [editedData, setEditedData] = useState<Record<string, any> | null>(null);
  const { toast } = useToast();

  const searchParams = useSearchParams();
  const actionParam = searchParams.get('action'); // 'approve' or 'reject'

  useEffect(() => {
    const fetchApproval = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/approvals/public/${params.token}`);
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Failed to load approval request');
        }
        const data = await res.json();
        setApproval(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchApproval();
  }, [params.token]);

  const handleDecide = async (status: 'APPROVED' | 'REJECTED') => {
    if (!confirm(`Are you sure you want to ${status.toLowerCase()} this request?`)) return;

    setProcessing(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/approvals/public/${params.token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, comments: comment, data: editedData || undefined })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to process request');
      }

      const data = await res.json();
      setSuccessMessage(status === 'APPROVED' ? 'Request approved successfully' : 'Request rejected');
      setApproval({ ...approval, status });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md border-red-200 shadow-lg">
          <CardHeader className="text-center">
            <div className="mx-auto bg-red-100 p-3 rounded-full w-fit mb-4">
              <AlertCircle className="h-8 w-8 text-red-600" />
            </div>
            <CardTitle className="text-red-700">Error</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (successMessage || approval.status !== 'PENDING') {
    const isApproved = approval.status === 'APPROVED';
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className={cn("w-full max-w-md shadow-lg border-t-4", isApproved ? "border-t-green-500" : "border-t-red-500")}>
          <CardHeader className="text-center">
            <div className={cn("mx-auto p-3 rounded-full w-fit mb-4", isApproved ? "bg-green-100" : "bg-red-100")}>
              {isApproved ? (
                <CheckCircle className="h-12 w-12 text-green-600" />
              ) : (
                <XCircle className="h-12 w-12 text-red-600" />
              )}
            </div>
            <CardTitle className={cn("text-2xl", isApproved ? "text-green-700" : "text-red-700")}>
              {isApproved ? 'Approved' : 'Rejected'}
            </CardTitle>
            <CardDescription className="text-lg mt-2">
              {successMessage || `This request was ${approval.status.toLowerCase()}.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center text-gray-500">
            <p>You can close this window now.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Parse submission data
  let submissionData = {};
  try {
    submissionData = typeof approval.submission.data === 'string' 
      ? JSON.parse(approval.submission.data) 
      : approval.submission.data;
  } catch (e) {}

  // Parse schema
  let formSchema = approval.submission.form.schema;
  if (typeof formSchema === 'string') {
    try {
      formSchema = JSON.parse(formSchema);
    } catch (e) {}
  }

  // Parse metadata to check for visiblePages
  let visiblePages: string[] | null = null;
  let visibleFieldIds: string[] | null = null;
  if (approval.metadata) {
    try {
      const metadata = JSON.parse(approval.metadata);
      if (Array.isArray(metadata.visiblePages) && metadata.visiblePages.length > 0) {
        visiblePages = metadata.visiblePages;
      }
      if (Array.isArray(metadata.visibleFieldIds) && metadata.visibleFieldIds.length > 0) {
        visibleFieldIds = metadata.visibleFieldIds;
      }
    } catch (e) {
        console.error("Failed to parse approval metadata", e);
    }
  }

  // If visiblePages is set, filter the schema pages
  if (visiblePages && formSchema && formSchema.pages) {
    formSchema = {
      ...formSchema,
      pages: formSchema.pages.filter((p: any) => visiblePages!.includes(p.id))
    };
  }
  
  // If visibleFieldIds is set, filter the fields in the columns
  if (visibleFieldIds && formSchema && formSchema.pages) {
    formSchema = {
        ...formSchema,
        pages: formSchema.pages.map((page: any) => ({
            ...page,
            sections: page.sections.map((section: any) => ({
                ...section,
                columns: section.columns.map((column: any) => ({
                    ...column,
                    fields: column.fields.filter((field: any) => visibleFieldIds!.includes(field.id))
                }))
            }))
        }))
    };
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
        <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
            {/* Header Actions */}
            <div className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b mb-6 -mx-4 px-4 py-4 sm:rounded-lg sm:mx-0 sm:border shadow-sm flex flex-col sm:flex-row justify-between items-center gap-4">
                <div>
                    <h1 className="text-xl font-bold text-gray-900">Approval Request</h1>
                    <p className="text-sm text-gray-500">Please review the submission below.</p>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                    <Button 
                        variant="destructive" 
                        onClick={() => handleDecide('REJECTED')}
                        disabled={processing}
                        className="flex-1 sm:flex-none"
                    >
                        {processing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
                        Reject
                    </Button>
                    <Button 
                        className="bg-green-600 hover:bg-green-700 flex-1 sm:flex-none"
                        onClick={() => handleDecide('APPROVED')}
                        disabled={processing}
                    >
                        {processing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                        Approve
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                {/* Main Content - Form Preview */}
                <div className="lg:col-span-2 space-y-6">
                    <Card className="overflow-hidden">
                        <CardHeader className="bg-gray-50 border-b">
                            <CardTitle className="text-base font-medium">Submission Content</CardTitle>
                        </CardHeader>
                        <CardContent className="p-6">
                            {/* Fields scoped to this reviewer (visiblePages/visibleFieldIds) are
                                editable so the reviewer can set outcome/assessment fields as
                                part of their decision; anything outside that scope stays as-is
                                since the schema filtering above already excludes it. */}
                            {formSchema ? (
                                <FormRenderer
                                    schema={formSchema}
                                    initialData={submissionData}
                                    readOnly={false}
                                    onChange={setEditedData}
                                />
                            ) : (
                                <div className="bg-gray-50 p-4 rounded-lg border text-sm space-y-2">
                                    {Object.entries(submissionData).map(([key, value]) => (
                                    <div key={key} className="grid grid-cols-3 gap-2">
                                        <span className="font-medium text-gray-700 capitalize">{key.replace(/_/g, ' ')}:</span>
                                        <span className="col-span-2 text-gray-900 break-words">
                                        {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                                        </span>
                                    </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Sidebar - Comments */}
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Review Comments</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="comment">Add a note (Optional)</Label>
                                <Textarea 
                                    id="comment" 
                                    placeholder="Reason for approval or rejection..." 
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    className="min-h-[150px]"
                                />
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    </div>
  );
}
