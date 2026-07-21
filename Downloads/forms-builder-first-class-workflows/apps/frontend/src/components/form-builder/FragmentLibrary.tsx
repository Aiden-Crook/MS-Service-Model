'use client';

import { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Library,
  Tag,
  User,
  Globe,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Filter,
  X
} from 'lucide-react';
import { useFragments } from '@/lib/fragment-context';
import { useToast } from '@/components/ui/use-toast';
import { FragmentSummary, FragmentSearchFilters } from '@/lib/fragments-api';

interface FragmentLibraryProps {
  onInsertFragment: (fragmentId: string) => void;
  onCreateFragment?: (sectionName: string) => void;
}

export function FragmentLibrary({ onInsertFragment, onCreateFragment }: FragmentLibraryProps) {
  const { toast } = useToast();
  const {
    availableFragments,
    userFragments,
    loading,
    error,
    loadAvailableFragments,
    loadUserFragments,
    searchFragments,
    deleteFragment,
    duplicateFragment,
    publishFragment,
  } = useFragments();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [filteredFragments, setFilteredFragments] = useState<FragmentSummary[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  // Load fragments on mount
  useEffect(() => {
    loadAvailableFragments();
    loadUserFragments();
  }, [loadAvailableFragments, loadUserFragments]);

  // Extract categories from fragments
  useEffect(() => {
    const uniqueCategories = Array.from(
      new Set(availableFragments.map(f => f.category).filter((c): c is string => c !== null && c !== undefined))
    ).sort();
    setCategories(uniqueCategories);
  }, [availableFragments]);

  // Filter fragments based on search and category
  useEffect(() => {
    let filtered = availableFragments;

    if (selectedCategory) {
      filtered = filtered.filter(f => f.category === selectedCategory);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(f =>
        f.name.toLowerCase().includes(term) ||
        f.description?.toLowerCase().includes(term) ||
        f.tags?.toLowerCase().includes(term) ||
        f.authorName?.toLowerCase().includes(term)
      );
    }

    setFilteredFragments(filtered);
  }, [availableFragments, searchTerm, selectedCategory]);

  const handleSearch = async () => {
    if (!searchTerm.trim() && !selectedCategory) {
      setFilteredFragments(availableFragments);
      return;
    }

    try {
      const filters: FragmentSearchFilters = {};
      if (searchTerm.trim()) filters.search = searchTerm.trim();
      if (selectedCategory) filters.category = selectedCategory;

      const results = await searchFragments(filters);
      setFilteredFragments(results);
    } catch (err) {
      console.error('Search failed:', err);
    }
  };

  const handleInsertFragment = async (fragment: FragmentSummary) => {
    try {
      await onInsertFragment(fragment.id);
    } catch (err) {
      console.error('Failed to insert fragment:', err);
    }
  };

  const handleDuplicateFragment = async (fragment: FragmentSummary) => {
    const newName = prompt(`Enter new name for duplicated fragment:`, `${fragment.name} (Copy)`);
    if (newName && newName.trim()) {
      try {
        await duplicateFragment(fragment.id, newName.trim());
      } catch (err) {
        console.error('Failed to duplicate fragment:', err);
        toast({
          title: "Duplicate Failed",
          description: "Failed to duplicate fragment",
          variant: "destructive"
        });
      }
    }
  };

  const handleDeleteFragment = async (fragment: FragmentSummary) => {
    if (confirm(`Are you sure you want to delete "${fragment.name}"?`)) {
      try {
        await deleteFragment(fragment.id);
      } catch (err) {
        console.error('Failed to delete fragment:', err);
        toast({
          title: "Delete Failed",
          description: "Failed to delete fragment",
          variant: "destructive"
        });
      }
    }
  };

  const handleTogglePublish = async (fragment: FragmentSummary) => {
    try {
      await publishFragment(fragment.id, !fragment.isPublic);
    } catch (err) {
      console.error('Failed to toggle fragment visibility:', err);
      toast({
        title: "Update Failed",
        description: "Failed to change fragment visibility",
        variant: "destructive"
      });
    }
  };

  const isUserFragment = (fragment: FragmentSummary) => {
    return userFragments.some(uf => uf.id === fragment.id);
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Library className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">Fragment Library</h2>
          </div>
          {onCreateFragment && (
            <button
              onClick={() => onCreateFragment('New Fragment')}
              className="flex items-center space-x-2 px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Create</span>
            </button>
          )}
        </div>

        {/* Search and Filters */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search fragments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center space-x-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              {categories.map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`p-2 rounded-md border ${showFilters ? 'bg-blue-50 border-blue-300' : 'border-gray-300'}`}
            >
              <Filter className="h-4 w-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {error && (
          <div className="p-4 text-red-600 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading fragments...</p>
          </div>
        ) : filteredFragments.length === 0 ? (
          <div className="p-8 text-center">
            <Library className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-2">
              {searchTerm || selectedCategory ? 'No fragments match your search' : 'No fragments available'}
            </p>
            <p className="text-sm text-gray-500">
              {searchTerm || selectedCategory ? 'Try adjusting your filters' : 'Create your first fragment to get started'}
            </p>
          </div>
        ) : (
          <div className="p-4 space-y-3">
            {filteredFragments.map(fragment => (
              <div
                key={fragment.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-medium text-gray-900 truncate">
                      {fragment.name}
                    </h3>
                    {fragment.description && (
                      <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                        {fragment.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center space-x-1 ml-2">
                    {fragment.isPublic ? (
                      <span title="Public">
                        <Globe className="h-3 w-3 text-green-600" />
                      </span>
                    ) : (
                      <span title="Private">
                        <User className="h-3 w-3 text-gray-600" />
                      </span>
                    )}

                    {isUserFragment(fragment) && (
                      <>
                        <button
                          onClick={() => handleTogglePublish(fragment)}
                          className="p-1 text-gray-400 hover:text-gray-600"
                          title={fragment.isPublic ? 'Make private' : 'Make public'}
                        >
                          {fragment.isPublic ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                        </button>

                        <button
                          onClick={() => handleDuplicateFragment(fragment)}
                          className="p-1 text-gray-400 hover:text-gray-600"
                          title="Duplicate fragment"
                        >
                          <Copy className="h-3 w-3" />
                        </button>

                        <button
                          onClick={() => handleDeleteFragment(fragment)}
                          className="p-1 text-gray-400 hover:text-red-600"
                          title="Delete fragment"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {fragment.category && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800">
                        <Tag className="h-3 w-3 mr-1" />
                        {fragment.category}
                      </span>
                    )}

                    {fragment.authorName && (
                      <span className="text-xs text-gray-500">
                        by {fragment.authorName}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => handleInsertFragment(fragment)}
                    className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                  >
                    Insert
                  </button>
                </div>

                {fragment.tags && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {fragment.tags.split(',').map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-700"
                      >
                        #{tag.trim()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
