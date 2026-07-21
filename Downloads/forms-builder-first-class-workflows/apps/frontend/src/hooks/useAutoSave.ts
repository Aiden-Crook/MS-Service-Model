import { useEffect, useRef, useCallback, useState } from 'react';
import { useToast } from '@/components/ui/use-toast';

interface UseAutoSaveOptions {
  onSave: () => Promise<void>;
  delay?: number; // milliseconds
  enabled?: boolean;
}

interface AutoSaveStatus {
  isSaving: boolean;
  lastSaved: Date | null;
  error: Error | null;
}

export function useAutoSave({ onSave, delay = 3000, enabled = true }: UseAutoSaveOptions) {
  const { toast } = useToast();
  const [status, setStatus] = useState<AutoSaveStatus>({
    isSaving: false,
    lastSaved: null,
    error: null,
  });

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSavingRef = useRef(false);

  const triggerSave = useCallback(async () => {
    if (isSavingRef.current || !enabled) return;

    try {
      isSavingRef.current = true;
      setStatus(prev => ({ ...prev, isSaving: true, error: null }));

      await onSave();

      setStatus({
        isSaving: false,
        lastSaved: new Date(),
        error: null,
      });
    } catch (error) {
      const err = error as any;
      const message = err.response?.data?.error || err.message || 'Failed to save changes';

      setStatus(prev => ({
        ...prev,
        isSaving: false,
        error: new Error(message),
      }));

      toast({
        title: 'Auto-save failed',
        description: message,
        variant: 'destructive',
      });
    } finally {
      isSavingRef.current = false;
    }
  }, [onSave, enabled, toast]);

  const scheduleAutoSave = useCallback(() => {
    if (!enabled) return;

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Schedule new save
    timeoutRef.current = setTimeout(() => {
      triggerSave();
    }, delay);
  }, [delay, enabled, triggerSave]);

  const saveNow = useCallback(async () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    await triggerSave();
  }, [triggerSave]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return {
    scheduleAutoSave,
    saveNow,
    status,
  };
}
