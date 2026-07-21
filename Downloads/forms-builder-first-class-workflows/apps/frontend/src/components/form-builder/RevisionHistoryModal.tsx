'use client';

import React, { useEffect, useState } from 'react';
import { formsApi } from '../../lib/forms-service';
import { type FormRevision } from '@/types/form-builder';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { History, RotateCcw, Eye, GitCompare } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { SchemaDiffViewer } from './SchemaDiffViewer';
import { cn } from '@/lib/utils';

interface RevisionHistoryModalProps {
  formId: string;
  isOpen: boolean;
  onClose: () => void;
  onRestore: (updatedForm: any) => void;
}

export function RevisionHistoryModal({ formId, isOpen, onClose, onRestore }: RevisionHistoryModalProps) {
  const [revisions, setRevisions] = useState<FormRevision[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRevision, setSelectedRevision] = useState<FormRevision | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && formId) {
      loadRevisions();
    }
  }, [isOpen, formId]);

  const loadRevisions = async () => {
    try {
      setLoading(true);
      const data = await formsApi.getFormRevisions(formId);
      // Sort by date desc just in case
      const sorted = data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setRevisions(sorted);
      if (sorted.length > 0) {
        setSelectedRevision(sorted[0]);
      }
    } catch (error) {
      console.error('Failed to load revisions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (revision: FormRevision) => {
    if (confirm('Are you sure you want to restore this version? Current changes will be saved as a new revision.')) {
      try {
        const updatedForm = await formsApi.restoreRevision(formId, revision.id);
        onRestore(updatedForm);
        onClose();
      } catch (error) {
        console.error('Failed to restore revision:', error);
        toast({
          title: "Restore Failed",
          description: "Failed to restore revision.",
          variant: "destructive"
        });
      }
    }
  };

  const handlePreview = (revisionId: string) => {
    const url = `/forms/${formId}?version=${revisionId}&mode=test`;
    window.open(url, '_blank');
  };

  const getPreviousRevision = (revision: FormRevision): FormRevision | undefined => {
    const index = revisions.findIndex(r => r.id === revision.id);
    if (index !== -1 && index < revisions.length - 1) {
      return revisions[index + 1];
    }
    return undefined;
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-[900px] max-w-[95vw] sm:max-w-[900px] p-0">
        <SheetHeader className="p-6 border-b">
          <SheetTitle>Version History</SheetTitle>
          <SheetDescription>
            Compare and restore previous versions of this form.
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 min-h-0 flex gap-6 mt-4 p-6 h-[calc(100vh-180px)] overflow-hidden">
          {/* Sidebar: Revision List */}
          <div className="w-1/3 border-r pr-4 flex flex-col">
            <h3 className="font-semibold mb-3 text-sm text-gray-500 uppercase tracking-wider">Revisions</h3>
            {loading ? (
              <div className="flex justify-center py-4">Loading...</div>
            ) : revisions.length === 0 ? (
              <div className="text-center py-4 text-gray-500">No revisions found.</div>
            ) : (
              <ScrollArea className="flex-1">
                <div className="space-y-2">
                  {revisions.map((revision) => (
                    <div 
                      key={revision.id} 
                      onClick={() => setSelectedRevision(revision)}
                      className={cn(
                        "p-3 rounded-lg cursor-pointer border transition-all",
                        selectedRevision?.id === revision.id 
                          ? "bg-blue-50 border-blue-200 shadow-sm" 
                          : "hover:bg-gray-50 border-transparent hover:border-gray-200"
                      )}
                    >
                      <div className="flex justify-between items-start">
                        <div className="font-medium text-sm">
                          {new Date(revision.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="text-xs text-gray-500 mt-1 truncate">
                        by {revision.createdByName || revision.createdByEmail || 'Unknown'}
                      </div>
                      {revision.comment && (
                        <div className="text-xs text-gray-600 mt-1 bg-white/50 p-1 rounded truncate">
                          {revision.comment}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          {/* Main Content: Diff and Actions */}
          <div className="w-2/3 flex flex-col">
            {selectedRevision ? (
              <>
                <div className="flex items-center justify-between mb-4 pb-4 border-b">
                  <div>
                    <h3 className="font-semibold text-lg">Revision Details</h3>
                    <p className="text-sm text-gray-500">
                      {new Date(selectedRevision.createdAt).toLocaleString()} • {selectedRevision.createdByName || 'Unknown'}
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePreview(selectedRevision.id)}
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      Preview
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleRestore(selectedRevision)}
                    >
                      <RotateCcw className="h-4 w-4 mr-2" />
                      Restore
                    </Button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium flex items-center">
                      <GitCompare className="h-4 w-4 mr-2 text-gray-500" />
                      Changes from previous version
                    </h4>
                    {getPreviousRevision(selectedRevision) && (
                      <span className="text-xs text-gray-500">
                        Comparing with {new Date(getPreviousRevision(selectedRevision)!.createdAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  
                  <div className="flex-1 border rounded-md bg-gray-50/50 overflow-hidden">
                    <SchemaDiffViewer 
                      oldSchema={getPreviousRevision(selectedRevision)?.schema}
                      newSchema={selectedRevision.schema}
                      className="h-full"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500">
                Select a revision to view details
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
