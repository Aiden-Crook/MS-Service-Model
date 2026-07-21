import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formsApi, FormSummary, CreateFormRequest, UpdateFormRequest } from '@/lib/forms-service';

export function useForms() {
  const queryClient = useQueryClient();

  const formsQuery = useQuery({
    queryKey: ['forms'],
    queryFn: () => formsApi.getUserForms(),
  });

  const createFormMutation = useMutation({
    mutationFn: (data: CreateFormRequest) => formsApi.createForm(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
    },
  });

  const updateFormMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateFormRequest }) => 
      formsApi.updateForm(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
    },
  });

  const deleteFormMutation = useMutation({
    mutationFn: (id: string) => formsApi.deleteForm(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });

  const togglePublishMutation = useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) => 
      formsApi.updateForm(id, { isPublished }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
    },
  });

  return {
    forms: formsQuery.data || [],
    isLoading: formsQuery.isLoading,
    error: formsQuery.error,
    createForm: createFormMutation.mutateAsync,
    updateForm: updateFormMutation.mutateAsync,
    deleteForm: deleteFormMutation.mutateAsync,
    togglePublish: togglePublishMutation.mutateAsync,
  };
}
