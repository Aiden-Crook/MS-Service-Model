'use client';

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Bot, ChevronUp, ChevronDown } from 'lucide-react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';

const AIChatPanel = dynamic(() => import('./AIChatPanel').then(mod => mod.AIChatPanel), {
  loading: () => <div className="h-full flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>,
  ssr: false
});

interface AIBubbleProps {
  isMinimized?: boolean;
  onToggleMinimize?: () => void;
}

export function AIBubble({ isMinimized = false, onToggleMinimize }: AIBubbleProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Keyboard shortcut (Ctrl/Cmd + Shift + A)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'A') {
        e.preventDefault();
        setIsExpanded(prev => !prev);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div 
      className={cn(
        "fixed bottom-0 left-1/2 transform -translate-x-1/2 z-50 transition-all duration-300 ease-in-out shadow-[0_-5px_20px_-5px_rgba(0,0,0,0.1)] border border-b-0 border-border bg-background rounded-t-xl overflow-hidden flex flex-col",
        isExpanded ? "h-[600px]" : "h-12"
      )}
      style={{ width: '600px', maxWidth: 'calc(100vw - 40px)' }}
    >
      {/* Header Bar */}
      <div 
        className="flex items-center justify-between px-4 h-12 bg-muted/50 cursor-pointer hover:bg-muted/80 transition-colors border-b border-border shrink-0 select-none"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center space-x-3">
          <div className="p-1 bg-primary/10 rounded-md">
            <Bot className="h-4 w-4 text-primary" />
          </div>
          <span className="font-medium text-sm">AI Form Assistant</span>
          {!isExpanded && <span className="text-xs text-muted-foreground hidden sm:inline-block ml-2">Click to open</span>}
        </div>
        
        <div className="flex items-center space-x-2">
          <span className="text-[10px] text-muted-foreground bg-background/50 px-2 py-0.5 rounded border border-border/50 hidden sm:inline-block">
             ⌘+Shift+A
          </span>
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className={cn(
        "flex-1 bg-background w-full overflow-hidden flex flex-col relative",
        !isExpanded && "hidden"
      )}>
        <AIChatPanel isInBubble={true} />
      </div>
    </div>
  );
}
