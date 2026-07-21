'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { WorkflowDefinition } from '@/types/workflow';
import { WorkflowAction, WorkflowActionType } from '@/types/form-builder';
import { workflowDefinitionService } from '@/services/workflow-definition.service';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Save, Play } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { WorkflowSidebar } from '@/components/form-builder/WorkflowSidebar';
import { WorkflowPropertiesPanel } from '@/components/form-builder/WorkflowPropertiesPanel';
import { WorkflowTestDialog } from '@/components/form-builder/WorkflowTestDialog';
import dynamic from 'next/dynamic';
import { WorkflowAddContext } from '@/components/form-builder/WorkflowCanvas';
import { ScheduleConfig } from '@/components/form-builder/workflow-config';

const WorkflowCanvas = dynamic(() => import('@/components/form-builder/WorkflowCanvas').then(mod => mod.WorkflowCanvas), {
  loading: () => <div className="flex-1 flex items-center justify-center bg-slate-50">Loading Workflow Editor...</div>,
  ssr: false
});

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { X, Zap } from 'lucide-react';

// Helper functions
const insertActionIntoTree = (
  actions: WorkflowAction[],
  parentId: string,
  newAction: WorkflowAction,
  index: number,
  branch?: 'true' | 'false'
): WorkflowAction[] => {
  return actions.map(action => {
    if (action.id === parentId) {
      if (branch === 'false') {
        const children = [...(action.elseChildren || [])];
        children.splice(index, 0, newAction);
        return { ...action, elseChildren: children };
      } else {
         const children = [...(action.children || [])];
         children.splice(index, 0, newAction);
         return { ...action, children };
      }
    }
    
    return {
      ...action,
      children: action.children ? insertActionIntoTree(action.children, parentId, newAction, index, branch) : undefined,
      elseChildren: action.elseChildren ? insertActionIntoTree(action.elseChildren, parentId, newAction, index, branch) : undefined
    };
  });
};

const findActionById = (actions: WorkflowAction[], id: string): WorkflowAction | undefined => {
  for (let idx = 0; idx < actions.length; idx++) {
    const action = actions[idx];
    if (action.id === id) return action;
    if (action.children) {
      const found = findActionById(action.children, id);
      if (found) return found;
    }
    if (action.elseChildren) {
      const found = findActionById(action.elseChildren, id);
      if (found) return found;
    }
  }
  return undefined;
};

const removeActionFromTree = (actions: WorkflowAction[], actionId: string): WorkflowAction[] => {
  return actions
    .filter(a => a.id !== actionId)
    .map(a => ({
      ...a,
      children: a.children ? removeActionFromTree(a.children, actionId) : undefined,
      elseChildren: a.elseChildren ? removeActionFromTree(a.elseChildren, actionId) : undefined
    }));
};

const updateActionInTree = (actions: WorkflowAction[], updatedAction: WorkflowAction): WorkflowAction[] => {
  return actions.map(action => {
    if (action.id === updatedAction.id) return updatedAction;
    return {
      ...action,
      children: action.children ? updateActionInTree(action.children, updatedAction) : undefined,
      elseChildren: action.elseChildren ? updateActionInTree(action.elseChildren, updatedAction) : undefined
    };
  });
};

interface StandaloneWorkflowBuilderProps {
    workflowId: string;
}

export function StandaloneWorkflowBuilder({ workflowId }: StandaloneWorkflowBuilderProps) {
    const [workflow, setWorkflow] = useState<WorkflowDefinition | null>(null);
    const [selectedActionId, setSelectedActionId] = useState<string | null>(null);
    const [isTestDialogOpen, setIsTestDialogOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const { toast } = useToast();

    useEffect(() => {
        loadWorkflow();
    }, [workflowId]);

    const loadWorkflow = async () => {
        try {
            const data = await workflowDefinitionService.get(workflowId);
            setWorkflow(data);
        } catch (error) {
            toast({ title: 'Error', description: 'Failed to load workflow', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!workflow) return;
        try {
            await workflowDefinitionService.update(workflow.id, {
                steps: workflow.steps,
                name: workflow.name,
                triggerType: workflow.triggerType,
                isActive: workflow.isActive
            });
            toast({ title: 'Success', description: 'Workflow saved' });
        } catch (error) {
            toast({ title: 'Error', description: 'Failed to save workflow', variant: 'destructive' });
        }
    };

    const handleAddAction = (type: WorkflowActionType, context?: WorkflowAddContext) => {
        if (!workflow) return;
        
        const newAction: WorkflowAction = {
            id: `act-${Date.now()}`,
            type,
            config: { title: type.replace(/_/g, ' ') }
        };

        let newSteps = [...workflow.steps];
        if (context && context.parentId) {
            newSteps = insertActionIntoTree(newSteps, context.parentId, newAction, context.index, context.branch);
        } else {
            // Add to root
            const index = context ? context.index : newSteps.length;
            newSteps.splice(index, 0, newAction);
        }

        setWorkflow({ ...workflow, steps: newSteps });
        setSelectedActionId(newAction.id);
    };

    const handleUpdateAction = (updatedAction: WorkflowAction) => {
        if (!workflow) return;
        const newSteps = updateActionInTree(workflow.steps, updatedAction);
        setWorkflow({ ...workflow, steps: newSteps });
    };

    const handleDeleteAction = (actionId: string) => {
        if (!workflow) return;
        const newSteps = removeActionFromTree(workflow.steps, actionId);
        setWorkflow({ ...workflow, steps: newSteps });
        if (selectedActionId === actionId) setSelectedActionId(null);
    };

    const selectedAction = workflow ? findActionById(workflow.steps, selectedActionId || '') : undefined;

    if (loading) return <div>Loading...</div>;
    if (!workflow) return <div>Workflow not found</div>;

    return (
        <div className="flex flex-col h-screen bg-slate-50">
            {/* Header */}
            <div className="h-14 border-b bg-white flex items-center px-4 justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.push('/admin/workflows')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <h1 className="font-semibold text-lg">{workflow.name}</h1>
                </div>
                <div className="flex gap-2">
                    <div className="flex items-center space-x-2 mr-4 bg-white p-2 rounded-md border">
                        <Switch
                            id="workflow-active"
                            checked={workflow.isActive}
                            onCheckedChange={(checked) => setWorkflow({ ...workflow, isActive: checked })}
                        />
                        <Label htmlFor="workflow-active" className="cursor-pointer">
                            {workflow.isActive ? 'Active' : 'Inactive'}
                        </Label>
                    </div>
                    <Button variant="outline" onClick={() => setIsTestDialogOpen(true)}>
                        <Play className="mr-2 h-4 w-4" />
                        Test
                    </Button>
                    <Button onClick={handleSave}>
                        <Save className="mr-2 h-4 w-4" />
                        Save
                    </Button>
                </div>
            </div>

            {/* Editor */}
            <div className="flex-1 flex overflow-hidden">
                <WorkflowSidebar />
                <div className="flex-1 relative">
                    <WorkflowCanvas 
                        actions={workflow.steps}
                        onActionSelect={setSelectedActionId}
                        onAddAction={handleAddAction}
                        onActionUpdate={handleUpdateAction}
                        onActionDelete={handleDeleteAction}
                    />
                </div>
                {selectedActionId === 'trigger' && (
                  <div className="w-96 border-l bg-white h-full flex flex-col shadow-xl z-10">
                    <div className="p-4 border-b flex items-center justify-between bg-gray-50">
                      <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                        <Zap className="h-4 w-4 text-yellow-500" />
                        Trigger Properties
                      </h3>
                      <Button variant="ghost" size="icon" onClick={() => setSelectedActionId(null)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="p-6 space-y-6">
                      <div className="space-y-2">
                        <Label>Trigger Type</Label>
                        <Select 
                          value={workflow.triggerType} 
                          onValueChange={(val: any) => setWorkflow({ ...workflow, triggerType: val })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select trigger type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="manual">Manual</SelectItem>
                            <SelectItem value="schedule">Schedule</SelectItem>
                            <SelectItem value="webhook">Webhook</SelectItem>
                            <SelectItem value="form_submission">Form Submission</SelectItem>
                            <SelectItem value="api">API Call</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-gray-500 mt-1">
                          Determines how this workflow will be initiated.
                        </p>
                      </div>

                      {/* Manual Trigger Config */}
                      {workflow.triggerType === 'manual' && (
                        <div className="p-4 bg-blue-50 text-blue-800 rounded-md text-sm">
                          This workflow can be triggered manually from the dashboard or by other users with permission.
                        </div>
                      )}

                      {/* Webhook Trigger Config */}
                      {workflow.triggerType === 'webhook' && (
                        <div className="space-y-4">
                           <div className="space-y-2">
                             <Label>Webhook URL</Label>
                             <div className="p-2 bg-gray-100 rounded border font-mono text-xs break-all">
                               {`${window.location.origin}/api/v1/webhooks/${workflow.id}`}
                             </div>
                             <p className="text-xs text-gray-500">
                               Send a POST request to this URL to trigger the workflow.
                             </p>
                           </div>
                        </div>
                      )}
                      
                      {/* Schedule Trigger Config */}
                      {workflow.triggerType === 'schedule' && (
                        <div className="space-y-4">
                           <ScheduleConfig 
                              value={workflow.triggerConfig || { cron: '', timezone: '' }}
                              onChange={(val) => setWorkflow({ ...workflow, triggerConfig: val })}
                           />
                        </div>
                      )}

                    </div>
                  </div>
                )}
                {selectedAction && (
                    <WorkflowPropertiesPanel 
                        action={selectedAction}
                        onChange={handleUpdateAction}
                        onDelete={handleDeleteAction}
                        onClose={() => setSelectedActionId(null)}
                        variables={[]} 
                        fields={[]}
                        integrations={[]}
                        onCreateIntegration={() => {}}
                    />
                )}
            </div>
            
            {workflow && (
                <WorkflowTestDialog 
                    isOpen={isTestDialogOpen} 
                    onClose={() => setIsTestDialogOpen(false)}
                    workflow={{ 
                        ...workflow, 
                        actions: workflow.steps,
                        enabled: workflow.isActive,
                        trigger: { type: workflow.triggerType as any, config: workflow.triggerConfig }
                    } as any}
                    fields={[]}
                />
            )}
        </div>
    );
}
