'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SetupForm } from '@/components/setup/SetupForm';
import { systemApi } from '@/lib/api';
import { Loader2 } from 'lucide-react';

export default function SetupPage() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const isInitialized = await systemApi.checkInit();
        if (isInitialized) {
          router.replace('/login');
        } else {
          setIsChecking(false);
        }
      } catch (error: any) {
        console.error('Failed to check system status:', error);
        setError(error.message || 'Failed to connect to the server');
        setIsChecking(false);
      }
    };

    checkStatus();
  }, [router]);

  if (isChecking) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Checking system status...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Connection Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <p className="text-sm text-gray-500 mb-6">
            Please check if the backend server is running and reachable.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary text-white rounded hover:bg-primary/90 transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Welcome to Form Builder</h1>
        <p className="mt-2 text-lg text-gray-600">Let's get your system up and running.</p>
      </div>
      <SetupForm />
    </div>
  );
}
