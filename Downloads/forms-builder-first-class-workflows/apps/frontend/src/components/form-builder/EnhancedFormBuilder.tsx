'use client';

/**
 * Enhanced Form Builder with all 9 new features integrated
 * 
 * This is an example integration showing how to use all the new features together.
 * You can use this as a reference or replace your existing form builder with this.
 */

import { useState, useEffect } from 'react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useAutoSave } from '@/hooks/useAutoSave';
import { AutoSaveIndicator } from './AutoSaveIndicator';
import { CanvasMinimap } from './CanvasMinimap';
import { ResponsivePreview } from './ResponsivePreview';
import { BulkOperations } from './BulkOperations';
import { ActivityFeed } from './ActivityFeed';
import { FormQualityScore } from './FormQualityScore';
import { Button } from '@/components/ui/button';
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle
} from '@/components/ui/sheet';
import { TrendingUp, Activity as ActivityIcon } from 'lucide-react';

interface EnhancedFormBuilderProps {
  children: React.ReactNode;
  showMinimap?: boolean;
  showActivityFeed?: boolean;
  enableAutoSave?: boolean;
  enableBulkOperations?: boolean;
}

export function EnhancedFormBuilder({
  children,
  showMinimap = true,
  showActivityFeed = true,
  enableAutoSave = true,
  enableBulkOperations = true,
}: EnhancedFormBuilderProps) {
  const { state, saveSchema } = useFormBuilder();
  const [selectedFieldIds, setSelectedFieldIds] = useState<Set<string>>(new Set());
  const [showQualityScore, setShowQualityScore] = useState(false);

  // Auto-save integration
  const { scheduleAutoSave, status } = useAutoSave({
    onSave: async () => {
      await saveSchema('Auto-save');
    },
    delay: 3000,
    enabled: enableAutoSave && state.isDirty && !!state.formId,
  });

  // Trigger auto-save on schema changes
  useEffect(() => {
    if (state.isDirty && enableAutoSave) {
      scheduleAutoSave();
    }
  }, [state.schema, state.isDirty, enableAutoSave, scheduleAutoSave]);

  // Keyboard shortcuts for bulk operations
  useEffect(() => {
    if (!enableBulkOperations) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+A to select all fields
      if ((e.ctrlKey || e.metaKey) && e.key === 'a' && e.shiftKey) {
        e.preventDefault();
        const allFieldIds = new Set<string>();
        state.schema.pages.forEach(page => {
          page.sections.forEach(section => {
            section.columns.forEach(column => {
              column.fields.forEach(field => {
                allFieldIds.add(field.id);
              });
            });
          });
        });
        setSelectedFieldIds(allFieldIds);
      }

      // Escape to clear selection
      if (e.key === 'Escape' && selectedFieldIds.size > 0) {
        e.preventDefault();
        setSelectedFieldIds(new Set());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableBulkOperations, selectedFieldIds, state.schema]);

  return (
    <div className="relative h-full">
      {/* Auto-save indicator in top-right */}
      {enableAutoSave && (
        <div className="absolute top-4 right-4 z-50">
          <AutoSaveIndicator {...status} />
        </div>
      )}

      {/* Quality Score Button */}
      <div className="absolute top-4 right-48 z-50">
        <Button 
          variant="outline" 
          size="sm" 
          className="flex items-center space-x-2"
          onClick={() => setShowQualityScore(true)}
        >
          <TrendingUp className="h-4 w-4" />
          <span>Quality Score</span>
        </Button>
        <Sheet open={showQualityScore} onOpenChange={setShowQualityScore}>
          <SheetContent side="right" className="w-[700px] max-w-[95vw] sm:max-w-[700px] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Form Quality Assessment</SheetTitle>
            </SheetHeader>
            <FormQualityScore />
          </SheetContent>
        </Sheet>
      </div>

      {/* Main content with responsive preview wrapper */}
      <ResponsivePreview>
        {children}
      </ResponsivePreview>

      {/* Canvas Minimap */}
      {showMinimap && <CanvasMinimap />}

      {/* Activity Feed */}
      {showActivityFeed && <ActivityFeed />}

      {/* Bulk Operations */}
      {enableBulkOperations && (
        <BulkOperations
          selectedFieldIds={selectedFieldIds}
          onClearSelection={() => setSelectedFieldIds(new Set())}
        />
      )}

      {/* Keyboard shortcuts help */}
      <div className="fixed bottom-4 left-4 text-xs text-gray-500 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-lg border border-gray-200 shadow-sm">
        <div className="font-semibold mb-1">Keyboard Shortcuts:</div>
        <div className="space-y-0.5">
          <div><kbd className="px-1 py-0.5 bg-gray-100 rounded text-[10px]">Ctrl+Z</kbd> Undo</div>
          <div><kbd className="px-1 py-0.5 bg-gray-100 rounded text-[10px]">Ctrl+Y</kbd> Redo</div>
          <div><kbd className="px-1 py-0.5 bg-gray-100 rounded text-[10px]">Ctrl+D</kbd> Duplicate</div>
          <div><kbd className="px-1 py-0.5 bg-gray-100 rounded text-[10px]">Ctrl+Shift+A</kbd> Select All</div>
          <div><kbd className="px-1 py-0.5 bg-gray-100 rounded text-[10px]">Esc</kbd> Clear Selection</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Usage Example:
 * 
 * import { EnhancedFormBuilder } from '@/components/form-builder/EnhancedFormBuilder';
 * 
 * function MyFormBuilder() {
 *   return (
 *     <FormBuilderProvider>
 *       <EnhancedFormBuilder
 *         showMinimap={true}
 *         showActivityFeed={true}
 *         enableAutoSave={true}
 *         enableBulkOperations={true}
 *       >
 *         <YourCanvasContent />
 *       </EnhancedFormBuilder>
 *     </FormBuilderProvider>
 *   );
 * }
 */
