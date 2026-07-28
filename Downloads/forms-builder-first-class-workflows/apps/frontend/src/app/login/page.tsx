'use client';

import { useState, useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { tenantApi, BACKEND_URL } from '@/lib/api';
import { PublicTenant } from '@/types/content';

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

// --- Types ---

// --- Schemas ---
const loginSchema = z.object({
  email: z.string().email({ message: "Invalid email address" }),
  password: z.string().min(1, { message: "Password is required" }),
});

const ssoSchema = z.object({
  slug: z.string().min(1, { message: "Organization slug is required" }),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type SSOFormValues = z.infer<typeof ssoSchema>;

// --- Components ---

function LoginForm({
  onSubmit,
  isSubmitting,
  error,
  tenant
}: {
  onSubmit: (data: LoginFormValues) => Promise<void>;
  isSubmitting: boolean;
  error: string;
  tenant: PublicTenant | null;
}) {
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input placeholder="name@example.com" type="email" autoComplete="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    {...field}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className="sr-only">{showPassword ? "Hide password" : "Show password"}</span>
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-sm text-muted-foreground hover:text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
          style={tenant?.primaryColor ? { backgroundColor: tenant.primaryColor, borderColor: tenant.primaryColor } : undefined}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </form>
    </Form>
  );
}

function SSOForm({
  initialSlug,
  tenant,
  error
}: {
  initialSlug: string;
  tenant: PublicTenant | null;
  error: string;
}) {
  const [ssoError, setSsoError] = useState(error);

  const form = useForm<SSOFormValues>({
    resolver: zodResolver(ssoSchema),
    defaultValues: {
      slug: initialSlug,
    },
  });

  const onSubmit = (data: SSOFormValues) => {
    setSsoError('');
    if (!data.slug) {
      setSsoError('Tenant slug is required');
      return;
    }
    const apiUrl = BACKEND_URL;
    // Redirect to backend SSO endpoint
    window.location.href = `${apiUrl}/api/auth/sso/login?slug=${encodeURIComponent(data.slug)}`;
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {ssoError && (
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{ssoError}</AlertDescription>
          </Alert>
        )}
        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Organization Slug</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. acme-corp"
                  {...field}
                  disabled={!!tenant} // Disable if loaded from URL to prevent confusion, or allow edit? Let's allow edit if they want to switch.
                // Actually, if tenant is loaded, maybe we should just show the button?
                // Let's keep it editable but defaulted.
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          Continue with SSO <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </form>
    </Form>
  );
}

function LoginPageContent() {
  const [mounted, setMounted] = useState(false);
  const [isSSO, setIsSSO] = useState(false);
  const [error, setError] = useState('');
  const [tenant, setTenant] = useState<PublicTenant | null>(null);
  const [isLoadingTenant, setIsLoadingTenant] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, isAuthenticated, user, tenantRole, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slugParam = searchParams.get('slug');
  const redirectParam = searchParams.get('redirect');

  // Set mounted state
  useEffect(() => {
    setMounted(true);
    (window as any).__authRedirecting = false;
  }, []);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && !(window as any).__authInitializing) {
      const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner' || tenantRole === 'admin';
      const targetPath = isAdmin ? '/admin' : '/user';
      router.push(redirectParam || targetPath);
    }
  }, [isLoading, isAuthenticated, user, tenantRole, router, redirectParam]);

  useEffect(() => {
    // Priority: 1. URL Param (slug) 2. Subdomain
    let targetSlug = slugParam;

    if (!targetSlug && typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      const parts = hostname.split('.');

      // Check for subdomain
      // e.g. tenant.quokkaforms.com or tenant.localhost
      let subdomain = '';
      if (hostname.includes('localhost') || hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
        if (parts.length > 1) subdomain = parts[0];
      } else {
        // Production: assume standard domain (bd-sforms.com)
        // If parts > 2, assume subdomain
        if (parts.length > 2) {
          subdomain = parts[0];
        }
      }

      if (subdomain && !['www', 'app', 'api', 'forms', 'admin'].includes(subdomain)) {
        targetSlug = subdomain;
      }
    }

    if (targetSlug) {
      setIsLoadingTenant(true);
      tenantApi.getPublicBySlug(targetSlug).then((data) => {
        if (data) {
          setTenant(data);
          if (data.ssoEnabled) {
            setIsSSO(true);
          }
        }
      }).finally(() => {
        setIsLoadingTenant(false);
      });
    }
  }, [slugParam]);

  const onLoginSubmit = async (data: LoginFormValues) => {
    setError('');
    setIsSubmitting(true);
    try {
      await login(data);
      // Redirect handled by useEffect, but for faster feedback we can try to guess or just wait
      // The auth context update will trigger the useEffect. 
      // But to be safe and responsive:
      // router.push('/user'); // Let useEffect handle it to be correct with role
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleMode = () => {
    setIsSSO(!isSSO);
    setError('');
  };

  if (!mounted) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4 transition-colors duration-500"
      style={tenant?.primaryColor ? { background: `linear-gradient(135deg, ${tenant.primaryColor}10, ${tenant.primaryColor}30)` } : undefined}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <Card className="border-none shadow-xl bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm">
          <CardHeader className="space-y-1 flex flex-col items-center pb-6">
            <div className="w-20 h-20 flex items-center justify-center mb-2">
              {isLoadingTenant ? (
                <Loader2 className="h-8 w-8 animate-spin text-primary" style={tenant?.primaryColor ? { color: tenant.primaryColor } : undefined} />
              ) : tenant?.logo ? (
                <img src={tenant.logo} alt={tenant.name || "Company Logo"} className="h-10 w-auto object-contain" />
              ) : (
                <img src="/images/logo.png" alt="BD-S Forms" className="h-10 w-auto" />
              )}
            </div>
            {!tenant?.logo && (
              <p className="text-xs font-medium text-muted-foreground tracking-wide mb-2">
                Born Digital Solutions
              </p>
            )}
            <CardTitle className="text-2xl font-bold tracking-tight text-center">
              {isSSO ? 'Sign in with SSO' : (tenant?.companyName ? `Welcome to ${tenant.companyName}` : 'Welcome back')}
            </CardTitle>
            <CardDescription className="text-center">
              {isSSO ? 'Enter your organization slug to continue' : 'Enter your credentials to access your account'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AnimatePresence mode="wait">
              {isSSO ? (
                <motion.div
                  key="sso"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  <SSOForm
                    initialSlug={tenant?.slug || slugParam || ''}
                    tenant={tenant}
                    error={error}
                  />
                  <div className="mt-4 text-center">
                    <Button variant="link" type="button" onClick={toggleMode}>
                      Back to Email Login
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="login"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.2 }}
                >
                  <LoginForm
                    onSubmit={onLoginSubmit}
                    isSubmitting={isSubmitting}
                    error={error}
                    tenant={tenant}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4 border-t pt-6 bg-muted/20">
            {!isSSO && (
              <>
                <div className="text-sm text-center text-muted-foreground w-full">
                  Don&apos;t have an account?{" "}
                  <Link href={slugParam ? `/register?slug=${slugParam}` : "/register"} className="text-primary hover:underline font-medium">
                    Sign up
                  </Link>
                </div>
              </>
            )}
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}

const DynamicLoginPageContent = dynamic(() => Promise.resolve(LoginPageContent), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  )
});

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <DynamicLoginPageContent />
    </Suspense>
  );
}
