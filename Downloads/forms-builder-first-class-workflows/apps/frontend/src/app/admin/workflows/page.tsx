'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { workflowDefinitionService } from '@/services/workflow-definition.service';
import { WorkflowDefinition } from '@/types/workflow';
import { useToast } from '@/components/ui/use-toast';

import { RequireFeature } from '@/components/RequireFeature';

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    loadWorkflows();
  }, []);

  const loadWorkflows = async () => {
    try {
      const data = await workflowDefinitionService.list();
      setWorkflows(data);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load workflows',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      const newWorkflow = await workflowDefinitionService.create({
        name: 'Untitled Workflow',
        triggerType: 'manual',
        steps: [],
        isActive: true
      });
      router.push(`/admin/workflows/${newWorkflow.id}`);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to create workflow',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this workflow?')) return;
    try {
      await workflowDefinitionService.delete(id);
      setWorkflows(workflows.filter(w => w.id !== id));
      toast({ title: 'Success', description: 'Workflow deleted' });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete workflow',
        variant: 'destructive',
      });
    }
  };

  return (
    <RequireFeature feature="standaloneWorkflows">
      <div className="container mx-auto py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">Workflows</h1>
            <p className="text-gray-500">Manage your standalone workflows</p>
          </div>
          <Button onClick={handleCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Create Workflow
          </Button>
        </div>

        {loading ? (
          <div>Loading...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {workflows.map((workflow) => (
              <Card key={workflow.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <CardTitle className="flex justify-between items-start">
                    <span>{workflow.name}</span>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/workflows/${workflow.id}`)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-red-500" onClick={() => handleDelete(workflow.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardTitle>
                  <CardDescription>
                    {workflow.triggerType} • {workflow.steps.length} steps
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-end">
                    {/* Add execute button later if needed */}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </RequireFeature>
  );
}
