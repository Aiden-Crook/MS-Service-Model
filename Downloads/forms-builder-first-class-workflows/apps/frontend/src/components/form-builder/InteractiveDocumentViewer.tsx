import React, { useState, useRef, useEffect, useMemo } from 'react';
import { DocumentElement, PageImage } from '@/lib/document-parser';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Move, Maximize2, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InteractiveDocumentViewerProps {
  pages: PageImage[];
  elements: DocumentElement[];
  detectedFields?: Array<{ bbox?: DocumentElement['bbox'], page?: number, id?: string }>;
  onSelectionChange: (selection: { text: string, bboxes: DocumentElement['bbox'][], page?: number, selectionRect?: DocumentElement['bbox'] }) => void;
  onFieldUpdate?: (id: string, updates: { bbox?: DocumentElement['bbox'] }) => void;
}

const ResizableBox = ({ 
  bbox, 
  isSelected, 
  onChange, 
  zoom 
}: { 
  bbox: DocumentElement['bbox']; 
  isSelected: boolean; 
  onChange: (newBbox: DocumentElement['bbox']) => void;
  zoom: number;
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [startBbox, setStartBbox] = useState(bbox);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsDragging(true);
    setStartPos({ x: e.clientX, y: e.clientY });
    setStartBbox(bbox);
  };

  const handleResizeStart = (e: React.MouseEvent, handle: string) => {
    e.stopPropagation();
    e.preventDefault();
    setIsResizing(true);
    setResizeHandle(handle);
    setStartPos({ x: e.clientX, y: e.clientY });
    setStartBbox(bbox);
  };

  useEffect(() => {
    if (!isDragging && !isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dx = (e.clientX - startPos.x) / zoom;
      const dy = (e.clientY - startPos.y) / zoom;

      if (isDragging) {
        onChange({
          ...startBbox,
          x0: startBbox.x0 + dx,
          y0: startBbox.y0 + dy,
          x1: startBbox.x1 + dx,
          y1: startBbox.y1 + dy,
        });
      } else if (isResizing) {
        let newBbox = { ...startBbox };
        
        if (resizeHandle?.includes('w')) newBbox.x0 = Math.min(startBbox.x0 + dx, startBbox.x1 - 10);
        if (resizeHandle?.includes('e')) newBbox.x1 = Math.max(startBbox.x1 + dx, startBbox.x0 + 10);
        if (resizeHandle?.includes('n')) newBbox.y0 = Math.min(startBbox.y0 + dy, startBbox.y1 - 10);
        if (resizeHandle?.includes('s')) newBbox.y1 = Math.max(startBbox.y1 + dy, startBbox.y0 + 10);

        newBbox.width = newBbox.x1 - newBbox.x0;
        newBbox.height = newBbox.y1 - newBbox.y0;
        onChange(newBbox);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
      setResizeHandle(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, startPos, startBbox, zoom, onChange, resizeHandle]);

  return (
    <div
      className={cn(
        "absolute border-2 group pointer-events-auto",
        isSelected ? "border-blue-500 bg-blue-500/10 z-20" : "border-green-500 bg-green-200/20 z-10 hover:border-green-600"
      )}
      style={{
        left: bbox.x0,
        top: bbox.y0,
        width: bbox.width,
        height: bbox.height,
        cursor: isDragging ? 'grabbing' : 'grab'
      }}
      onMouseDown={handleMouseDown}
    >
      {/* Drag Handle Icon (visible on hover) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-blue-600">
        <Move className="h-4 w-4" />
      </div>

      {/* Resize Handles */}
      <div className="absolute top-0 left-0 w-2 h-2 bg-white border border-blue-500 cursor-nw-resize -translate-x-1 -translate-y-1 opacity-0 group-hover:opacity-100" onMouseDown={(e) => handleResizeStart(e, 'nw')} />
      <div className="absolute top-0 right-0 w-2 h-2 bg-white border border-blue-500 cursor-ne-resize translate-x-1 -translate-y-1 opacity-0 group-hover:opacity-100" onMouseDown={(e) => handleResizeStart(e, 'ne')} />
      <div className="absolute bottom-0 left-0 w-2 h-2 bg-white border border-blue-500 cursor-sw-resize -translate-x-1 translate-y-1 opacity-0 group-hover:opacity-100" onMouseDown={(e) => handleResizeStart(e, 'sw')} />
      <div className="absolute bottom-0 right-0 w-2 h-2 bg-white border border-blue-500 cursor-se-resize translate-x-1 translate-y-1 opacity-0 group-hover:opacity-100" onMouseDown={(e) => handleResizeStart(e, 'se')} />
    </div>
  );
};

export function InteractiveDocumentViewer({ pages, elements, detectedFields = [], onSelectionChange, onFieldUpdate }: InteractiveDocumentViewerProps) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{x: number, y: number} | null>(null);
  const [dragRect, setDragRect] = useState<{x: number, y: number, w: number, h: number} | null>(null);
  
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset selection when page changes
  useEffect(() => {
    setSelectedIndices(new Set());
    if (pages[currentPageIndex]) {
      onSelectionChange({ text: '', bboxes: [], page: pages[currentPageIndex].pageNumber });
    }
  }, [currentPageIndex, onSelectionChange, pages]);

  if (!pages || pages.length === 0) {
    return <div className="flex items-center justify-center h-full text-gray-500">No pages to display</div>;
  }

  const currentPage = pages[currentPageIndex];
  // Filter elements for current page
  const pageElements = useMemo(() => {
    return elements.filter(e => e.page === currentPage.pageNumber);
  }, [elements, currentPage.pageNumber]);

  // Filter detected fields for current page
  const pageDetectedFields = useMemo(() => {
    return detectedFields.filter(f => f.bbox && (f.page === undefined || f.page === currentPage.pageNumber));
  }, [detectedFields, currentPage.pageNumber]);

  const handleMouseDown = (e: React.MouseEvent) => {
    // If clicking on a resizable box, don't start selection drag
    if ((e.target as HTMLElement).closest('.group')) return;

    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    
    setIsDragging(true);
    setDragStart({ x, y });
    setDragRect({ x, y, w: 0, h: 0 });
    
    // Only clear if NOT holding Shift/Ctrl
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
      setSelectedIndices(new Set());
      onSelectionChange({ text: '', bboxes: [], page: currentPage.pageNumber });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStart || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const currentX = (e.clientX - rect.left) / zoom;
    const currentY = (e.clientY - rect.top) / zoom;
    
    const newRect = {
      x: Math.min(dragStart.x, currentX),
      y: Math.min(dragStart.y, currentY),
      w: Math.abs(currentX - dragStart.x),
      h: Math.abs(currentY - dragStart.y)
    };
    
    setDragRect(newRect);
  };

  const handleMouseUp = () => {
    if (isDragging && dragRect) {
      selectElementsInRect(dragRect);
    }
    setIsDragging(false);
    setDragStart(null);
    setDragRect(null);
  };

  const selectElementsInRect = (rect: {x: number, y: number, w: number, h: number}) => {
    const newSelection = new Set(selectedIndices);
    
    pageElements.forEach((el, idx) => {
      // Check overlap
      const overlap = !(
        rect.x > el.bbox.x1 || 
        rect.x + rect.w < el.bbox.x0 || 
        rect.y > el.bbox.y1 || 
        rect.y + rect.h < el.bbox.y0
      );

      if (overlap) {
        newSelection.add(idx);
      }
    });
    
    setSelectedIndices(newSelection);
    updateSelectedText(newSelection);
  };

  const toggleElementSelection = (index: number, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent drag start
    const newSelection = new Set(selectedIndices);
    
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (newSelection.has(index)) {
        newSelection.delete(index);
      } else {
        newSelection.add(index);
      }
    } else {
      newSelection.clear();
      newSelection.add(index);
    }

    setSelectedIndices(newSelection);
    updateSelectedText(newSelection);
  };

  const updateSelectedText = (indices: Set<number>) => {
    // Sort by Y then X to maintain reading order
    const selectedEls = Array.from(indices).map(i => pageElements[i]);
    selectedEls.sort((a, b) => {
      if (Math.abs(a.bbox.y0 - b.bbox.y0) < 10) {
        return a.bbox.x0 - b.bbox.x0;
      }
      return a.bbox.y0 - b.bbox.y0;
    });
    
    const text = selectedEls.map(e => e.text).join(' ');
    const bboxes = selectedEls.map(e => e.bbox);
    
    // Calculate the bounding box of the selection
    let selectionRect = undefined;
    if (bboxes.length > 0) {
      const x0 = Math.min(...bboxes.map(b => b.x0));
      const y0 = Math.min(...bboxes.map(b => b.y0));
      const x1 = Math.max(...bboxes.map(b => b.x1));
      const y1 = Math.max(...bboxes.map(b => b.y1));
      selectionRect = {
        x0, y0, x1, y1,
        width: x1 - x0,
        height: y1 - y0
      };
    }

    onSelectionChange({ text, bboxes, page: currentPage.pageNumber, selectionRect });
  };

  return (
    <div className="flex flex-col h-full bg-gray-100">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-2 bg-white border-b shrink-0">
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setCurrentPageIndex(Math.max(0, currentPageIndex - 1))}
            disabled={currentPageIndex === 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium">
            Page {currentPageIndex + 1} of {pages.length}
          </span>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setCurrentPageIndex(Math.min(pages.length - 1, currentPageIndex + 1))}
            disabled={currentPageIndex === pages.length - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-xs text-gray-500 w-12 text-center">{Math.round(zoom * 100)}%</span>
          <Button variant="ghost" size="sm" onClick={() => setZoom(Math.min(3, zoom + 0.1))}>
            <ZoomIn className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1 overflow-auto p-4 flex justify-center bg-gray-200/50">
        <div 
          className="relative shadow-lg bg-white select-none"
          style={{ 
            width: currentPage.width * zoom, 
            height: currentPage.height * zoom,
            cursor: 'crosshair'
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Content Container - Scaled */}
          <div 
            ref={containerRef}
            className="absolute top-0 left-0 origin-top-left"
            style={{ 
              width: currentPage.width,
              height: currentPage.height,
              transform: `scale(${zoom})` 
            }}
          >
            {/* Background Image */}
            <img 
              src={currentPage.image} 
              alt={`Page ${currentPageIndex + 1}`}
              className="absolute inset-0 w-full h-full pointer-events-none" 
            />

            {/* Detected Fields Overlay (Interactive) */}
            {pageDetectedFields.map((field) => field.bbox && (
              <ResizableBox
                key={field.id}
                bbox={field.bbox}
                isSelected={false} // Could track selection if needed
                zoom={zoom}
                onChange={(newBbox) => onFieldUpdate?.(field.id!, { bbox: newBbox })}
              />
            ))}

            {/* OCR Overlay */}
            {pageElements.map((el, idx) => (
              <div
                key={idx}
                className={cn(
                  "absolute flex items-center justify-center border border-transparent hover:border-blue-400 hover:bg-blue-50/30 cursor-pointer transition-colors rounded-sm",
                  selectedIndices.has(idx) && "bg-yellow-300/50 border-yellow-500"
                )}
                style={{
                  left: el.bbox.x0,
                  top: el.bbox.y0,
                  width: el.bbox.width,
                  height: el.bbox.height,
                  fontSize: `${el.bbox.height * 0.8}px`,
                  lineHeight: 1,
                  color: 'transparent',
                }}
                onMouseDown={(e) => toggleElementSelection(idx, e)}
              >
              </div>
            ))}

            {/* Drag Selection Box */}
            {dragRect && (
              <div
                className="absolute border-2 border-blue-500 bg-blue-200/30 z-50 pointer-events-none"
                style={{
                  left: dragRect.x,
                  top: dragRect.y,
                  width: dragRect.w,
                  height: dragRect.h
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
