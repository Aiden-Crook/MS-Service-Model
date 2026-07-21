import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Upload, FileText, AlertCircle, Check, X, Loader2, FileIcon } from 'lucide-react';
import { WorkflowAction, FormField, FormVariable } from '@/types/form-builder';

interface DocumentTemplateConfigProps {
  action: WorkflowAction;
  onChange: (updates: Partial<WorkflowAction>) => void;
  fields: FormField[];
  variables?: FormVariable[];
}

export function DocumentTemplateConfig({ action, onChange, fields, variables = [] }: DocumentTemplateConfigProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const config = action.config || {};
  const mappings = config.mappings || {};
  const templateName = config.templateName;
  const detectedVariables = config.detectedVariables || [];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isDocx = file.name.toLowerCase().endsWith('.docx');
    const isPdf = file.name.toLowerCase().endsWith('.pdf');
    const isTextBased = /\.(json|xml|txt|md|html)$/i.test(file.name);

    if (!isDocx && !isPdf && !isTextBased) {
      setError('Please upload a supported file (.docx, .pdf, .json, .xml, .txt).');
      return;
    }
    
    // Check file size (limit to 500KB to prevent performance issues)
    const maxSize = 500 * 1024; // 500KB
    if (file.size > maxSize) {
      setError(`File is too large (${(file.size / 1024).toFixed(0)}KB). Maximum size is 500KB. Consider uploading the template to a file storage service and referencing it instead.`);
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      // Read file for storage (base64)
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target?.result as string;
        const arrayBuffer = await file.arrayBuffer();
        let text = '';

        if (isDocx) {
        // console.log('[DocumentTemplateConfig] Dynamically importing mammoth...');
        const mammoth = await import('mammoth');
        // console.log('[DocumentTemplateConfig] mammoth imported successfully');
        const result = await mammoth.extractRawText({ arrayBuffer });
        text = result.value;
        } else if (isPdf) {
            try {
                // Dynamically import pdfjs-dist only when needed
                // console.log('[DocumentTemplateConfig] Dynamically importing pdfjs-dist...');
                const pdfjsLib = await import('pdfjs-dist');
                // console.log('[DocumentTemplateConfig] pdfjs-dist imported successfully');
                pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
                const pdf = await loadingTask.promise;
                
                for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex++) {
                    const page = await pdf.getPage(pageIndex);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.map((item: any) => item.str).join(' ');
                    text += pageText + '\n';
                }
            } catch (pdfErr) {
                // console.error('PDF parsing error:', pdfErr);
                throw new Error('Failed to parse PDF content.');
            }
        } else if (isTextBased) {
            text = await file.text();
        }
        
        // Find {{variable}} patterns
        const regex = /\{\{([^}]+)\}\}/g;
        const matches = new Set<string>();
        let match;
        while ((match = regex.exec(text)) !== null) {
          let varName = match[1].trim();

          // Handle triple stash {{{ variable }}}
          if (varName.startsWith('{') && varName.endsWith('}')) {
            varName = varName.substring(1, varName.length - 1).trim();
          }

          // Handle Handlebars/Docxtemplater block syntax
          // Strip leading #, /, ^
          if (varName.startsWith('#') || varName.startsWith('/') || varName.startsWith('^')) {
            varName = varName.substring(1).trim();
          }
          
          // Handle Handlebars helpers (e.g., "each items", "if condition")
          const parts = varName.split(/\s+/);
          if (parts.length > 1 && ['each', 'if', 'unless', 'with'].includes(parts[0])) {
             varName = parts[1];
          } else {
             varName = parts[0];
          }
          
          // Ignore 'else' and 'this'
          if (varName === 'else' || varName === 'this' || varName === '.') continue;

          matches.add(varName);
        }
        
        const variables = Array.from(matches);
        
        // Auto-map if field names match variables
        const newMappings: Record<string, string> = {};
        variables.forEach(variable => {
            // Try to find a field with matching name or label
            const matchingField = fields.find(f => 
                f.name === variable || 
                f.label?.toLowerCase().replace(/\s+/g, '') === variable.toLowerCase().replace(/\s+/g, '')
            );
            if (matchingField) {
                newMappings[variable] = matchingField.name;
            }
        });

        onChange({
          config: {
            ...config,
            templateName: file.name,
            templateFile: base64,
            detectedVariables: variables,
            mappings: newMappings
          }
        });
        
        setIsAnalyzing(false);
      };
      reader.readAsDataURL(file);
      
    } catch (err) {
      // console.error('Error analyzing document:', err);
      setError('Failed to analyze document. Please try again.');
      setIsAnalyzing(false);
    }
  };

  const handleMappingChange = (variable: string, fieldId: string) => {
    onChange({
      config: {
        ...config,
        mappings: {
          ...mappings,
          [variable]: fieldId
        }
      }
    });
  };

  const handleRemoveTemplate = () => {
    onChange({
      config: {
        ...config,
        templateName: undefined,
        templateFile: undefined,
        detectedVariables: [],
        mappings: {}
      }
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const workflowVars = variables.filter((v: any) => v.source === 'workflow');

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Document Template</Label>
        
        {!templateName ? (
          <div className="border-2 border-dashed border-gray-200 rounded-lg p-6 text-center hover:bg-gray-50 transition-colors">
            <Input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pdf,.json,.xml,.txt"
              className="hidden"
              id="template-upload"
              onChange={handleFileUpload}
            />
            <label htmlFor="template-upload" className="cursor-pointer flex flex-col items-center">
              <Upload className="h-8 w-8 text-gray-400 mb-2" />
              <span className="text-sm font-medium text-gray-900">Upload Template File</span>
              <span className="text-xs text-gray-500 mt-1">Supports .docx, .pdf, .json, .xml, .txt</span>
            </label>
          </div>
        ) : (
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FileIcon className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="font-medium text-sm text-gray-900">{templateName}</p>
                  <p className="text-xs text-gray-500">{detectedVariables.length} variables detected</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={handleRemoveTemplate}>
                <X className="h-4 w-4 text-gray-500" />
              </Button>
            </CardContent>
          </Card>
        )}
        
        {isAnalyzing && (
          <div className="flex items-center justify-center py-4 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Analyzing document...
          </div>
        )}

        {error && (
          <div className="flex items-center p-3 text-sm text-red-600 bg-red-50 rounded-md">
            <AlertCircle className="h-4 w-4 mr-2" />
            {error}
          </div>
        )}
      </div>

      {detectedVariables.length > 0 && (
        <div className="space-y-3">
          <Label>Map Variables</Label>
          <div className="border rounded-lg divide-y">
            {detectedVariables.map((variable: string) => (
              <div key={variable} className="flex items-center justify-between p-3">
                <div className="flex items-center space-x-2">
                    <div className="bg-gray-100 px-2 py-1 rounded text-xs font-mono text-gray-700">
                        &#123;&#123;{variable}&#125;&#125;
                    </div>
                </div>
                <div className="w-[200px]">
                  <Select
                    value={mappings[variable] || ''}
                    onValueChange={(value) => handleMappingChange(variable, value)}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Select field" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Form Fields</SelectLabel>
                        {fields.map((field) => (
                          <SelectItem key={field.id} value={field.name}>
                            {field.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                      
                      {workflowVars.length > 0 && (
                        <SelectGroup>
                          <SelectLabel>Workflow Variables</SelectLabel>
                          {workflowVars.map((v) => (
                            <SelectItem key={v.id || v.name} value={`variables.${v.name}`}>
                              {v.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
