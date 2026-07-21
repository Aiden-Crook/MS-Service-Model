'use client';

import React, { useEffect, useState } from 'react';
import { offlineService, QueuedSubmission } from '@/lib/offline-service';
import { CloudOff, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function OfflineSyncIndicator() {
  const [queuedCount, setQueuedCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState<'success' | 'error' | null>(null);

  useEffect(() => {
    const updateStatus = () => {
      setQueuedCount(offlineService.getQueuedSubmissions().length);
      setIsOffline(!navigator.onLine);
    };

    updateStatus();

    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);

    // Poll for queue changes (simple approach)
    const interval = setInterval(updateStatus, 5000);

    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    if (isSyncing || isOffline || queuedCount === 0) return;
    
    setIsSyncing(true);
    try {
      await offlineService.syncSubmissions();
      setLastSyncResult('success');
      setTimeout(() => setLastSyncResult(null), 3000);
    } catch (error) {
      setLastSyncResult('error');
    } finally {
      setIsSyncing(false);
      setQueuedCount(offlineService.getQueuedSubmissions().length);
    }
  };

  if (queuedCount === 0 && !isOffline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50">
      <div 
        className={cn(
          "flex items-center gap-3 p-3 rounded-lg shadow-lg border animate-in slide-in-from-left fade-in duration-300",
          isOffline ? "bg-slate-800 text-white border-slate-700" : "bg-white text-slate-800 border-slate-200"
        )}
      >
        {isOffline ? (
          <CloudOff className="h-5 w-5 text-slate-400" />
        ) : isSyncing ? (
          <RefreshCw className="h-5 w-5 text-blue-500 animate-spin" />
        ) : lastSyncResult === 'success' ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : lastSyncResult === 'error' ? (
          <AlertCircle className="h-5 w-5 text-red-500" />
        ) : (
          <RefreshCw className="h-5 w-5 text-amber-500" />
        )}

        <div className="flex flex-col">
          <span className="text-sm font-medium">
            {isOffline ? 'Offline Mode' : isSyncing ? 'Syncing...' : 'Pending Sync'}
          </span>
          {queuedCount > 0 && (
            <span className="text-xs opacity-70">
              {queuedCount} submission{queuedCount !== 1 ? 's' : ''} queued
            </span>
          )}
        </div>

        {!isOffline && queuedCount > 0 && !isSyncing && (
          <button
            onClick={handleManualSync}
            className="ml-2 text-xs bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded transition-colors"
          >
            Sync Now
          </button>
        )}
      </div>
    </div>
  );
}
