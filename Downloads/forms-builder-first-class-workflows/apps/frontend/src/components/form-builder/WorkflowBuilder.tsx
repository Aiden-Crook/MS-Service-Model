import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { CollaborativeCursors } from '@/components/form-builder/CollaborativeCursors';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { FormWorkflow, WorkflowTrigger, WorkflowAction, WorkflowActionType, FormField } from '@/types/form-builder';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2, Edit2, ArrowLeft, Zap, GripVertical, ChevronRight, MousePointerClick, Play, GitFork, Repeat, X, Undo, Redo, AlertTriangle, XCircle } from 'lucide-react';
import { integrationService, Integration } from '@/services/integration.service';
import { IntegrationDialog } from '@/components/admin/IntegrationDialog';
import { WorkflowSidebar } from './WorkflowSidebar';
import { WorkflowPropertiesPanel } from './WorkflowPropertiesPanel';
import { WorkflowTestDialog } from './WorkflowTestDialog';
import dynamic from 'next/dynamic';
import { WorkflowAddContext } from './WorkflowCanvas';
import { useToast } from '@/components/ui/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { VariableUsageError, variableValidationService } from '@/services/variable-validation.service';

const WorkflowCanvas = dynamic(() => import('./WorkflowCanvas').then(mod => mod.WorkflowCanvas), {
  loading: () => <div className="flex-1 flex items-center justify-center bg-slate-50">Loading Workflow Editor...</div>,
  ssr: false
});

const SYSTEM_VARIABLES = [
  { name: 'organization.name', label: 'Organization Name', type: 'string', source: 'system' },
  { name: 'organization.phoneNumber', label: 'Organization Phone', type: 'string', source: 'system' },
  { name: 'organization.email', label: 'Organization Email', type: 'string', source: 'system' },
  { name: 'organization.supportEmail', label: 'Organization Support Email', type: 'string', source: 'system' },
  { name: 'tenant.name', label: 'Tenant Name', type: 'string', source: 'system' },
  { name: 'tenant.phoneNumber', label: 'Tenant Phone', type: 'string', source: 'system' },
  { name: 'tenant.email', label: 'Tenant Email', type: 'string', source: 'system' },
  { name: 'tenant.supportEmail', label: 'Tenant Support Email', type: 'string', source: 'system' },
  { name: 'user.name', label: 'User Name', type: 'string', source: 'system' },
  { name: 'user.email', label: 'User Email', type: 'string', source: 'system' },
];

// Helper functions for tree manipulation
const insertActionIntoTree = (
  actions: WorkflowAction[],
  parentId: string,
  newAction: WorkflowAction,
  index: number,
  branch?: 'true' | 'false'
): WorkflowAction[] => {
  return actions.map(action => {
    if (action.id === parentId) {
      // Found the parent container action
      if (branch === 'false') {
        const children = [...(action.elseChildren || [])];
        children.splice(index, 0, newAction);
        return { ...action, elseChildren: children };
      } else {
         // Loop or Condition True branch (default to children)
         const children = [...(action.children || [])];
         children.splice(index, 0, newAction);
         return { ...action, children };
      }
    }
    
    // Recurse
    return {
      ...action,
      children: action.children ? insertActionIntoTree(action.children, parentId, newAction, index, branch) : undefined,
      elseChildren: action.elseChildren ? insertActionIntoTree(action.elseChildren, parentId, newAction, index, branch) : undefined
    };
  });
};

const findContainer = (id: string, items: WorkflowAction[], parentId: string = 'root'): string | undefined => {
  // Check if the id is a container itself
  if (id === 'root' || id.startsWith('branch-')) return id;

  // Check if item is in current list
  if (items.find(i => i.id === id)) {
    return parentId;
  }

  // Check children
  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    if (item.children) {
      const found = findContainer(id, item.children, `branch-${item.id}-true`);
      if (found) return found;
    }
    if (item.elseChildren) {
      const found = findContainer(id, item.elseChildren, `branch-${item.id}-false`);
      if (found) return found;
    }
  }
  return undefined;
};

const getActionsInContainer = (containerId: string, rootActions: WorkflowAction[]): WorkflowAction[] => {
  if (containerId === 'root') return rootActions;
  
  const match = containerId.match(/branch-(.+)-(true|false)/);
  if (!match) return [];
  
  const [, actionId, branch] = match;
  const action = findActionById(rootActions, actionId);
  if (!action) return [];
  
  return branch === 'true' ? (action.children || []) : (action.elseChildren || []);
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

const updateContainerActions = (
  rootActions: WorkflowAction[], 
  containerId: string, 
  newActions: WorkflowAction[]
): WorkflowAction[] => {
  if (containerId === 'root') return newActions;

  const match = containerId.match(/branch-(.+)-(true|false)/);
  if (!match) return rootActions;
  
  const [, actionId, branch] = match;
  
  return rootActions.map(action => {
    if (action.id === actionId) {
      return {
        ...action,
        [branch === 'true' ? 'children' : 'elseChildren']: newActions
      };
    }
    if (action.children) {
      return { ...action, children: updateContainerActions(action.children, containerId, newActions) };
    }
    if (action.elseChildren) {
      return { ...action, elseChildren: updateContainerActions(action.elseChildren, containerId, newActions) };
    }
    return action;
  });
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

const cloneAction = (action: WorkflowAction): WorkflowAction => {
  const newId = `act-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  return {
    ...action,
    id: newId,
    children: action.children ? action.children.map(cloneAction) : undefined,
    elseChildren: action.elseChildren ? action.elseChildren.map(cloneAction) : undefined
  };
};

export function WorkflowBuilder() {
  const { state, addWorkflow, updateWorkflow, deleteWorkflow, undo, redo, canUndo, canRedo } = useFormBuilder();
  const { users, isConnected, updateMyPresence, myId } = useCollaborativeContext() || { users: [], isConnected: false, updateMyPresence: () => {}, myId: null };
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  
  const [validationErrors, setValidationErrors] = useState<VariableUsageError[]>([]);

  // Derive editingId directly from URL search params
  const editingId = searchParams?.get('workflowId') || null;

  // Helper to update URL when editingId changes
  const setEditingId = useCallback((id: string | null) => {
    const params = new URLSearchParams(searchParams?.toString());
    if (id) {
      params.set('workflowId', id);
    } else {
      params.delete('workflowId');
    }
    router.replace(`${pathname}?${params.toString()}`);
  }, [searchParams, pathname, router]);

  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [isIntegrationDialogOpen, setIsIntegrationDialogOpen] = useState(false);
  const [isTestDialogOpen, setIsTestDialogOpen] = useState(false);
  const [integrationDialogType, setIntegrationDialogType] = useState('salesforce');
  const [nameInput, setNameInput] = useState('');
  const [clipboardAction, setClipboardAction] = useState<WorkflowAction | null>(null);
  const [workflowToDelete, setWorkflowToDelete] = useState<string | null>(null);
  const [actionToDelete, setActionToDelete] = useState<string | null>(null);

  // Sync selection with presence
  useEffect(() => {
    if (isConnected && updateMyPresence) {
      updateMyPresence({ selection: selectedActionId || undefined });
    }
  }, [selectedActionId, isConnected, updateMyPresence]);

  useEffect(() => {
    integrationService.getIntegrations().then(setIntegrations).catch(console.error);
  }, []);

  const activeWorkflow = state.schema.workflows?.find(w => w.id === editingId);
  
  useEffect(() => {
    if (activeWorkflow) {
      setNameInput(activeWorkflow.name);
    }
  }, [activeWorkflow?.id, activeWorkflow?.name]);

  const validateTrigger = (type: string, currentWorkflowId?: string) => {
     if (type === 'form_submit') {
        const existing = state.schema.workflows?.find(w => w.trigger.type === 'form_submit' && w.id !== currentWorkflowId);
        if (existing) {
           return "A workflow with 'Form Submitted' trigger already exists. Only one is allowed.";
        }
     }
     return null;
  };

  const handleAddWorkflow = () => {
    let defaultTriggerType = 'form_submit';
    if (validateTrigger('form_submit')) {
        defaultTriggerType = 'field_change';
    }

    const newWorkflow: FormWorkflow = {
      id: `wf-${Date.now()}`,
      name: 'New Workflow',
      enabled: true,
      trigger: {
        type: defaultTriggerType as any,
        config: {}
      },
      actions: []
    };
    
    addWorkflow(newWorkflow);
    setEditingId(newWorkflow.id);
  };

  const selectedAction = activeWorkflow && selectedActionId && selectedActionId !== 'trigger'
    ? (findActionById(activeWorkflow.actions, selectedActionId) || null) 
    : null;

  const handleUpdateWorkflow = (updated: FormWorkflow) => {
    try {
      updateWorkflow(updated.id, updated);
    } catch (error) {
      console.error("Failed to update workflow", error);
      toast({
        title: "Error",
        description: "Failed to update workflow",
        variant: "destructive"
      });
    }
  };

  const insertAfterSelected = useCallback((actionToInsert: WorkflowAction) => {
    if (!activeWorkflow) return;

    if (!selectedActionId || selectedActionId === 'trigger') {
        // Append to root
        const newActions = [...activeWorkflow.actions, actionToInsert];
        handleUpdateWorkflow({ ...activeWorkflow, actions: newActions });
        return;
    }

    const containerId = findContainer(selectedActionId, activeWorkflow.actions);
    const safeContainerId = containerId || 'root';
    const containerActions = getActionsInContainer(safeContainerId, activeWorkflow.actions);
    const index = containerActions.findIndex(a => a.id === selectedActionId);
    
    if (index === -1) return;

    const targetIndex = index + 1;

    if (safeContainerId === 'root') {
        const newActions = [...activeWorkflow.actions];
        newActions.splice(targetIndex, 0, actionToInsert);
        handleUpdateWorkflow({ ...activeWorkflow, actions: newActions });
    } else {
        const match = safeContainerId.match(/branch-(.+)-(true|false)/);
        if (match) {
            const [, parentId, branch] = match;
             const newActions = insertActionIntoTree(
                activeWorkflow.actions,
                parentId,
                actionToInsert,
                targetIndex,
                branch as 'true' | 'false'
            );
            handleUpdateWorkflow({ ...activeWorkflow, actions: newActions });
        }
    }
  }, [activeWorkflow, selectedActionId, handleUpdateWorkflow]);

  useEffect(() => {
    if (state.schema) {
      try {
        const errors = variableValidationService.validateSchema(state.schema);
        if (activeWorkflow) {
          const filtered = errors.filter(e => e.location.includes(`Workflow: ${activeWorkflow.name}`));
          setValidationErrors(filtered);
        } else {
          setValidationErrors(errors);
        }
      } catch (e) {
        console.error('Variable validation failed:', e);
      }
    }
  }, [state.schema, activeWorkflow]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if input is focused
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (!activeWorkflow) return;

      // Delete
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedActionId && selectedActionId !== 'trigger') {
          handleDeleteAction(selectedActionId);
          toast({ title: "Action deleted" });
        }
      }

      // Copy (Ctrl+C or Cmd+C)
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        if (selectedAction) {
          setClipboardAction(selectedAction);
          toast({ title: "Copied to clipboard" });
        }
      }

      // Paste (Ctrl+V or Cmd+V)
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        if (clipboardAction) {
          const newAction = cloneAction(clipboardAction);
          insertAfterSelected(newAction);
          toast({ title: "Pasted action" });
        }
      }

      // Clone (Ctrl+D or Cmd+D)
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        if (selectedAction) {
          const newAction = cloneAction(selectedAction);
          insertAfterSelected(newAction);
          toast({ title: "Duplicated action" });
        }
      }

      // Undo (Ctrl+Z or Cmd+Z)
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) {
          undo();
          toast({ title: "Undone" });
        }
      }

      // Redo (Ctrl+Y or Cmd+Y or Ctrl+Shift+Z)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
        e.preventDefault();
        if (canRedo) {
          redo();
          toast({ title: "Redone" });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedActionId, clipboardAction, activeWorkflow, selectedAction, insertAfterSelected, undo, redo, canUndo, canRedo]);

  const handleAddAction = (type: WorkflowActionType, context?: WorkflowAddContext) => {
    if (!activeWorkflow) return;

    const newAction: WorkflowAction = {
      id: `act-${Date.now()}`,
      type: type,
      config: {},
      children: type === 'condition' || type === 'loop' ? [] : undefined,
      elseChildren: type === 'condition' ? [] : undefined
    };

    let newActions: WorkflowAction[];

    if (!context || context.parentId === null) {
      // Add to root
      newActions = [...activeWorkflow.actions];
      const index = context?.index ?? newActions.length;
      newActions.splice(index, 0, newAction);
    } else {
      // Add to child
      newActions = insertActionIntoTree(
        activeWorkflow.actions,
        context.parentId,
        newAction,
        context.index,
        context.branch
      );
    }

    handleUpdateWorkflow({ ...activeWorkflow, actions: newActions });
    setSelectedActionId(newAction.id);
  };

  const handleMoveAction = (actionId: string, context: WorkflowAddContext) => {
    if (!activeWorkflow) return;

    const actionToMove = findActionById(activeWorkflow.actions, actionId);
    if (!actionToMove) return;

    // Cycle detection: Cannot move an action into its own descendant or itself
    const normalizedTargetParentId = context.parentId === null ? 'root' : context.parentId;
    if (normalizedTargetParentId === actionId) return;
    
    if (normalizedTargetParentId !== 'root') {
        const isDescendant = findActionById(actionToMove.children || [], normalizedTargetParentId) ||
                             findActionById(actionToMove.elseChildren || [], normalizedTargetParentId);
        if (isDescendant) {
             return;
        }
    }

    // Find source location to adjust index if needed
    const sourceParentId = findContainer(actionId, activeWorkflow.actions) || 'root';
    const sourceActions = getActionsInContainer(sourceParentId, activeWorkflow.actions);
    const sourceIndex = sourceActions.findIndex(a => a.id === actionId);

    // Remove from old location
    let newActions = removeActionFromTree(activeWorkflow.actions, actionId);

    // Adjust target index if moving within same container and source is before target
    let targetIndex = context.index;

    if (sourceParentId === normalizedTargetParentId && sourceIndex !== -1 && sourceIndex < targetIndex) {
       targetIndex -= 1;
    }

    // Insert into new location
    if (normalizedTargetParentId === 'root') {
       newActions.splice(targetIndex, 0, actionToMove);
    } else {
       newActions = insertActionIntoTree(newActions, normalizedTargetParentId, actionToMove, targetIndex, context.branch);
    }

    handleUpdateWorkflow({ ...activeWorkflow, actions: newActions });
  };

  const executeDeleteAction = (id: string) => {
    if (!activeWorkflow) return;
    const newActions = removeActionFromTree(activeWorkflow.actions, id);
    handleUpdateWorkflow({ ...activeWorkflow, actions: newActions });
    if (selectedActionId === id) setSelectedActionId(null);
    setActionToDelete(null);
    toast({ title: "Action deleted" });
  };

  const handleDeleteAction = (id: string) => {
    if (!activeWorkflow) return;
    const action = findActionById(activeWorkflow.actions, id);
    
    // Check if action has children
    const hasChildren = (action?.children && action.children.length > 0) || 
                        (action?.elseChildren && action.elseChildren.length > 0);

    if (hasChildren) {
      setActionToDelete(id);
    } else {
      executeDeleteAction(id);
    }
  };

  const handleUpdateAction = (updated: WorkflowAction) => {
    if (!activeWorkflow) return;
    const newActions = updateActionInTree(activeWorkflow.actions, updated);
    handleUpdateWorkflow({ ...activeWorkflow, actions: newActions });
  };


  const extractWorkflowVariables = (actions: WorkflowAction[]): any[] => {
    const vars: any[] = [];
    
    actions.forEach(action => {
      // Extract from current action
      if (action.type === 'transform_data' && action.config.variableName) {
        vars.push({
          id: `var-${action.id}`,
          name: action.config.variableName,
          label: `Transform: ${action.config.variableName}`,
          type: 'any',
          source: 'workflow'
        });
      } else if (action.type === 'update_variable' && action.config.name) {
        vars.push({
           id: `var-${action.id}`,
           name: action.config.name,
           label: `Variable: ${action.config.name}`,
           type: 'any',
           source: 'workflow'
        });
      } else if (action.type === 'ai_generate' && action.config.targetVariable) {
        vars.push({
           id: `var-${action.id}`,
           name: action.config.targetVariable,
           label: `AI Output: ${action.config.targetVariable}`,
           type: 'string',
           source: 'workflow'
        });
      } else if (action.type === 'approval_request') {
        // Add approval variables
        vars.push({
          id: `var-${action.id}-token`,
          name: 'approval_token',
          label: 'Approval Token',
          type: 'string',
          source: 'workflow'
        });
        vars.push({
          id: `var-${action.id}-link`,
          name: 'approval_link',
          label: 'Approval Link',
          type: 'string',
          source: 'workflow'
        });
        vars.push({
          id: `var-${action.id}-reject-link`,
          name: 'reject_link',
          label: 'Reject Link',
          type: 'string',
          source: 'workflow'
        });
        vars.push({
          id: `var-${action.id}-id`,
          name: 'approval_id',
          label: 'Approval ID',
          type: 'string',
          source: 'workflow'
        });
      }
      
      // Recurse children
      if (action.children) {
        vars.push(...extractWorkflowVariables(action.children));
      }
      if (action.elseChildren) {
        vars.push(...extractWorkflowVariables(action.elseChildren));
      }
    });
    
    return vars;
  };

  const allFields = useMemo(() => {
    const fields: FormField[] = [];
    state.schema.pages?.forEach((page: any) => {
      page.sections?.forEach((section: any) => {
        section.columns?.forEach((column: any) => {
          column.fields?.forEach((field: any) => {
            fields.push(field);
          });
        });
      });
    });
    return fields;
  }, [state.schema]);
  const workflowVariables = activeWorkflow ? extractWorkflowVariables(activeWorkflow.actions) : [];
  
  const allVariables = [
    ...(state.schema.variables || []).map(v => ({ ...v, label: 'Global Variable', source: 'global' })),
    ...SYSTEM_VARIABLES.map(v => ({ ...v, id: v.name })),
    ...allFields.map(f => ({ 
      id: f.id, 
      name: f.name, 
      label: f.label,
      type: f.type,
      source: 'field'
    })),
    ...workflowVariables
  ];

  if (editingId && activeWorkflow) {
    return (
      <ErrorBoundary>
        <div className="h-full flex flex-col bg-gray-50 overflow-hidden relative">
          {isConnected && (
            <div className="absolute inset-0 z-50 pointer-events-none">
              <CollaborativeCursors />
            </div>
          )}
          {/* Top Navigation Bar */}
          <div className="bg-white border-b px-6 py-3 flex items-center justify-between shrink-0 z-20">
            <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setEditingId(null)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Edit2 className="h-4 w-4 text-gray-500" />
                <input 
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={() => {
                    if (activeWorkflow && nameInput !== activeWorkflow.name) {
                      handleUpdateWorkflow({ ...activeWorkflow, name: nameInput });
                    }
                  }}
                  className="bg-transparent border-none focus:outline-none focus:ring-0 font-semibold text-gray-900 placeholder-gray-400 min-w-[200px]"
                  placeholder="Workflow Name"
                />
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {validationErrors.length > 0 && (
                 <Popover>
                    <PopoverTrigger asChild>
                       <Button variant="ghost" size="sm" className="text-amber-600 hover:text-amber-700 hover:bg-amber-50">
                          <AlertTriangle className="h-4 w-4 mr-2" />
                          {validationErrors.length} Issues
                       </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 max-h-96 overflow-y-auto p-4" align="end">
                       <h4 className="font-semibold mb-2 text-sm">Workflow Issues</h4>
                       <div className="space-y-2">
                          {validationErrors?.map((err, i) => (
                             <div key={i} className="text-sm border-b pb-2 last:border-0">
                                <div className="flex items-center gap-2 font-medium">
                                   {err.severity === 'error' ? <XCircle className="h-3 w-3 text-red-500"/> : <AlertTriangle className="h-3 w-3 text-amber-500"/>}
                                   {err.variableName}
                                </div>
                                <div className="text-xs text-gray-500 mt-1">
                                   {err.errorType === 'undeclared' ? 'Variable not declared' : 'Variable potentially uninitialized'}
                                </div>
                                <div className="text-xs text-gray-400 mt-1 italic">
                                   {err.location}
                                </div>
                             </div>
                          ))}
                       </div>
                    </PopoverContent>
                 </Popover>
              )}
            <div className="flex items-center gap-1 mr-2 border-r pr-4 border-gray-200">
              <Button
                variant="ghost"
                size="icon"
                onClick={undo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
              >
                <Undo className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={redo}
                disabled={!canRedo}
                title="Redo (Ctrl+Y)"
              >
                <Redo className="h-4 w-4" />
              </Button>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setIsTestDialogOpen(true)}
              className="gap-2 text-green-700 hover:text-green-800 hover:bg-green-50 border-green-200"
            >
              <Play className="h-4 w-4" />
              Test Workflow
            </Button>
             <div className="flex items-center gap-2">
              <span className="text-sm text-gray-700">Active</span>
              <Switch 
                checked={activeWorkflow.enabled}
                onCheckedChange={(checked) => handleUpdateWorkflow({ ...activeWorkflow, enabled: checked })}
              />
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex overflow-hidden">
            <WorkflowSidebar onAddAction={(type) => handleAddAction(type)} />

            {/* Canvas Area */}
            <div className="flex-1 relative bg-gray-100/50">
               <WorkflowCanvas 
                   actions={activeWorkflow.actions}
                   onActionSelect={setSelectedActionId}
                   onAddAction={handleAddAction}
                   onMoveAction={handleMoveAction}
                   onActionDelete={handleDeleteAction}
                   onActionUpdate={handleUpdateAction}
                   users={users}
                   myId={myId}
               />
            </div>

            {/* Right Properties Panel */}
            {(() => {
              const lockedBy = users.find(u => u.selection === selectedActionId && u.id !== myId && myId !== null);
              
              if (lockedBy && selectedActionId) {
                return (
                  <div className="w-96 border-l bg-white h-full flex flex-col shadow-xl z-10 items-center justify-center p-6 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center border-4" style={{ borderColor: `${lockedBy.color}40` }}>
                       <div className="w-8 h-8 rounded-full shadow-sm animate-pulse" style={{ backgroundColor: lockedBy.color }} />
                    </div>
                    <div className="space-y-1">
                       <h3 className="font-semibold text-gray-900">Locked by {lockedBy.name}</h3>
                       <p className="text-sm text-gray-500">
                         This action is currently being edited.
                       </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedActionId(null)}>
                        Close
                    </Button>
                  </div>
                );
              }

              if (selectedActionId === 'trigger') {
                return (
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
                        value={activeWorkflow.trigger.type} 
                        onValueChange={(val) => {
                           const error = validateTrigger(val, activeWorkflow.id);
                           if (error) {
                             toast({
                               title: "Invalid Trigger",
                               description: error,
                               variant: "destructive"
                             });
                             return;
                           }
                           handleUpdateWorkflow({ 
                             ...activeWorkflow, 
                             trigger: { ...activeWorkflow.trigger, type: val as any } 
                           });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="form_submit">Form Submitted</SelectItem>
                          <SelectItem value="field_change">Field Changed</SelectItem>
                          <SelectItem value="on_approve">On Approval</SelectItem>
                          <SelectItem value="on_reject">On Rejection</SelectItem>
                          <SelectItem value="page_load">Page Load</SelectItem>
                          <SelectItem value="page_complete">Page Complete</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {activeWorkflow.trigger.type === 'page_complete' && (
                       <div className="space-y-2">
                         <Label>Page</Label>
                         <Select
                            value={activeWorkflow.trigger.config?.pageId}
                            onValueChange={(val) => handleUpdateWorkflow({
                               ...activeWorkflow,
                               trigger: {
                                 ...activeWorkflow.trigger,
                                 config: { ...activeWorkflow.trigger.config, pageId: val }
                               }
                            })}
                         >
                           <SelectTrigger>
                             <SelectValue placeholder="Select a page" />
                           </SelectTrigger>
                           <SelectContent>
                             {state.schema.pages.map(page => (
                               <SelectItem key={page.id} value={page.id}>
                                 {page.title || page.name}
                               </SelectItem>
                             ))}
                           </SelectContent>
                         </Select>
                         <p className="text-xs text-gray-500">
                           Runs when the submitter tries to move past this page. Add a &quot;Wait for Approval&quot; action
                           to pause them here until an approver decides.
                         </p>
                       </div>
                    )}

                    {activeWorkflow.trigger.type === 'field_change' && (
                       <div className="space-y-2">
                         <Label>Watch Field</Label>
                         <Select 
                            value={activeWorkflow.trigger.config?.fieldId}
                            onValueChange={(val) => handleUpdateWorkflow({
                               ...activeWorkflow,
                               trigger: { 
                                 ...activeWorkflow.trigger, 
                                 config: { ...activeWorkflow.trigger.config, fieldId: val }
                               }
                            })}
                         >
                           <SelectTrigger>
                             <SelectValue placeholder="Select a field" />
                           </SelectTrigger>
                           <SelectContent>
                             {allFields.map(field => (
                               <SelectItem key={field.id} value={field.id}>
                                 {field.label || field.name}
                               </SelectItem>
                             ))}
                           </SelectContent>
                         </Select>
                       </div>
                    )}
                  </div>
               </div>
                );
              }
              
              if (selectedActionId) {
                return (
              <WorkflowPropertiesPanel 
                key={selectedActionId}
                action={selectedAction}
                onChange={handleUpdateAction}
                onDelete={handleDeleteAction}
                onClose={() => setSelectedActionId(null)}
                variables={allVariables}
                fields={allFields}
                integrations={integrations}
                onCreateIntegration={(type) => {
                  setIntegrationDialogType(type);
                  setIsIntegrationDialogOpen(true);
                }}
              />
                );
              }
              
              return null;
            })()}
        </div>
        
        {/* Test Dialog */}
        {isTestDialogOpen && (
          <WorkflowTestDialog 
            isOpen={isTestDialogOpen}
            onClose={() => setIsTestDialogOpen(false)}
            workflow={activeWorkflow}
            fields={allFields}
            schema={state.schema}
          />
        )}

        {/* Integration Dialog */}
        <IntegrationDialog
          open={isIntegrationDialogOpen}
          onOpenChange={setIsIntegrationDialogOpen}
          onSuccess={() => {
            integrationService.getIntegrations().then(setIntegrations);
          }}
          defaultType={integrationDialogType}
        />

        <AlertDialog open={!!actionToDelete} onOpenChange={(open) => !open && setActionToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Action?</AlertDialogTitle>
              <AlertDialogDescription>
                This action has child actions (nested branches). Deleting it will also delete all its children. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                className="bg-red-600 hover:bg-red-700"
                onClick={() => {
                  if (actionToDelete) {
                    executeDeleteAction(actionToDelete);
                  }
                }}
              >
                Delete Action & Children
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="h-full p-8 bg-gray-50">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Workflows</h1>
            <p className="text-gray-500 mt-1">Manage automation workflows for this form</p>
          </div>
          <Button onClick={handleAddWorkflow} className="gap-2">
            <Plus className="h-4 w-4" />
            Create Workflow
          </Button>
        </div>

        <div className="grid gap-4">
          {state.schema.workflows?.map(workflow => (
            <Card 
              key={workflow.id} 
              className="hover:border-blue-500 cursor-pointer transition-colors"
              onClick={() => setEditingId(workflow.id)}
            >
              <CardContent className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-lg ${workflow.enabled ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-500'}`}>
                    <GitFork className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{workflow.name}</h3>
                    <p className="text-sm text-gray-500">
                      Trigger: {workflow.trigger.type.replace(/_/g, ' ')}
                      {workflow.trigger.type === 'page_complete' && (() => {
                        const page = state.schema.pages.find(p => p.id === workflow.trigger.config?.pageId);
                        return page ? ` (${page.title || page.name})` : ' (page not found)';
                      })()}
                      {' '}• {workflow.actions.length} actions
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={(e) => {
                    e.stopPropagation();
                    setEditingId(workflow.id);
                  }}>
                    <Edit2 className="h-4 w-4 text-gray-500" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={(e) => {
                    e.stopPropagation();
                    setWorkflowToDelete(workflow.id);
                  }} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <ChevronRight className="h-5 w-5 text-gray-300" />
                </div>
              </CardContent>
            </Card>
          ))}

          {(!state.schema.workflows || state.schema.workflows.length === 0) && (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <div className="bg-gray-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <GitFork className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900">No Workflows Yet</h3>
              <p className="text-gray-500 mt-1 mb-4">Create a workflow to automate actions when your form is submitted.</p>
              <Button onClick={handleAddWorkflow} variant="outline">
                Create First Workflow
              </Button>
            </div>
          )}
        </div>

        <AlertDialog open={!!workflowToDelete} onOpenChange={(open) => !open && setWorkflowToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Workflow?</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this workflow? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                className="bg-red-600 hover:bg-red-700"
                onClick={() => {
                  if (workflowToDelete) {
                    deleteWorkflow(workflowToDelete);
                    setWorkflowToDelete(null);
                    toast({ title: "Workflow deleted" });
                  }
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
    </ErrorBoundary>
  );
}
