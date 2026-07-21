import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { foldersApi, FolderSummary } from '@/lib/folders-api';

export function useFolders() {
  const queryClient = useQueryClient();

  const foldersQuery = useQuery({
    queryKey: ['folders'],
    queryFn: () => foldersApi.getUserFolders(),
  });

  const createFolderMutation = useMutation({
    mutationFn: (data: { name: string }) => foldersApi.createFolder(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });

  const updateFolderMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string } }) => 
      foldersApi.updateFolder(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });

  const deleteFolderMutation = useMutation({
    mutationFn: (id: string) => foldersApi.deleteFolder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });

  const moveFormToFolderMutation = useMutation({
    mutationFn: ({ formId, folderId }: { formId: string; folderId: string | null }) => 
      foldersApi.moveFormToFolder(formId, folderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms'] });
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });

  return {
    folders: foldersQuery.data || [],
    isLoading: foldersQuery.isLoading,
    error: foldersQuery.error,
    createFolder: createFolderMutation.mutateAsync,
    updateFolder: updateFolderMutation.mutateAsync,
    deleteFolder: deleteFolderMutation.mutateAsync,
    moveFormToFolder: moveFormToFolderMutation.mutateAsync,
  };
}
