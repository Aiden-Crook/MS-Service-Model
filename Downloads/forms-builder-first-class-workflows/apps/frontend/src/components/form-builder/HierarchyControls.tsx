'use client';

import { Search, ChevronDown, ChevronUp } from 'lucide-react';
import { cn as importedCn } from '@/lib/utils';
const cn = importedCn || ((...args: any[]) => args.filter(Boolean).join(' '));

interface HierarchyControlsProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

export function HierarchyControls({
  searchQuery,
  onSearchChange,
  onExpandAll,
  onCollapseAll,
}: HierarchyControlsProps) {
  return (
    <div className="mb-4 space-y-2">
      <div className="relative">
        <input
          type="text"
          placeholder="Search hierarchy..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full px-3 py-2 pl-9 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
      </div>
      <div className="flex gap-2">
        <button
          onClick={onExpandAll}
          className="flex-1 flex items-center justify-center space-x-1 px-2 py-1 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors"
        >
          <ChevronDown className="h-3 w-3" />
          <span>Expand All</span>
        </button>
        <button
          onClick={onCollapseAll}
          className="flex-1 flex items-center justify-center space-x-1 px-2 py-1 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors"
        >
          <ChevronUp className="h-3 w-3" />
          <span>Collapse All</span>
        </button>
      </div>
    </div>
  );
}
