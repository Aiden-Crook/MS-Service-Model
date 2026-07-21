'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { 
  ArrowLeft, 
  Upload, 
  FileText, 
  Loader2, 
  ScanSearch, 
  Type, 
  Hash, 
  Calendar, 
  Mail, 
  AlignLeft,
  Save,
  Edit2,
  Check,
  X,
  Trash2,
  Columns,
  Layout,
  Phone,
  PenTool,
  File,
  CheckSquare,
  List
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { parseDocument, DocumentElement, PageImage } from '@/lib/document-parser';
import { detectFieldsFromLayout } from '@/lib/form-field-detector';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { InteractiveDocumentViewer } from '@/components/form-builder/InteractiveDocumentViewer';

import { useAIAnalysis } from '@/hooks/use-ai-analysis';
import { AVAILABLE_MODELS } from '@/lib/ai-models';

export default function ImportDocumentPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  
  const { analyzeDocument, isAnalyzing: isAIAnalyzing } = useAIAnalysis();
  const formId = params.id as string;

  // Default to a lightweight vision model if available, or the first vision model
  const defaultModel = AVAILABLE_MODELS.find(m => m.id === 'llava-phi3') || 
                       AVAILABLE_MODELS.find(m => m.id === 'moondream') || 
                       AVAILABLE_MODELS.find(m => m.supportsVision) || 
                       AVAILABLE_MODELS[0];

  const [selectedModelId, setSelectedModelId] = useState<string>(defaultModel.id);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string>('');
  const [documentElements, setDocumentElements] = useState<DocumentElement[]>([]);
  const [documentPages, setDocumentPages] = useState<PageImage[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [detectedFields, setDetectedFields] = useState<any[]>([]);
  const [selectedText, setSelectedText] = useState<string>('');
  const [selectedBboxes, setSelectedBboxes] = useState<DocumentElement['bbox'][]>([]);
  const [selectedPage, setSelectedPage] = useState<number | undefined>(undefined);
  const [selectionRect, setSelectionRect] = useState<DocumentElement['bbox'] | undefined>(undefined);
  
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editType, setEditType] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentFileRef = useRef<File | null>(null);

  const handleBack = () => {
    router.push(`/admin/forms/builder/${formId}`);
  };

  const processFile = async (file: File, forceOcr = false) => {
    setIsAnalyzing(true);
    setError(null);
    setFileName(file.name);
    setDetectedFields([]);
    currentFileRef.current = file;

    if (!forceOcr) {
      // Create preview URL for PDF or Image
      if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
      } else {
        setPreviewUrl(null);
      }
    }

    try {
      toast({
        title: forceOcr ? "Running OCR" : "Processing Document",
        description: forceOcr ? "Converting pages to images and scanning..." : "Parsing text content...",
      });

      const result = await parseDocument(file, { forceOcr });
      setExtractedText(result.text);
      setDocumentElements(result.elements || []);
      setDocumentPages(result.pages || []);
      
      toast({
        title: "Document Parsed",
        description: forceOcr ? "OCR Complete. Visual mode active." : "Text content extracted successfully.",
      });
    } catch (err: any) {
      console.error('Error parsing document:', err);
      setError(err.message || 'Failed to parse document');
      toast({
        title: "Error",
        description: "Failed to parse document. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file, false);
  };

  const handleForceOCR = async () => {
    if (currentFileRef.current) {
      await processFile(currentFileRef.current, true);
    }
  };

  const cleanLabel = (text: string) => {
    return text
      .replace(/[:?_.]+$/, '') // Remove trailing colons, question marks, underscores, dots
      .replace(/^[_.\s]+/, '') // Remove leading underscores, dots, whitespace
      .replace(/_+/g, ' ')     // Replace internal underscores with spaces if they are separators? 
                               // Actually, internal underscores might be valid in some contexts, 
                               // but usually "Name_______" -> "Name". 
                               // If it is "First_Name", we might want "First Name".
                               // Let's just strip the heavy trailing ones primarily.
      .trim();
  };

  const handleScanForFields = async () => {
    if (!extractedText && documentPages.length === 0) return;

    setIsScanning(true);
    try {
      let aiFields: any[] = [];
      
      try {
        // 1. Try Layout Analysis first (faster, local)
        if (documentElements.length > 0) {
          const layoutFields = detectFieldsFromLayout(documentElements);
          if (layoutFields.length > 0) {
            // Map to detected fields format
            const mappedFields = layoutFields.map(lf => ({
                id: lf.id,
                label: cleanLabel(lf.label),
                type: lf.type,
                confidence: lf.confidence,
                bbox: lf.bbox
            }));
            aiFields = [...aiFields, ...mappedFields];
          }
        }

        // 2. Try AI Analysis (LLM) if we have text or images
        if (extractedText || documentPages.length > 0) {
            const images = documentPages.slice(0, 5).map(p => p.image);
            // Use selected model
            const llmFields = await analyzeDocument(extractedText, undefined, images, selectedModelId);
            
            if (llmFields.length > 0) {
              // Dedup against layout fields
              const newLlmFields = llmFields.filter(lf => 
                !aiFields.some(af => af.label.toLowerCase() === cleanLabel(lf.label).toLowerCase())
              ).map(lf => ({
                ...lf,
                label: cleanLabel(lf.label)
              }));
              aiFields = [...aiFields, ...newLlmFields];
            } else {
              toast({
                title: "AI Vision Scan Complete",
                description: "AI analyzed the document but found no fields.",
                variant: "default"
              });
            }
        }

        if (aiFields.length > 0) {
            toast({
            title: "Intelligent Scan Complete",
            description: `Found ${aiFields.length} fields using AI Vision and Layout Analysis.`,
          });
          // Add AI fields
          setDetectedFields([...detectedFields, ...aiFields]);
        }
      } catch (e) {
        console.warn("AI analysis failed", e);
        toast({
          title: "AI Scan Error",
          description: "AI Analysis encountered an error.",
          variant: "destructive"
        });
      }
    } catch (err) {
      console.error("Scan failed", err);
      toast({
        title: "Scan Failed",
        description: "Could not analyze the document.",
        variant: "destructive"
      });
    } finally {
      setIsScanning(false);
    }
  };

  const startEditing = (field: any) => {
    setEditingFieldId(field.id);
    setEditLabel(field.label);
    setEditType(field.type);
  };

  const saveEdit = () => {
    if (!editingFieldId) return;
    setDetectedFields(detectedFields.map(f => 
      f.id === editingFieldId ? { ...f, label: editLabel, type: editType } : f
    ));
    setEditingFieldId(null);
  };

  const cancelEdit = () => {
    setEditingFieldId(null);
  };

  const handleAddSelectedAsField = (type: string) => {
    if (!selectedText && type !== 'column' && type !== 'section') return;
    
    // If we have bboxes from visual selection, use them
    // Since a field usually has one bbox, we might need to handle multiple pieces?
    // For now, if multiple bboxes, we can take the union or just the first one for the highlight.
    // Better: Store all bboxes or the union bbox.
    
    let bbox = selectionRect;
    if (!bbox && selectedBboxes && selectedBboxes.length > 0) {
      // Compute union bbox if selectionRect not provided (fallback)
      const x0 = Math.min(...selectedBboxes.map(b => b.x0));
      const y0 = Math.min(...selectedBboxes.map(b => b.y0));
      const x1 = Math.max(...selectedBboxes.map(b => b.x1));
      const y1 = Math.max(...selectedBboxes.map(b => b.y1));
      bbox = {
        x0, y0, x1, y1,
        width: x1 - x0,
        height: y1 - y0
      };
    }

    if (type === 'column' || type === 'section') {
      // For structural elements, we use the selection rect
      if (!bbox) {
        toast({
          title: "Selection Required",
          description: `Please select an area to create a ${type}.`,
          variant: "destructive"
        });
        return;
      }
      
      const newField = {
        id: `${type}-${Date.now()}`,
        label: type === 'column' ? 'New Column' : 'New Section',
        type: type,
        confidence: 1.0,
        bbox,
        page: selectedPage
      };
      
      setDetectedFields([...detectedFields, newField]);
      setSelectedText('');
      setSelectedBboxes([]);
      setSelectionRect(undefined);
      return;
    }

    const newField = {
      id: `field-${Date.now()}`,
      label: cleanLabel(selectedText),
      type,
      confidence: 1.0, // Manual selection is 100% confident
      bbox, // Attach bbox for highlighting
      page: selectedPage
    };
    
    setDetectedFields([...detectedFields, newField]);
    setSelectedText('');
    setSelectedBboxes([]);
    setSelectionRect(undefined);
    // Reset selection in textarea if possible
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedText) return;
      
      // Only trigger if not focused on an input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;

      switch(e.key.toLowerCase()) {
        case 't':
          handleAddSelectedAsField('text');
          break;
        case 'n':
          handleAddSelectedAsField('number');
          break;
        case 'd':
          handleAddSelectedAsField('date');
          break;
        case 'e':
          handleAddSelectedAsField('email');
          break;
        case 'l':
          handleAddSelectedAsField('textarea'); // l for long text
          break;
        case 'c':
          handleAddSelectedAsField('column');
          break;
        case 's':
          handleAddSelectedAsField('section');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedText, selectedBboxes, detectedFields]); // Add deps

  const handleRemoveField = (id: string) => {
    setDetectedFields(detectedFields.filter(f => f.id !== id));
  };

  const handleFieldUpdate = (id: string, updates: { bbox?: DocumentElement['bbox'] }) => {
    setDetectedFields(detectedFields.map(f => 
      f.id === id ? { ...f, ...updates } : f
    ));
  };

  const handleApplyToForm = () => {
    // Convert detected fields to form schema structure and dispatch
    const newFormFields = detectedFields.map(field => {
      // Basic field structure
      const baseField = {
        id: field.id,
        type: field.type === 'column' || field.type === 'section' ? field.type : mapTypeToFieldType(field.type),
        label: field.label,
        name: field.label.toLowerCase().replace(/[^a-z0-9]/g, '_'),
        placeholder: `Enter ${field.label}`,
        required: false,
      };

      // Add validation for specific types
      if (field.type === 'email') {
        return {
          ...baseField,
          validation: {
            pattern: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$",
            message: "Please enter a valid email address"
          }
        };
      }

      if (field.type === 'tel') {
        return {
          ...baseField,
          validation: {
             pattern: "^\\+?[0-9\\s\\-\\(\\)]{8,20}$",
             message: "Please enter a valid phone number"
          }
        };
      }

      return baseField;
    });

    // Dispatch to FormBuilder context
    // We'll dispatch an action that the builder page will pick up when we return
    // Since we're in a different route, we might need to persist this to local storage or 
    // update the form schema via API if we want it to be robust.
    // For now, let's assume we can pass it via state or local storage.
    
    try {
       // Store in localStorage for the builder to pick up
       localStorage.setItem(`import_fields_${formId}`, JSON.stringify(newFormFields));
       
       toast({
        title: "Fields Imported",
        description: `Added ${newFormFields.length} fields. Redirecting to builder...`,
      });
      
      // Navigate back
      router.push(`/admin/forms/builder/${formId}?action=import_success`);
    } catch (e) {
      console.error("Failed to save import fields", e);
       toast({
        title: "Import Failed",
        description: "Could not save imported fields.",
        variant: "destructive"
      });
    }
  };
  
  const mapTypeToFieldType = (type: string) => {
    switch(type) {
      case 'text': return 'text';
      case 'textarea': return 'textarea';
      case 'number': return 'number';
      case 'email': return 'email';
      case 'date': return 'date';
      case 'tel': return 'phone';
      case 'checkbox': return 'checkbox';
      case 'radio': return 'radio';
      case 'select': return 'select';
      case 'signature': return 'signature';
      case 'file': return 'file';
      default: return 'text';
    }
  };

  const handleSelectionChange = useCallback((selection: { text: string, bboxes: DocumentElement['bbox'][], page?: number, selectionRect?: DocumentElement['bbox'] } | string) => {
    if (typeof selection === 'string') {
       setSelectedText(selection);
       setSelectedBboxes([]);
       setSelectedPage(undefined);
       setSelectionRect(undefined);
    } else {
       setSelectedText(selection.text);
       setSelectedBboxes(selection.bboxes || []);
       setSelectedPage(selection.page);
       setSelectionRect(selection.selectionRect);
    }
  }, []);

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b px-6 py-3 flex items-center justify-between shrink-0 h-16">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={handleBack} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Builder
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <h1 className="font-semibold text-lg">Import Document</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={handleApplyToForm} 
            disabled={detectedFields.length === 0}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            Import {detectedFields.length} Fields
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Pane: Document Preview */}
        <div className="flex-1 flex flex-col border-r bg-gray-100 min-w-[400px]">
          <div className="p-3 border-b bg-white flex justify-between items-center">
            <div className="flex items-center gap-2">
               <FileText className="h-4 w-4 text-gray-500" />
               <span className="font-medium text-sm truncate max-w-[300px]">
                 {fileName || "No document uploaded"}
               </span>
            </div>
            <div className="flex items-center gap-2">
              {fileName && previewUrl && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setShowRawText(!showRawText)}
                  className="h-8 text-xs"
                >
                  {showRawText ? 'Show PDF' : 'Show Text Analysis'}
                </Button>
              )}
              {fileName && (
                <Button variant="ghost" size="sm" onClick={() => {
                  setFileName('');
                  setExtractedText('');
                  setPreviewUrl(null);
                  setDetectedFields([]);
                  setShowRawText(false);
                }} className="text-red-500 hover:text-red-600 h-8 text-xs">
                  Remove
                </Button>
              )}
            </div>
          </div>
          
          <div className="flex-1 overflow-auto relative p-4 flex items-center justify-center">
            {!fileName ? (
              <div className="text-center p-8 border-2 border-dashed border-gray-300 rounded-lg bg-white/50 hover:bg-white/80 transition-colors max-w-md">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Upload className="h-8 w-8 text-blue-600" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Upload Document</h3>
                <p className="text-sm text-gray-500 mb-6">
                  Drag and drop or click to upload PDF, DOCX, or Text files.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx,.pdf,.json,.xml,.txt,.md,.png,.jpg,.jpeg,.webp,.ixpkg,.zip"
                  className="hidden"
                  onChange={handleFileUpload}
                  id="doc-upload-page"
                />
                <Button onClick={() => fileInputRef.current?.click()}>
                  Select File
                </Button>
              </div>
            ) : (
              <div className="w-full h-full bg-white shadow-sm rounded-md overflow-hidden relative">
                 {isAnalyzing && (
                   <div className="absolute inset-0 bg-white/80 z-10 flex flex-col items-center justify-center backdrop-blur-sm">
                     <Loader2 className="h-10 w-10 animate-spin text-blue-600 mb-3" />
                     <p className="text-sm font-medium text-gray-700">Analyzing document structure...</p>
                   </div>
                 )}
                 
                 {documentPages.length > 0 && !showRawText ? (
                    <InteractiveDocumentViewer 
                      pages={documentPages}
                      elements={documentElements}
                      detectedFields={detectedFields}
                      onSelectionChange={handleSelectionChange}
                      onFieldUpdate={handleFieldUpdate}
                    />
                 ) : previewUrl && !showRawText ? (
                   fileName.toLowerCase().endsWith('.pdf') ? (
                     <iframe 
                       src={previewUrl} 
                       className="w-full h-full border-0"
                       title="Document Preview"
                     />
                   ) : (
                     <div className="w-full h-full overflow-auto flex items-center justify-center bg-gray-100">
                       <img 
                         src={previewUrl} 
                         alt="Document Preview" 
                         className="max-w-full max-h-full object-contain shadow-md"
                       />
                     </div>
                   )
                 ) : (
                   <div className="h-full flex flex-col">
                      <div className="bg-gray-50 px-4 py-2 border-b text-xs text-gray-500 font-mono flex justify-between items-center">
                        <span>Raw Text View</span>
                        <span className="text-xs">Select text to create field</span>
                      </div>
                      <div 
                        className="flex-1 w-full p-6 font-mono text-sm overflow-auto whitespace-pre-wrap leading-relaxed focus:outline-none"
                        onMouseUp={() => {
                          const selection = window.getSelection();
                          if (selection && selection.toString().trim()) {
                            setSelectedText(selection.toString().trim());
                          }
                        }}
                      >
                        {(() => {
                          if (!extractedText) return null;
                          if (detectedFields.length === 0) return extractedText;

                          const sortedLabels = [...detectedFields]
                            .map(f => f.label)
                            .filter(l => l && l.length > 2)
                            .sort((a, b) => b.length - a.length);
                            
                          if (sortedLabels.length === 0) return extractedText;

                          const pattern = new RegExp(`(${sortedLabels.map(l => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
                          const parts = extractedText.split(pattern);
                          
                          return parts.map((part, i) => {
                            const match = sortedLabels.find(l => l.toLowerCase() === part.toLowerCase());
                            if (match) {
                              const field = detectedFields.find(f => f.label.toLowerCase() === part.toLowerCase());
                              return (
                                <span key={i} className="bg-yellow-200 text-yellow-800 rounded px-0.5 font-medium relative group cursor-help border-b-2 border-yellow-400">
                                  {part}
                                  {field && (
                                     <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 px-2 py-1 bg-black text-white text-xs rounded opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none z-50">
                                       {field.type}
                                     </span>
                                  )}
                                </span>
                              );
                            }
                            return part;
                          });
                        })()}
                      </div>
                   </div>
                 )}
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Extraction Tools & Results */}
        <div className="w-[400px] flex flex-col bg-white shadow-xl z-10">
          <div className="p-4 border-b">
            <h2 className="font-semibold text-gray-900 mb-1">Field Extraction</h2>
            <p className="text-sm text-gray-500">
              Auto-scan or manually select text to create fields.
            </p>
          </div>

          {/* Actions Toolbar */}
          <div className="p-4 border-b bg-gray-50 space-y-4">
             <div className="space-y-1">
               <Label className="text-xs font-medium text-gray-500">AI Model</Label>
               <Select value={selectedModelId} onValueChange={setSelectedModelId}>
                 <SelectTrigger className="w-full h-8 text-xs bg-white">
                   <SelectValue placeholder="Select Model" />
                 </SelectTrigger>
                 <SelectContent>
                   {AVAILABLE_MODELS.filter(m => m.supportsVision).map(model => (
                     <SelectItem key={model.id} value={model.id}>
                       <div className="flex items-center gap-2">
                         <span>{model.icon}</span>
                         <span>{model.name}</span>
                       </div>
                     </SelectItem>
                   ))}
                   {AVAILABLE_MODELS.some(m => !m.supportsVision) && (
                     <>
                       <SelectItem value="disabled-sep" disabled className="opacity-50 text-xs justify-center flex">
                         ── Text Models ──
                       </SelectItem>
                       {AVAILABLE_MODELS.filter(m => !m.supportsVision).map(model => (
                         <SelectItem key={model.id} value={model.id}>
                            <div className="flex items-center gap-2">
                             <span>{model.icon}</span>
                             <span>{model.name}</span>
                           </div>
                         </SelectItem>
                       ))}
                     </>
                   )}
                 </SelectContent>
               </Select>
             </div>

             <Button 
               className="w-full gap-2" 
               onClick={() => handleScanForFields()}
               disabled={!extractedText || isScanning || isAIAnalyzing}
             >
               {isScanning || isAIAnalyzing ? (
                 <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isAIAnalyzing ? 'Analyzing with AI...' : 'Scanning...'}
                 </>
               ) : (
                 <>
                   <ScanSearch className="h-4 w-4" />
                   AI Vision Scan
                 </>
               )}
             </Button>

             {/* Contextual Actions for Selection */}
             {selectedText && (
               <div className="animate-in fade-in slide-in-from-top-2 bg-blue-50 border border-blue-100 rounded-md p-3">
                 <div className="text-xs font-medium text-blue-800 mb-2 truncate">
                   Create field from: "{selectedText}"
                 </div>
                 <div className="grid grid-cols-2 gap-2">
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('text')}>
                     <Type className="h-3 w-3 mr-2" /> Text (T)
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('textarea')}>
                     <AlignLeft className="h-3 w-3 mr-2" /> Long Text (L)
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('number')}>
                     <Hash className="h-3 w-3 mr-2" /> Number (N)
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('date')}>
                     <Calendar className="h-3 w-3 mr-2" /> Date (D)
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('email')}>
                     <Mail className="h-3 w-3 mr-2" /> Email (E)
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('tel')}>
                     <Phone className="h-3 w-3 mr-2" /> Phone (P)
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('signature')}>
                     <PenTool className="h-3 w-3 mr-2" /> Signature
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('file')}>
                     <File className="h-3 w-3 mr-2" /> File Upload
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('checkbox')}>
                     <CheckSquare className="h-3 w-3 mr-2" /> Checkbox
                   </Button>
                   <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('radio')}>
                     <List className="h-3 w-3 mr-2" /> Radio
                   </Button>
                 </div>

                 <div className="mt-2 pt-2 border-t border-blue-100">
                   <p className="text-[10px] text-blue-600 mb-1 font-medium">Layout Elements</p>
                   <div className="grid grid-cols-2 gap-2">
                     <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('column')}>
                       <Columns className="h-3 w-3 mr-2" /> Column (C)
                     </Button>
                     <Button size="sm" variant="outline" className="bg-white h-8 text-xs justify-start" onClick={() => handleAddSelectedAsField('section')}>
                       <Layout className="h-3 w-3 mr-2" /> Section (S)
                     </Button>
                   </div>
                 </div>
               </div>
             )}
          </div>

          {/* Detected Fields List */}
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="px-4 py-2 bg-gray-100 text-xs font-medium text-gray-500 border-b flex justify-between">
              <span>DETECTED FIELDS ({detectedFields.length})</span>
              {detectedFields.length > 0 && (
                <button className="text-red-500 hover:text-red-600" onClick={() => setDetectedFields([])}>
                  Clear All
                </button>
              )}
            </div>
            
            <ScrollArea className="flex-1">
              {detectedFields.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 p-8 text-center text-gray-400">
                  <ScanSearch className="h-8 w-8 mb-2 opacity-20" />
                  <p className="text-sm">No fields detected yet.</p>
                  <p className="text-xs mt-1">Upload a document and click Scan, or select text manually.</p>
                </div>
              ) : (
                <div className="divide-y">
                  {detectedFields.map((field) => (
                    <div key={field.id} className="p-3 hover:bg-gray-50 group transition-colors border-l-4 border-transparent hover:border-blue-500">
                      {editingFieldId === field.id ? (
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <Label htmlFor={`edit-label-${field.id}`} className="text-xs">Label</Label>
                            <Input
                              id={`edit-label-${field.id}`}
                              value={editLabel}
                              onChange={(e) => setEditLabel(e.target.value)}
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`edit-type-${field.id}`} className="text-xs">Type</Label>
                            <Select value={editType} onValueChange={setEditType}>
                              <SelectTrigger id={`edit-type-${field.id}`} className="h-8 text-sm">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="text">Text</SelectItem>
                                <SelectItem value="textarea">Long Text</SelectItem>
                                <SelectItem value="number">Number</SelectItem>
                                <SelectItem value="email">Email</SelectItem>
                                <SelectItem value="date">Date</SelectItem>
                                <SelectItem value="tel">Phone</SelectItem>
                                <SelectItem value="checkbox">Checkbox</SelectItem>
                                <SelectItem value="radio">Radio Group</SelectItem>
                                <SelectItem value="select">Dropdown</SelectItem>
                                <SelectItem value="signature">Signature</SelectItem>
                                <SelectItem value="file">File Upload</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex justify-end gap-2 pt-2">
                            <Button size="sm" variant="ghost" onClick={cancelEdit} className="h-7 px-2 text-xs">
                              <X className="h-3 w-3 mr-1" /> Cancel
                            </Button>
                            <Button size="sm" onClick={saveEdit} className="h-7 px-2 text-xs">
                              <Check className="h-3 w-3 mr-1" /> Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-3 group/item">
                          <div className="mt-1 text-gray-400 shrink-0">
                            {field.type === 'email' ? <Mail className="h-4 w-4" /> :
                             field.type === 'date' ? <Calendar className="h-4 w-4" /> :
                             field.type === 'number' ? <Hash className="h-4 w-4" /> :
                             <Type className="h-4 w-4" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1 gap-2">
                              <span 
                                className="font-medium text-sm break-words text-gray-900 block flex-1 cursor-pointer hover:text-blue-600 hover:underline" 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startEditing(field);
                                }}
                                title="Click to edit"
                              >
                                {field.label}
                              </span>
                              <Badge variant="outline" className="text-[10px] h-5 px-1.5 shrink-0">{field.type}</Badge>
                            </div>
                            <div className="flex items-center justify-between mt-2">
                               <span className="text-xs text-gray-400 shrink-0">
                                 Confidence: {Math.round(field.confidence * 100)}%
                               </span>
                               <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover/item:opacity-100 transition-opacity">
                                 <Button
                                   variant="ghost"
                                   size="icon"
                                   className="h-6 w-6 text-gray-400 hover:text-blue-500"
                                   onClick={(e) => {
                                     e.stopPropagation();
                                     startEditing(field);
                                   }}
                                 >
                                   <Edit2 className="h-3 w-3" />
                                 </Button>
                                 <Button
                                   variant="ghost"
                                   size="icon"
                                   className="h-6 w-6 text-gray-400 hover:text-red-500"
                                   onClick={(e) => {
                                     e.stopPropagation();
                                     handleRemoveField(field.id);
                                   }}
                                 >
                                   <Trash2 className="h-3 w-3" />
                                 </Button>
                               </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      </div>
    </div>
  );
}
