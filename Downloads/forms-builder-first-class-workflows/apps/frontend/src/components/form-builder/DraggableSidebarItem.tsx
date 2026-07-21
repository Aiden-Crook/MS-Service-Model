import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';

interface DraggableSidebarItemProps {
  fieldType: string;
  children: React.ReactNode;
  className?: string;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  disabled?: boolean;
  onClick?: () => void;
}

export function DraggableSidebarItem({ 
  fieldType, 
  children, 
  className,
  onDragStart,
  onDragEnd,
  disabled,
  onClick
}: DraggableSidebarItemProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `sidebar-${fieldType}`,
    data: {
      type: 'component',
      fieldType: fieldType,
    },
    disabled: disabled
  });

  const style = {
    transform: CSS.Translate.toString(transform),
  };
  
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(disabled ? {} : listeners)}
      {...(disabled ? {} : attributes)}
      className={`${className} ${isDragging ? 'opacity-50' : ''}`}
      onClick={onClick}
      onDragStart={(e) => {
        if (onDragStart && !disabled) onDragStart();
      }}
      onDragEnd={(e) => {
        if (onDragEnd && !disabled) onDragEnd();
      }}
    >
      {children}
    </div>
  );
}
