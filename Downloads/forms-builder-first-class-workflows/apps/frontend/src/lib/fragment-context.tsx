'use client';

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { FormSection } from '@/types/form-builder';
import { fragmentsApi, Fragment, FragmentSummary, CreateFragmentRequest, FragmentSearchFilters } from '@/lib/fragments-api';

interface FragmentContextType {
  // Fragment library state
  availableFragments: FragmentSummary[];
  userFragments: FragmentSummary[];
  loading: boolean;
  error: string | null;

  // Fragment operations
  loadAvailableFragments: () => Promise<void>;
  loadUserFragments: () => Promise<void>;
  createFragmentFromSection: (section: FormSection, name: string, description?: string) => Promise<FragmentSummary>;
  insertFragmentIntoForm: (fragmentId: string) => Promise<FormSection[]>;
  searchFragments: (filters: FragmentSearchFilters) => Promise<FragmentSummary[]>;
  deleteFragment: (id: string) => Promise<void>;
  duplicateFragment: (id: string, newName: string) => Promise<FragmentSummary>;
  publishFragment: (id: string, isPublic: boolean) => Promise<void>;
}

const FragmentContext = createContext<FragmentContextType | undefined>(undefined);

export function FragmentProvider({ children }: { children: ReactNode }) {
  const [availableFragments, setAvailableFragments] = useState<FragmentSummary[]>([]);
  const [userFragments, setUserFragments] = useState<FragmentSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAvailableFragments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const fragments = await fragmentsApi.getAvailableFragments();
      setAvailableFragments(fragments);
    } catch (err) {
      console.error('Failed to load available fragments:', err);
      setError(err instanceof Error ? err.message : 'Failed to load fragments');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUserFragments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const fragments = await fragmentsApi.getUserFragments();
      setUserFragments(fragments);
      // Also update available fragments to include user fragments
      setAvailableFragments(prev => {
        const existingIds = new Set(prev.map(f => f.id));
        const newFragments = fragments.filter(f => !existingIds.has(f.id));
        return [...prev, ...newFragments];
      });
    } catch (err) {
      console.error('Failed to load user fragments:', err);
      setError(err instanceof Error ? err.message : 'Failed to load fragments');
    } finally {
      setLoading(false);
    }
  }, []);

  const createFragmentFromSection = useCallback(async (
    section: FormSection,
    name: string,
    description?: string
  ): Promise<FragmentSummary> => {
    try {
      setError(null);

      // Create a fragment schema from the section
      const fragmentSchema = {
        id: `fragment-${Date.now()}`,
        name,
        description,
        sections: [section], // For now, fragments contain single sections
        version: '1.0.0',
      };

      const request: CreateFragmentRequest = {
        name,
        description,
        schema: fragmentSchema,
        category: 'Custom',
        isPublic: false,
      };

      const newFragment = await fragmentsApi.createFragment(request);

      // Refresh the fragments list
      await loadUserFragments();

      return newFragment;
    } catch (err) {
      console.error('Failed to create fragment:', err);
      setError(err instanceof Error ? err.message : 'Failed to create fragment');
      throw err;
    }
  }, [loadUserFragments]);

  const insertFragmentIntoForm = useCallback(async (fragmentId: string): Promise<FormSection[]> => {
    try {
      setError(null);
      const fragment = await fragmentsApi.getFragment(fragmentId);
      return fragment.schema.sections;
    } catch (err) {
      console.error('Failed to insert fragment:', err);
      setError(err instanceof Error ? err.message : 'Failed to insert fragment');
      throw err;
    }
  }, []);

  const searchFragments = useCallback(async (filters: FragmentSearchFilters): Promise<FragmentSummary[]> => {
    try {
      setError(null);
      return await fragmentsApi.searchFragments(filters);
    } catch (err) {
      console.error('Failed to search fragments:', err);
      setError(err instanceof Error ? err.message : 'Failed to search fragments');
      throw err;
    }
  }, []);

  const deleteFragment = useCallback(async (id: string) => {
    try {
      setError(null);
      await fragmentsApi.deleteFragment(id);

      // Remove from local state
      setAvailableFragments(prev => prev.filter(f => f.id !== id));
      setUserFragments(prev => prev.filter(f => f.id !== id));
    } catch (err) {
      console.error('Failed to delete fragment:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete fragment');
      throw err;
    }
  }, []);

  const duplicateFragment = useCallback(async (id: string, newName: string): Promise<FragmentSummary> => {
    try {
      setError(null);
      const duplicatedFragment = await fragmentsApi.duplicateFragment(id, newName);

      // Add to local state
      setUserFragments(prev => [duplicatedFragment, ...prev]);
      setAvailableFragments(prev => [duplicatedFragment, ...prev]);

      return duplicatedFragment;
    } catch (err) {
      console.error('Failed to duplicate fragment:', err);
      setError(err instanceof Error ? err.message : 'Failed to duplicate fragment');
      throw err;
    }
  }, []);

  const publishFragment = useCallback(async (id: string, isPublic: boolean) => {
    try {
      setError(null);
      await fragmentsApi.publishFragment(id, isPublic);

      // Update local state
      setAvailableFragments(prev =>
        prev.map(f => f.id === id ? { ...f, isPublic } : f)
      );
      setUserFragments(prev =>
        prev.map(f => f.id === id ? { ...f, isPublic } : f)
      );
    } catch (err) {
      console.error('Failed to publish fragment:', err);
      setError(err instanceof Error ? err.message : 'Failed to publish fragment');
      throw err;
    }
  }, []);

  const value: FragmentContextType = {
    availableFragments,
    userFragments,
    loading,
    error,
    loadAvailableFragments,
    loadUserFragments,
    createFragmentFromSection,
    insertFragmentIntoForm,
    searchFragments,
    deleteFragment,
    duplicateFragment,
    publishFragment,
  };

  return (
    <FragmentContext.Provider value={value}>
      {children}
    </FragmentContext.Provider>
  );
}

export function useFragments() {
  const context = useContext(FragmentContext);
  if (context === undefined) {
    throw new Error('useFragments must be used within a FragmentProvider');
  }
  return context;
}
