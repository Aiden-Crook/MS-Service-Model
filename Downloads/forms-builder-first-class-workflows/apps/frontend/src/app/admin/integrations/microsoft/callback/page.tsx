'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function CallbackContent() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const state = searchParams.get('state');
    
    if (window.opener) {
      window.opener.postMessage(
        { type: 'MICROSOFT_OAUTH_CALLBACK', code, error, state },
        window.location.origin
      );
      window.close();
    }
  }, [searchParams]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-center">
        <h2 className="text-xl font-semibold mb-2">Authenticating with Microsoft...</h2>
        <p className="text-muted-foreground">Please wait while we connect to Microsoft 365.</p>
      </div>
    </div>
  );
}

export default function MicrosoftCallback() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CallbackContent />
    </Suspense>
  );
}
