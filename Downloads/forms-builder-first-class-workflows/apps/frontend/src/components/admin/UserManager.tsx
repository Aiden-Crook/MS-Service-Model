'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { Button } from '@/components/ui/button';
import { User as UserIcon, LogIn, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';

interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
  isActive: boolean;
  organizationId?: string;
  organizationName?: string;
  createdAt: string;
}

export function UserManager() {
  const { user, impersonate } = useAuth();
  const { t } = useI18n();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/users');
      // Assuming response.data.data contains the array
      setUsers(response.data.data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      setUsers([]);
    }
  };

  const handleImpersonate = async (targetUserId: string) => {
    try {
        setImpersonatingId(targetUserId);
        await impersonate(targetUserId);
        window.location.href = '/';
    } catch (error) {
        console.error('Failed to impersonate:', error);
    } finally {
        setImpersonatingId(null);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  if (!user || (user.role !== 'superadmin' && user.role !== 'org_admin' && user.role !== 'org_owner')) {
    return null;
  }

  return (
    <div className="p-4 border rounded-lg bg-white shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <UserIcon className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-semibold">{t('users')}</h2>
        </div>
        <Button size="sm" onClick={fetchUsers} variant="outline">
          {t('refresh')}
        </Button>
      </div>

      <div className="space-y-2">
        {users.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">{t('no_users_found')}</p>
        ) : (
          <div className="grid gap-2">
            {users.map((u) => (
              <div 
                key={u.id} 
                className="flex items-center justify-between p-3 bg-gray-50 rounded-md border hover:border-primary-200 transition-colors"
              >
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{u.name || t('unnamed_user')}</p>
                    <Badge variant={u.role === 'superadmin' ? 'destructive' : (u.role === 'org_admin' || u.role === 'org_owner') ? 'default' : 'secondary'} className="text-xs">
                      {u.role}
                    </Badge>
                    {u.organizationName && (
                        <Badge variant="outline" className="text-xs">
                            {u.organizationName}
                        </Badge>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                   {user.id !== u.id && (
                    <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-8 px-2 text-muted-foreground hover:text-primary"
                        onClick={() => handleImpersonate(u.id)}
                        disabled={impersonatingId === u.id}
                    >
                        {impersonatingId === u.id ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-1" />
                        ) : (
                            <LogIn className="h-4 w-4 mr-1" />
                        )}
                        {t('login_as')}
                    </Button>
                   )}
                   <span className={`text-xs px-2 py-1 rounded-full ${u.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                       {u.isActive ? t('active') : t('inactive')}
                   </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
