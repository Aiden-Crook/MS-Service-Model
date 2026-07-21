import axios from 'axios';
import { Content, Image, ApiResponse, User, AuthResponse, LoginInput, RegisterInput } from '@/types/content';

export interface CreateContentInput {
  title: string;
  slug: string;
  content?: string;
  excerpt?: string;
  published?: boolean;
  section: string;
  order?: number;
}

export const API_BASE_URL = (() => {
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  const internalUrl = process.env.INTERNAL_API_URL;

  if (typeof window === 'undefined') {
    // Server-side: prefer INTERNAL_API_URL for Docker networking, fallback to NEXT_PUBLIC_API_URL
    if (internalUrl) {
      return internalUrl;
    }
    return envUrl || 'https://api-forms.aidencrook.com/api';
  }

  const { hostname, protocol, port, origin } = window.location;

  // Detection logic - be very broad for production
  const isAidenCrook =
    hostname.toLowerCase().endsWith('aidencrook.com') ||
    hostname.toLowerCase().includes('aidencrook.com') ||
    origin.toLowerCase().includes('aidencrook.com');

  const isLocalhost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    hostname.startsWith('172.') ||
    port === '3000'; // If we are on port 3000, we are likely in dev

  // 1. FORCE PRODUCTION: If we are on ANY aidencrook.com domain, we MUST use the production API
  // We check this FIRST to ensure production domains never try to talk to localhost
  if (isAidenCrook) {
    return 'https://api-forms.aidencrook.com/api';
  }

  // 2. ENVIRONMENT VARIABLE: Use provided URL if explicitly set and NOT on a production domain
  if (envUrl && !isLocalhost) {
    const url = envUrl.trim();
    // Always strip trailing slash first to avoid double slashes
    const cleanUrl = url.endsWith('/') ? url.slice(0, -1) : url;
    // Append /api if not present
    return cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;
  }

  // 3. LOCALHOST/PRIVATE IP: If we are explicitly on a local address
  if (isLocalhost) {
    // We expect backend on 3001 for both local and Docker dev
    const apiPort = '3001';
    return `${protocol}//${hostname}:${apiPort}/api`;
  }

  // 4. Ultimate fallback
  return `${protocol}//${hostname}:3001/api`;
})();

export const BACKEND_URL = API_BASE_URL.replace(/\/api\/?$/, '');

export const APP_URL = (() => {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return process.env.NEXT_PUBLIC_APP_URL || 'https://forms.aidencrook.com';
})();

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60 seconds timeout for file uploads and complex workflows
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Add auth token and tenant context to requests if available
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('authToken');
    const tenantId = localStorage.getItem('currentTenantId');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (tenantId) {
      config.headers['x-tenant-id'] = tenantId;
    }
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Don't redirect if the 401 came from the login endpoint itself
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      // Don't redirect if the request specifically asked to skip auth redirect
      const skipAuthRedirect = (error.config as any)?.skipAuthRedirect;

      // Token expired or invalid
      if (typeof window !== 'undefined' && !isLoginRequest && !skipAuthRedirect) {
        // Don't redirect if we're already on the login page
        const currentPath = window.location.pathname;
        if (currentPath === '/login') {
          return Promise.reject(error);
        }

        // Don't redirect if auth is currently initializing (prevents race conditions)
        const isInitializing = (window as any).__authInitializing;
        if (isInitializing) {
          return Promise.reject(error);
        }

        // Check if we're already redirecting (prevent multiple redirects)
        const isRedirecting = (window as any).__authRedirecting;
        if (isRedirecting) {
          return Promise.reject(error);
        }

        // Mark that we're redirecting
        (window as any).__authRedirecting = true;

        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        localStorage.removeItem('currentTenantId');

        // Add the current path as redirect parameter
        const redirectPath = currentPath !== '/' ? `?redirect=${encodeURIComponent(currentPath)}` : '';
        window.location.href = `/login${redirectPath}`;
      }
    }
    return Promise.reject(error);
  }
);

// Content API
export const contentApi = {
  async getAll(): Promise<Content[]> {
    try {
      const response = await api.get<ApiResponse<Content[]>>('/content');
      return response.data.data || [];
    } catch (error) {
      console.error('Failed to fetch content:', error);
      throw new Error('Failed to load content');
    }
  },

  async getBySection(section: string): Promise<Content[]> {
    try {
      const response = await api.get<ApiResponse<Content[]>>(`/content/section/${section}`);
      return response.data.data || [];
    } catch (error) {
      console.error(`Failed to fetch ${section} content:`, error);
      throw new Error(`Failed to load ${section} content`);
    }
  },

  async getBySlug(slug: string): Promise<Content | null> {
    try {
      const response = await api.get<ApiResponse<Content>>(`/content/slug/${slug}`);
      return response.data.data || null;
    } catch (error) {
      console.error(`Failed to fetch content by slug ${slug}:`, error);
      return null;
    }
  },

  async getById(id: string): Promise<Content | null> {
    try {
      const response = await api.get<ApiResponse<Content>>(`/content/${id}`);
      return response.data.data || null;
    } catch (error) {
      console.error(`Failed to fetch content ${id}:`, error);
      return null;
    }
  },

  async create(data: CreateContentInput): Promise<Content> {
    try {
      const response = await api.post<ApiResponse<Content>>('/content', data);

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to create content');
      }

      return response.data.data;
    } catch (error: any) {
      console.error('Failed to create content:', error);
      throw new Error(error.response?.data?.error || 'Failed to create content');
    }
  },

  async update(id: string, data: Partial<CreateContentInput>): Promise<Content> {
    try {
      const response = await api.put<ApiResponse<Content>>(`/content/${id}`, data);

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to update content');
      }

      return response.data.data;
    } catch (error: any) {
      console.error('Failed to update content:', error);
      throw new Error(error.response?.data?.error || 'Failed to update content');
    }
  },

  async delete(id: string): Promise<void> {
    try {
      const response = await api.delete<ApiResponse<void>>(`/content/${id}`);

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to delete content');
      }
    } catch (error: any) {
      console.error('Failed to delete content:', error);
      throw new Error(error.response?.data?.error || 'Failed to delete content');
    }
  },

  async attachImage(contentId: string, imageId: string, order: number = 0): Promise<void> {
    try {
      const response = await api.post<ApiResponse<void>>(`/content/${contentId}/images`, {
        imageId,
        order
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to attach image');
      }
    } catch (error: any) {
      console.error('Failed to attach image:', error);
      throw new Error(error.response?.data?.error || 'Failed to attach image');
    }
  },

  async detachImage(contentId: string, imageId: string): Promise<void> {
    try {
      const response = await api.delete<ApiResponse<void>>(`/content/${contentId}/images/${imageId}`);

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to detach image');
      }
    } catch (error: any) {
      console.error('Failed to detach image:', error);
      throw new Error(error.response?.data?.error || 'Failed to detach image');
    }
  },

  async updateImageOrder(contentId: string, imageId: string, order: number): Promise<void> {
    try {
      const response = await api.put<ApiResponse<void>>(`/content/${contentId}/images/${imageId}/order`, {
        imageId,
        order
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to update image order');
      }
    } catch (error: any) {
      console.error('Failed to update image order:', error);
      throw new Error(error.response?.data?.error || 'Failed to update image order');
    }
  },
};

export const tenantApi = {
  async getPublicBySlug(slug: string): Promise<any> {
    try {
      const response = await api.get(`/organizations/public/tenant/${slug}`);
      if (response.data.success) {
        return response.data.data.tenant;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch tenant:', error);
      return null;
    }
  }
};

// Image API
export const imageApi = {
  async getAll(): Promise<Image[]> {
    try {
      const response = await api.get<ApiResponse<Image[]>>('/images');
      return response.data.data || [];
    } catch (error) {
      console.error('Failed to fetch images:', error);
      throw new Error('Failed to load images');
    }
  },

  async getById(id: string): Promise<Image | null> {
    try {
      const response = await api.get<ApiResponse<Image>>(`/images/${id}`);
      return response.data.data || null;
    } catch (error) {
      console.error(`Failed to fetch image ${id}:`, error);
      return null;
    }
  },

  async uploadImage(file: File): Promise<Image> {
    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await api.post<ApiResponse<Image>>('/images/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Upload failed');
      }

      return response.data.data;
    } catch (error) {
      console.error('Failed to upload image:', error);
      throw new Error('Failed to upload image');
    }
  },

  async delete(id: string): Promise<void> {
    try {
      const response = await api.delete<ApiResponse<void>>(`/images/${id}`);

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to delete image');
      }
    } catch (error: any) {
      console.error('Failed to delete image:', error);
      throw new Error(error.response?.data?.error || 'Failed to delete image');
    }
  },
};

// Authentication API
export const authApi = {
  async register(data: RegisterInput): Promise<AuthResponse> {
    try {
      const response = await api.post<ApiResponse<AuthResponse>>('/auth/register', data);

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Registration failed');
      }

      return response.data.data;
    } catch (error: any) {
      console.error('Registration failed:', error);
      throw new Error(error.response?.data?.error || 'Registration failed');
    }
  },

  async login(data: LoginInput): Promise<AuthResponse> {
    try {
      const response = await api.post<ApiResponse<AuthResponse>>('/auth/login', data);

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Login failed');
      }

      return response.data.data;
    } catch (error: any) {
      console.error('Login failed:', error);
      const errorMessage = error.response?.data?.error?.message ||
        error.response?.data?.error ||
        error.message ||
        'Login failed';
      throw new Error(typeof errorMessage === 'object' ? JSON.stringify(errorMessage) : errorMessage);
    }
  },

  async impersonate(targetUserId: string): Promise<AuthResponse> {
    try {
      const response = await api.post<ApiResponse<AuthResponse>>('/auth/impersonate', { targetUserId });

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Impersonation failed');
      }

      return response.data.data;
    } catch (error: any) {
      console.error('Impersonation failed:', error);
      throw new Error(error.response?.data?.error || 'Impersonation failed');
    }
  },

  async getProfile(): Promise<User> {
    try {
      const response = await api.get<ApiResponse<User>>('/auth/profile');

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to get profile');
      }

      return response.data.data;
    } catch (error: any) {
      console.error('Get profile failed:', error);
      throw new Error(error.response?.data?.error || 'Failed to get profile');
    }
  },

  async updateProfile(data: { name?: string; email?: string; language?: string; timezone?: string }): Promise<User> {
    try {
      const response = await api.put<ApiResponse<User>>('/auth/profile', data);

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to update profile');
      }

      return response.data.data;
    } catch (error: any) {
      console.error('Update profile failed:', error);
      throw new Error(error.response?.data?.error || 'Failed to update profile');
    }
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    try {
      const response = await api.post<ApiResponse<{ message: string }>>('/auth/forgot-password', { email });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to send reset link');
      }

      return { message: response.data.message || 'Reset link sent' };
    } catch (error: any) {
      console.error('Forgot password failed:', error);
      throw new Error(error.response?.data?.error || 'Failed to send reset link');
    }
  },

  async resetPassword(token: string, password: string): Promise<{ message: string }> {
    try {
      const response = await api.post<ApiResponse<{ message: string }>>('/auth/reset-password', { token, password });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to reset password');
      }

      return { message: response.data.message || 'Password reset successful' };
    } catch (error: any) {
      console.error('Reset password failed:', error);
      throw new Error(error.response?.data?.error || 'Failed to reset password');
    }
  },

  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  },
};

export const systemApi = {
  async checkInit(): Promise<boolean> {
    const response = await api.get<ApiResponse<{ isInitialized: boolean }>>('/system/init-status');
    return response.data.data?.isInitialized || false;
  },

  async setup(data: any): Promise<any> {
    try {
      const response = await api.post<ApiResponse<any>>('/system/setup', data);
      if (!response.data.success) {
        throw new Error(response.data.error || 'Setup failed');
      }
      return response.data.data;
    } catch (error: any) {
      console.error('Setup failed:', error.response?.data || error);
      throw new Error(error.response?.data?.error || 'Setup failed');
    }
  },

  async migrate(): Promise<void> {
    try {
      const response = await api.post<ApiResponse<void>>('/system/migrate');
      if (!response.data.success) {
        throw new Error(response.data.error || 'Migration failed');
      }
    } catch (error: any) {
      console.error('Migration failed:', error);
      throw new Error(error.response?.data?.error || 'Migration failed');
    }
  }
};
