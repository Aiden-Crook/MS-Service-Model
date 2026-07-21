import React from 'react';
import { ActionConfigProps } from './types';

export function WaitForApprovalConfig({ action, onChange, variables }: ActionConfigProps) {
  return (
    <div className="space-y-4">
      <div className="p-3 bg-yellow-50 text-yellow-800 rounded-md text-sm border border-yellow-200">
        <p>
          This action pauses the workflow execution until an approval is received.
        </p>
        <p className="mt-2">
            It will wait for the most recent approval request created in the workflow.
        </p>
      </div>
    </div>
  );
}
