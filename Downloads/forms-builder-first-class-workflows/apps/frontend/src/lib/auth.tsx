'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { User, AuthResponse, LoginInput, RegisterInput } from '@/types/content';
import { Organization, Tenant } from '@/types/organization';
import { authApi, api } from './api';
import { get, set, remove } from '@/utils/cookie';

interface AuthContextType {
  user: User | null;
  token: string | null;
  organization: Organization | null;
  tenantId: string | null;
  tenant: Tenant | null;
  tenantRole: string | null;
  login: (data: LoginInput) => Promise<void>;
  impersonate: (targetUserId: string) => Promise<void>;
  stopImpersonating: () => Promise<void>;
  register: (data: RegisterInput) => Promise<void>;
  logout: () => void;
  updateProfile: (data: { name?: string; email?: string; language?: string; timezone?: string }) => Promise<void>;
  isLoading: boolean;
  isAuthenticated: boolean;
  isImpersonating: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [tenantRole, setTenantRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isImpersonating, setIsImpersonating] = useState(false);

  // Calculate tenant role
  useEffect(() => {
    if (user && tenantId && user.tenantMemberships) {
      const membership = user.tenantMemberships.find(tm => tm.tenantId === tenantId);
      setTenantRole(membership ? membership.role : null);
    } else {
      setTenantRole(null);
    }
  }, [user, tenantId]);

  // Fetch tenant details when tenantId changes
  useEffect(() => {
    const fetchTenant = async () => {
      if (tenantId && organization?.id) {
        try {
          const res = await api.get(`/organizations/${organization.id}/tenants/${tenantId}`);
          if (res.data.data?.tenant) {
            setTenant(res.data.data.tenant);
          }
        } catch (err) {
          console.error("Failed to fetch tenant details", err);
        }
      } else {
        setTenant(null);
      }
    };
    fetchTenant();
  }, [tenantId, organization?.id]);

  // Initialize auth state from localStorage
  useEffect(() => {
    const initializeAuth = async () => {
      // Set initialization flag to prevent API interceptor from redirecting
      if (typeof window !== 'undefined') {
        (window as any).__authInitializing = true;
      }

      try {
        const storedToken = localStorage.getItem('authToken');
        const storedUser = localStorage.getItem('user');
        const storedOrg = localStorage.getItem('organization');
        const storedTenantId = localStorage.getItem('currentTenantId');
        const storedIsImpersonating = localStorage.getItem('isImpersonating') === 'true';

        if (storedIsImpersonating) {
          setIsImpersonating(true);
        }

        // Detect tenant from subdomain for guests
        if (!storedToken) {
          if (typeof window !== 'undefined') {
            const hostname = window.location.hostname;
            const parts = hostname.split('.');
            let subdomain = '';
            if (hostname.includes('localhost') || hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
              if (parts.length > 1) subdomain = parts[0];
            } else {
              if (parts.length > 2) subdomain = parts[0];
            }

            if (subdomain && !['www', 'app', 'api', 'forms', 'admin'].includes(subdomain)) {
              // We have a subdomain, try to fetch tenant details to confirm it exists
              try {
                const res = await api.get(`/organizations/public/tenant/${subdomain}`);
                if (res.data.data?.tenant) {
                  const t = res.data.data.tenant;
                  setTenantId(t.id);
                  setTenant(t);
                  localStorage.setItem('currentTenantId', t.id);
                }
              } catch (err) {
                console.warn("Failed to fetch guest tenant details for subdomain:", subdomain);
              }
            }
          }
        }

        if (storedToken && storedUser) {
          try {
            // Verify token (via cookie if storedToken is missing/ignored) is still valid
            const profile = await authApi.getProfile();

            // Only set auth state after successful verification
            setToken(storedToken);
            setUser(profile);

            // Ensure cookie is synced if missing
            if (!get('authToken')) {
              set('authToken', storedToken, { expires: 7 });
            }

            if (storedOrg) {
              setOrganization(JSON.parse(storedOrg));
            } else if (profile.organizationId) {
              // Fetch org details if needed
              try {
                const [orgRes, featRes] = await Promise.all([
                  api.get(`/organizations/${profile.organizationId}`),
                  api.get(`/features/organization/${profile.organizationId}`)
                ]);

                if (orgRes.data.data?.organization) {
                  const orgData = {
                    ...orgRes.data.data.organization,
                    enabledFeatures: featRes.data.data?.features || []
                  };
                  setOrganization(orgData);
                  localStorage.setItem('organization', JSON.stringify(orgData));
                }
              } catch (err) {
                console.error("Failed to fetch org details", err);
              }
            }

            if (storedTenantId) setTenantId(storedTenantId);
          } catch (error) {
            // Token is invalid, clear storage
            localStorage.removeItem('authToken');
            localStorage.removeItem('user');
            localStorage.removeItem('organization');
            localStorage.removeItem('currentTenantId');
            remove('authToken');
            setToken(null);
            setUser(null);
            setOrganization(null);
            setTenantId(null);
            // Clear redirect flag on auth failure
            if (typeof window !== 'undefined') {
              (window as any).__authRedirecting = false;
            }
          }
        }
      } catch (parseError) {
        console.error('Failed to parse stored auth data:', parseError);
        // Clear corrupted data
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        localStorage.removeItem('organization');
        localStorage.removeItem('currentTenantId');
        remove('authToken');
        setToken(null);
        setUser(null);
        setOrganization(null);
        setTenantId(null);
      } finally {
        setIsLoading(false);
        // Clear initialization and redirect flags after initialization
        if (typeof window !== 'undefined') {
          (window as any).__authInitializing = false;
          (window as any).__authRedirecting = false;
        }
      }
    };

    initializeAuth();
  }, []);

  // Initialize default tenant if organization exists but no tenant selected
  useEffect(() => {
    const initTenant = async () => {
      if (organization?.id && !tenantId) {
        try {
          const response = await api.get(`/organizations/${organization.id}/tenants`);
          const tenants = response.data.data?.tenants || [];

          if (tenants.length > 0) {
            let targetTenantId = tenants[0].id; // Fallback: Default to first

            // 1. Try to detect tenant from subdomain (Highest Priority)
            let subdomainTenantSlug = '';
            if (typeof window !== 'undefined') {
              const hostname = window.location.hostname;
              const parts = hostname.split('.');
              let subdomain = '';
              if (hostname.includes('localhost') || hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
                if (parts.length > 1) subdomain = parts[0];
              } else {
                if (parts.length > 2) subdomain = parts[0];
              }

              if (subdomain && !['www', 'app', 'api', 'forms', 'admin'].includes(subdomain)) {
                subdomainTenantSlug = subdomain;
              }
            }

            let foundSubdomainTenant = false;
            if (subdomainTenantSlug) {
              const matchingTenant = tenants.find((t: any) => t.slug === subdomainTenantSlug);
              if (matchingTenant) {
                targetTenantId = matchingTenant.id;
                foundSubdomainTenant = true;
              }
            }

            // 2. If no subdomain match, check localStorage (Medium Priority)
            if (!foundSubdomainTenant) {
              const stored = localStorage.getItem('currentTenantId');
              if (stored) {
                // Verify the stored tenant actually belongs to this org/user
                const storedExists = tenants.find((t: any) => t.id === stored);
                if (storedExists) {
                  targetTenantId = stored;
                }
              }
            }

            setTenantId(targetTenantId);
            localStorage.setItem('currentTenantId', targetTenantId);
          }
        } catch (error) {
          console.error('Failed to initialize tenant:', error);
        }
      }
    };

    if (organization) {
      initTenant();
    }
  }, [organization, tenantId]);

  const login = async (data: LoginInput) => {
    try {
      const response = await authApi.login(data);
      setUser(response.user);
      setToken(response.token);

      // Clear any previous impersonation state
      setIsImpersonating(false);
      localStorage.removeItem('isImpersonating');
      localStorage.removeItem('originalAuthToken');

      // Store in localStorage
      localStorage.setItem('authToken', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));

      // Store in Cookie
      set('authToken', response.token, { expires: 7 });

      // If the user has an organizationId, fetch the org details and features
      if (response.user.organizationId) {
        try {
          // Use the token directly in headers since localStorage might not be picked up by interceptor immediately if relying on it
          const [orgRes, featRes] = await Promise.all([
            api.get(`/organizations/${response.user.organizationId}`, {
              headers: { Authorization: `Bearer ${response.token}` }
            }),
            api.get(`/features/organization/${response.user.organizationId}`, {
              headers: { Authorization: `Bearer ${response.token}` }
            })
          ]);

          if (orgRes.data.data?.organization) {
            const orgData = {
              ...orgRes.data.data.organization,
              enabledFeatures: featRes.data.data?.features || []
            };
            setOrganization(orgData);
            localStorage.setItem('organization', JSON.stringify(orgData));
          }
        } catch (err) {
          console.error("Failed to fetch org details on login", err);
        }
      }
    } catch (error) {
      throw error;
    }
  };

  const impersonate = async (targetUserId: string) => {
    try {
      // Save original token if not already impersonating
      if (!isImpersonating && token) {
        localStorage.setItem('originalAuthToken', token);
      }

      const response = await authApi.impersonate(targetUserId);
      setUser(response.user);
      setToken(response.token);
      setIsImpersonating(true);

      // Store in localStorage
      localStorage.setItem('authToken', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));
      localStorage.setItem('isImpersonating', 'true');

      // Store in Cookie
      set('authToken', response.token, { expires: 7 });

      // Clear tenant info on impersonation switch
      setTenantId(null);
      localStorage.removeItem('currentTenantId');

      // If the user has an organizationId, fetch the org details
      if (response.user.organizationId) {
        try {
          // Use the token directly in headers since localStorage might not be picked up by interceptor immediately
          const orgRes = await api.get(`/organizations/${response.user.organizationId}`, {
            headers: { Authorization: `Bearer ${response.token}` }
          });

          if (orgRes.data.data?.organization) {
            setOrganization(orgRes.data.data.organization);
            localStorage.setItem('organization', JSON.stringify(orgRes.data.data.organization));
          }
        } catch (err) {
          console.error("Failed to fetch org details on impersonation", err);
        }
      } else {
        setOrganization(null);
        localStorage.removeItem('organization');
      }
    } catch (error) {
      throw error;
    }
  };

  const stopImpersonating = async () => {
    try {
      const originalToken = localStorage.getItem('originalAuthToken');
      if (!originalToken) {
        throw new Error('No original session found');
      }

      // Restore original token
      localStorage.setItem('authToken', originalToken);
      setToken(originalToken);

      // Restore Cookie
      set('authToken', originalToken, { expires: 7 });

      // Fetch original user profile
      const profile = await authApi.getProfile();
      setUser(profile);
      localStorage.setItem('user', JSON.stringify(profile));

      // Clear impersonation state
      setIsImpersonating(false);
      localStorage.removeItem('isImpersonating');
      localStorage.removeItem('originalAuthToken');

      // Restore organization if needed
      if (profile.organizationId) {
        try {
          const orgRes = await api.get(`/organizations/${profile.organizationId}`);
          if (orgRes.data.data?.organization) {
            setOrganization(orgRes.data.data.organization);
            localStorage.setItem('organization', JSON.stringify(orgRes.data.data.organization));
          }
        } catch (err) {
          console.error("Failed to restore org details", err);
        }
      }

      // Restore tenant logic (will be handled by the useEffect)
      setTenantId(null);
      localStorage.removeItem('currentTenantId');

    } catch (error) {
      console.error('Failed to stop impersonating:', error);
      logout();
    }
  };

  const register = async (data: RegisterInput) => {
    try {
      const response = await authApi.register(data);
      setUser(response.user);
      setToken(response.token);

      // Store in localStorage
      localStorage.setItem('authToken', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));

      // Store in Cookie
      set('authToken', response.token, { expires: 7 });
    } catch (error) {
      throw error;
    }
  };

  const logout = () => {
    authApi.logout(); // Call backend to clear cookie
    setUser(null);
    setToken(null);
    setOrganization(null);
    setTenantId(null);
    setIsImpersonating(false);
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    localStorage.removeItem('organization');
    localStorage.removeItem('currentTenantId');
    localStorage.removeItem('isImpersonating');
    localStorage.removeItem('originalAuthToken');
    remove('authToken');
    router.push('/login');
  };

  const updateProfile = async (data: { name?: string; email?: string; language?: string; timezone?: string }) => {
    try {
      // @ts-ignore - allowing additional fields
      const updatedUser = await authApi.updateProfile(data);
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
    } catch (error) {
      throw error;
    }
  };

  const value: AuthContextType = {
    user,
    token,
    organization,
    tenantId,
    tenant,
    tenantRole,
    login,
    impersonate,
    stopImpersonating,
    register,
    logout,
    updateProfile,
    isLoading,
    isAuthenticated: !!user && !!token,
    isImpersonating,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
