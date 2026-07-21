'use client';

import React, { useEffect, useState } from 'react';
import { useFeatures } from '@/hooks/useFeatures';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface RequireFeatureProps {
    feature: string;
    children: React.ReactNode;
    fallback?: React.ReactNode;
}

export function RequireFeature({ feature, children, fallback }: RequireFeatureProps) {
    const { isEnabled, loading: featuresLoading } = useFeatures();
    const { user, isLoading: authLoading } = useAuth();
    const router = useRouter();
    const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);

    useEffect(() => {
        if (!featuresLoading && !authLoading) {
            if (isEnabled(feature)) {
                setIsAuthorized(true);
            } else {
                setIsAuthorized(false);
            }
        }
    }, [feature, isEnabled, featuresLoading, authLoading]);

    if (featuresLoading || authLoading || isAuthorized === null) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
            </div>
        );
    }

    if (!isAuthorized) {
        if (fallback) {
            return <>{fallback}</>;
        }

        return (
            <div className="flex bg-gray-50 flex-col items-center justify-center h-[calc(100vh-4rem)]">
                <div className="text-center p-8 bg-white rounded-lg shadow-sm max-w-md border">
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Feature Not Enabled</h2>
                    <p className="text-gray-600 mb-6">
                        The feature "{feature}" is not enabled for your organization.
                        Please contact your administrator if you believe this is an error.
                    </p>
                    <button
                        onClick={() => router.push('/admin')}
                        className="bg-primary-600 text-white px-4 py-2 rounded hover:bg-primary-700 transition"
                    >
                        Go to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
