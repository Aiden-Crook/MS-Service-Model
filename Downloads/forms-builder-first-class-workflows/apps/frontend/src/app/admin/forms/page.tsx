'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  Filter,
  Loader2,
  Upload,
  Folder
} from 'lucide-react';

import { generateId } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import { FormSummary } from '@/lib/forms-service';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useSensor,
  useSensors,
  PointerSensor,
  closestCenter
} from '@dnd-kit/core';
import { useI18n } from '@/lib/i18n-context';
import { useHelp, HelpProvider } from '@/lib/help-context';
import { HelpPanel } from '@/components/form-builder/HelpPanel';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { FolderSidebar, FormFolder } from '@/components/admin/forms/FolderSidebar';
import { FormList } from '@/components/admin/forms/FormList';
import { DeleteFormDialog } from '@/components/admin/forms/DeleteFormDialog';
import { DeletedFormsList } from '@/components/admin/forms/DeletedFormsList';
import { useToast } from '@/components/ui/use-toast';
import { HelpCircle } from 'lucide-react';
import { useForms } from '@/hooks/useForms';
import { useFolders } from '@/hooks/useFolders';
import { formsApi } from '@/lib/forms-service';
import { Badge } from "@/components/ui/badge";

import { RequireFeature } from '@/components/RequireFeature';

// Help Toggle Component (Preserved from original)
function HelpToggle() {
  const { toggleHelp, isOpen } = useHelp();
  const { t } = useI18n();
  return (
    <Button
      variant="ghost"
      onClick={toggleHelp}
      className={`gap-2 ${isOpen ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' : 'text-gray-600 hover:bg-gray-100'
        }`}
      title={t('help_center')}
    >
      <HelpCircle className="h-4 w-4" />
      <span className="hidden sm:inline">{t('help')}</span>
    </Button>
  );
}

export default function AdminFormsPage() {
  return (
    <RequireFeature feature="forms">
      <HelpProvider>
        <AdminFormsContent />
      </HelpProvider>
    </RequireFeature>
  );
}

function AdminFormsContent() {
  const { user, isAuthenticated, isLoading: isAuthLoading, tenantRole } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const { toast } = useToast();

  // Hooks
  const {
    forms: allForms,
    isLoading: isFormsLoading,
    createForm,
    deleteForm,
    togglePublish
  } = useForms();

  const {
    folders: rawFolders,
    isLoading: isFoldersLoading,
    createFolder,
    updateFolder,
    deleteFolder,
    moveFormToFolder
  } = useFolders();

  // Redirect if not admin
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && user) {
      const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner' || tenantRole === 'admin';
      if (!isAdmin) {
        router.push('/admin/submissions');
      }
    }
  }, [user, isAuthenticated, isAuthLoading, tenantRole, router]);

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [expandedFolderIds, setExpandedFolderIds] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Delete Dialog State
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [formToDelete, setFormToDelete] = useState<{ id: string, title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFolderSheetOpen, setIsFolderSheetOpen] = useState(false);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Process folders for display
  const folders = useMemo(() => {
    const process = (list: any[]): FormFolder[] => {
      return list.map(f => ({
        ...f,
        expanded: expandedFolderIds.includes(f.id),
        forms: [], // We don't store forms inside folders in this state model
        children: process(f.children || [])
      }));
    };
    return process(rawFolders);
  }, [rawFolders, expandedFolderIds]);

  // Filter Forms
  const filteredForms = useMemo(() => {
    // Special case for trash
    if (selectedFolder === 'trash') {
      return []; // We handle trash view separately
    }

    return allForms.filter(form => {
      // Search Filter
      const matchesSearch = form.title.toLowerCase().includes(searchQuery.toLowerCase());

      // Status Filter
      const matchesStatus = statusFilter === 'all'
        ? true
        : statusFilter === 'published'
          ? form.isPublished
          : !form.isPublished;

      // Folder Filter
      let matchesFolder = true;
      if (selectedFolder === 'root' || selectedFolder === null) {
        matchesFolder = true;
      } else if (selectedFolder === 'unassigned') {
        matchesFolder = !form.folderId;
      } else {
        matchesFolder = form.folderId === selectedFolder;
      }

      return matchesSearch && matchesStatus && matchesFolder;
    });
  }, [allForms, searchQuery, statusFilter, selectedFolder]);

  // Actions
  const handleCreateFolder = async (name: string) => {
    try {
      await createFolder({ name });
      toast({ title: t('success'), description: t('folder_created') });
    } catch (error) {
      toast({ title: t('error'), description: t('folder_create_error'), variant: "destructive" });
    }
  };

  const handleUpdateFolder = async (id: string, name: string) => {
    try {
      await updateFolder({ id, data: { name } });
      toast({ title: t('success'), description: t('folder_updated') });
    } catch (error) {
      toast({ title: t('error'), description: t('folder_update_error'), variant: "destructive" });
    }
  };

  const handleDeleteFolder = async (id: string) => {
    try {
      await deleteFolder(id);
      toast({ title: t('success'), description: t('folder_deleted') });
    } catch (error) {
      toast({ title: t('error'), description: t('folder_delete_error'), variant: "destructive" });
    }
  };

  const handleTogglePublish = async (formId: string, currentStatus: boolean) => {
    try {
      await togglePublish({ id: formId, isPublished: !currentStatus });
      toast({ title: t('success'), description: currentStatus ? t('form_unpublished') : t('form_published') });
    } catch (error) {
      toast({ title: t('error'), description: t('update_status_error'), variant: "destructive" });
    }
  };

  const handleDeleteForm = (formId: string) => {
    const form = allForms.find(f => f.id === formId);
    if (!form) return;
    setFormToDelete({ id: form.id, title: form.title });
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!formToDelete) return;
    setIsDeleting(true);
    try {
      await deleteForm(formToDelete.id);
      toast({ title: t('success'), description: t('form_deleted') });
      setDeleteDialogOpen(false);
    } catch (error) {
      toast({ title: t('error'), description: t('delete_form_error'), variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(event.active.id as string);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (!over) return;

    const formId = active.id as string;
    const targetFolderId = over.id as string;

    const folderIdToUpdate = targetFolderId === 'root' ? null : targetFolderId;

    try {
      await moveFormToFolder({ formId, folderId: folderIdToUpdate });
      toast({ title: t('success'), description: t('form_moved') });
    } catch (error) {
      toast({ title: t('error'), description: t('move_form_error'), variant: "destructive" });
    }
  };

  const handleExport = async (formId: string) => {
    try {
      const form = await formsApi.getFormDetails(formId);
      const dataStr = JSON.stringify(form.schema, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);

      const formName = form.title || 'form';
      const exportFileDefaultName = `${formName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_schema.json`;

      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();

      toast({ title: t('success'), description: t('export_success') || "Form exported successfully" });
    } catch (error) {
      console.error('Failed to export form:', error);
      toast({
        title: t('error'),
        description: t('export_failed') || "Export failed",
        variant: "destructive",
      });
    }
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Standard JSON Import
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const importedSchema = JSON.parse(content);

        // Basic validation
        if (!importedSchema || typeof importedSchema !== 'object') {
          throw new Error("Invalid JSON format");
        }

        // Generate a new Form ID for the schema to avoid conflicts
        importedSchema.id = generateId();

        const newForm = await createForm({
          title: importedSchema.name || 'Imported Form',
          description: importedSchema.description,
          schema: importedSchema
        });

        toast({ title: t('success'), description: t('import_success') || "Form imported successfully" });
        router.push(`/admin/forms/builder/${newForm.id}`);

      } catch (error) {
        console.error('Failed to import form:', error);
        toast({
          title: t('error'),
          description: t('import_failed') || "Import failed",
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCreateForm = () => {
    const createNewForm = async () => {
      try {
        const newForm = await createForm({
          title: t('untitled_form'),
          description: '',
          schema: {
            id: generateId(),
            name: t('untitled_form'),
            description: '',
            version: '1.0.0',
            pages: [],
            variables: [],
            workflows: [],
            settings: {
              theme: 'light',
              layout: 'standard',
              allowAnonymous: false,
              saveProgress: true,
              publicAccess: false,
              submitButtonText: 'Submit',
              successMessage: 'Form submitted successfully',
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
        });
        router.push(`/admin/forms/builder/${newForm.id}`);
      } catch (e) {
        console.error(e);
        toast({ title: t('error'), description: t('create_form_error'), variant: "destructive" });
      }
    };
    createNewForm();
  };

  const handleToggleFolder = (id: string) => {
    setExpandedFolderIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const isLoading = isFormsLoading || isFoldersLoading;

  if (isLoading && allForms.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const sidebarFolders: FormFolder[] = [
    {
      id: 'root',
      name: t('all_forms'),
      forms: [],
      children: folders,
      createdAt: '',
      updatedAt: '',
      userId: '',
      color: undefined,
      order: 0,
      _count: { forms: 0, children: 0 }
    }
  ];

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-full min-h-screen bg-gray-50/30">
        {/* Sidebar - Desktop */}
        <div className="hidden md:flex">
          <FolderSidebar
            folders={sidebarFolders}
            selectedFolder={selectedFolder}
            onSelectFolder={setSelectedFolder}
            onToggleFolder={handleToggleFolder}
            onCreateFolder={handleCreateFolder}
            onUpdateFolder={handleUpdateFolder}
            onDeleteFolder={handleDeleteFolder}
          />
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Header */}
          <header className="border-b bg-white px-4 md:px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {/* Mobile Folder Trigger */}
              <Sheet open={isFolderSheetOpen} onOpenChange={setIsFolderSheetOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="md:hidden">
                    <Folder className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0 w-72">
                  <FolderSidebar
                    folders={sidebarFolders}
                    selectedFolder={selectedFolder}
                    onSelectFolder={(id) => {
                      setSelectedFolder(id);
                      setIsFolderSheetOpen(false);
                    }}
                    onToggleFolder={handleToggleFolder}
                    onCreateFolder={handleCreateFolder}
                    onUpdateFolder={handleUpdateFolder}
                    onDeleteFolder={handleDeleteFolder}
                    className="w-full h-full border-none"
                  />
                </SheetContent>
              </Sheet>

              <div>
                <h1 className="text-xl md:text-2xl font-bold text-gray-900">{t('forms')}</h1>
                <p className="text-xs md:text-sm text-gray-500 mt-1">
                  {filteredForms.length} {t('forms_count')}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 md:space-x-3">
              <HelpToggle />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    {t('create_form')}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleCreateForm}>
                    <Plus className="mr-2 h-4 w-4" />
                    {t('create_new_form') || "Create New Form"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleImportClick}>
                    <Upload className="mr-2 h-4 w-4" />
                    {t('import_form') || "Import Form"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportJSON}
                accept=".json,.ixpkg,.zip"
                className="hidden"
              />
            </div>
          </header>

          {/* Filters & Search */}
          <div className="p-4 md:p-6 pb-0">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t('search_forms')}
                  className="pl-8 w-full"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="flex items-center space-x-3 w-full sm:w-auto">
                <Select
                  value={statusFilter}
                  onValueChange={(val: any) => setStatusFilter(val)}
                >
                  <SelectTrigger className="w-full sm:w-[180px]">
                    <Filter className="mr-2 h-4 w-4 text-muted-foreground" />
                    <SelectValue placeholder={t('filter_status')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('all_statuses')}</SelectItem>
                    <SelectItem value="published">{t('published')}</SelectItem>
                    <SelectItem value="draft">{t('draft')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Separator className="mt-6" />
          </div>

          {/* List */}
          <div className="flex-1 overflow-auto p-4 md:p-6">
            {selectedFolder === 'trash' ? (
              <DeletedFormsList onRestore={() => {
                // Invalidation is handled by react-query if we had a mutation for restore
                // Assuming DeletedFormsList handles its own state or we might need to refactor it too.
                // For now, let's just force a refetch if needed, but since it's separate component
                // we might need to pass a refresh callback or rely on query invalidation
              }} />
            ) : (
              <FormList
                forms={filteredForms}
                onTogglePublish={handleTogglePublish}
                onDelete={handleDeleteForm}
                onExport={handleExport}
              />
            )}
          </div>
        </div>
      </div>
      <DragOverlay>
        {activeDragId ? (
          <div className="bg-white p-4 rounded shadow-lg border opacity-90">
            {allForms.find(f => f.id === activeDragId)?.title}
          </div>
        ) : null}
      </DragOverlay>
      <DeleteFormDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        formTitle={formToDelete?.title || ''}
        onConfirm={confirmDelete}
        isDeleting={isDeleting}
      />
      <HelpPanel />
    </DndContext>
  );
}
