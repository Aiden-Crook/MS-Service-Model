'use client';

import React from 'react';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ArrowLeft } from 'lucide-react';

export function ImpersonationBanner() {
  const { isImpersonating, user, stopImpersonating } = useAuth();

  if (!isImpersonating || !user) {
    return null;
  }

  return (
    <div className="w-full bg-amber-100 border-b border-amber-200 px-4 py-2 flex items-center justify-between sticky top-0 z-[100]">
      <div className="flex items-center gap-2 text-amber-900">
        <AlertTriangle className="h-4 w-4" />
        <span className="text-sm font-medium">
          You are currently logged in as <span className="font-bold">{user.name || user.email}</span>
        </span>
      </div>
      <Button 
        variant="outline" 
        size="sm" 
        onClick={() => stopImpersonating()}
        className="bg-white border-amber-300 hover:bg-amber-50 text-amber-900 h-8"
      >
        <ArrowLeft className="mr-2 h-3 w-3" />
        Switch back to my account
      </Button>
    </div>
  );
}
