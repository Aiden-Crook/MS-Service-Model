'use client';

import { useMemo } from 'react';
import { TreeNode, FormSchema, FormField } from '@/types/form-builder';

interface UseHierarchyTreeProps {
  schema: FormSchema;
  searchQuery: string;
}

const getAnswerNodes = (field: FormField) => {
  if (field.answers && field.answers.length > 0) {
    return field.answers.map((answer) => ({
      id: `${field.id}-answer-${answer.id}`,
      type: 'answer' as const,
      name: answer.name || answer.label || 'Answer',
      data: { ...field, currentAnswerId: answer.id },
    }));
  }
  return [
    {
      id: `${field.id}-answer`,
      type: 'answer' as const,
      name: 'Answer',
      data: field,
    }
  ];
};

export function useHierarchyTree({ schema, searchQuery }: UseHierarchyTreeProps) {
  const tree = useMemo((): TreeNode[] => {
    return schema.pages.map((page) => ({
      id: page.id,
      type: 'page' as const,
      name: page.title || page.name || 'Untitled Page',
      data: page,
      children: page.sections.map((section) => {
        const columns = section.columns || [];

        if (columns.length > 1) {
          return {
            id: section.id,
            type: 'section' as const,
            name: section.title || section.name || 'Untitled Section',
            data: section,
            children: columns.map((column) => ({
              id: column.id,
              type: 'column' as const,
              name: column.title || `Column ${column.order + 1}`,
              data: column,
              children: (column.fields || []).map((field) => ({
                id: field.id,
                type: 'field' as const,
                name: field.label || field.name || 'Untitled Field',
                data: { ...field, columnId: column.id },
                children: getAnswerNodes(field)
              })),
            })),
          };
        } else if (columns.length === 1) {
          const column = columns[0];
          return {
            id: section.id,
            type: 'section' as const,
            name: section.title || section.name || 'Untitled Section',
            data: section,
            children: (column.fields || []).map((field) => ({
              id: field.id,
              type: 'field' as const,
              name: field.label || field.name || 'Untitled Field',
              data: { ...field, columnId: column.id },
              children: getAnswerNodes(field)
            })),
          };
        } else {
          return {
            id: section.id,
            type: 'section' as const,
            name: section.title || section.name || 'Untitled Section',
            data: section,
            children: [],
          };
        }
      }),
    }));
  }, [schema.pages]);

  const filterNode = (node: TreeNode, query: string): TreeNode | null => {
    if (!query) return node;

    const matches = node.name.toLowerCase().includes(query.toLowerCase());
    const filteredChildren = node.children
      ?.map((child) => filterNode(child, query))
      .filter((child): child is TreeNode => child !== null);

    if (matches || (filteredChildren && filteredChildren.length > 0)) {
      return {
        ...node,
        children: filteredChildren,
      };
    }

    return null;
  };

  const filteredTree = useMemo((): TreeNode[] => {
    if (!searchQuery) return [];

    return tree
      .map((node) => filterNode(node, searchQuery))
      .filter((node): node is TreeNode => node !== null);
  }, [tree, searchQuery]);

  return {
    tree,
    filteredTree,
  };
}
