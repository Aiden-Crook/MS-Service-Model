import React, { useState, useMemo, useRef } from 'react';
import { useDroppable } from '@dnd-kit/core';

interface DropZoneProps {
  id: string;
  onDrop?: () => void; // Kept for backward compatibility or custom logic
  isActive: boolean;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
  data?: any; // Data to pass to dnd-kit
}

export const DropZone = ({
  id,
  onDrop,
  isActive,
  orientation = 'vertical',
  className = '',
  data
}: DropZoneProps) => {
  const dataRef = useRef(data);
  
  if (JSON.stringify(dataRef.current) !== JSON.stringify(data)) {
    dataRef.current = data;
  }

  const { isOver, setNodeRef } = useDroppable({
    id,
    data: useMemo(() => ({
      type: 'dropzone',
      ...dataRef.current
    }), [dataRef.current])
  });

  if (!isActive) return null;

  return (
    <div
      ref={setNodeRef}
      className={`transition-all duration-200 flex items-center justify-center ${
        orientation === 'vertical'
          ? 'w-8 h-auto mx-0 self-stretch z-10 cursor-pointer'
          : 'w-full h-8 my-1 z-10 cursor-pointer'
      } ${className}`}
    >
      <div className={`rounded-full transition-all duration-200 ${
        isOver
          ? (orientation === 'vertical' ? 'w-2 h-full bg-blue-600 shadow-lg scale-110' : 'w-full h-2 bg-blue-600 shadow-lg scale-105')
          : (orientation === 'vertical' ? 'w-1 h-full bg-blue-300/50 hover:bg-blue-400' : 'w-full h-1 bg-blue-300/50 hover:bg-blue-400')
      }`} />
    </div>
  );
};
