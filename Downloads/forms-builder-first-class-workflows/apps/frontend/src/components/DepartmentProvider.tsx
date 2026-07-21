'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type Department = 'default' | 'qld' | 'nsw' | 'nt';

interface DepartmentContextType {
  department: Department;
  setDepartment: (dept: Department) => void;
}

const DepartmentContext = createContext<DepartmentContextType | undefined>(undefined);

export function DepartmentProvider({ children }: { children: React.ReactNode }) {
  const [department, setDepartment] = useState<Department>('default');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const savedDept = localStorage.getItem('department') as Department;
    if (savedDept) {
      setDepartment(savedDept);
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    
    localStorage.setItem('department', department);
    
    // Remove all theme classes
    document.documentElement.classList.remove('theme-qld', 'theme-nsw', 'theme-nt');
    
    // Add selected theme class if not default
    if (department !== 'default') {
      document.documentElement.classList.add(`theme-${department}`);
    }
  }, [department, mounted]);

  return (
    <DepartmentContext.Provider value={{ department, setDepartment }}>
      {children}
    </DepartmentContext.Provider>
  );
}

export function useDepartment() {
  const context = useContext(DepartmentContext);
  if (context === undefined) {
    throw new Error('useDepartment must be used within a DepartmentProvider');
  }
  return context;
}
