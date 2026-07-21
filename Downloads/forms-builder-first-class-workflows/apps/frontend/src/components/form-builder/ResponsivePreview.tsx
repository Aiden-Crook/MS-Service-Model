'use client';

import { useState } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ResponsivePreviewProps {
  children: React.ReactNode;
}

type DeviceMode = 'desktop' | 'tablet' | 'mobile';

const DEVICE_SIZES = {
  desktop: { width: '100%', height: '100%', label: 'Desktop' },
  tablet: { width: '768px', height: '1024px', label: 'Tablet' },
  mobile: { width: '375px', height: '667px', label: 'Mobile' },
};

export function ResponsivePreview({ children }: ResponsivePreviewProps) {
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  if (!isPreviewMode) {
    return (
      <>
        {children}
        <button
          onClick={() => setIsPreviewMode(true)}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-white border-2 border-gray-300 rounded-full px-4 py-2 shadow-lg hover:shadow-xl transition-all z-40 flex items-center space-x-2"
        >
          <Monitor className="h-4 w-4" />
          <span className="text-sm font-medium">Preview Responsive</span>
        </button>
      </>
    );
  }

  const currentSize = DEVICE_SIZES[deviceMode];

  return (
    <div className="fixed inset-0 bg-gray-900/95 z-50 flex flex-col">
      {/* Toolbar */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-semibold text-gray-700">Responsive Preview</span>
          <span className="text-xs text-gray-500">({currentSize.label})</span>
        </div>

        {/* Device Switcher */}
        <div className="flex items-center space-x-1 bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setDeviceMode('desktop')}
            className={cn(
              'p-2 rounded transition-colors',
              deviceMode === 'desktop'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            )}
            title="Desktop"
          >
            <Monitor className="h-4 w-4" />
          </button>
          <button
            onClick={() => setDeviceMode('tablet')}
            className={cn(
              'p-2 rounded transition-colors',
              deviceMode === 'tablet'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            )}
            title="Tablet"
          >
            <Tablet className="h-4 w-4" />
          </button>
          <button
            onClick={() => setDeviceMode('mobile')}
            className={cn(
              'p-2 rounded transition-colors',
              deviceMode === 'mobile'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            )}
            title="Mobile"
          >
            <Smartphone className="h-4 w-4" />
          </button>
        </div>

        <button
          onClick={() => setIsPreviewMode(false)}
          className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-sm font-medium transition-colors"
        >
          Exit Preview
        </button>
      </div>

      {/* Preview Area */}
      <div className="flex-1 flex items-center justify-center p-8 overflow-auto">
        <div
          className={cn(
            'bg-white shadow-2xl transition-all duration-300 overflow-auto',
            deviceMode === 'mobile' && 'rounded-[2.5rem] border-[14px] border-gray-800',
            deviceMode === 'tablet' && 'rounded-xl border-8 border-gray-700',
            deviceMode === 'desktop' && 'rounded-lg'
          )}
          style={{
            width: currentSize.width,
            height: currentSize.height,
            maxWidth: '100%',
            maxHeight: '100%',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
