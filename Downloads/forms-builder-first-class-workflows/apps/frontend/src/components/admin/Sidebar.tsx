'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  CheckCircle,
  Image as ImageIcon,
  Settings,
  Database,
  LogOut,
  Menu,
  ClipboardList,
  Users,
  History,
  Activity,
  Building2,
  Plug,
  Store,
  Book,
  Server,
  FileEdit,
  ShieldCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { useFeatures } from '@/hooks/useFeatures';
import { useState } from 'react';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { TenantSwitcher } from '@/components/TenantSwitcher';

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout, tenantRole, organization, tenant } = useAuth();
  const { isEnabled: isFeatureEnabled } = useFeatures();
  const { t } = useI18n();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const isAdmin = user?.role === 'superadmin' || user?.role === 'org_admin' || user?.role === 'org_owner' || tenantRole === 'admin';

  const isUserRoute = pathname?.startsWith('/user');

  // Force admin base path if user is admin, otherwise use user base path
  // This prevents admins from getting "stuck" in user view with broken links
  const basePath = isAdmin ? '/admin' : '/user';

  const showForms = isAdmin && isFeatureEnabled('forms');
  const showWorkflows = isAdmin && isFeatureEnabled('standaloneWorkflows');
  const showApprovals = isFeatureEnabled('approvals');
  const showDataSources = isAdmin && isFeatureEnabled('data-sources');
  const showIntegrations = isAdmin && isFeatureEnabled('workflow-integrations');

  const menuGroups = [
    {
      items: [
        {
          title: t('dashboard'),
          href: `${basePath}`,
          icon: LayoutDashboard,
          show: true
        },
        {
          title: t('submissions'),
          href: `${basePath}/submissions`,
          icon: ClipboardList,
          show: isAdmin
        },
        {
          title: t('forms'),
          href: `${basePath}/forms`,
          icon: FileText,
          show: showForms
        },
        {
          title: 'Workflows',
          href: `${basePath}/workflows`,
          icon: Activity,
          show: showWorkflows
        },
        {
          title: 'Template Editor',
          href: `${basePath}/template-editor`,
          icon: FileEdit,
          show: false
        },
        {
          title: t('approvals'),
          href: `${basePath}/approvals`,
          icon: CheckCircle,
          show: showApprovals
        },
        {
          title: t('integrations'),
          href: '/admin/integrations',
          icon: Database,
          show: showIntegrations
        },
        {
          title: 'Form Data Sources',
          href: '/admin/datasources',
          icon: Server,
          show: showDataSources
        },
        {
          title: t('plugins') || 'Plugins',
          href: '/admin/plugins',
          icon: Plug,
          show: user?.role === 'superadmin' || user?.role === 'org_admin' || user?.role === 'org_owner'
        },
        {
          title: t('plugin_store') || 'Plugin Store',
          href: '/admin/plugins/store',
          icon: Store,
          show: user?.role === 'superadmin' || user?.role === 'org_admin' || user?.role === 'org_owner'
        },
        {
          title: 'Knowledge Base',
          href: '/resources/knowledge-base',
          icon: Book,
          show: false // true
        }
      ]
    },
    {
      title: t('organization') || 'Organization',
      items: [
        {
          title: t('settings') || 'Settings',
          href: '/admin/organization/settings',
          icon: Settings,
          show: user?.role === 'superadmin' || user?.role === 'org_admin' || user?.role === 'org_owner'
        },
        {
          title: t('tenants') || 'Tenants',
          href: '/admin/organization/tenants',
          icon: Building2,
          show: user?.role === 'superadmin' || user?.role === 'org_admin' || user?.role === 'org_owner'
        }
      ]
    },
    {
      title: t('tenant') || 'Tenant',
      items: [
        {
          title: t('settings') || 'Settings',
          href: '/admin/tenant/settings',
          icon: Settings,
          show: isAdmin
        }
      ]
    },
    {
      title: t('user_management') || 'User Management',
      items: [
        {
          title: t('users') || 'Users',
          href: '/admin/users',
          icon: Users,
          show: isAdmin
        },
        {
          title: t('logs') || 'Logs',
          href: '/admin/audit-logs',
          icon: History,
          show: user?.role === 'superadmin' || user?.role === 'org_admin' || user?.role === 'org_owner'
        },
      ]
    },
    {
      title: 'Super Admin',
      items: [
        {
          title: t('global_organizations') || 'All Organizations',
          href: '/admin/organizations',
          icon: Building2,
          show: user?.role === 'superadmin'
        },
        {
          title: t('features') || 'Features',
          href: '/admin/features',
          icon: ShieldCheck,
          show: user?.role === 'superadmin'
        },
        {
          title: 'System Health',
          href: '/admin/system',
          icon: Activity,
          show: user?.role === 'superadmin'
        },
      ]
    },
    {
      items: [
        {
          title: t('profile_settings') || 'Profile Settings',
          href: `${basePath}/settings`,
          icon: Settings,
          show: true
        }
      ]
    }
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r">
      <div className="p-6 border-b flex items-center space-x-2">
        <img src="/images/logo.png" alt="BD-S Forms" className="h-8 w-auto" />
        <h1 className="text-xl font-bold text-primary-600">BD-S Forms</h1>
      </div>

      <div className="mt-4">
        {!isUserRoute && <TenantSwitcher />}
      </div>

      <nav className="flex-1 p-4 space-y-6 overflow-y-auto">
        {menuGroups.map((group, groupIndex) => {
          const visibleItems = group.items.filter(item => item.show);
          if (visibleItems.length === 0) return null;

          return (
            <div key={groupIndex}>
              {group.title && (
                <h3 className="px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  {group.title}
                </h3>
              )}
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const isActive = pathname === item.href || (item.href !== '/admin' && item.href !== '/user' && pathname?.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMobileOpen(false)}
                      className={cn(
                        "flex items-center px-4 py-3 text-sm font-medium rounded-md transition-colors",
                        isActive
                          ? "bg-primary-50 text-primary-700"
                          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      )}
                    >
                      <item.icon className={cn("mr-3 h-5 w-5", isActive ? "text-primary-600" : "text-gray-400")} />
                      {item.title}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t bg-gray-50">
        <div className="mb-4 px-2">
          <p className="text-sm font-medium text-gray-900 truncate">{user?.name || t('user')}</p>
          <p className="text-xs text-gray-500 truncate">{user?.email}</p>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start text-gray-600 hover:text-red-600 hover:bg-red-50"
          onClick={logout}
        >
          <LogOut className="mr-3 h-5 w-5" />
          {t('logout')}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:flex w-64 flex-col fixed inset-y-0 z-50">
        <SidebarContent />
      </div>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 border-b bg-white z-40 flex items-center px-4 shadow-sm">
        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="-ml-2">
              <Menu className="h-6 w-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">
            <SidebarContent />
          </SheetContent>
        </Sheet>
        <div className="ml-2 flex items-center">
          <img src="/images/logo.png" alt="BD-S Forms" className="h-6 w-auto mr-2" />
          <span className="font-bold text-lg text-primary-600">BD-S Forms</span>
        </div>
      </div>
    </>
  );
}
