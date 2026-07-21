'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from '@/components/admin/Sidebar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export default function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  // Assuming user might also access builder/preview
  const isBuilderPage = pathname?.includes('/user/forms/builder') || pathname?.includes('/user/forms/preview');

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <Loader2 className="h-12 w-12 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {!isBuilderPage && <Sidebar />}
      <div className={cn(
        "flex flex-col min-h-screen",
        !isBuilderPage && "md:pl-64",
        !isBuilderPage && "pt-16 md:pt-0"
      )}>
        <main className={cn(
          "flex-1",
          !isBuilderPage && "p-4 md:p-8"
        )}>
          {children}
        </main>
      </div>
    </div>
  );
}
