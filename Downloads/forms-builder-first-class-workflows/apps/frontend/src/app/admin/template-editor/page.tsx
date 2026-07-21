'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Save,
  Play,
  FileText,
  Eye,
  Trash2,
  Edit,
  Copy,
  ChevronRight,
  ChevronDown,
  Settings,
  Type,
  Table,
  BarChart3,
  Image as ImageIcon,
  Layers,
  Upload
} from 'lucide-react';

import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { API_BASE_URL } from '@/lib/api';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/components/ui/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'array' | 'object';
  defaultValue?: any;
  required: boolean;
  description?: string;
}

interface TemplateSection {
  id: string;
  type: 'header' | 'footer' | 'table' | 'chart' | 'text' | 'image' | 'conditional';
  order: number;
  content: any;
  formatting?: any;
  variables?: string[];
}

interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  format: 'pdf' | 'docx' | 'both';
  variables: TemplateVariable[];
  sections: TemplateSection[];
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    createdBy: string;
    version: number;
    isPublic: boolean;
  };
}

const EMPTY_TEMPLATE: DocumentTemplate = {
  id: '',
  name: '',
  description: '',
  category: 'general',
  format: 'pdf',
  variables: [],
  sections: [],
  metadata: {
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: '',
    version: 1,
    isPublic: false,
  },
};

export default function TemplateEditorPage() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const { toast } = useToast();

  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [previewData, setPreviewData] = useState<Record<string, any>>({});
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }
    loadTemplates();
  }, [isAuthenticated, isAuthLoading]);

  useEffect(() => {
    if (selectedTemplate) {
      generatePreviewData(selectedTemplate);
    }
  }, [selectedTemplate]);

  const loadTemplates = async () => {
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${API_BASE_URL}/docgen/templates`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) {
        setTemplates([]);
        return;
      }

      const data = await res.json();
      setTemplates(data.data || []);
    } catch (error) {
      console.error('Failed to load templates:', error);
      setTemplates([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateTemplate = async () => {
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${API_BASE_URL}/docgen/templates/empty`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'New Template' }),
      });

      if (!res.ok) {
        throw new Error('Failed to create template');
      }

      const data = await res.json();
      const newTemplate = data.data;
      
      setTemplates([...templates, newTemplate]);
      setSelectedTemplate(newTemplate);
      setIsEditing(true);
      setExpandedSections(new Set());
    } catch (error) {
      console.error('Failed to create template:', error);
      toast({
        title: 'Error',
        description: 'Failed to create template',
        variant: 'destructive',
      });
    }
  };

  const handleCreateFromText = async (name: string, content: string) => {
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${API_BASE_URL}/docgen/templates/from-text`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, content }),
      });

      if (!res.ok) {
        throw new Error('Failed to create template from text');
      }

      const data = await res.json();
      const newTemplate = data.data;
      
      setTemplates([...templates, newTemplate]);
      setSelectedTemplate(newTemplate);
      setIsEditing(true);
      setExpandedSections(new Set());
      generatePreviewData(newTemplate);
      
      toast({
        title: 'Success',
        description: 'Template created from text',
      });
    } catch (error) {
      console.error('Failed to create template from text:', error);
      toast({
        title: 'Error',
        description: 'Failed to create template from text',
        variant: 'destructive',
      });
    }
  };

  const handleSelectTemplate = (template: DocumentTemplate) => {
    setSelectedTemplate(template);
    setIsEditing(false);
    setExpandedSections(new Set());
    generatePreviewData(template);
  };

  const handleUploadDocument = async (file: File) => {
    if (!file) return;

    setIsSaving(true);

    const formData = new FormData();
    formData.append('document', file);

    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${API_BASE_URL}/docgen/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to upload document');
      }

      const data = await res.json();
      
      setTemplates([...templates, data.data]);
      setSelectedTemplate(data.data);
      setIsUploadDialogOpen(false);
      setUploadFile(null);

      toast({
        title: 'Success',
        description: 'Document uploaded and parsed successfully',
      });
    } catch (error) {
      console.error('Failed to upload document:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to upload document',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!selectedTemplate) return;

    setIsSaving(true);
    try {
      const token = localStorage.getItem('authToken');
      
      const isUpdate = templates.some(t => t.id === selectedTemplate.id);
      const url = isUpdate 
        ? `${API_BASE_URL}/docgen/templates/${selectedTemplate.id}`
        : `${API_BASE_URL}/docgen/templates`;
      
      const method = isUpdate ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(selectedTemplate),
      });

      if (!res.ok) {
        throw new Error('Failed to save template');
      }

      const data = await res.json();
      
      if (isUpdate) {
        setTemplates(templates.map(t => t.id === selectedTemplate.id ? selectedTemplate : t));
      } else {
        setTemplates([...templates, selectedTemplate]);
      }

      setIsEditing(false);
      toast({
        title: 'Success',
        description: 'Template saved successfully',
      });
    } catch (error) {
      console.error('Failed to save template:', error);
      toast({
        title: 'Error',
        description: 'Failed to save template',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;

    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${API_BASE_URL}/docgen/templates/${templateId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) {
        throw new Error('Failed to delete template');
      }

      setTemplates(templates.filter(t => t.id !== templateId));
      if (selectedTemplate?.id === templateId) {
        setSelectedTemplate(null);
      }

      toast({
        title: 'Success',
        description: 'Template deleted successfully',
      });
    } catch (error) {
      console.error('Failed to delete template:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete template',
        variant: 'destructive',
      });
    }
  };

  const handleDuplicateTemplate = (template: DocumentTemplate) => {
    const duplicated: DocumentTemplate = {
      ...template,
      id: `template-${Date.now()}`,
      name: `${template.name} (Copy)`,
      metadata: {
        ...template.metadata,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: user?.id || '',
        version: 1,
      },
    };
    setSelectedTemplate(duplicated);
    setIsEditing(true);
  };

  const generatePreviewData = (template: DocumentTemplate) => {
    const data: Record<string, any> = {};
    
    template.variables.forEach(variable => {
      if (variable.defaultValue !== undefined) {
        data[variable.name] = variable.defaultValue;
      } else {
        switch (variable.type) {
          case 'string':
            data[variable.name] = 'Sample Text';
            break;
          case 'number':
            data[variable.name] = 42;
            break;
          case 'boolean':
            data[variable.name] = true;
            break;
          case 'date':
            data[variable.name] = new Date().toISOString();
            break;
          case 'array':
            if (variable.name === 'items' || variable.name.includes('table') || variable.name.includes('row')) {
              data[variable.name] = [
                ['Item 1', '2', '$100.00', '$200.00'],
                ['Item 2', '3', '$50.00', '$150.00'],
                ['Item 3', '1', '$75.00', '$75.00'],
              ];
            } else {
              data[variable.name] = ['Item 1', 'Item 2', 'Item 3'];
            }
            break;
          case 'object':
            data[variable.name] = { key: 'value' };
            break;
        }
      }
    });

    data.title = 'Document Title';
    data.subtitle = 'Document Subtitle';
    data.date = new Date().toLocaleDateString();
    data.customerName = 'John Doe';
    data.address = '123 Main St, Anytown, USA';
    data.invoiceNumber = 'INV-001';
    data.invoiceDate = new Date().toISOString();
    data.dueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    data.notes = 'Thank you for your business!';

    setPreviewData(data);
  };

  const handlePreview = async () => {
    if (!selectedTemplate) return;

    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`${API_BASE_URL}/docgen/templates/${selectedTemplate.id}/stream`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          data: previewData,
          format: selectedTemplate.format === 'both' ? 'pdf' : selectedTemplate.format,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate preview');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setIsPreviewOpen(true);
    } catch (error) {
      console.error('Failed to generate preview:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate preview',
        variant: 'destructive',
      });
    }
  };

  const handleAddVariable = () => {
    if (!selectedTemplate) return;
    
    const newVariable: TemplateVariable = {
      name: `variable_${selectedTemplate.variables.length + 1}`,
      type: 'string',
      required: false,
      description: '',
    };

    setSelectedTemplate({
      ...selectedTemplate,
      variables: [...selectedTemplate.variables, newVariable],
    });
  };

  const handleUpdateVariable = (index: number, updates: Partial<TemplateVariable>) => {
    if (!selectedTemplate) return;

    const updatedVariables = [...selectedTemplate.variables];
    updatedVariables[index] = { ...updatedVariables[index], ...updates };

    setSelectedTemplate({
      ...selectedTemplate,
      variables: updatedVariables,
    });
  };

  const handleDeleteVariable = (index: number) => {
    if (!selectedTemplate) return;

    setSelectedTemplate({
      ...selectedTemplate,
      variables: selectedTemplate.variables.filter((_, i) => i !== index),
    });
  };

  const handleAddSection = (type: TemplateSection['type']) => {
    if (!selectedTemplate) return;

    const newSection: TemplateSection = {
      id: `section-${Date.now()}`,
      type,
      order: selectedTemplate.sections.length,
      content: getDefaultContent(type),
    };

    setSelectedTemplate({
      ...selectedTemplate,
      sections: [...selectedTemplate.sections, newSection],
    });
    
    const newExpanded = new Set(expandedSections);
    newExpanded.add(newSection.id);
    setExpandedSections(newExpanded);
  };

  const getDefaultContent = (type: TemplateSection['type']): any => {
    switch (type) {
      case 'text':
        return { text: 'Enter your text here...' };
      case 'table':
        return {
          columns: [
            { header: 'Column 1', width: 100 },
            { header: 'Column 2', width: 100 },
            { header: 'Column 3', width: 100 },
          ],
          rows: [
            ['Row 1 Col 1', 'Row 1 Col 2', 'Row 1 Col 3'],
            ['Row 2 Col 1', 'Row 2 Col 2', 'Row 2 Col 3'],
          ],
        };
      case 'chart':
        return {
          type: 'column',
          title: 'Chart Title',
          categories: ['Category 1', 'Category 2', 'Category 3'],
          series: [
            { name: 'Series 1', values: [10, 20, 30] },
          ],
        };
      case 'image':
        return {
          url: '',
          altText: 'Image description',
          width: 500,
          height: 300,
        };
      case 'header':
      case 'footer':
        return {
          left: '{{date}}',
          center: '{{page}}',
          right: '',
        };
      default:
        return {};
    }
  };

  const handleUpdateSection = (sectionId: string, updates: Partial<TemplateSection>) => {
    if (!selectedTemplate) return;

    const updatedSections = selectedTemplate.sections.map(section =>
      section.id === sectionId ? { ...section, ...updates } : section
    );

    setSelectedTemplate({
      ...selectedTemplate,
      sections: updatedSections,
    });
  };

  const handleDeleteSection = (sectionId: string) => {
    if (!selectedTemplate) return;

    setSelectedTemplate({
      ...selectedTemplate,
      sections: selectedTemplate.sections.filter(s => s.id !== sectionId),
    });
    
    const newExpanded = new Set(expandedSections);
    newExpanded.delete(sectionId);
    setExpandedSections(newExpanded);
  };

  const toggleSectionExpanded = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  const getSectionIcon = (type: TemplateSection['type']) => {
    switch (type) {
      case 'text':
        return <Type className="h-4 w-4" />;
      case 'table':
        return <Table className="h-4 w-4" />;
      case 'chart':
        return <BarChart3 className="h-4 w-4" />;
      case 'image':
        return <ImageIcon className="h-4 w-4" />;
      case 'header':
      case 'footer':
        return <Settings className="h-4 w-4" />;
      default:
        return <Layers className="h-4 w-4" />;
    }
  };

  if (isAuthLoading || isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading templates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <div className="w-80 bg-white border-r flex flex-col">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-lg font-semibold text-gray-900">Templates</h1>
            <div className="flex gap-2">
              <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Upload Document</DialogTitle>
                    <DialogDescription>
                      Upload a Word (.docx) or PDF document to create a template
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="border-2 border-dashed rounded-lg p-8 text-center">
                      <input
                        type="file"
                        accept=".docx,.pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setUploadFile(file);
                        }}
                        className="hidden"
                        id="file-upload"
                      />
                      <label
                        htmlFor="file-upload"
                        className="cursor-pointer block"
                      >
                        <Upload className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                        <p className="text-sm text-gray-600 mb-2">
                          Click to upload or drag and drop
                        </p>
                        <p className="text-xs text-gray-400">
                          DOCX or PDF files only (Max 10MB)
                        </p>
                      </label>
                    </div>
                    {uploadFile && (
                      <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-gray-400" />
                          <span className="text-sm text-gray-700">{uploadFile.name}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => setUploadFile(null)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsUploadDialogOpen(false);
                        setUploadFile(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={() => uploadFile && handleUploadDocument(uploadFile)}
                      disabled={!uploadFile || isSaving}
                    >
                      {isSaving ? 'Uploading...' : 'Upload'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Button onClick={handleCreateTemplate} size="sm">
                <Plus className="h-4 w-4 mr-2" />
                New
              </Button>
            </div>
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-4 space-y-2">
            {templates.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No templates yet</p>
                <p className="text-sm">Create your first template</p>
              </div>
            ) : (
              templates.map(template => (
                <div
                  key={template.id}
                  onClick={() => handleSelectTemplate(template)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedTemplate?.id === template.id
                      ? 'bg-primary-50 border-primary-300'
                      : 'bg-white hover:bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between mb-1">
                    <h3 className="font-medium text-gray-900 text-sm">{template.name}</h3>
                    <Badge variant="outline" className="text-xs">
                      {template.format}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 line-clamp-2">{template.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">{template.category}</span>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateTemplate(template);
                        }}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-red-600 hover:text-red-700"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTemplate(template.id);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {!selectedTemplate ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <FileText className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h2 className="text-xl font-semibold text-gray-900 mb-2">No Template Selected</h2>
              <p className="text-gray-500 mb-4">Select a template from the sidebar or create a new one</p>
              <Button onClick={handleCreateTemplate}>
                <Plus className="h-4 w-4 mr-2" />
                Create Template
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="bg-white border-b px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-4">
                  {isEditing ? (
                    <Input
                      value={selectedTemplate.name}
                      onChange={(e) =>
                        setSelectedTemplate({ ...selectedTemplate, name: e.target.value })
                      }
                      className="text-lg font-semibold"
                      placeholder="Template name"
                    />
                  ) : (
                    <h1 className="text-lg font-semibold text-gray-900">{selectedTemplate.name}</h1>
                  )}
                </div>
                <div className="flex gap-2">
                  {isEditing ? (
                    <>
                      <Button variant="outline" onClick={() => setIsEditing(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleSaveTemplate} disabled={isSaving}>
                        <Save className="h-4 w-4 mr-2" />
                        {isSaving ? 'Saving...' : 'Save'}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" onClick={handlePreview}>
                        <Eye className="h-4 w-4 mr-2" />
                        Preview
                      </Button>
                      <Button onClick={() => setIsEditing(true)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <ScrollArea className="flex-1 p-6">
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="bg-white rounded-lg border p-6">
                  <h2 className="text-sm font-semibold text-gray-900 mb-4">Template Details</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="category">Category</Label>
                      {isEditing ? (
                        <Select
                          value={selectedTemplate.category}
                          onValueChange={(value) =>
                            setSelectedTemplate({ ...selectedTemplate, category: value })
                          }
                        >
                          <SelectTrigger id="category">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="general">General</SelectItem>
                            <SelectItem value="report">Report</SelectItem>
                            <SelectItem value="invoice">Invoice</SelectItem>
                            <SelectItem value="contract">Contract</SelectItem>
                            <SelectItem value="letter">Letter</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-sm text-gray-700 mt-1">{selectedTemplate.category}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="format">Format</Label>
                      {isEditing ? (
                        <Select
                          value={selectedTemplate.format}
                          onValueChange={(value: any) =>
                            setSelectedTemplate({ ...selectedTemplate, format: value })
                          }
                        >
                          <SelectTrigger id="format">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pdf">PDF</SelectItem>
                            <SelectItem value="docx">DOCX</SelectItem>
                            <SelectItem value="both">Both</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-sm text-gray-700 mt-1">{selectedTemplate.format}</p>
                      )}
                    </div>
                    <div className="col-span-2">
                      <Label htmlFor="description">Description</Label>
                      {isEditing ? (
                        <Textarea
                          id="description"
                          value={selectedTemplate.description}
                          onChange={(e) =>
                            setSelectedTemplate({ ...selectedTemplate, description: e.target.value })
                          }
                          placeholder="Template description"
                          rows={3}
                        />
                      ) : (
                        <p className="text-sm text-gray-700 mt-1">{selectedTemplate.description}</p>
                      )}
                    </div>
                  </div>
                </div>

                <Tabs defaultValue="variables" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="variables">Variables</TabsTrigger>
                    <TabsTrigger value="sections">Sections</TabsTrigger>
                  </TabsList>

                  <TabsContent value="variables" className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h2 className="text-sm font-semibold text-gray-900">
                        Template Variables ({selectedTemplate.variables.length})
                      </h2>
                      {isEditing && (
                        <Button size="sm" onClick={handleAddVariable}>
                          <Plus className="h-4 w-4 mr-2" />
                          Add Variable
                        </Button>
                      )}
                    </div>

                    {selectedTemplate.variables.length === 0 ? (
                      <div className="bg-white rounded-lg border p-8 text-center text-gray-500">
                        <p>No variables defined</p>
                        <p className="text-sm">Add variables to make your template dynamic</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedTemplate.variables.map((variable, index) => (
                          <div key={index} className="bg-white rounded-lg border p-4">
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex-1 grid grid-cols-3 gap-3">
                                <div>
                                  <Label>Name</Label>
                                  <Input
                                    value={variable.name}
                                    onChange={(e) =>
                                      handleUpdateVariable(index, { name: e.target.value })
                                    }
                                    disabled={!isEditing}
                                    placeholder="Variable name"
                                  />
                                </div>
                                <div>
                                  <Label>Type</Label>
                                  <Select
                                    value={variable.type}
                                    onValueChange={(value: any) =>
                                      handleUpdateVariable(index, { type: value })
                                    }
                                    disabled={!isEditing}
                                  >
                                    <SelectTrigger>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="string">String</SelectItem>
                                      <SelectItem value="number">Number</SelectItem>
                                      <SelectItem value="boolean">Boolean</SelectItem>
                                      <SelectItem value="date">Date</SelectItem>
                                      <SelectItem value="array">Array</SelectItem>
                                      <SelectItem value="object">Object</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div>
                                  <Label>Required</Label>
                                  <Select
                                    value={variable.required.toString()}
                                    onValueChange={(value) =>
                                      handleUpdateVariable(index, { required: value === 'true' })
                                    }
                                    disabled={!isEditing}
                                  >
                                    <SelectTrigger>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="true">Yes</SelectItem>
                                      <SelectItem value="false">No</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                              {isEditing && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-red-600 hover:text-red-700"
                                  onClick={() => handleDeleteVariable(index)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            <div>
                              <Label>Description</Label>
                              <Input
                                value={variable.description || ''}
                                onChange={(e) =>
                                  handleUpdateVariable(index, { description: e.target.value })
                                }
                                disabled={!isEditing}
                                placeholder="Variable description"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="sections" className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h2 className="text-sm font-semibold text-gray-900">
                        Document Sections ({selectedTemplate.sections.length})
                      </h2>
                      {isEditing && (
                        <div className="flex gap-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button size="sm">
                                <Plus className="h-4 w-4 mr-2" />
                                Add Section
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Add Section</DialogTitle>
                                <DialogDescription>
                                  Choose the type of section to add to your template
                                </DialogDescription>
                              </DialogHeader>
                              <div className="grid grid-cols-2 gap-4">
                                <Button
                                  variant="outline"
                                  className="h-24 flex-col"
                                  onClick={() => handleAddSection('text')}
                                >
                                  <Type className="h-6 w-6 mb-2" />
                                  Text
                                </Button>
                                <Button
                                  variant="outline"
                                  className="h-24 flex-col"
                                  onClick={() => handleAddSection('table')}
                                >
                                  <Table className="h-6 w-6 mb-2" />
                                  Table
                                </Button>
                                <Button
                                  variant="outline"
                                  className="h-24 flex-col"
                                  onClick={() => handleAddSection('chart')}
                                >
                                  <BarChart3 className="h-6 w-6 mb-2" />
                                  Chart
                                </Button>
                                <Button
                                  variant="outline"
                                  className="h-24 flex-col"
                                  onClick={() => handleAddSection('image')}
                                >
                                  <ImageIcon className="h-6 w-6 mb-2" />
                                  Image
                                </Button>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      )}
                    </div>

                    {selectedTemplate.sections.length === 0 ? (
                      <div className="bg-white rounded-lg border p-8 text-center text-gray-500">
                        <p>No sections defined</p>
                        <p className="text-sm">Add sections to build your document structure</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedTemplate.sections
                          .sort((a, b) => a.order - b.order)
                          .map((section) => (
                            <div key={section.id} className="bg-white rounded-lg border">
                              <div
                                className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
                                onClick={() => toggleSectionExpanded(section.id)}
                              >
                                <div className="flex items-center gap-3">
                                  {expandedSections.has(section.id) ? (
                                    <ChevronDown className="h-4 w-4 text-gray-400" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4 text-gray-400" />
                                  )}
                                  {getSectionIcon(section.type)}
                                  <span className="font-medium text-sm text-gray-900 capitalize">
                                    {section.type}
                                  </span>
                                  <Badge variant="outline" className="text-xs">
                                    Order: {section.order}
                                  </Badge>
                                </div>
                                {isEditing && (
                                  <div className="flex gap-2">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="text-red-600 hover:text-red-700"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteSection(section.id);
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                )}
                              </div>

                              {expandedSections.has(section.id) && (
                                <div className="p-4 border-t">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div>
                                      <Label>Order</Label>
                                      <Input
                                        type="number"
                                        value={section.order}
                                        onChange={(e) =>
                                          handleUpdateSection(section.id, {
                                            order: parseInt(e.target.value),
                                          })
                                        }
                                        disabled={!isEditing}
                                      />
                                    </div>
                                    <div>
                                      <Label>Type</Label>
                                      <Input value={section.type} disabled />
                                    </div>
                                  </div>
                                  <div className="mt-4">
                                    <Label>Content (JSON)</Label>
                                    <Textarea
                                      value={JSON.stringify(section.content, null, 2)}
                                      onChange={(e) => {
                                        try {
                                          handleUpdateSection(section.id, {
                                            content: JSON.parse(e.target.value),
                                          });
                                        } catch (error) {
                                          console.error('Invalid JSON:', error);
                                        }
                                      }}
                                      disabled={!isEditing}
                                      rows={8}
                                      className="font-mono text-xs"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            </ScrollArea>
          </div>
        )}
      </div>

      <Dialog open={isPreviewOpen} onOpenChange={(open) => {
        setIsPreviewOpen(open);
        if (!open && previewUrl) {
          URL.revokeObjectURL(previewUrl);
          setPreviewUrl('');
        }
      }}>
        <DialogContent className="max-w-5xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Document Preview</DialogTitle>
            <DialogDescription>
              Preview of {selectedTemplate?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-hidden">
            <iframe
              src={previewUrl}
              className="w-full h-[70vh] border-0"
              title="Document Preview"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                if (previewUrl) {
                  const link = document.createElement('a');
                  link.href = previewUrl;
                  link.download = selectedTemplate?.name || 'document';
                  link.click();
                }
              }}
            >
              Download
            </Button>
            <Button onClick={() => setIsPreviewOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
