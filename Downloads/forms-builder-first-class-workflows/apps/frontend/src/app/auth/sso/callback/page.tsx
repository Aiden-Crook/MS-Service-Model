'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { authApi, api } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';

function SSOCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      const token = searchParams.get('token');
      
      if (!token) {
        setError('No token received from SSO provider');
        setTimeout(() => router.push('/login'), 3000);
        return;
      }

      try {
        // Store token
        localStorage.setItem('authToken', token);

        // Fetch user profile to store in localStorage
        const user = await authApi.getProfile();
        localStorage.setItem('user', JSON.stringify(user));

        // If user belongs to an organization/tenant, we might need to set that up too.
        if (user.organizationId) {
             try {
                const orgRes = await api.get(`/organizations/${user.organizationId}`);
                if (orgRes.data.data?.organization) {
                  localStorage.setItem('organization', JSON.stringify(orgRes.data.data.organization));
                }
             } catch (err) {
                console.error("Failed to fetch org details", err);
             }
        }
        
        toast({
            title: "Login Successful",
            description: "Welcome back!",
        });

        // Force reload to ensure AuthProvider picks up the state
        window.location.href = '/admin';
        
      } catch (err: any) {
        console.error('SSO Callback Error:', err);
        setError(err.message || 'Failed to verify SSO session');
        // Clear token if failed
        localStorage.removeItem('authToken');
        setTimeout(() => router.push('/login'), 3000);
      }
    };

    handleCallback();
  }, [searchParams, router, toast]);

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full text-center">
          <div className="text-red-500 mb-4 text-xl font-semibold">Authentication Failed</div>
          <p className="text-gray-600 mb-4">{error}</p>
          <p className="text-sm text-gray-400">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
      <h2 className="text-xl font-semibold text-gray-700">Completing secure sign-in...</h2>
    </div>
  );
}

export default function SSOCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
      <SSOCallbackContent />
    </Suspense>
  );
}
