import React from 'react';
import { useDebug } from './DebugContext';
import { FormDebugLayer } from './FormDebugLayer';
import { cn } from '@/lib/utils';

interface FormLayoutProps {
  children: React.ReactNode;
  debugProps?: {
    values?: any;
    errors?: any;
    isSubmitting?: boolean;
    version?: string;
  };
  className?: string;
  style?: React.CSSProperties;
  showDebug?: boolean;
}

export function FormLayout({ children, debugProps, className, style, showDebug = true }: FormLayoutProps) {
  const { isEnabled, layoutMode } = useDebug();
  const showSidePanel = isEnabled && layoutMode === 'side-panel' && showDebug;

  return (
    <div className={cn("flex flex-col", className)} style={style}>
       <div className="flex-1 flex flex-row relative">
           {/* Main Content Area */}
           <div className="flex-1 min-w-0 transition-all duration-300">
               {children}
           </div>
           
           {/* Side Column - "Immediately to its right", "Spacing 15-20px" */}
           {/* We use margin-left for spacing. width controls visibility. */}
           <div 
             className={cn(
               "transition-all duration-300 ease-in-out border-l bg-slate-50",
               showSidePanel ? "w-[400px] opacity-100" : "w-0 opacity-0 overflow-hidden border-none"
             )}
           >
              {/* Sticky container so it stays in view while scrolling long forms */}
              <div className="h-full w-[400px] sticky top-0 overflow-hidden">
                  {/* Only mount when active to prevent layout thrashing, or keep mounted but hidden? 
                      Mounting conditionally is safer for performance if heavy. */}
                  {showSidePanel && (
                      <FormDebugLayer 
                        embedded={true}
                        values={debugProps?.values}
                        errors={debugProps?.errors}
                        isSubmitting={debugProps?.isSubmitting}
                      />
                  )}
              </div>
           </div>
       </div>

       {/* Floating Bubble/Window (Rendered when NOT in side-panel mode) */}
      {(showDebug && !showSidePanel) && (
         <FormDebugLayer 
            embedded={false} 
            values={debugProps?.values}
            errors={debugProps?.errors}
            isSubmitting={debugProps?.isSubmitting}
            version={debugProps?.version}
          />
      )}
    </div>
  );
}
