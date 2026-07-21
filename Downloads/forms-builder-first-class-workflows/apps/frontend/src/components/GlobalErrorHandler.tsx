'use client';

import { useEffect } from 'react';

/**
 * Global error handler for unhandled promise rejections and errors
 * This prevents the app from crashing due to unhandled async errors
 */
export function GlobalErrorHandler() {
  useEffect(() => {
    // Handle unhandled promise rejections
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error('Unhandled promise rejection:', event.reason);
      
      // Prevent the default behavior (which would crash the app)
      event.preventDefault();
      
      // You can add toast notification here if needed
      // toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
    };

    // Handle global errors
    const handleError = (event: ErrorEvent) => {
      console.error('Global error:', event.error);
      
      // Prevent the default behavior
      event.preventDefault();
    };

    // Add event listeners
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('error', handleError);

    // Cleanup
    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('error', handleError);
    };
  }, []);

  return null; // This component doesn't render anything
}
