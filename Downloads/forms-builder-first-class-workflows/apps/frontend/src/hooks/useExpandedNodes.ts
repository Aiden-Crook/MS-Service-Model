'use client';

import { useState, useCallback } from 'react';

interface UseExpandedNodesReturn {
  expandedNodes: Set<string>;
  toggleNode: (nodeId: string) => void;
  expandAll: (nodeIds: string[]) => void;
  collapseAll: () => void;
}

export function useExpandedNodes(): UseExpandedNodesReturn {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  const toggleNode = useCallback((nodeId: string) => {
    setExpandedNodes((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(nodeId)) {
        newSet.delete(nodeId);
      } else {
        newSet.add(nodeId);
      }
      return newSet;
    });
  }, []);

  const expandAll = useCallback((nodeIds: string[]) => {
    setExpandedNodes(new Set(nodeIds));
  }, []);

  const collapseAll = useCallback(() => {
    setExpandedNodes(new Set());
  }, []);

  return {
    expandedNodes,
    toggleNode,
    expandAll,
    collapseAll
  };
}
