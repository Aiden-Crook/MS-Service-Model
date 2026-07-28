'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from '@/components/admin/Sidebar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, tenantRole } = useAuth();
  
  const isBuilderPage = pathname?.includes('/admin/forms/builder') || pathname?.includes('/admin/forms/preview');

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.push('/login?redirect=' + encodeURIComponent(pathname || '/admin'));
      } else if (user) {
        const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner' || tenantRole === 'admin';
        if (!isAdmin) {
          router.push('/user');
        }
      }
    }
  }, [isAuthenticated, isLoading, user, tenantRole, router, pathname]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <Loader2 className="h-12 w-12 animate-spin text-primary-600" />
      </div>
    );
  }

  // If we are authenticated but not admin (and effect hasn't run yet or is pending redirect), 
  // we might want to hide content, but for now we just rely on the effect.
  // Ideally we return null or loader if we are about to redirect.
  const isAdmin = user?.role === 'superadmin' || user?.role === 'org_admin' || user?.role === 'org_owner' || tenantRole === 'admin';
  if (isAuthenticated && !isAdmin) {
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
