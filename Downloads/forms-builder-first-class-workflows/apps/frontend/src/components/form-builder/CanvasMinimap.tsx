'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { X, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CanvasMinimap() {
  const { state } = useFormBuilder();
  const [isExpanded, setIsExpanded] = useState(false);
  const [viewportRect, setViewportRect] = useState({ top: 0, height: 100 });
  const minimapRef = useRef<HTMLDivElement>(null);

  const currentPage = state.schema.pages[state.currentPage];

  // Calculate minimap structure
  const minimapData = useMemo(() => {
    if (!currentPage) return [];

    return currentPage.sections.map((section, sectionIndex) => {
      const fieldCount = section.columns.reduce((sum, col) => sum + col.fields.length, 0);
      const height = Math.max(30, fieldCount * 15 + 20); // Approximate height

      return {
        id: section.id,
        name: section.title || section.name,
        height,
        fieldCount,
        columns: section.columns.length,
      };
    });
  }, [currentPage]);

  const totalHeight = minimapData.reduce((sum, section) => sum + section.height + 8, 0);

  // Update viewport indicator on scroll
  useEffect(() => {
    const updateViewport = () => {
      const canvas = document.querySelector('.canvas-scroll-container');
      if (!canvas || !minimapRef.current) return;

      const canvasHeight = canvas.scrollHeight;
      const canvasScrollTop = canvas.scrollTop;
      const canvasClientHeight = canvas.clientHeight;

      const minimapHeight = minimapRef.current.clientHeight;
      const scale = minimapHeight / canvasHeight;

      setViewportRect({
        top: canvasScrollTop * scale,
        height: canvasClientHeight * scale,
      });
    };

    const canvas = document.querySelector('.canvas-scroll-container');
    if (canvas) {
      canvas.addEventListener('scroll', updateViewport);
      updateViewport();

      return () => canvas.removeEventListener('scroll', updateViewport);
    }
  }, []);

  // Handle minimap click to scroll
  const handleMinimapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const canvas = document.querySelector('.canvas-scroll-container');
    if (!canvas || !minimapRef.current) return;

    const rect = minimapRef.current.getBoundingClientRect();
    const clickY = e.clientY - rect.top;
    const minimapHeight = rect.height;
    const canvasHeight = canvas.scrollHeight;

    const scrollTo = (clickY / minimapHeight) * canvasHeight - canvas.clientHeight / 2;
    canvas.scrollTo({ top: scrollTo, behavior: 'smooth' });
  };

  if (!currentPage || minimapData.length === 0) return null;

  return (
    <div
      className={cn(
        'fixed bottom-4 right-4 bg-white border-2 border-gray-300 rounded-lg shadow-xl z-50 transition-all duration-300',
        isExpanded ? 'w-64 h-96' : 'w-48 h-64'
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-2 border-b border-gray-200 bg-gray-50">
        <span className="text-xs font-semibold text-gray-700">Form Map</span>
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 hover:bg-gray-200 rounded transition-colors"
            title={isExpanded ? 'Collapse' : 'Expand'}
          >
            {isExpanded ? (
              <Minimize2 className="h-3 w-3 text-gray-600" />
            ) : (
              <Maximize2 className="h-3 w-3 text-gray-600" />
            )}
          </button>
        </div>
      </div>

      {/* Minimap Content */}
      <div
        ref={minimapRef}
        className="relative h-[calc(100%-32px)] overflow-hidden cursor-pointer"
        onClick={handleMinimapClick}
      >
        {/* Sections */}
        <div className="p-2 space-y-2">
          {minimapData.map((section, index) => (
            <div
              key={section.id}
              className={cn(
                'rounded border-2 transition-colors',
                state.selectedElement?.id === section.id
                  ? 'bg-blue-100 border-blue-500'
                  : 'bg-gray-100 border-gray-300 hover:border-blue-300'
              )}
              style={{ height: `${section.height}px` }}
            >
              <div className="p-1">
                <div className="text-[10px] font-medium text-gray-700 truncate">
                  {section.name}
                </div>
                <div className="text-[8px] text-gray-500">
                  {section.fieldCount} fields • {section.columns} col{section.columns !== 1 ? 's' : ''}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Viewport Indicator */}
        <div
          className="absolute left-0 right-0 bg-blue-500/20 border-2 border-blue-500 pointer-events-none"
          style={{
            top: `${viewportRect.top}px`,
            height: `${viewportRect.height}px`,
          }}
        />
      </div>
    </div>
  );
}
