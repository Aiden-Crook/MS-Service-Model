'use client';

import React, { useEffect } from 'react';
import ReactDOM from 'react-dom';
import '../plugins/registry'; // Import built-in plugins

// Global registry for plugins
if (typeof window !== 'undefined') {
  (window as any).pluginRegistry = (window as any).pluginRegistry || {};
  (window as any).registerPlugin = (key: string, impl: any) => {
    console.log(`Registering plugin: ${key}`);
    (window as any).pluginRegistry[key] = impl;
    window.dispatchEvent(new CustomEvent(`plugin-loaded-${key}`, { detail: impl }));
  };
}

export function PluginRuntimeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window !== 'undefined') {
        // Expose React and ReactDOM globally for plugins
        (window as any).React = React;
        (window as any).ReactDOM = ReactDOM;
        console.log('Plugin Runtime Initialized');
    }
  }, []);

  return <>{children}</>;
}
