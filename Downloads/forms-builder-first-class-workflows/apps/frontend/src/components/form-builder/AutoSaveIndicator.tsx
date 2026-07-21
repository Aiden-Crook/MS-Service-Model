'use client';

import { Cloud, CloudOff, Loader2, Check } from 'lucide-react';
import { formatDistanceToNow } from '@/utils/date';

interface AutoSaveIndicatorProps {
  isSaving: boolean;
  lastSaved: Date | null;
  error: Error | null;
}

export function AutoSaveIndicator({ isSaving, lastSaved, error }: AutoSaveIndicatorProps) {
  if (error) {
    return (
      <div className="flex items-center space-x-2 text-red-600 text-sm">
        <CloudOff className="h-4 w-4" />
        <span>Save failed</span>
      </div>
    );
  }

  if (isSaving) {
    return (
      <div className="flex items-center space-x-2 text-blue-600 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Saving...</span>
      </div>
    );
  }

  if (lastSaved) {
    return (
      <div className="flex items-center space-x-2 text-green-600 text-sm">
        <Check className="h-4 w-4" />
        <span>Saved {formatDistanceToNow(lastSaved, { addSuffix: true })}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-2 text-gray-400 text-sm">
      <Cloud className="h-4 w-4" />
      <span>Not saved</span>
    </div>
  );
}
