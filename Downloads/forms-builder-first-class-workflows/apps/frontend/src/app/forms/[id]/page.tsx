'use client';

import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle, AlertCircle, Loader2, PenTool, RotateCcw, X, Info, AlertTriangle, Sparkles, Lock, Save } from 'lucide-react';
import { FormSchema, FormField as FormFieldType, FormWorkflow, WorkflowAction, FormColumn, LayoutBlock } from '@/types/form-builder';
import { substituteVariables, evaluateExpression, groupColumnsByRow, getColumnStyle, findPageGateWorkflows } from '@/utils/form-utils';
import { checkConditions, findFieldNameById } from '@/lib/condition-utils';
import { PublicFormField } from '@/components/form-builder/PublicFormField';
import { PluginRenderer } from '@/components/PluginRenderer';
import { pluginApi, Plugin } from '@/lib/plugin-service';
import { DebugProvider } from '@/components/form-builder/DebugContext';
import { FormLayout } from '@/components/form-builder/FormLayout';
import { API_BASE_URL, BACKEND_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePermission } from '@/hooks/use-permission';
import { Permission } from '@/types/rbac.types';
import { FormAccessProvider } from '@/contexts/FormAccessContext';
import { formsApi } from '@/lib/forms-api';
import { offlineService } from '@/lib/offline-service';
import { sanitizeFormHtml } from '@/lib/sanitize-html';

const GOOGLE_FONTS = [
  'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 
  'Playfair Display', 'Merriweather', 'Nunito', 'Raleway',
  'Poppins', 'Oswald', 'Source Sans Pro'
];

const PATTERNS: Record<string, { name: string; value: string; size?: string }> = {
  none: { name: 'None', value: 'none' },
  dots: { 
    name: 'Dots', 
    value: 'radial-gradient(currentColor 1px, transparent 1px)', 
    size: '20px 20px' 
  },
  grid: { 
    name: 'Grid', 
    value: 'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)', 
    size: '20px 20px' 
  },
  diagonal: { 
    name: 'Diagonal', 
    value: 'repeating-linear-gradient(45deg, currentColor 0, currentColor 1px, transparent 0, transparent 50%)', 
    size: '10px 10px' 
  }
};

interface Toast {
  id: string;
  title?: string;
  description: string;
  type: 'default' | 'success' | 'error' | 'warning' | 'info';
}

function ToastContainer({ toasts, removeToast }: { toasts: Toast[], removeToast: (id: string) => void }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`flex items-start gap-3 p-4 rounded-lg shadow-lg border max-w-sm animate-in slide-in-from-right fade-in duration-300 ${
            toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
            toast.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
            toast.type === 'warning' ? 'bg-yellow-50 border-yellow-200 text-yellow-800' :
            'bg-white border-gray-200 text-gray-800'
          }`}
        >
          {toast.type === 'success' && <CheckCircle className="h-5 w-5 shrink-0 text-green-500" />}
          {toast.type === 'error' && <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />}
          {toast.type === 'warning' && <AlertTriangle className="h-5 w-5 shrink-0 text-yellow-500" />}
          {toast.type === 'info' && <Info className="h-5 w-5 shrink-0 text-blue-500" />}
          
          <div className="flex-1">
            {toast.title && <h4 className="font-semibold text-sm mb-1">{toast.title}</h4>}
            <p className="text-sm opacity-90">{toast.description}</p>
          </div>
          
          <button 
            onClick={() => removeToast(toast.id)}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}


interface PublicFormData {
  id: string;
  title: string;
  description?: string;
  schema: FormSchema;
  version?: string;
  isPublished: boolean;
  accessType: 'guest' | 'member' | 'authenticated';
  allowedAuthTypes?: string[];
  tenantId?: string;
}


interface FormSubmission {
  [key: string]: any;
}

export default function PublicFormPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const assignmentId = searchParams.get('assignmentId');
  const versionId = searchParams.get('version');
  const mode = searchParams.get('mode');
  const isEmbed = mode === 'embed';
  const isTestMode = mode === 'test';
  const { isAuthenticated } = useAuth();
  const { hasPermission } = usePermission();
  const formId = params.id as string;

  const showDebugHelper = isTestMode && isAuthenticated && hasPermission(Permission.EDIT_FORMS);

  const [form, setForm] = useState<PublicFormData | null>(null);
  const [publicPlugins, setPublicPlugins] = useState<Plugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<FormSubmission>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [generatedFiles, setGeneratedFiles] = useState<{ filename: string; url: string }[]>([]);
  const [isReviewing, setIsReviewing] = useState(false);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [submittedPassword, setSubmittedPassword] = useState<string | null>(null);
  const [pluginUI, setPluginUI] = useState<{
    component: string;
    props: any;
    pluginKey: string;
    scriptUrl?: string;
  } | null>(null);
  const [customFinishPage, setCustomFinishPage] = useState<{
    title?: string;
    content?: string;
    buttonText?: string;
    redirectUrl?: string;
  } | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [showGuestEmailDialog, setShowGuestEmailDialog] = useState(false);
  const [guestEmailInput, setGuestEmailInput] = useState('');
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [reviseToken, setReviseToken] = useState<string | null>(null);
  const [reviseComment, setReviseComment] = useState<string | null>(null);
  const [repeatingSectionCounts, setRepeatingSectionCounts] = useState<Record<string, number>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string[]>>({});
  const [pageApprovalStatus, setPageApprovalStatus] = useState<{
    pageId: string;
    submissionId: string;
    waitMode: 'live' | 'async';
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    comment?: string;
  } | null>(null);
  const [showApprovalEmailDialog, setShowApprovalEmailDialog] = useState(false);
  const [approvalEmailInput, setApprovalEmailInput] = useState('');
  const pendingApprovalPageIdRef = useRef<string | null>(null);

  useEffect(() => {
    // console.log('[PublicFormPage] Mounted. ID:', formId, 'Params:', params);
    const token = searchParams.get('token');
    if (token) {
      setGuestToken(token);
    }
  }, [formId, params, searchParams]);

  // A public visitor isn't authenticated, so the auth-gated plugin context is always
  // empty for them - fetch this form's own tenant's enabled form-field plugins directly
  // once the tenantId is known, so plugin fields actually render on public forms.
  useEffect(() => {
    if (!form?.tenantId) return;
    pluginApi.getPublicForTenant(form.tenantId)
      .then(setPublicPlugins)
      .catch((err) => console.error('Failed to load public plugins', err));
  }, [form?.tenantId]);

  // A reviewer sent this submission back for revision — load the submitter's own data
  // (not a blank form) and show why, so the resubmit re-enters the chain at the right step.
  useEffect(() => {
    const token = searchParams.get('reviseToken');
    if (!token || !formId) return;

    setReviseToken(token);

    formsApi.getRevision(formId, token)
      .then((existing) => {
        if (existing?.data) {
          setSubmission(existing.data);
        }
        if (existing?.returnComment) setReviseComment(existing.returnComment);
      })
      .catch((error) => {
        console.error('[PublicFormPage] Failed to load revision:', error);
        addToast({
          title: 'Link expired',
          description: 'This revision link is no longer valid. Please contact whoever sent it to you.',
          type: 'error'
        });
      });
  }, [formId, searchParams]);

  const visiblePages = useMemo(() => {
    if (!form) return [];
    return form.schema.pages.filter(p => {
        if (p.hidden) return false;
        if (p.conditions && p.conditions.length > 0) {
            return checkConditions(p.conditions, submission, form.schema);
        }
        return true;
    }) || [];
  }, [form, submission]);

  // Adjust current page index if it becomes out of bounds due to visibility changes
  useEffect(() => {
    if (visiblePages.length > 0 && currentPageIndex >= visiblePages.length) {
      setCurrentPageIndex(Math.max(0, visiblePages.length - 1));
    }
  }, [visiblePages.length, currentPageIndex]);

  const processedWorkflowsRef = useRef<Set<string>>(new Set());
  const debounceTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const submissionRef = useRef(submission);

  // Embed Resizing Logic
  useEffect(() => {
    if (!isEmbed) return;

    const sendHeight = () => {
      const height = document.body.scrollHeight;
      window.parent.postMessage({
        type: 'form-resize',
        formId: formId,
        height: height
      }, '*');
    };

    // Send initial height
    sendHeight();

    // Observe changes
    const resizeObserver = new ResizeObserver(() => {
      sendHeight();
    });

    resizeObserver.observe(document.body);

    // Also listen for image loads etc
    window.addEventListener('load', sendHeight);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('load', sendHeight);
    };
  }, [isEmbed, formId, currentPageIndex, submission, validationErrors]); // Dependencies that change layout

  // Sync submissionRef with submission state
  useEffect(() => {
    submissionRef.current = submission;
  }, [submission]);

  // Apply dark mode if enabled
  useEffect(() => {
    if (form?.schema?.settings?.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    
    // Cleanup on unmount
    return () => {
      document.documentElement.classList.remove('dark');
    };
  }, [form?.schema?.settings?.theme]);

  // Initialize repeating section counts when form loads or draft restores
  useEffect(() => {
    if (!form) return;
    
    const newCounts: Record<string, number> = {};
    let hasChanges = false;
    
    form.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        if (section.repeatable?.enabled) {
           const sectionKey = section.name || section.id;
           const existingData = submission[sectionKey];
           let count = section.repeatable.minRows || 1;
           
           if (Array.isArray(existingData)) {
             count = Math.max(existingData.length, count);
           }
           
           newCounts[section.id] = count;
           hasChanges = true;
        }
      });
    });
    
    if (hasChanges) {
      setRepeatingSectionCounts(prev => {
        // Only update if different to avoid infinite loops if we were using this in a different way
        const updated = { ...prev, ...newCounts };
        if (JSON.stringify(prev) !== JSON.stringify(updated)) {
            return updated;
        }
        return prev;
      });
    }
  }, [form, draftLoaded]); // Re-run when form loads or draft is loaded

  const handleAddRepeatableRow = (sectionId: string, maxRows?: number) => {
    setRepeatingSectionCounts(prev => {
      const current = prev[sectionId] || 1;
      if (maxRows && current >= maxRows) return prev;
      return { ...prev, [sectionId]: current + 1 };
    });
  };

  const handleRemoveRepeatableRow = (sectionId: string, index: number, sectionName: string, minRows?: number) => {
    setRepeatingSectionCounts(prev => {
      const current = prev[sectionId] || 1;
      if (minRows && current <= minRows) return prev;
      return { ...prev, [sectionId]: current - 1 };
    });

    // Also remove data from submission
    setSubmission(prev => {
      const sectionData = Array.isArray(prev[sectionName]) ? [...(prev[sectionName] as any[])] : [];
      if (index < sectionData.length) {
        sectionData.splice(index, 1);
      }
      return { ...prev, [sectionName]: sectionData };
    });
  };

  const handleRepeatingFieldChange = (sectionName: string, index: number, fieldName: string, value: any) => {
     setSubmission(prev => {
       const sectionData = Array.isArray(prev[sectionName]) ? [...(prev[sectionName] as any[])] : [];
       // Ensure array is long enough
       while (sectionData.length <= index) {
         sectionData.push({});
       }
       
       sectionData[index] = {
         ...sectionData[index],
         [fieldName]: value
       };
       
       return { ...prev, [sectionName]: sectionData };
     });
     
     const timer = setTimeout(() => {
       executeRepeatingFieldChangeWorkflows(sectionName, index, fieldName, value);
     }, 500);
  };

  const executeRepeatingFieldChangeWorkflows = (sectionName: string, index: number, fieldName: string, value: any) => {
    if (!form?.schema?.workflows) return;

    // Construct the new submission state
    const currentSectionData = Array.isArray(submissionRef.current[sectionName]) 
        ? [...(submissionRef.current[sectionName] as any[])] 
        : [];
    
    while (currentSectionData.length <= index) {
        currentSectionData.push({});
    }

    currentSectionData[index] = {
        ...currentSectionData[index],
        [fieldName]: value
    };

    const currentSubmission = {
        ...submissionRef.current,
        [sectionName]: currentSectionData
    };

    const fieldId = findFieldIdByName(form.schema, fieldName);
    
    form.schema.workflows.forEach(workflow => {
        if (workflow.enabled && workflow.trigger.type === 'field_change') {
             const triggerConfig = workflow.trigger.config;
             const triggerFieldId = triggerConfig.fieldId || triggerConfig.field;
             
             if ((triggerFieldId && fieldId && triggerFieldId === fieldId) || triggerFieldId === fieldName) {
                 executeWorkflow(workflow, currentSubmission);
             }
        }
    });
  };

  // After restoring a draft (typically via a resume link), find whichever gated page the
  // submitter was left waiting on and jump there instead of resetting to page 0.
  const resumeGatedPage = async (submissionId: string) => {
    if (!form) return;
    const gatedPages = form.schema.pages.filter(p => findPageGateWorkflows(form.schema.workflows, p.id).length > 0);
    if (gatedPages.length === 0) return;

    for (const page of gatedPages) {
      try {
        const res = await fetch(`${BACKEND_URL}/api/forms/${formId}/pages/${page.id}/approval-status?submissionId=${submissionId}`);
        if (!res.ok) continue; // No approval recorded yet for this page

        const result = await res.json();
        const pageIndex = form.schema.pages.findIndex(p => p.id === page.id);
        if (pageIndex < 0) continue;

        if (result.status === 'PENDING') {
          setCurrentPageIndex(pageIndex);
          setPageApprovalStatus({ pageId: page.id, submissionId, waitMode: 'live', status: 'PENDING' });
          return;
        }

        if (result.status === 'REJECTED') {
          setCurrentPageIndex(pageIndex);
          setPageApprovalStatus({ pageId: page.id, submissionId, waitMode: 'live', status: 'REJECTED', comment: result.comment });
          return;
        }

        // APPROVED: this gate already cleared — position just past it and keep scanning
        // in case a later page is also gated.
        setCurrentPageIndex(Math.min(pageIndex + 1, form.schema.pages.length - 1));
      } catch (e) {
        // Ignore and keep scanning subsequent gated pages
      }
    }
  };

  const checkDraft = async () => {
    // Normally gated behind the saveProgress setting, but a guestToken means the submitter
    // arrived via an explicit resume link (e.g. a page-approval decision email) and should
    // always be restored regardless of that setting.
    if (!form?.schema?.settings?.saveProgress && !guestToken) return;

    // Check if user is authenticated or has guest token
    const authToken = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
    const token = guestToken || authToken;
    
    if (!token) return; 
    
    try {
        const apiUrl = BACKEND_URL;
        // Construct URL with token if it's a guest token (from query param)
        // If it's authToken, we put it in header.
        // If guestToken, we put it in query param.
        
        let url = `${apiUrl}/api/forms/${formId}/draft`;
        const headers: Record<string, string> = {};
        
        if (authToken) {
            headers['Authorization'] = `Bearer ${authToken}`;
        }
        
        if (guestToken) {
            url += `?token=${guestToken}`;
        }

        const res = await fetch(url, { headers });
        
        if (res.ok) {
            const draft = await res.json();
            if (draft && draft.data) {
                if (Object.keys(draft.data).length > 0) {
                    setSubmission(draft.data);
                    setDraftLoaded(true);
                    if (draft.id) {
                        setDraftId(draft.id);
                        resumeGatedPage(draft.id);
                    }
                    setLastSaved(new Date(draft.updatedAt || draft.submittedAt));
                    addToast({
                        title: 'Draft Restored',
                        description: 'Your previous progress has been restored.',
                        type: 'info'
                    });
                }
            }
        }
    } catch (e) {
        console.error('Failed to check draft:', e);
    }
  };

  const saveDraft = async (manual = false) => {
    if (!form?.schema?.settings?.saveProgress) return;
    
    const authToken = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
    
    // If not logged in and no existing draftId, ask for email (for manual save)
    if (!authToken && !draftId && manual) {
        setShowGuestEmailDialog(true);
        return;
    }
    
    // For auto-save, if no auth and no draftId/token, skip
    if (!authToken && !draftId && !guestToken) return;
    
    setIsSaving(true);
    try {
        const apiUrl = BACKEND_URL;
        const headers: Record<string, string> = {
            'Content-Type': 'application/json'
        };
        if (authToken) {
            headers['Authorization'] = `Bearer ${authToken}`;
        }
        
        const body: any = {
            data: submission,
            formVersionId: versionId,
            submissionId: draftId
        };
        
        // If we have a guest token but no auth token, we might want to include it? 
        // Actually backend relies on submissionId to update.
        
        const res = await fetch(`${apiUrl}/api/forms/${formId}/draft`, {
            method: 'POST',
            headers,
            body: JSON.stringify(body)
        });
        
        if (res.ok) {
            const result = await res.json();
            if (result.id) setDraftId(result.id);
            setLastSaved(new Date());
            if (manual) {
                addToast({ title: 'Saved', description: 'Progress saved successfully.', type: 'success' });
            }
        }
    } catch (e) {
        console.error('Failed to save draft:', e);
        if (manual) {
            addToast({ title: 'Error', description: 'Failed to save progress.', type: 'error' });
        }
    } finally {
        setIsSaving(false);
    }
  };

  const handleGuestSave = async () => {
    if (!guestEmailInput) return;
    
    setIsSaving(true);
    try {
        const apiUrl = BACKEND_URL;
        const res = await fetch(`${apiUrl}/api/forms/${formId}/draft`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                data: submission,
                formVersionId: versionId,
                guestEmail: guestEmailInput,
                submissionId: draftId // Should be null initially
            })
        });
        
        if (res.ok) {
            const result = await res.json();
            if (result.id) setDraftId(result.id);
            if (result.magicLinkToken) setGuestToken(result.magicLinkToken);
            
            setLastSaved(new Date());
            setShowGuestEmailDialog(false);
            addToast({ 
                title: 'Saved & Email Sent', 
                description: 'Progress saved. Check your email for a magic link to resume.', 
                type: 'success' 
            });
        } else {
            throw new Error('Failed to save');
        }
    } catch (e) {
        console.error('Failed to save guest draft:', e);
        addToast({ title: 'Error', description: 'Failed to save progress.', type: 'error' });
    } finally {
        setIsSaving(false);
    }
  };

  // Called when the submitter tries to advance past a page with approval.enabled.
  // Returns true if it's safe to advance immediately (not actually gated), false if the
  // waiting/async screen has taken over (or an email is needed before we can proceed).
  const requestPageApproval = async (page: (typeof visiblePages)[number], emailOverride?: string): Promise<boolean> => {
    const authToken = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;

    if (!authToken && !guestToken && !draftId && !emailOverride) {
      pendingApprovalPageIdRef.current = page.id;
      setShowApprovalEmailDialog(true);
      return false;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/forms/${formId}/pages/${page.id}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({
          data: submission,
          guestEmail: emailOverride,
          draftId: draftId || undefined,
          formVersionId: versionId
        })
      });

      if (!res.ok) {
        addToast({ title: 'Error', description: 'Failed to submit this page for approval.', type: 'error' });
        return false;
      }

      const result = await res.json();

      if (!result.requiresApproval) {
        return true;
      }

      if (result.submissionId) setDraftId(result.submissionId);

      setPageApprovalStatus({
        pageId: page.id,
        submissionId: result.submissionId,
        waitMode: result.waitMode === 'async' ? 'async' : 'live',
        status: 'PENDING'
      });

      return false;
    } catch (e) {
      console.error('Failed to request page approval:', e);
      addToast({ title: 'Error', description: 'Failed to submit this page for approval.', type: 'error' });
      return false;
    }
  };

  const handleApprovalEmailSubmit = async () => {
    if (!approvalEmailInput || !pendingApprovalPageIdRef.current) return;
    const page = visiblePages.find(p => p.id === pendingApprovalPageIdRef.current);
    if (!page) return;

    setShowApprovalEmailDialog(false);
    const canAdvance = await requestPageApproval(page, approvalEmailInput);
    if (canAdvance) {
      setCurrentPageIndex(idx => idx + 1);
    }
  };

  // Poll for a decision while waiting live on a gated page; async-wait pages are resolved by email instead.
  useEffect(() => {
    if (!pageApprovalStatus || pageApprovalStatus.status !== 'PENDING' || pageApprovalStatus.waitMode !== 'live') return;

    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/forms/${formId}/pages/${pageApprovalStatus.pageId}/approval-status?submissionId=${pageApprovalStatus.submissionId}`);
        if (!res.ok || cancelled) return;
        const result = await res.json();
        if (cancelled) return;

        if (result.status === 'APPROVED') {
          setPageApprovalStatus(null);
          setCurrentPageIndex(idx => idx + 1);
        } else if (result.status === 'REJECTED') {
          setPageApprovalStatus(prev => (prev ? { ...prev, status: 'REJECTED', comment: result.comment } : prev));
        }
      } catch (e) {
        // Transient network error — keep polling
      }
    };

    const interval = setInterval(poll, 4000);
    poll();

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [pageApprovalStatus?.pageId, pageApprovalStatus?.submissionId, pageApprovalStatus?.status, pageApprovalStatus?.waitMode, formId]);

  // Auto-save effect
  useEffect(() => {
    if (!form?.schema?.settings?.saveProgress) return;
    
    const timer = setTimeout(() => {
        if (Object.keys(submission).length > 0) {
            saveDraft();
        }
    }, 10000); // Auto-save after 10s of inactivity
    
    return () => clearTimeout(timer);
  }, [submission, form]);

  // Check draft on form load
  useEffect(() => {
    if (form && (form.schema.settings?.saveProgress || guestToken)) {
        checkDraft();
    }
  }, [form?.id, guestToken]); // Only run when form ID changes/loads, or once the guest token arrives

  // Load assignment if present
  useEffect(() => {
    if (assignmentId && form) {
      loadAssignment(assignmentId);
    }
  }, [assignmentId, form]);

  const loadAssignment = async (id: string) => {
    try {
      const apiUrl = BACKEND_URL;
      const response = await fetch(`${apiUrl}/api/assignments/${id}`);
      
      if (!response.ok) return;
      
      const assignment = await response.json();
      
      // Verify assignment matches this form
      if (assignment.formId !== formId) {
        addToast({
            title: 'Assignment Mismatch',
            description: 'This assignment is for a different form.',
            type: 'warning'
        });
        return;
      }
      
      // Pre-fill data if available in metadata
      if (assignment.metadata?.sourceData) {
         setSubmission(prev => ({
            ...prev,
            ...assignment.metadata.sourceData
         }));
      }
    } catch (error) {
        console.error('Failed to load assignment:', error);
    }
  };

  // Track which fields were auto-filled by default values to allow continuous updates until manual override
  const autoFilledDefaultsRef = useRef<Record<string, any>>({});

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      debounceTimersRef.current.forEach(timer => clearTimeout(timer));
    };
  }, []);

  // Handle Calculated Fields
  useEffect(() => {
    if (!form || !submission) return;

    let hasChanges = false;
    const newSubmission = { ...submission };

    // Helper to process fields
    const processFields = (fields: FormFieldType[]) => {
      fields.forEach(field => {
        const formula = field.logic?.computed || field.logic?.calculatedValue;
        if (formula) {
          const calculated = evaluateExpression(formula, submission);
          
          // Check if value actually changed
          const currentValue = submission[field.name];
          
          // Only update if calculated value is valid and different
          if (calculated !== null && calculated !== undefined && String(currentValue) !== String(calculated)) {
            newSubmission[field.name] = calculated;
            hasChanges = true;
          }
        }
      });
    };

    // Traverse schema
    form.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          processFields(column.fields);
        });
      });
    });

    if (hasChanges) {
      setSubmission(newSubmission);
    }
  }, [submission, form]);

  // Initialize default values
  useEffect(() => {
    if (!form || draftLoaded) return;

    const initialData: FormSubmission = {};
    let hasDefaults = false;

    form.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // Static default value
            if (field.defaultValue !== undefined && field.defaultValue !== '' && submission[field.name] === undefined) {
              initialData[field.name] = field.defaultValue;
              hasDefaults = true;
            }
            // Dynamic default value (Data Binding)
            if (field.logic?.defaultValue && submission[field.name] === undefined) {
              try {
                const val = evaluateExpression(field.logic.defaultValue, {});
                if (val !== null && val !== undefined) {
                  initialData[field.name] = val;
                  hasDefaults = true;
                }
              } catch (e) {
                console.warn(`Failed to evaluate default value for ${field.name}`, e);
              }
            }
          });
        });
      });
    });

    if (hasDefaults) {
      setSubmission(prev => ({ ...prev, ...initialData }));
    }
  }, [form?.id, draftLoaded]); // Run once when form loads (and isn't a draft restore)

  // Handle Calculations
  useEffect(() => {
    if (!form) return;

    const updates: FormSubmission = {};
    let hasUpdates = false;

    form.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // 1. Calculated Values
            if (field.logic?.calculatedValue) {
              try {
                // Pass submission data for variable evaluation
                const calculated = evaluateExpression(field.logic.calculatedValue, submission);
                
                // Only update if value changed and is valid
                if (calculated !== null && calculated !== undefined && submission[field.name] !== calculated) {
                   // Avoid update if values are effectively same (e.g. string number vs number)
                   // eslint-disable-next-line eqeqeq
                   if (submission[field.name] != calculated) {
                      updates[field.name] = calculated;
                      hasUpdates = true;
                   }
                }
              } catch (e) {
                // console.warn(`Calculation error for ${field.name}`, e);
              }
            }

            // 2. Dynamic Default Values (with variables)
            const defaultValue = field.defaultValue || field.logic?.defaultValue;

            if (defaultValue && typeof defaultValue === 'string' && defaultValue.includes('{{')) {
                const substituted = substituteVariables(defaultValue, submission);
                const currentValue = submission[field.name];
                const lastAutoValue = autoFilledDefaultsRef.current[field.name];

                // Update if:
                // a) Field is empty/undefined
                // b) Field value equals the last auto-filled value (user hasn't touched it)
                // c) Field value equals the raw default value string (unresolved template)
                if (
                    currentValue === undefined || 
                    currentValue === '' || 
                    currentValue === lastAutoValue || 
                    currentValue === defaultValue
                ) {
                    const sanitizedSubstituted = sanitizeFormHtml(substituted);
                    if (currentValue !== sanitizedSubstituted) {
                        updates[field.name] = sanitizedSubstituted;
                        autoFilledDefaultsRef.current[field.name] = sanitizedSubstituted;
                        hasUpdates = true;
                    }
                }
            }
          });
        });
      });
    });

    if (hasUpdates) {
      setSubmission(prev => ({ ...prev, ...updates }));
    }
  }, [submission, form]);

  const addToast = (toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { ...toast, id }]);
    setTimeout(() => removeToast(id), 3000);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Helper to find field ID by name
  const findFieldIdByName = (schema: FormSchema, name: string): string | undefined => {
    for (let pageIndex = 0; pageIndex < schema.pages.length; pageIndex++) {
      const page = schema.pages[pageIndex];
      for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
        const section = page.sections[sectionIndex];
        for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
          const column = section.columns[columnIndex];
          const field = column.fields.find(f => f.name === name);
          if (field) return field.id;
        }
      }
    }
    return undefined;
  };

  // Workflow Execution Logic
  
  // Forward declaration or hoist issues? 
  // In JS/TS functions defined with const are not hoisted, but since they are all inside the component and called after definition (mostly), or recursively...
  // Recursive functions with const need to be defined before use or use function declarations.
  // But since they call each other, I might need to rely on the fact that they are called at runtime.
  // Let's use function declarations to be safe with hoisting if needed, but inside a component 'const' is standard.
  // However, mutual recursion with 'const' works if the variable is defined when called.
  
  // We'll define executeActionListWithBranching first or make them refer to a stable reference.
  // Actually, I can just define them in order or use one main function.

  // Helper to execute a list of actions with branching support
  const executeActionListWithBranching = async (actions: WorkflowAction[], currentData: FormSubmission, submissionId?: string) => {
      for (const action of actions) {
          await executeActionWithBranching(action, currentData, submissionId);
      }
  };

  const executeActionWithBranching = async (action: WorkflowAction, currentData: FormSubmission, submissionId?: string) => {
       if (action.type === 'condition') {
           // Evaluate conditions
           const conditionsMet = action.conditions && action.conditions.length > 0 
               ? checkConditions(action.conditions, currentData, form?.schema)
               : true; 
           
           if (conditionsMet) {
               if (action.children) {
                   await executeActionListWithBranching(action.children, currentData, submissionId);
               }
           } else {
               if (action.elseChildren) {
                   await executeActionListWithBranching(action.elseChildren, currentData, submissionId);
               }
           }
       } else {
           await executeAction(action, currentData, submissionId);
       }
   };

  const executeAction = async (action: WorkflowAction, currentData: FormSubmission, submissionId?: string) => {
    // Check conditions if they exist (Pre-execution conditions)
    if (action.conditions && action.conditions.length > 0) {
      const conditionsMet = checkConditions(action.conditions, currentData, form?.schema);
      if (!conditionsMet) return;
    }

    switch (action.type) {
      case 'condition':
        // Condition nodes are handled by executeActionWithBranching
        // If we reach here, it's a no-op
        break;

      case 'show_message':
        if (action.config.type === 'success') {
          setSuccessMessage(action.config.message || null);
        }
        addToast({
          title: action.config.title || (action.config.type ? action.config.type.charAt(0).toUpperCase() + action.config.type.slice(1) : 'Message'),
          description: substituteVariables(action.config.message || '', currentData),
          type: action.config.type || 'info'
        });
        break;

      case 'custom_finish_page':
        setCustomFinishPage({
          title: substituteVariables(action.config.title || '', currentData),
          content: substituteVariables(action.config.content || '', currentData),
          buttonText: substituteVariables(action.config.buttonText || '', currentData),
          redirectUrl: substituteVariables(action.config.redirectUrl || '', currentData)
        });
        setSubmitted(true);
        break;
      
      case 'redirect':
        if (action.config.url) {
          const url = substituteVariables(action.config.url || '', currentData);
          if (action.config.openInNewTab) {
            window.open(url, '_blank');
          } else {
            window.location.href = url;
          }
        }
        break;
        
      case 'update_field_value':
        const targetFieldId = action.config.fieldId;
        const newValue = substituteVariables(action.config.value || '', currentData);
        if (targetFieldId && form) {
          const targetFieldName = findFieldNameById(form.schema, targetFieldId);
          if (targetFieldName) {
            handleFieldChange(targetFieldName, newValue);
            // Update local data copy for subsequent actions
            currentData[targetFieldName] = newValue;
          }
        }
        break;

      case 'update_variable':
        const varName = action.config.variable;
        const varValue = substituteVariables(action.config.value || '', currentData);
        if (varName) {
            setSubmission(prev => ({
                ...prev,
                [varName]: varValue
            }));
            // Update local data copy
            currentData[varName] = varValue;
        }
        break;
        
      case 'update_style':
        if (action.config.styles && Array.isArray(action.config.styles) && form) {
          const newSettings = JSON.parse(JSON.stringify(form.schema.settings));
          if (!newSettings.style) newSettings.style = {};
          
          action.config.styles.forEach((style: any) => {
             if (style.property && style.value !== undefined) {
               newSettings.style[style.property] = style.value;
             }
          });
          
          setForm(prev => prev ? {
            ...prev,
            schema: {
              ...prev.schema,
              settings: newSettings
            }
          } : null);
        }
        break;

      case 'delay':
        const ms = parseInt(action.config.duration || '0', 10);
        if (ms > 0) {
            await new Promise(resolve => setTimeout(resolve, ms));
        }
        break;

      case 'start_approval':
      case 'approval_request':
        if (!submissionId) {
          console.warn('Cannot start approval without submission ID');
          return;
        }
        try {
          const apiUrl = BACKEND_URL;
          await fetch(`${apiUrl}/api/approvals/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              submissionId,
              stepName: action.config.stepName,
              assignee: substituteVariables(action.config.assignee || '', currentData),
              workflowActionId: action.id
            })
          });
          addToast({ title: 'Approval Started', description: 'Approval process has been initiated.', type: 'success' });
        } catch (error) {
          console.error('Failed to start approval:', error);
          addToast({ title: 'Error', description: 'Failed to start approval process.', type: 'error' });
        }
        break;

      case 'assign_form':
        try {
          const apiUrl = BACKEND_URL;
          await fetch(`${apiUrl}/api/assignments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              formId: action.config.formId,
              assignee: substituteVariables(action.config.assignee || '', currentData),
              metadata: { parentSubmissionId: submissionId, sourceData: currentData }
            })
          });
          addToast({ title: 'Form Assigned', description: 'Form has been assigned successfully.', type: 'success' });
        } catch (error) {
          console.error('Failed to assign form:', error);
          addToast({ title: 'Error', description: 'Failed to assign form.', type: 'error' });
        }
        break;

      case 'create_salesforce_record':
      case 'create_dynamics_record':
      case 'generate_document':
      case 'send_email':
      case 'email':
      case 'google_sheets_append':
      case 'send_slack':
      case 'send_discord':
      case 'send_teams':
        try {
          const apiUrl = BACKEND_URL;
          await fetch(`${apiUrl}/api/workflows/execute-action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action,
              data: currentData,
              submissionId
            })
          });
          // console.log('Action executed successfully:', action.type);
          if (action.type === 'generate_document') {
            addToast({
              title: 'Document Generated',
              description: 'Document generation started. Check generated files.',
              type: 'success'
            });
          } else if (action.type === 'send_email' || action.type === 'email') {
             addToast({ title: 'Email Sent', description: 'Email has been sent successfully.', type: 'success' });
          }
        } catch (error) {
          console.error('Action failed:', error);
          addToast({
            title: 'Action Failed',
            description: `Failed to execute ${action.type}`,
            type: 'error'
          });
        }
        break;

      case 'api_call':
      case 'webhook':
        try {
          if (!action.config.url) return;
          
          const headers = action.config.headers ? JSON.parse(action.config.headers) : {
            'Content-Type': 'application/json'
          };

          const response = await fetch(substituteVariables(action.config.url, currentData), {
            method: action.config.method || 'POST',
            headers,
            body: action.config.method !== 'GET' ? JSON.stringify(currentData) : undefined
          });

          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
          
          // console.log('Action executed successfully:', action.type);
        } catch (error) {
          console.error('Action failed:', error);
          addToast({
            title: 'Action Failed',
            description: `Failed to execute ${action.type}`,
            type: 'error'
          });
        }
        break;
        
      default:
        // console.log('Unknown action type:', action.type);
    }
  };

  const executeWorkflow = async (workflow: FormWorkflow, currentData: FormSubmission = submission, submissionId?: string) => {
    if (processedWorkflowsRef.current.has(workflow.id)) {
      // Prevent duplicate execution for page_load if already processed in this session
      // For field_change and form_submitted, we allow re-execution
      if (workflow.trigger.type === 'page_load') return;
    }

    // console.log('Executing workflow:', workflow.name);
    
    // Use the branching-aware executor
    await executeActionListWithBranching(workflow.actions, currentData, submissionId);

    if (workflow.trigger.type === 'page_load') {
      processedWorkflowsRef.current.add(workflow.id);
    }
  };

  // Handle page_load workflows
  useEffect(() => {
    if (!form?.schema?.workflows || !Array.isArray(form.schema.workflows)) return;

    form.schema.workflows.forEach(workflow => {
      if (workflow.enabled && workflow.trigger.type === 'page_load') {
        executeWorkflow(workflow, submission);
      }
    });
  }, [form]);

  const canGoNext = () => {
    if (!form) return false;
    const currentPage = visiblePages[currentPageIndex];
    if (!currentPage) return false;

    // Check if required fields on current page are filled
    // This is a basic check - you might want more sophisticated validation
    return true; // For now, always allow going next
  };

  // Keyboard navigation for multi-page forms
  useEffect(() => {
    if (form?.schema?.settings?.layout !== 'stepper') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input, textarea, or contenteditable
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) {
        return;
      }

      if (e.key === 'ArrowLeft' && currentPageIndex > 0) {
        e.preventDefault();
        setCurrentPageIndex(currentPageIndex - 1);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [currentPageIndex, form]);

  useEffect(() => {
    loadForm();
  }, [formId, searchParams, submittedPassword]);

  const handlePrefill = async () => {
    if (!form) return;

    const allFields: FormFieldType[] = [];
    form.schema.pages.forEach(p => {
      p.sections.forEach(s => {
        s.columns.forEach(c => {
          allFields.push(...c.fields);
        });
      });
    });

    // 1. Check localStorage for form-specific data
    const savedData = localStorage.getItem(`form-test-data-${formId}`);
    if (savedData) {
        try {
            const parsed = JSON.parse(savedData);
            setSubmission(prev => ({ ...prev, ...parsed }));
            addToast({ title: 'Prefilled', description: 'Form prefilled with saved test data', type: 'success' });
            return;
        } catch (e) {
            console.error('Invalid saved data', e);
        }
    }

    // 2. Check localStorage for workflow-specific data (fallback)
    // Try to find any saved data for workflows in this form
    if (form.schema.workflows && Array.isArray(form.schema.workflows)) {
        for (let wfIndex = 0; wfIndex < form.schema.workflows.length; wfIndex++) {
             const wf = form.schema.workflows[wfIndex];
             const wfData = localStorage.getItem(`workflow-test-data-${wf.id}`);
             if (wfData) {
                 try {
                    const parsed = JSON.parse(wfData);
                    setSubmission(prev => ({ ...prev, ...parsed }));
                    addToast({ title: 'Prefilled', description: 'Form prefilled with workflow test data', type: 'success' });
                    return;
                 } catch (e) {}
             }
        }
    }

    // 3. Generate mock data, tailored per field type so the value is actually
    // valid for that field (a bare string doesn't make sense as a radio/number
    // value, and some types - file, signature, etc - can't be mocked at all).
    const NOT_MOCKABLE = ['file', 'signature', 'lookup', 'datagrid', 'location', 'hidden', 'label', 'static', 'button', 'divider', 'spacer', 'section', 'summary', 'disclosure', 'datasource', 'calculation', 'password'];
    const mock: Record<string, any> = {};
    const skipped: string[] = [];

    allFields.forEach(f => {
      if (NOT_MOCKABLE.includes(f.type)) {
        if (f.required) skipped.push(f.label || f.name);
        return;
      }

      const opts = f.properties?.options;
      const min = f.properties?.min;
      const max = f.properties?.max;

      switch (f.type) {
        case 'text':
          mock[f.name] = f.dataType === 'number' ? 123 : `Test ${f.label}`;
          break;
        case 'textarea':
          mock[f.name] = `This is sample test data for ${f.label}.`;
          break;
        case 'rich_text':
          mock[f.name] = `<p>Sample ${f.label} content for testing.</p>`;
          break;
        case 'number':
          mock[f.name] = min !== undefined && max !== undefined ? Math.round((min + max) / 2) : (min !== undefined ? min + 10 : 100);
          break;
        case 'email':
          mock[f.name] = 'test@example.com';
          break;
        case 'phone':
          mock[f.name] = '555-0123';
          break;
        case 'url':
          mock[f.name] = 'https://example.com';
          break;
        case 'date':
          mock[f.name] = new Date().toISOString().split('T')[0];
          break;
        case 'radio':
        case 'select':
          mock[f.name] = opts?.[0]?.value ?? 'option1';
          break;
        case 'multiselect':
        case 'checkbox':
          // Checkbox is a multi-select option group here, not a single boolean.
          mock[f.name] = opts?.[0] ? [opts[0].value] : [];
          break;
        case 'switch':
          mock[f.name] = true;
          break;
        case 'rating':
          mock[f.name] = max ? Math.ceil(max / 2) : 3;
          break;
        case 'slider':
        case 'range':
          mock[f.name] = Math.round(((min ?? 0) + (max ?? 100)) / 2);
          break;
        case 'address':
          mock[f.name] = { street: '123 Main St', city: 'Springfield', state: 'IL', zip: '62704', country: 'US' };
          break;
        default:
          mock[f.name] = `Test ${f.label}`;
      }
    });

    setSubmission(prev => ({ ...prev, ...mock }));
    addToast({
      title: 'Generated',
      description: skipped.length > 0
        ? `Form prefilled with test data. Still need manual input: ${skipped.join(', ')}.`
        : 'Form prefilled with generated test data',
      type: skipped.length > 0 ? 'warning' : 'info'
    });
  };

  const loadForm = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      setPasswordError(null);

      const mode = searchParams.get('mode');
      const isTestMode = mode === 'test';

      // console.log('Loading form with ID:', formId, 'Test Mode:', isTestMode, 'SearchParams:', searchParams.toString());

      const baseUrl = API_BASE_URL;

      let response;
      
      if (isTestMode) {
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        if (token) {
           headers['Authorization'] = `Bearer ${token}`;
        }
        
        // Use authenticated endpoint which returns form even if not published
        const url = new URL(`${baseUrl}/forms/${formId}`);
        if (versionId) {
          url.searchParams.append('version', versionId);
        }
        response = await fetch(url.toString(), { 
          headers,
          cache: 'no-store'
        });
      } else {
        // Fetch published form (no auth required)
        const url = new URL(`${baseUrl}/forms/${formId}/public`);
        if (versionId) {
          url.searchParams.append('version', versionId);
        }

        const headers: HeadersInit = {};
        if (submittedPassword) {
            headers['x-form-password'] = submittedPassword;
        }

        // Attach auth token if available to support access control (e.g. allowed emails)
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        if (token) {
           headers['Authorization'] = `Bearer ${token}`;
        }

        response = await fetch(url.toString(), {
          headers,
          cache: 'no-store'
        });
      }

      // console.log('API Response:', response.status, response.statusText);

      if (!response.ok) {
        if (response.status === 403) {
           const data = await response.json().catch(() => ({}));
           // Check for password requirement
           if (data.error === 'Password required to access this form' || data.message === 'Password required to access this form') {
               setPasswordRequired(true);
               setLoading(false);
               if (submittedPassword) {
                   setPasswordError('Incorrect password. Please try again.');
               }
               return;
           }
        }

        if (response.status === 404) {
          if (isTestMode) {
             throw new Error(`Draft form not found (ID: ${formId}). Please ensure the form is saved.`);
          }
          throw new Error('Form not found or not published');
        }
        if (response.status === 410) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || 'This form is no longer accepting submissions.');
        }
        if (response.status === 401) {
          if (isTestMode) {
             throw new Error('Unauthorized to preview this form. Please login.');
          }
           const data = await response.json().catch(() => ({}));
           throw new Error(data.error || 'Authentication required to access this form.');
        }
        throw new Error(`Failed to load form (${response.status})`);
      }

      const formData = await response.json();
      // console.log('Form data received:', formData);

      setPasswordRequired(false);

      // If in test mode and draftSchema exists, use it
      if (isTestMode && formData.draftSchema) {
        // console.log('Test Mode: Using draft schema');
        // Ensure we are using the draft schema which includes the latest workflows
        formData.schema = formData.draftSchema;
        
        // Ensure workflows is always an array
        if (!formData.schema.workflows || !Array.isArray(formData.schema.workflows)) {
          console.warn('Draft schema has no workflows, initializing empty array');
          formData.schema.workflows = [];
        } else {
          // console.log('Draft workflows loaded:', formData.schema.workflows.length);
        }
      }

      // Check access control
      // Prioritize settings.accessControl.level if available, as that's what the backend uses
      // Default to 'public' if undefined, matching backend logic (form.service.ts)
      const settingsLevel = formData.schema?.settings?.accessControl?.level || formData.settings?.accessControl?.level || 'public';
      
      // If settings say public, it's public regardless of accessType (which might be out of sync)
      const isPublic = settingsLevel === 'public';
      
      const isMemberForm = !isPublic && (formData.accessType === 'member' || settingsLevel === 'members' || settingsLevel === 'member');
      const isAuthenticatedForm = !isPublic && (formData.accessType === 'authenticated' || settingsLevel === 'authenticated');
      
      const isAuthenticated = typeof window !== 'undefined' && !!localStorage.getItem('authToken');

      console.log('Access Control Check:', { 
        accessType: formData.accessType, 
        settingsLevel, 
        isPublic, 
        isMemberForm, 
        isAuthenticatedForm, 
        isAuthenticated 
      });

      if ((isMemberForm || isAuthenticatedForm) && !isAuthenticated && !isTestMode) {
        console.log('Access denied: Form requires login');
        // Double check if it really requires login - sometimes settingsLevel is public but accessType is stale
        if (settingsLevel === 'public') {
           console.log('Correction: Form is public based on settings. Ignoring stale accessType.');
        } else {
           router.push('/login?redirect=' + encodeURIComponent(window.location.pathname));
           return;
        }
      }

      setForm(formData);
      
      // Cache for offline use
      if (formData.id && formData.schema) {
        offlineService.cacheSchema(formData.id, formData.schema);
      }
    } catch (err) {
      // Check offline cache as fallback
      const cachedSchema = offlineService.getCachedSchema(formId);
      if (cachedSchema) {
        setForm({
          id: formId,
          title: cachedSchema.title || 'Offline Form',
          schema: cachedSchema,
          isPublished: true,
          accessType: 'guest'
        } as any);
        addToast({
          title: 'Offline Mode',
          description: 'Working with a cached version of this form.',
          type: 'warning'
        });
      } else {
        setLoadError(err instanceof Error ? err.message : 'Failed to load form');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form) return;

    // Custom Validation Logic
    const newValidationErrors: Record<string, string[]> = {};
    let hasValidationErrors = false;

    // Determine which pages to validate
    // If stepper and not last page, only validate current page
    const isStepper = form.schema.settings.layout === 'stepper';
    const isLastPage = currentPageIndex >= visiblePages.length - 1;
    
    const pagesToValidate = (isStepper && !isLastPage && visiblePages[currentPageIndex]) 
        ? [visiblePages[currentPageIndex]] 
        : visiblePages;

    pagesToValidate.forEach(page => {
      page.sections.forEach(section => {
        if (section.repeatable?.enabled) {
           const sectionName = section.name || section.id;
           const rows = (submission[sectionName] as any[]) || [];
           
           rows.forEach((row, rowIndex) => {
             section.columns.forEach(column => {
               column.fields.forEach(field => {
                 if (field.scripts?.validation) {
                   try {
                      const rowScopedSubmission = { ...submission, ...row };
                      const fn = new Function('value', 'field', 'submission', field.scripts.validation);
                      const error = fn(row[field.name], field, rowScopedSubmission);
                      if (error) {
                         const key = `${field.id}_${rowIndex}`;
                         newValidationErrors[key] = [String(error)];
                         hasValidationErrors = true;
                      }
                   } catch (e) {
                      console.error(`Validation script error for ${field.name} row ${rowIndex}`, e);
                   }
                 }
               });
             });
           });
        } else {
           section.columns.forEach(column => {
             column.fields.forEach(field => {
               if (field.scripts?.validation) {
                  try {
                     const fn = new Function('value', 'field', 'submission', field.scripts.validation);
                     const error = fn(submission[field.name], field, submission);
                     if (error) {
                        newValidationErrors[field.id] = [String(error)];
                        hasValidationErrors = true;
                     }
                  } catch (e) {
                     console.error(`Validation script error for ${field.name}`, e);
                  }
               }
             });
           });
        }
      });
    });

    setValidationErrors(newValidationErrors);

    if (hasValidationErrors) {
       addToast({ 
         title: 'Validation Failed', 
         description: 'Please fix the errors highlighted in the form.', 
         type: 'error' 
       });
       return;
    }

    // If multi-page and not on last page, go to next page
    if (form.schema.settings.layout === 'stepper' && currentPageIndex < visiblePages.length - 1) {
      const currentPage = visiblePages[currentPageIndex];
      const isGated = findPageGateWorkflows(form.schema.workflows, currentPage.id).length > 0;

      if (isGated) {
        const canAdvance = await requestPageApproval(currentPage);
        if (!canAdvance) return;
      }

      setCurrentPageIndex(currentPageIndex + 1);
      return;
    }

    // If review page is enabled and we are not yet reviewing, show review page
    if (form.schema.settings.enableReviewPage && !isReviewing) {
      setIsReviewing(true);
      return;
    }

    try {
      setSubmitting(true);

      const apiUrl = API_BASE_URL;

      // Helper to handle file uploads
      const uploadFile = async (file: File) => {
        const formData = new FormData();
        formData.append('image', file);
        
        const response = await fetch(`${apiUrl}/images/public/upload`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          throw new Error(`Failed to upload file: ${file.name}`);
        }

        const result = await response.json();
        // Return object with url and name for better display in UploadedFiles
        return {
          url: result.data.url,
          name: result.data.originalName || file.name,
          size: result.data.size,
          type: result.data.mimeType
        };
      };

      // Helper to recursively process submission data and upload files
      const processSubmissionData = async (data: any): Promise<any> => {
        if (!data) return data;

        if (data instanceof FileList) {
          if (data.length === 0) return null;
          
          // Handle multiple files
          if (data.length > 1) {
            return await Promise.all(Array.from(data).map(file => uploadFile(file)));
          }
          
          return await uploadFile(data[0]);
        }

        if (data instanceof File) {
          return await uploadFile(data);
        }

        if (Array.isArray(data)) {
          return await Promise.all(data.map(item => processSubmissionData(item)));
        }

        if (typeof data === 'object' && data !== null) {
          const processed: any = {};
          for (const key in data) {
            processed[key] = await processSubmissionData(data[key]);
          }
          return processed;
        }

        return data;
      };

      // Process submission data (upload files)
      const processedSubmission = await processSubmissionData(submission);
      
      const mode = searchParams.get('mode');
      const isTestMode = mode === 'test';
      
      const result = reviseToken
        ? await formsApi.submitRevision(formId, reviseToken, processedSubmission)
        : await formsApi.submitForm(formId, {
            ...processedSubmission,
            assignmentId: assignmentId || undefined,
            submittedAt: new Date().toISOString(),
            formVersionId: versionId || undefined,
            isTestMode
          });

      // console.log('Submission Result:', result);

      if (result.offline) {
        addToast({
          title: 'Offline Submission',
          description: result.message,
          type: 'info'
        });
        setSubmitted(true);
        setSubmitting(false);
        return;
      }
      
      if (result.workflowResult?.generatedFiles) {
        console.log('Found generated files:', result.workflowResult.generatedFiles);
        setGeneratedFiles(result.workflowResult.generatedFiles);
      } else {
        console.log('No generated files found in result');
      }

      // Execute form_submitted workflows
      if (form.schema.workflows && Array.isArray(form.schema.workflows)) {
        for (let wfIndex = 0; wfIndex < form.schema.workflows.length; wfIndex++) {
          const workflow = form.schema.workflows[wfIndex];
          if (workflow.enabled && workflow.trigger.type === 'form_submit') {
            await executeWorkflow(workflow, submission);
          }
        }
      }

      // Handle UI Plugin Actions (e.g. Stripe Payment)
      if (result.workflowResult?.ui && result.workflowResult?.uiPlugin) {
         setPluginUI({
            component: result.workflowResult.ui,
            props: result.workflowResult.uiProps,
            pluginKey: result.workflowResult.uiPlugin,
            scriptUrl: result.workflowResult.uiScriptUrl
         });
         setSubmitting(false); // Stop loading state, but don't show success yet
         return;
      }

      setSubmitted(true);
      setSuccessMessage(result.workflowResult?.uiProps?.message || null); // Allow custom success message
    } catch (err) {
      setSubmissionError(err instanceof Error ? err.message : 'Failed to submit form');
      addToast({
        title: 'Submission Failed',
        description: err instanceof Error ? err.message : 'Failed to submit form',
        type: 'error'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviousPage = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex(currentPageIndex - 1);
    }
  };

  const handleBreadcrumbClick = (pageIndex: number) => {
    // Allow navigation to completed pages or current page
    if (pageIndex <= currentPageIndex) {
      setCurrentPageIndex(pageIndex);
    }
  };

  const handleFieldChange = (fieldName: string, value: any) => {
    // Update state immediately
    setSubmission(prev => ({
      ...prev,
      [fieldName]: value,
    }));

    // Execute scripts (onChange) - Server/Page side handling
    // Note: We also have client-side script execution in PublicFormField, 
    // but this handles cross-field logic if needed or if input is not focused.
    // Actually, PublicFormField executes it BEFORE calling onChange prop.
    // But if the script was meant to run AFTER update, we can do it here.
    // However, usually scripts are "interceptors" or "observers".
    // Let's keep it simple and rely on PublicFormField for "interactive" scripts.
    // But for "Data Binding" or complex logic that needs full form context, 
    // we might want to run it here too? 
    // No, let's trust PublicFormField handled the "onChange" script.
    // But "Calculations" are handled by useEffect.

    // Debounce workflow execution
    if (debounceTimersRef.current.has(fieldName)) {
      clearTimeout(debounceTimersRef.current.get(fieldName)!);
    }

    const timer = setTimeout(() => {
      executeFieldChangeWorkflows(fieldName, value);
      debounceTimersRef.current.delete(fieldName);
    }, 500);

    debounceTimersRef.current.set(fieldName, timer);
  };

  const executeFieldChangeWorkflows = (fieldName: string, value: any) => {
    // Check field_change workflows
    if (form?.schema?.workflows && Array.isArray(form.schema.workflows)) {
      // Find the ID for the current field
      const currentFieldId = findFieldIdByName(form.schema, fieldName);

      // Create a temporary submission object with the new value for immediate workflow execution
      // Use ref to get the latest state including other fields
      const currentSubmission = { ...submissionRef.current, [fieldName]: value };

      form.schema.workflows.forEach(workflow => {
        if (workflow.enabled && workflow.trigger.type === 'field_change') {
          const triggerConfig = workflow.trigger.config;
          // Check against both ID (new standard) and Name (legacy/fallback)
          const triggerFieldId = triggerConfig.fieldId || triggerConfig.field;
          
          if ((triggerFieldId && currentFieldId && triggerFieldId === currentFieldId) || triggerFieldId === fieldName) {
            executeWorkflow(workflow, currentSubmission);
          }
        }
      });
    }
  };

  // Format value for review page
  const formatValue = (field: FormFieldType, value: any) => {
    if (value === null || value === undefined || value === '') return <span className="text-gray-400 italic">Empty</span>;
    
    if (field.type === 'file') {
      if (value instanceof FileList) {
        return Array.from(value).map(f => f.name).join(', ');
      }
      return 'File uploaded';
    }
    
    if (field.type === 'signature') {
      return <img src={value} alt="Signature" className="h-12 border rounded" />;
    }
    
    if (Array.isArray(value)) {
      return value.join(', ');
    }
    
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    
    return String(value);
  };

  // Dynamic styles - must be before early returns (React hooks rule)
  const styleSettings = form?.schema?.settings?.style || {};
  
  const dynamicStyles = useMemo(() => {
    if (!form) return '';
    
    const settings = form.schema.settings || { theme: 'light' };
    const style = settings.style || {};
    const isDark = settings.theme === 'dark';
    
    // Default colors based on theme (Zinc palette)
    const defaultTextColor = isDark ? '#ffffff' : '#09090b';
    const defaultBgColor = isDark ? '#09090b' : '#ffffff';
    const defaultInputBg = isDark ? '#27272a' : '#ffffff';
    const defaultBorderColor = isDark ? '#3f3f46' : '#e5e7eb';
    const defaultMutedText = isDark ? '#a1a1aa' : '#71717a';

    // Font Import
    const fontImport = style.fontFamily && GOOGLE_FONTS.includes(style.fontFamily) 
      ? `@import url('https://fonts.googleapis.com/css2?family=${style.fontFamily.replace(/ /g, '+')}:wght@400;500;600;700&display=swap');`
      : '';

    // Pattern Logic
    const pattern = PATTERNS[style.backgroundPattern || 'none'];
    const patternCss = pattern && pattern.value !== 'none'
      ? `
        background-image: ${pattern.value};
        background-size: ${pattern.size};
        background-attachment: fixed;
        /* Use a very transparent version of the text color for the pattern */
        color: ${style.textColor || defaultTextColor}10; 
      `
      : '';

    return `
    ${fontImport}

    .public-form-wrapper {
      font-family: ${style.fontFamily ? `"${style.fontFamily}", sans-serif` : 'Inter, sans-serif'};
      font-size: ${style.fontSize ? `${style.fontSize}px` : '16px'};
      color: ${style.textColor || defaultTextColor};
      background-color: ${style.backgroundColor || defaultBgColor};
      padding: ${style.padding ? `min(${style.padding}px, 16px)` : '16px'};
      box-shadow: ${
        style.boxShadow === 'sm' ? '0 1px 2px 0 rgb(0 0 0 / 0.05)' : 
        style.boxShadow === 'md' ? '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' :
        style.boxShadow === 'lg' ? '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)' :
        style.boxShadow === 'xl' ? '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)' :
        style.boxShadow === '2xl' ? '0 25px 50px -12px rgb(0 0 0 / 0.25)' : 'none'
      };
      position: relative;
      transition: all 0.3s ease;
      isolation: isolate;
    }

    @media (min-width: 768px) {
      .public-form-wrapper {
        padding: ${style.padding ? `${style.padding}px` : '24px'};
      }
    }

    /* Mobile Column Override */
    @media (max-width: 767px) {
      .public-form-column {
        flex: 0 0 100% !important;
        max-width: 100% !important;
        min-width: 100% !important;
      }
      
      /* Ensure nested fields also take full width */
      .public-form-column > div {
        width: 100% !important;
      }
    }

    /* Pattern Overlay */
    .public-form-wrapper::before {
      content: "";
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: -1;
      ${patternCss}
      opacity: 0.5;
    }

    .public-form-card {
      font-family: ${style.fontFamily ? `"${style.fontFamily}", sans-serif` : 'Inter, sans-serif'};
      color: ${style.textColor || defaultTextColor};
      position: relative;
    }

    /* Ensure content sits above pattern */
    .public-form-wrapper > * {
      position: relative;
      z-index: 1;
    }
    
    /* Scale headings relative to base size and heading scale */
    .public-form-wrapper h1, .public-form-card h1 { font-size: calc(2.5em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h2, .public-form-card h2 { font-size: calc(2em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h3, .public-form-card h3 { font-size: calc(1.75em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h4, .public-form-card h4 { font-size: calc(1.5em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h5, .public-form-card h5 { font-size: calc(1.25em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h6, .public-form-card h6 { font-size: calc(1em * ${style.headingScale || 1}) !important; }

    /* Force text color inheritance for key elements */
    .public-form-wrapper label,
    .public-form-wrapper p,
    .public-form-wrapper h1,
    .public-form-wrapper h2,
    .public-form-wrapper h3,
    .public-form-wrapper h4,
    .public-form-wrapper h5,
    .public-form-wrapper h6,
    .public-form-wrapper span:not(.badge),
    .public-form-card label,
    .public-form-card p,
    .public-form-card h1,
    .public-form-card h2,
    .public-form-card h3,
    .public-form-card h4,
    .public-form-card h5,
    .public-form-card h6,
    .public-form-card span:not(.badge) {
      color: ${style.textColor || defaultTextColor} !important;
    }

    /* Handle muted text specifically if needed, or let it inherit main color with opacity */
    .public-form-wrapper .text-muted-foreground,
    .public-form-card .text-muted-foreground {
      color: ${style.textColor ? style.textColor : defaultMutedText} !important;
      opacity: ${style.textColor ? 0.7 : 1};
    }

    .public-form-wrapper button.bg-primary, 
    .public-form-wrapper .bg-primary,
    .public-form-card button.bg-primary, 
    .public-form-card .bg-primary {
      background-color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper .text-primary,
    .public-form-card .text-primary {
      color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper .border-primary,
    .public-form-card .border-primary {
      border-color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper .ring-primary,
    .public-form-card .ring-primary {
      --tw-ring-color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper input:focus, 
    .public-form-wrapper textarea:focus, 
    .public-form-wrapper select:focus,
    .public-form-card input:focus, 
    .public-form-card textarea:focus, 
    .public-form-card select:focus {
      --tw-ring-color: ${style.primaryColor || '#3b82f6'} !important;
      border-color: ${style.primaryColor || '#3b82f6'} !important;
      outline: none;
      box-shadow: 0 0 0 2px var(--tw-ring-color);
    }
    .public-form-wrapper input, 
    .public-form-wrapper textarea, 
    .public-form-wrapper select,
    .public-form-card input, 
    .public-form-card textarea, 
    .public-form-card select {
      border-radius: ${style.borderRadius || '6'}px;
      border-width: ${style.borderWidth || '1'}px;
      background-color: ${style.inputBackground || defaultInputBg} !important;
      border-color: ${style.borderColor || defaultBorderColor} !important;
      color: ${style.textColor || defaultTextColor} !important;
    }
    
    /* Ensure checkboxes and radios respect theme */
    .public-form-wrapper input[type="checkbox"],
    .public-form-wrapper input[type="radio"],
    .public-form-card input[type="checkbox"],
    .public-form-card input[type="radio"] {
      background-color: transparent !important;
      border-color: ${style.borderColor || defaultBorderColor} !important;
      color: ${style.primaryColor || '#3b82f6'} !important;
    }
    
    ${settings.customCss || ''}
  `;
  }, [form?.schema?.settings]);

  const getContainerMaxWidth = () => {
    switch (styleSettings.width) {
      case 'full': return '100%';
      case 'narrow': return '600px';
      case 'custom': return styleSettings.maxWidth || '800px';
      case 'centered': 
      default: return '800px';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading form...</p>
        </div>
      </div>
    );
  }

  if (passwordRequired) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card shadow-lg rounded-lg p-8 border border-border">
          <div className="text-center mb-6">
            <div className="bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">Password Protected</h2>
            <p className="text-muted-foreground mt-2">This form is password protected. Please enter the password to continue.</p>
          </div>

          <form onSubmit={(e) => {
            e.preventDefault();
            setSubmittedPassword(passwordInput);
            // Don't set loading to true here, let useEffect trigger loadForm
            // But we might want to clear error if it was "Incorrect password"
            if (passwordError === 'Incorrect password. Please try again.') {
                setPasswordError(null);
            }
          }}>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Password</label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-4 py-2 rounded-md border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Enter password"
                  required
                  autoFocus
                />
              </div>
              
              {passwordError && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md flex items-center animate-in fade-in slide-in-from-top-1">
                  <AlertCircle className="h-4 w-4 mr-2 flex-shrink-0" />
                  {passwordError}
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-primary text-primary-foreground py-2 px-4 rounded-md hover:bg-primary/90 transition-colors font-medium flex justify-center items-center"
                disabled={loading}
              >
                 Access Form
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Form Unavailable</h1>
          <p className="text-muted-foreground mb-6">{loadError}</p>
          <button
            onClick={() => router.push('/')}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (!form) {
    return null;
  }

  if (isReviewing) {
    return (
      <div className="min-h-screen bg-background py-6 sm:py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto bg-card shadow-lg rounded-lg overflow-hidden border border-border">
          <div className="px-4 sm:px-6 py-6 sm:py-8 border-b border-border">
            <h2 className="text-xl sm:text-2xl font-bold text-card-foreground text-center">Review Your Answers</h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground text-center">Please review your responses before submitting.</p>
          </div>

          <div className="px-4 sm:px-6 py-6 space-y-8">
            {(form.schema.pages || []).map((page, pIndex) => (
              <div key={page.id} className="space-y-6">
                {form.schema.pages.length > 1 && (
                   <h3 className="text-base sm:text-lg font-semibold text-foreground border-b border-border pb-2">{page.title || `Page ${pIndex + 1}`}</h3>
                )}
                
                {(page.sections || []).map(section => {
                  if (!section) return null;
                  const isSectionVisible = checkConditions(section.conditions || [], submission, form.schema);
                  if (!isSectionVisible) return null;

                  return (
                    <div key={section.id} className="space-y-4">
                       {(section.title || section.name) && section.showTitle !== false && (
                         <h4 className="text-sm sm:text-md font-medium text-foreground bg-muted p-2 rounded">{section.title || section.name}</h4>
                       )}
                       
                       <div className="grid grid-cols-1 gap-4">
                         {(section.columns || []).flatMap(col => (col?.fields || [])).map(field => {
                            if (!field) return null;
                            const isFieldVisible = checkConditions(field.conditions || [], submission, form.schema);
                            if (!isFieldVisible || ['spacer', 'divider'].includes(field.type)) return null;

                            return (
                              <div key={field.id} className="flex flex-col sm:flex-row sm:justify-between py-2 border-b border-border last:border-0">
                                <span className="text-sm sm:text-base font-medium text-foreground mb-1 sm:mb-0 sm:w-1/3" dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(substituteVariables(field.label, submission)) }} />
                                <div className="text-sm sm:text-base text-foreground sm:w-2/3 sm:text-right break-words">
                                  {formatValue(field, submission[field.name])}
                                </div>
                              </div>
                            );
                         })}
                       </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="px-4 sm:px-6 py-6 bg-muted/50 border-t border-border flex flex-col sm:flex-row justify-between gap-4">
            <button
              onClick={() => setIsReviewing(false)}
              className="w-full sm:w-auto px-6 py-3 border border-input shadow-sm text-base font-medium rounded-md text-foreground bg-background hover:bg-muted focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
            >
              Back to Edit
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3 border border-transparent text-base font-medium rounded-md text-primary-foreground bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary flex justify-center items-center"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  Submitting...
                </>
              ) : (
                'Confirm & Submit'
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderSuccessContent = () => {
    // Check for workflow-driven custom finish page
    if (customFinishPage) {
      return (
        <div className="h-full w-full flex items-center justify-center py-12">
          <div className="text-center max-w-2xl w-full px-4">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-6" />
            <h1 className="text-3xl font-bold text-foreground mb-4">
               {customFinishPage.title || "Success"}
            </h1>
            
            <div 
              className="text-lg text-muted-foreground mb-8 prose dark:prose-invert mx-auto" 
              dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(customFinishPage.content || '') }}
            />

            {customFinishPage.buttonText && (
              <button
                onClick={() => {
                  if (customFinishPage.redirectUrl) {
                    window.location.href = customFinishPage.redirectUrl;
                  } else {
                    router.push('/');
                  }
                }}
                className="bg-primary text-primary-foreground px-6 py-3 rounded-lg hover:bg-primary/90 w-full sm:w-auto font-medium shadow-md hover:shadow-lg transition-all duration-200"
              >
                {customFinishPage.buttonText}
              </button>
            )}
          </div>
        </div>
      );
    }

    // Check for custom submission page from settings
    if (form?.schema?.settings?.submissionPage?.enabled) {
      const customContent = substituteVariables(form.schema.settings.submissionPage.content || '', submission);
      return (
        <div 
          className="h-full w-full bg-background" 
          dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(customContent) }}
        />
      );
    }

    const defaultMessage = "Thank you for your submission. Your response has been recorded.";
    const messageTemplate = successMessage || form.schema.settings.successMessage || defaultMessage;
    const finalSuccessMessage = substituteVariables(messageTemplate, submission);

    // Check if the message contains HTML tags
    const hasHtml = /<[a-z][\s\S]*>/i.test(finalSuccessMessage);

    return (
      <div className="h-full w-full flex items-center justify-center">
        <div className="text-center max-w-2xl w-full px-4">
          <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-6" />
          <h1 className="text-3xl font-bold text-foreground mb-4">
             {successMessage ? "Success" : "Form Submitted!"}
          </h1>
          
          {hasHtml ? (
             <div className="text-lg text-muted-foreground mb-8 prose dark:prose-invert mx-auto" dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(finalSuccessMessage) }} />
          ) : (
             <p className="text-lg text-muted-foreground mb-8">{finalSuccessMessage}</p>
          )}

          {generatedFiles.length > 0 && (
            <div className="mb-8 p-6 bg-muted/50 rounded-xl border border-border text-left shadow-sm">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2 text-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Your Documents are Ready
              </h3>
              <ul className="space-y-3">
                {generatedFiles.map((file, index) => {
                  const baseUrl = BACKEND_URL;
                  
                  return (
                  <li key={index} className="bg-card p-3 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow duration-200">
                    <a 
                      href={`${baseUrl}${file.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between group"
                    >
                       <div className="flex items-center min-w-0">
                         <svg className="w-8 h-8 text-primary mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                         </svg>
                         <span className="text-base font-medium text-foreground group-hover:text-primary truncate">{file.filename}</span>
                       </div>
                       <span className="text-sm font-medium text-primary bg-primary/10 px-3 py-1.5 rounded-md group-hover:bg-primary/20 flex items-center gap-1 ml-4 flex-shrink-0 transition-colors">
                         Download
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                         </svg>
                       </span>
                    </a>
                  </li>
                )})}
              </ul>
            </div>
          )}

          <button
            onClick={() => router.push('/')}
            className="bg-primary text-primary-foreground px-6 py-3 rounded-lg hover:bg-primary/90 w-full sm:w-auto font-medium shadow-md hover:shadow-lg transition-all duration-200"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  };

  const renderFormContent = () => {
    if (submitted) {
      return (
        <div 
          className="flex-1 mx-auto w-full py-8 px-4 transition-all duration-300"
          style={{ maxWidth: getContainerMaxWidth() }}
        >
          <style>{dynamicStyles}</style>
          <div 
            className="public-form-wrapper bg-card border border-border overflow-hidden transition-all duration-300 p-6 h-full"
            style={{
              borderRadius: styleSettings.borderRadius || '0.5rem',
              boxShadow: styleSettings.boxShadow || '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
            }}
          >
            {renderSuccessContent()}
          </div>
        </div>
      );
    }

    if (pluginUI) {
      return (
        <div 
          className="flex-1 mx-auto w-full py-8 px-4 transition-all duration-300"
          style={{ maxWidth: getContainerMaxWidth() }}
        >
          <style>{dynamicStyles}</style>
          <div 
            className="public-form-wrapper bg-card border border-border overflow-hidden transition-all duration-300 p-6"
            style={{
              borderRadius: styleSettings.borderRadius || '0.5rem',
              boxShadow: styleSettings.boxShadow || '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
            }}
          >
            <PluginRenderer
              pluginKey={pluginUI.pluginKey}
              componentName={pluginUI.component}
              scriptUrl={pluginUI.scriptUrl}
              props={pluginUI.props}
              onComplete={(result) => {
                 // When plugin completes, we mark form as submitted
                 setPluginUI(null);
                 setSubmitted(true);
                 if (result?.message) {
                    setSuccessMessage(result.message);
                 }
              }}
            />
          </div>
        </div>
      );
    }

    return (
      <div 
        className="flex-1 mx-auto w-full py-8 px-4 transition-all duration-300"
        style={{ maxWidth: getContainerMaxWidth() }}
      >
      <style>{dynamicStyles}</style>
      {/* Form Header */}

      {reviseToken && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="font-semibold">This submission was sent back for changes</p>
          {reviseComment && <p className="text-sm mt-1">"{reviseComment}"</p>}
          <p className="text-sm mt-1 text-amber-700">Update the fields below and resubmit.</p>
        </div>
      )}

      {/* Form Content */}
      <form 
        onSubmit={handleSubmit} 
        className="public-form-wrapper bg-card border border-border overflow-hidden transition-all duration-300"
        style={{
          borderRadius: styleSettings.borderRadius || '0.5rem',
          boxShadow: styleSettings.boxShadow || '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
        }}
      >
        {/* Breadcrumb Navigation for Multi-page Forms */}
        {form.schema.settings.layout === 'stepper' && visiblePages.length > 1 && (
          <div className="px-6 py-6 bg-muted/30 border-b border-border">
            {/* Page Indicator */}
            <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
              <span>Page {currentPageIndex + 1} of {visiblePages.length}</span>
              <span>{Math.round(((currentPageIndex + 1) / visiblePages.length) * 100)}% Complete</span>
            </div>

            {/* Breadcrumb Navigation */}
            <div className="flex items-center justify-between">
              {visiblePages.map((page, index) => (
                <div key={page.id} className="flex items-center flex-1">
                  {/* Page Circle */}
                  <button
                    type="button"
                    onClick={() => handleBreadcrumbClick(index)}
                    disabled={index > currentPageIndex}
                    className={`flex items-center justify-center w-10 h-10 rounded-full text-sm font-medium transition-all duration-200 ${
                      index < currentPageIndex
                        ? 'bg-green-500 text-white hover:bg-green-600 cursor-pointer shadow-sm' // Completed - clickable
                        : index === currentPageIndex
                        ? 'bg-primary text-primary-foreground ring-2 ring-primary/30 shadow-sm' // Current - highlighted
                        : 'bg-muted text-muted-foreground cursor-not-allowed' // Upcoming - disabled
                    }`}
                  >
                    {index < currentPageIndex ? (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      index + 1
                    )}
                  </button>

                  {/* Page Title */}
                  <div className="ml-3 text-left hidden md:block">
                    <button
                      type="button"
                      onClick={() => handleBreadcrumbClick(index)}
                      disabled={index > currentPageIndex}
                      className={`text-sm font-medium transition-colors ${
                        index < currentPageIndex
                          ? 'text-green-600 hover:text-green-700 cursor-pointer' // Completed - clickable
                          : index === currentPageIndex
                          ? 'text-primary' // Current
                          : 'text-muted-foreground cursor-not-allowed' // Upcoming - disabled
                      }`}
                    >
                      {page.title || page.name || `Page ${index + 1}`}
                    </button>
                    {page.description && index === currentPageIndex && (
                      <div className="text-xs text-muted-foreground mt-1 max-w-32 truncate">
                        {page.description}
                      </div>
                    )}
                  </div>

                  {/* Connector Line */}
                  {index < visiblePages.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-2 md:mx-4 min-w-[10px] md:min-w-8 rounded ${
                      index < currentPageIndex ? 'bg-green-500' : 'bg-muted'
                    }`} />
                  )}
                </div>
              ))}
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-muted rounded-full h-2 mt-4">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentPageIndex + 1) / visiblePages.length) * 100}%` }}
              ></div>
            </div>
          </div>
        )}

        <div className="transition-all duration-300 p-4 md:p-8">
          {(() => {
            const currentPage = visiblePages[currentPageIndex];
            if (!currentPage) return null;

            if (pageApprovalStatus && pageApprovalStatus.pageId === currentPage.id) {
              if (pageApprovalStatus.status === 'REJECTED') {
                return (
                  <div className="text-center py-12">
                    <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
                    <h2 className="text-xl font-semibold text-foreground mb-2">Not Approved</h2>
                    <p className="text-muted-foreground max-w-md mx-auto">
                      {pageApprovalStatus.comment || 'This submission was reviewed and was not approved.'}
                    </p>
                  </div>
                );
              }

              if (pageApprovalStatus.waitMode === 'async') {
                return (
                  <div className="text-center py-12">
                    <CheckCircle className="h-12 w-12 text-primary mx-auto mb-4" />
                    <h2 className="text-xl font-semibold text-foreground mb-2">Progress Saved</h2>
                    <p className="text-muted-foreground max-w-md mx-auto">
                      This page is waiting on approval. We&apos;ll email you a link to continue once it&apos;s reviewed.
                    </p>
                  </div>
                );
              }

              return (
                <div className="text-center py-12">
                  <Loader2 className="h-12 w-12 text-primary mx-auto mb-4 animate-spin" />
                  <h2 className="text-xl font-semibold text-foreground mb-2">Waiting for Approval</h2>
                  <p className="text-muted-foreground max-w-md mx-auto">
                    This page needs to be approved before you can continue. This page will update automatically once a decision is made.
                  </p>
                </div>
              );
            }

            return (
              <div>
                {(currentPage.title || currentPage.name) && (
                  <div className="mb-6">
                    <h2 className="text-xl font-semibold text-foreground text-center">{currentPage.title || currentPage.name}</h2>
                  </div>
                )}

                <div className="space-y-8">
                  {(currentPage.sections || []).map((section, sectionIndex) => {
                    // Safety check for backwards compatibility
                    if (!section || !section.columns) return null;
                    
                    // Check section visibility conditions
                    const isSectionVisible = checkConditions(section.conditions || [], submission, form?.schema);
                    if (!isSectionVisible) return null;

                    // Handle Repeatable Sections
                    if (section.repeatable?.enabled) {
                      const sectionId = section.id;
                      const sectionName = section.name || section.id;
                      const rowCount = repeatingSectionCounts[sectionId] || section.repeatable.minRows || 1;
                      const minRows = section.repeatable.minRows || 1;
                      const maxRows = section.repeatable.maxRows;

                      return (
                        <div key={section.id} className={`${sectionIndex > 0 ? 'border-t border-border pt-6' : ''} space-y-4`}>
                           {section.showTitle !== false && (section.title || section.name) && (
                              <div className="mb-4">
                                <h3 className={`text-lg font-medium text-foreground text-${section.titleAlignment || 'left'}`}>
                                  {section.title || section.name}
                                </h3>
                                {section.description && (
                                  <p className="text-sm text-muted-foreground mt-1">{section.description}</p>
                                )}
                              </div>
                            )}

                            {Array.from({ length: rowCount }).map((_, rowIndex) => {
                              // Create scoped submission for this row to handle relative conditions
                              // We merge global submission with row data so fields can reference each other
                              const rowData = (submission[sectionName] as any[])?.[rowIndex] || {};
                              const rowScopedSubmission = { ...submission, ...rowData };

                              return (
                                <div key={rowIndex} className="relative p-4 border border-border rounded-lg bg-card/50 mb-4">
                                  <div className="absolute top-2 right-2">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveRepeatableRow(sectionId, rowIndex, sectionName, minRows)}
                                      disabled={rowCount <= minRows}
                                      className={`p-2 rounded-full hover:bg-destructive/10 text-destructive transition-colors flex items-center justify-center min-w-[32px] min-h-[32px] sm:min-w-0 sm:min-h-0 ${rowCount <= minRows ? 'opacity-50 cursor-not-allowed' : ''}`}
                                      title="Remove Item"
                                    >
                                      <X className="h-5 w-5 sm:h-4 sm:w-4" />
                                    </button>
                                  </div>
                                  
                                  {/* Row Number Badge */}
                                  <div className="mb-4">
                                    <span className="text-xs font-semibold bg-muted text-muted-foreground px-2 py-1 rounded-md">
                                      #{rowIndex + 1}
                                    </span>
                                  </div>

                                  <div className="flex flex-col gap-6">
                                    {groupColumnsByRow(section.columns).map((row) => {
                                      const visibleColumnsInRow = row.columns.filter(column => {
                                        const isColumnVisible = checkConditions(column.conditions || [], rowScopedSubmission, form?.schema);
                                        if (!isColumnVisible) return false;
                                        const hasVisibleFields = (column.fields || []).some(field => 
                                          field && checkConditions(field.conditions || [], rowScopedSubmission, form?.schema)
                                        );
                                        return hasVisibleFields;
                                      });

                                      if (visibleColumnsInRow.length === 0) return null;

                                      return (
                                        <div key={row.id} className="flex flex-wrap -mx-2 w-full">
                                          {row.columns.map((column) => {
                                            const isColumnVisible = checkConditions(column.conditions || [], rowScopedSubmission, form?.schema);
                                            if (!isColumnVisible) return null;

                                            const visibleFields = (column.fields || []).filter(field => 
                                              field && checkConditions(field.conditions || [], rowScopedSubmission, form?.schema)
                                            );
                                            
                                            if (visibleFields.length === 0) return null;

                                            return (
                                              <div
                                                key={column.id}
                                                className="public-form-column px-2 mb-4 space-y-4 min-w-full md:min-w-[150px]"
                                                style={getColumnStyle(column.width)}
                                              >
                                                {column.title && (
                                                  <div className="border-b border-border pb-1">
                                                    <h4 className="text-base font-medium text-foreground">{column.title}</h4>
                                                  </div>
                                                )}

                                                <div className="space-y-4">
                                                  {visibleFields.map((field) => (
                                                      <div 
                                                        key={field.id} 
                                                        style={{ width: field.properties?.width || '100%' }}
                                                      >
                                                        <PublicFormField
                                                          field={field}
                                                          value={rowData[field.name] || ''}
                                                          onChange={(value) => {
                                                            handleRepeatingFieldChange(sectionName, rowIndex, field.name, value);
                                                            const errorKey = `${field.id}_${rowIndex}`;
                                                            if (validationErrors[errorKey]) {
                                                              setValidationErrors(prev => {
                                                                const newErrors = {...prev};
                                                                delete newErrors[errorKey];
                                                                return newErrors;
                                                              });
                                                            }
                                                          }}
                                                          submission={rowScopedSubmission}
                                                          validationErrors={validationErrors[`${field.id}_${rowIndex}`]}
                                                          publicPlugins={publicPlugins}
                                                          schema={form?.schema}
                                                        />
                                                      </div>
                                                  ))}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}

                            {/* Add Row Button */}
                            <button
                              type="button"
                              onClick={() => handleAddRepeatableRow(sectionId, maxRows)}
                              disabled={maxRows !== undefined && rowCount >= maxRows}
                              className={`flex items-center justify-center sm:justify-start gap-2 text-sm sm:text-base font-medium text-primary hover:text-primary/80 transition-all p-3 sm:p-0 border border-primary/20 sm:border-0 rounded-lg sm:rounded-none w-full sm:w-auto ${maxRows !== undefined && rowCount >= maxRows ? 'opacity-50 cursor-not-allowed' : 'hover:bg-primary/5 sm:hover:bg-transparent'}`}
                            >
                              <div className="flex items-center justify-center w-5 h-5 rounded-full border border-current">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                              </div>
                              {section.repeatable.addButtonText || 'Add Item'}
                            </button>
                        </div>
                      );
                    }

                    // Standard Section Rendering
                    return (
                      <div key={section.id} className={sectionIndex > 0 ? 'border-t border-border pt-6' : ''}>
                        {section.showTitle !== false && (section.title || section.name) && (
                          <div className="mb-6">
                            <h3 className={`text-lg font-medium text-foreground text-${section.titleAlignment || 'left'}`}>{section.title || section.name}</h3>
                          </div>
                        )}

                        <div className="flex flex-col gap-6">
                          {groupColumnsByRow(section.columns).map((row) => {
                            // Check if any column in the row is visible
                            const visibleColumnsInRow = row.columns.filter(column => {
                              // Check column visibility
                              const isColumnVisible = checkConditions(column.conditions || [], submission, form?.schema);
                              if (!isColumnVisible) return false;

                              // Check field visibility (if all fields are hidden, column is hidden)
                              const hasVisibleFields = (column.fields || []).some(field => 
                                field && checkConditions(field.conditions || [], submission, form?.schema)
                              );
                              return hasVisibleFields;
                            });

                            // If no visible columns, skip rendering the row (avoids gap)
                            if (visibleColumnsInRow.length === 0) return null;

                            return (
                              <div key={row.id} className="flex flex-wrap -mx-2 w-full">
                                {row.columns.map((column) => {
                                  // Check column visibility conditions
                                  const isColumnVisible = checkConditions(column.conditions || [], submission, form?.schema);
                                  if (!isColumnVisible) return null;

                                  // Check if any fields in the column are visible
                                  // If all fields are hidden, hide the column too
                                  const visibleFields = (column.fields || []).filter(field => 
                                    field && checkConditions(field.conditions || [], submission, form?.schema)
                                  );
                                  
                                  if (visibleFields.length === 0) return null;

                                  return (
                                    <div
                                      key={column.id}
                                      className="public-form-column px-2 mb-4 space-y-4 min-w-full md:min-w-[150px]"
                                      style={getColumnStyle(column.width)}
                                    >
                                      {column.title && (
                                        <div className="border-b border-border pb-1">
                                          <h4 className="text-base font-medium text-foreground">{column.title}</h4>
                                        </div>
                                      )}

                                      <div className="space-y-4">
                                        {visibleFields.map((field) => (
                                            <div 
                                              key={field.id} 
                                              style={{ width: field.properties?.width || '100%' }}
                                            >
                                              <PublicFormField
                                                field={field}
                                                value={submission[field.name] || ''}
                                                onChange={(value) => {
                                                  handleFieldChange(field.name, value);
                                                  if (validationErrors[field.id]) {
                                                    setValidationErrors(prev => {
                                                      const newErrors = {...prev};
                                                      delete newErrors[field.id];
                                                      return newErrors;
                                                    });
                                                  }
                                                }}
                                                submission={submission}
                                                validationErrors={validationErrors[field.id]}
                                                publicPlugins={publicPlugins}
                                                schema={form?.schema}
                                              />
                                            </div>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Navigation Section */}
        {!(pageApprovalStatus && pageApprovalStatus.pageId === visiblePages[currentPageIndex]?.id) && (
        <div className="bg-muted/30 px-4 sm:px-6 py-6 border-t border-border">
          <div className="flex flex-col-reverse sm:flex-row justify-between items-center gap-6">
            {/* Left Actions */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 w-full sm:w-auto">
              {/* Previous Button */}
              {form.schema.settings.layout === 'stepper' && currentPageIndex > 0 && (
                <button
                  type="button"
                  onClick={handlePreviousPage}
                  className="flex items-center justify-center space-x-2 px-6 py-3 border border-input rounded-lg text-foreground hover:bg-accent hover:border-accent-foreground transition-all duration-200 shadow-sm w-full sm:w-auto"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  <span>Previous</span>
                </button>
              )}

              {/* Prefill Button (Test Mode) */}
              {searchParams.get('mode') === 'test' && (
                 <button
                   type="button"
                   onClick={handlePrefill}
                   className="flex items-center justify-center space-x-2 px-4 py-3 border border-purple-300 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition-all w-full sm:w-auto"
                   title="Prefill with saved test data"
                 >
                   <Sparkles className="w-4 h-4" />
                   <span>Prefill</span>
                 </button>
              )}

              {/* Save Progress Button */}
              {form.schema.settings?.saveProgress && (
                <button
                  type="button"
                  onClick={() => saveDraft(true)}
                  disabled={isSaving}
                  className="flex items-center justify-center space-x-2 px-4 py-3 border border-input rounded-lg text-foreground hover:bg-accent hover:border-accent-foreground transition-all duration-200 shadow-sm w-full sm:w-auto"
                  title="Save your progress to finish later"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Save Progress</span>
                </button>
              )}
            </div>

            {/* Next/Submit Button */}
            <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
              {/* Page Counter */}
              {form.schema.settings.layout === 'stepper' && (
                <div className="text-sm text-muted-foreground order-2 sm:order-1">
                  Step {currentPageIndex + 1} of {visiblePages.length}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (form.schema.settings.layout === 'stepper' && !canGoNext())}
                className="bg-primary text-primary-foreground px-8 py-3 rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 text-base font-medium shadow-md hover:shadow-lg transition-all duration-200 disabled:shadow-none w-full sm:w-auto order-1 sm:order-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : form.schema.settings.layout === 'stepper' && currentPageIndex < visiblePages.length - 1 ? (
                  <>
                    <span>Next</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </>
                ) : (
                  <>
                    <span>{form.schema.settings.submitButtonText || 'Submit Form'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        )}
      </form>
    </div>
    );
  };

  const renderLayoutBlock = (block: LayoutBlock) => {
    switch (block.type) {
      case 'header':
        return (
          <div className="w-full bg-card shadow-sm border-b border-border" style={{ textAlign: block.config?.alignment || 'left' }}>
             <div className="px-8 py-4 text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(block.content || '') }} />
          </div>
        );
      case 'footer':
        return (
          <div className="w-full bg-card border-t border-border mt-auto" style={{ textAlign: block.config?.alignment || 'left' }}>
            <div className="px-8 py-4 text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(block.content || '') }} />
          </div>
        );
      case 'form':
        return renderFormContent();
      case 'html':
         return <div className="w-full" dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(block.content || '') }} />;
      case 'image':
         return (
           <div className={`w-full flex justify-${block.config?.alignment === 'center' ? 'center' : block.config?.alignment === 'right' ? 'end' : 'start'} p-4`}>
              <img src={block.content} alt={block.config?.alt} style={{ width: block.config?.width || '100%', height: block.config?.height || 'auto' }} className="rounded-md object-cover" />
           </div>
         );
      case 'video':
         return (
           <div className={`w-full flex justify-${block.config?.alignment === 'center' ? 'center' : block.config?.alignment === 'right' ? 'end' : 'start'} p-4`}>
              <div className="relative w-full" style={{ maxWidth: block.config?.width || '100%' }}>
                 <iframe src={block.content} style={{ width: '100%', height: block.config?.height || '400px' }} className="rounded-md border-0" allowFullScreen />
              </div>
           </div>
         );
      case 'divider':
         return (
           <div className="w-full px-4" style={{ paddingBottom: block.config?.margin || '20px', paddingTop: block.config?.margin || '20px' }}>
              <hr style={{ borderTopStyle: block.config?.style || 'solid', borderTopColor: block.config?.color || '#e5e7eb', borderTopWidth: block.config?.height || '1px' }} />
           </div>
         );
      case 'spacer':
         return <div style={{ height: block.config?.height || '40px' }} />;
      case 'button':
         return (
           <div className={`w-full p-4 flex justify-${block.config?.alignment === 'center' ? 'center' : block.config?.alignment === 'right' ? 'end' : 'start'}`}>
               <a 
                  href={block.config?.url || '#'} 
                  className={`px-6 py-2 rounded transition-opacity hover:opacity-90 inline-block ${
                      block.config?.style === 'outline' ? "border-2 border-primary text-primary bg-transparent" :
                      block.config?.style === 'secondary' ? "bg-gray-200 text-gray-800" :
                      "bg-primary text-white"
                  }`}
               >
                   {block.content || 'Button'}
               </a>
           </div>
         );
      default:
        return null;
    }
  };

  const isDark = form.schema.settings?.theme === 'dark';
  // Default colors based on theme (Zinc palette)
  const defaultTextColor = isDark ? '#ffffff' : '#09090b';
  const defaultBgColor = isDark ? '#09090b' : '#ffffff';
  const defaultInputBg = isDark ? '#27272a' : '#ffffff';
  const defaultBorderColor = isDark ? '#3f3f46' : '#e5e7eb';
  const defaultMutedText = isDark ? '#a1a1aa' : '#71717a';



  const guestSaveDialog = (
    <Sheet open={showGuestEmailDialog} onOpenChange={setShowGuestEmailDialog}>
      <SheetContent side="right" className="w-[450px] max-w-[95vw] sm:max-w-[450px]">
        <SheetHeader>
          <SheetTitle>Save Your Progress</SheetTitle>
          <SheetDescription>
            Enter your email address to receive a magic link. You can use this link to resume your form later.
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="email" className="text-right">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              value={guestEmailInput}
              onChange={(e) => setGuestEmailInput(e.target.value)}
              className="col-span-3"
              placeholder="you@example.com"
            />
          </div>
        </div>
        <SheetFooter>
          <button
            type="button"
            onClick={() => setShowGuestEmailDialog(false)}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleGuestSave}
            disabled={!guestEmailInput || isSaving}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            {isSaving ? 'Sending...' : 'Send Link'}
          </button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );

  const approvalEmailDialog = (
    <Sheet open={showApprovalEmailDialog} onOpenChange={setShowApprovalEmailDialog}>
      <SheetContent side="right" className="w-[450px] max-w-[95vw] sm:max-w-[450px]">
        <SheetHeader>
          <SheetTitle>Email Required to Continue</SheetTitle>
          <SheetDescription>
            This page requires approval before you can continue. Enter your email so we can save your progress and notify you.
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="approval-email" className="text-right">
              Email
            </Label>
            <Input
              id="approval-email"
              type="email"
              value={approvalEmailInput}
              onChange={(e) => setApprovalEmailInput(e.target.value)}
              className="col-span-3"
              placeholder="you@example.com"
            />
          </div>
        </div>
        <SheetFooter>
          <button
            type="button"
            onClick={() => setShowApprovalEmailDialog(false)}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApprovalEmailSubmit}
            disabled={!approvalEmailInput}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            Continue
          </button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );

  // Check for new layout blocks structure
  if (form.schema.settings.layoutBlocks && form.schema.settings.layoutBlocks.length > 0) {
    return (
      <FormAccessProvider value={{ formId, versionId: versionId || undefined, password: submittedPassword || undefined }}>
      <DebugProvider>
        <FormLayout 
          showDebug={showDebugHelper}
          className={`${isEmbed ? '' : 'min-h-screen'} flex flex-col transition-colors duration-300 ${isEmbed ? 'bg-transparent' : 'bg-background'} public-form-wrapper`}
          style={{ 
            fontFamily: styleSettings.fontFamily,
            backgroundColor: isEmbed ? 'transparent' : styleSettings.backgroundColor 
          }}
          debugProps={{
            values: submission,
            errors: validationErrors,
            isSubmitting: submitting,
            version: form?.version || form?.schema?.version
          }}
        >
          <style>{dynamicStyles}</style>
          {form.schema.settings.layoutBlocks.map((block, index) => (
            <div key={block.id || index} className="w-full">
              {renderLayoutBlock(block)}
            </div>
          ))}
          <ToastContainer toasts={toasts} removeToast={removeToast} />
          {guestSaveDialog}
          {approvalEmailDialog}
        </FormLayout>
      </DebugProvider>
      </FormAccessProvider>
    );
  }

  return (
    <FormAccessProvider value={{ formId, versionId: versionId || undefined, password: submittedPassword || undefined }}>
    <DebugProvider>
      <FormLayout 
        showDebug={showDebugHelper}
        className={`${isEmbed ? '' : 'min-h-screen'} flex flex-col transition-colors duration-300 ${isEmbed ? 'bg-transparent' : 'bg-background'} public-form-wrapper`}
        style={{ 
          fontFamily: styleSettings.fontFamily,
          backgroundColor: isEmbed ? 'transparent' : styleSettings.backgroundColor 
        }}
        debugProps={{
          values: submission,
          errors: validationErrors,
          isSubmitting: submitting,
          version: form?.version || form?.schema?.version
        }}
      >
        <style>{dynamicStyles}</style>

        {/* Custom Header - Full Width */}
        {!isEmbed && form.schema.settings?.header?.enabled && (
          <div 
            className="w-full bg-card shadow-sm border-b border-border"
            style={{ 
              textAlign: form.schema.settings?.header?.alignment || 'left'
            }}
          >
             <div 
               className="px-8 py-4 text-foreground"
               dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(form.schema.settings?.header?.content || '') }}
             />
          </div>
        )}

        {renderFormContent()}

        {/* Custom Footer - Full Width */}
        {!isEmbed && form.schema.settings?.footer?.enabled && (
          <div 
            className="w-full bg-card border-t border-border mt-auto"
            style={{ 
              textAlign: form.schema.settings?.footer?.alignment || 'left'
            }}
          >
            <div 
              className="px-8 py-4 text-foreground"
              dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(form.schema.settings?.footer?.content || '') }}
            />
          </div>
        )}

        <ToastContainer toasts={toasts} removeToast={removeToast} />
        {guestSaveDialog}
        {approvalEmailDialog}
      </FormLayout>
    </DebugProvider>
    </FormAccessProvider>
  );
}


