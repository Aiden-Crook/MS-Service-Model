'use client';

import * as React from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDepartment, Department } from '@/components/DepartmentProvider';

export function DepartmentSelector({ className }: { className?: string }) {
  const { department, setDepartment } = useDepartment();

  return (
    <div className={className}>
      <Select
        value={department}
        onValueChange={(value) => setDepartment(value as Department)}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select Department" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="default">Default Theme</SelectItem>
          <SelectItem value="qld">QLD Government</SelectItem>
          <SelectItem value="nsw">NSW Government</SelectItem>
          <SelectItem value="nt">Northern Territory</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
