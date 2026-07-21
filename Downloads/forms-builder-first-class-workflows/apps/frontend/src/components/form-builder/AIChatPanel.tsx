'use client';

import { useState, useRef, useEffect } from 'react';
import { Bot, Upload, FileText, Send, Check, X, MessageCircle, Sparkles, Brain, AlertTriangle, Loader2, FilePlus, Layout, Columns, Settings, Edit, ChevronDown, ChevronUp, Image, Play } from 'lucide-react';
import { useFormBuilder, formBuilderReducer, FormBuilderAction } from '@/lib/form-builder-context';
import { useToast } from '@/components/ui/use-toast';
import { FormPage, FormSection, FieldType, SectionLayout } from '@/types/form-builder';
import { useRouter } from 'next/navigation';
import { parseDocument } from '@/lib/document-parser';
import { API_BASE_URL } from '@/lib/api';
import { AVAILABLE_MODELS, AIModel } from '@/lib/ai-models';
import { validateSchemaStructure } from '@/lib/schema-validation';
import { useFeatures } from '@/hooks/useFeatures';
import { variableValidationService } from '@/services/variable-validation.service';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  suggestions?: AISuggestion[];
  thinking?: string;
}

interface AISuggestion {
  id: string;
  type: 'add_page' | 'modify_page' | 'add_section' | 'modify_section' | 'add_column' | 'modify_column' | 'add_field' | 'modify_field' | 'set_settings' | 'add_workflow';
  description: string;
  data: any;
  applied?: boolean;
}

interface AIChatPanelProps {
  isInBubble?: boolean;
}

// Simple brace-counting parser to extract complete JSON objects
const extractCompleteObjects = (text: string) => {
  if (!text) return [];

  const objects = [];
  let braceCount = 0;
  let objStartIndex = -1;
  let inString = false;
  let escaped = false;

  try {
    for (let charIndex = 0; charIndex < text.length; charIndex++) {
      const char = text[charIndex];

      if (inString) {
        if (char === '\\' && !escaped) {
          escaped = true;
        } else if (char === '"' && !escaped) {
          inString = false;
        } else {
          escaped = false;
        }
        continue;
      }

      if (char === '"') {
        inString = true;
        continue;
      }

      if (char === '{') {
        if (braceCount === 0) objStartIndex = charIndex;
        braceCount++;
      } else if (char === '}') {
        braceCount--;
        if (braceCount === 0 && objStartIndex !== -1) {
          // Found a complete object
          try {
            const jsonStr = text.substring(objStartIndex, charIndex + 1);
            const obj = JSON.parse(jsonStr);
            objects.push(obj);
          } catch (e) {
            // Ignore parse errors for individual objects
          }
          objStartIndex = -1;
        }
      }
    }
  } catch (e) {
    // Silently fail on extraction errors
  }
  return objects;
};

export function AIChatPanel({ isInBubble = false }: AIChatPanelProps = {}) {
  const { state, dispatch } = useFormBuilder();
  const { isEnabled, logUsage } = useFeatures();
  const { toast } = useToast();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [availableModels, setAvailableModels] = useState<AIModel[]>(AVAILABLE_MODELS);
  const [selectedModel, setSelectedModel] = useState<AIModel>(
    AVAILABLE_MODELS.find(m => m.id === 'mistral:latest') || AVAILABLE_MODELS[0]
  );
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [extractedText, setExtractedText] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch available models from backend
  useEffect(() => {
    const fetchModels = async () => {
      try {
        const token = localStorage.getItem('authToken');
        const res = await fetch(`${API_BASE_URL}/ai/models`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (res.ok) {
          const data = await res.json();
          if (data.models && Array.isArray(data.models)) {
            const serverModels: AIModel[] = data.models.map((m: any) => {
              // Try to map to known definition to keep icons/descriptions
              const known = AVAILABLE_MODELS.find(km => km.id === m.name || km.id === m.model);
              if (known) return known;

              return {
                id: m.name,
                name: m.name,
                description: `${m.details?.parameter_size || ''} ${m.details?.quantization_level || ''} Model`,
                icon: m.name.includes('vision') || m.name.includes('llava') ? '👁️' : '🤖',
                supportsVision: m.name.includes('vision') || m.name.includes('llava')
              };
            });

            // Merge with static default if empty, or just use server models
            if (serverModels.length > 0) {
              setAvailableModels(serverModels);

              // If currently selected model is not in the new list, select the first available
              if (!serverModels.some(m => m.id === selectedModel.id)) {
                setSelectedModel(serverModels.find(m => m.id === 'mistral:latest') || serverModels[0]);
              }
            }
          }
        }
      } catch (error) {
        console.error('Failed to fetch AI models:', error);
      }
    };

    fetchModels();
  }, [selectedModel.id]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Close model selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showModelSelector && !(event.target as Element).closest('.model-selector')) {
        setShowModelSelector(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showModelSelector]);

  // Initialize with welcome message
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: '👋 **Hello! I\'m your System Assistant.**\n\nI can help you with:\n• **Building Forms**: Create or modify forms, add fields, and organize layouts.\n• **System Help**: Answer questions about features, workflows, and settings.\n• **Document Import**: Explain how to import PDFs or images.\n\nHow can I assist you today?',
        timestamp: new Date()
      }]);
    }
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Handle PDF
    if (file.type === 'application/pdf') {
      try {
        setIsLoading(true);
        toast({ title: "Processing PDF", description: "Extracting pages..." });

        const parsed = await parseDocument(file);

        // Store extracted text if available
        if (parsed.text) {
          setExtractedText(parsed.text);
        }

        if (parsed.pages && parsed.pages.length > 0) {
          // Take up to 5 pages to avoid overwhelming the context
          const pages = parsed.pages.slice(0, 5).map(p => p.image);
          setSelectedImages(pages);

          // Auto-select a vision model if current one doesn't support vision
          if (!selectedModel.supportsVision) {
            const visionModel = AVAILABLE_MODELS.find(m => m.supportsVision);
            if (visionModel) setSelectedModel(visionModel);
          }

          toast({ title: "PDF Processed", description: `Extracted ${pages.length} pages and text for analysis.` });
        } else if (parsed.text) {
          toast({ title: "PDF Processed", description: `Extracted text for analysis.` });
        } else {
          toast({ title: "Error", description: "No content could be extracted from the PDF.", variant: "destructive" });
        }
      } catch (error) {
        toast({ title: "Error", description: "Failed to process PDF file.", variant: "destructive" });
      } finally {
        setIsLoading(false);
        // Reset input
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
      return;
    }

    // Handle Images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImages([reader.result as string]);

        // Auto-select a vision model if current one doesn't support vision
        if (!selectedModel.supportsVision) {
          const visionModel = AVAILABLE_MODELS.find(m => m.supportsVision);
          if (visionModel) setSelectedModel(visionModel);
        }
      };
      reader.readAsDataURL(file);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImportClick = () => {
    const formId = state.formId || state.schema.id;
    if (formId && formId !== 'new') {
      router.push(`/admin/forms/builder/${formId}/import`);
    } else {
      toast({
        title: "Save Required",
        description: "Please save the form before importing documents.",
        variant: "default"
      });
    }
  };

  const addMessage = (role: Message['role'], content: string, suggestions?: AISuggestion[], thinking?: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role,
      content,
      timestamp: new Date(),
      suggestions,
      thinking
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const getSchemaSummary = (targetSchema: any = state.schema) => {
    if (!targetSchema || !targetSchema.pages) return 'No existing form structure.';

    const summary = targetSchema.pages.map((p: any) => ({
      id: p.id,
      name: p.name,
      sections: (p.sections || []).map((s: any) => ({
        id: s.id,
        name: s.name,
        columns: s.columns?.map((c: any) => ({
          id: c.id,
          fields: c.fields?.map((f: any) => ({
            id: f.id,
            name: f.name,
            label: f.label,
            type: f.type,
            required: f.required
          }))
        }))
      }))
    }));
    return JSON.stringify(summary);
  };

  const processWithOllama = async (text: string, file?: File, images?: string[], retryCount = 0, schemaOverride?: any) => {
    try {
      setIsLoading(true);

      const schemaSummary = getSchemaSummary(schemaOverride || state.schema);

      // Add selected element context
      const selectedElementContext = state.selectedElement
        ? `\nCurrently Selected Element: ${JSON.stringify(state.selectedElement, null, 2)}`
        : '';

      // Determine prompt based on input type
      let promptPrefix = '';
      if (images && images.length > 0) {
        promptPrefix = `You are an expert form builder AI assistant with vision capabilities. 
        
        CRITICAL VISION INSTRUCTIONS:
        1. Your PRIMARY task is to visually analyze the provided form image(s) and replicate the structure EXACTLY.
        2. Look for visual cues:
           - Text Labels -> Create corresponding Input Fields.
           - Big Text Areas -> Create Textarea fields.
           - Lists with checkboxes -> Create Checkbox groups.
           - Lists with round circles -> Create Radio groups.
           - Tables -> Create Grid/Table layouts or repeating sections.
           - Signatures -> Create Signature fields.
           - "Date" labels or "DD/MM/YYYY" cues -> Create Date Picker fields.
           - "Address", "Street", "City", "Zip" labels -> Create Address fields.
           - "Email" labels -> Create Email fields.
           - "Phone" or "Mobile" labels -> Create Phone fields.
           - "Number", "Quantity", "Amount" labels -> Create Number fields.
        3. Group fields into Sections based on visual headers or spacing.
        4. If the image is a PDF form, extract ALL fields, not just the first few.
        5. Pay close attention to "Required" markers (like asterisks *).
        
        Your Goal: Transform this static image into a fully functional, digital form.
        
        IMPORTANT: You MUST output the form structure as a JSON array in the SUGGESTIONS block.
        `;
      } else {
        promptPrefix = `You are an expert AI assistant for the "Test Grok" system. 
        
        Your capabilities include:
        1. **Form Building**: You can help users create, modify, and organize forms.
        2. **System Knowledge**: You can answer questions about the system features, such as:
           - Form Builder: Drag-and-drop interface, various field types (Text, Email, Date, Signature, etc.).
           - Workflows: Creating approval flows, email notifications, and PDF generation.
           - Import: Importing documents (PDF/Images) to auto-generate forms using AI.
           - Submissions: Viewing and managing form data.
           - Settings: Configuring form properties, access control, and styling.
        
        Your goal is to be a helpful, knowledgeable companion. 
        - If the user asks about building a form, provide specific suggestions or JSON structures.
        - If the user asks general questions ("How do I...", "What is...", "Can I..."), provide clear, step-by-step explanations.
        - If the user asks about "Test Grok" features, explain them accurately based on the context provided.
        
        Always be polite, concise, and helpful.`;
      }

      // Build conversation history
      const history = messages.slice(-5).map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');

      // Prepare the request body
      const requestBody: any = {
        model: selectedModel.id, // Use selected model
        prompt: `${promptPrefix}

Conversation History:
${history}

Current User Input: ${text}

Current Form Structure (use these IDs for modification if applicable):
${schemaSummary}
${selectedElementContext}

IMPORTANT: You are an interactive assistant.
1. If the user asks a question, answer it in the "RESPONSE" section.
2. If the user wants to create or modify the form, provide the changes in the "SUGGESTIONS" section.
3. You can do BOTH: answer/explain AND provide suggestions.

CRITICAL INSTRUCTIONS FOR FORM GENERATION:
- **Specific Naming**: Use specific, custom labels and names based on the context.
- **Top-Down Order**: When creating new content, always order suggestions logically: Page -> Section -> Column -> Field.
- **ID Linking**: When creating new pages, sections, or columns, ALWAYS provide a temporary "id" (e.g., "s1", "c1") and use that ID when adding child elements.
- **Signature Fields**: When the user requests a signature, ALWAYS use the 'signature' field type instead of 'file' or 'image' types.
- **Completeness**: Do not leave out fields. If the user asks for a "Contact Form", include Name, Email, Phone, Message, etc.
- **Context Awareness**: If modifying, respect the existing structure.
- **No Mock Data**: Do not add 'defaultValue' or mock data to fields unless explicitly requested.
- **Seed Data**: Once the form structure is complete, ASK the user if they would like you to generate seed data (JSON) for the form.
- **Generating Seed Data**: If the user asks for seed data, provide it as a JSON code block in the "RESPONSE" section.

Format your response EXACTLY as follows:

THINKING:
[Your step-by-step reasoning process here]

RESPONSE:
[Your conversational response here]

SUGGESTIONS:
\`\`\`json
[
  // ... array of suggestion objects
]
\`\`\`

Expected JSON format for suggestions:
    {
      "type": "add_page|modify_page|add_section|modify_section|add_column|modify_column|add_field|modify_field|set_settings|add_workflow",
      "description": "Human-readable description of what this action does",
      "data": {
        // ... (same as before)
      }
    }

If you are unsure about the format, just output the JSON array of suggestions directly.

${file ? 'Document content to analyze:' : 'User description:'} ${text}

Create a comprehensive form structure based on this content.`,
        stream: true
      };

      // Add images if present
      if (images && images.length > 0) {
        // Ollama expects base64 strings without the data URL prefix
        requestBody.images = images.map(img => img.replace(/^data:image\/[a-z]+;base64,/, ''));
      }

      // If we have a file, we need to extract text first
      if (file) {
        requestBody.prompt += `\n\nFile: ${file.name} (${file.size} bytes)`;
      }

      // Add a placeholder message for streaming
      addMessage('assistant', '', undefined, '');

      const token = localStorage.getItem('authToken');
      const response = await fetch(`${API_BASE_URL}/ai/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status}`);
      }

      if (!response.body) {
        throw new Error('No response body');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullResponse = '';
      let workingSchema = JSON.parse(JSON.stringify(schemaOverride || state.schema)); // Clone initial state for live preview
      let suggestionStartIndex = -1;
      let processedSuggestionsCount = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter(line => line.trim() !== '');

        let chunkResponse = '';

        for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
          const line = lines[lineIndex];
          try {
            const json = JSON.parse(line);
            if (json.response) {
              chunkResponse += json.response;
            }
            if (json.done) {
              // Done signal
            }
          } catch (e) {
            // console.warn('JSON parse error', e);
          }
        }

        if (chunkResponse) {
          fullResponse += chunkResponse;

          // Extract sections for real-time updates
          const thinkingMatch = fullResponse.match(/THINKING:\s*([\s\S]*?)(?=RESPONSE:|SUGGESTIONS:|$)/i);
          const responseMatch = fullResponse.match(/RESPONSE:\s*([\s\S]*?)(?=SUGGESTIONS:|$)/i);

          const thinking = thinkingMatch ? thinkingMatch[1].trim() : '';
          const content = responseMatch ? responseMatch[1].trim() : '';

          // Update the last message
          setMessages(prev => {
            const newMessages = [...prev];
            if (newMessages.length > 0 && newMessages[newMessages.length - 1].role === 'assistant') {
              const lastMsg = newMessages[newMessages.length - 1];
              lastMsg.thinking = thinking;
              lastMsg.content = content || (thinking ? '' : fullResponse); // Fallback if no sections found yet
            }
            return newMessages;
          });

          // LIVE PREVIEW LOGIC
          // Check for SUGGESTIONS block start if not found yet
          if (suggestionStartIndex === -1) {
            const match = fullResponse.match(/SUGGESTIONS:\s*(`{3}json)?\s*\[?/i);
            if (match && match.index !== undefined) {
              suggestionStartIndex = match.index + match[0].length;
            }
          }

          // If we are in the suggestions block, try to parse new objects
          if (suggestionStartIndex !== -1) {
            const suggestionsContent = fullResponse.substring(suggestionStartIndex);

            let foundObjects: any[] = [];
            try {
              foundObjects = extractCompleteObjects(suggestionsContent);
            } catch (e) {
              // Ignore extraction errors
            }

            // If we have new objects to process
            if (foundObjects.length > processedSuggestionsCount) {
              const newObjects = foundObjects.slice(processedSuggestionsCount);

              newObjects.forEach((obj, index) => {
                // Massage data if needed (handle array data)
                const itemsToProcess = Array.isArray(obj.data) && Array.isArray(obj.data[0]?.options) === false ? obj.data : [obj.data];
                // Note: The above check is a bit loose, but follows processFieldData logic somewhat.
                // Let's stick to the standard processFieldData flow.

                // Handle array of data items (like multiple fields in one suggestion)
                if (Array.isArray(obj.data)) {
                  obj.data.forEach((item: any, subIndex: number) => {
                    const processedData = processFieldData(item);
                    const suggestion: AISuggestion = {
                      id: `stream-${Date.now()}-${processedSuggestionsCount}-${subIndex}`,
                      type: obj.type,
                      description: obj.description,
                      data: processedData,
                      applied: true
                    };
                    workingSchema = applySuggestionToSchema(workingSchema, suggestion, state.currentPage);
                  });
                } else {
                  const processedData = processFieldData(obj.data || {});
                  const suggestion: AISuggestion = {
                    id: `stream-${Date.now()}-${processedSuggestionsCount}`,
                    type: obj.type,
                    description: obj.description,
                    data: processedData,
                    applied: true
                  };
                  workingSchema = applySuggestionToSchema(workingSchema, suggestion, state.currentPage);
                }
              });

              processedSuggestionsCount = foundObjects.length;

              // Dispatch the update to the canvas
              logUsage('ai-form-builder', 'apply_live_preview', {
                suggestionsCount: foundObjects.length
              });
              dispatch({
                type: 'START_AI_PREVIEW',
                payload: workingSchema
              });
            }
          }
        }
      }

      // Parse suggestions from the full response at the end
      let suggestions: AISuggestion[] = [];
      const suggestionsMatch = fullResponse.match(/SUGGESTIONS:\s*```json\s*([\s\S]*?)\s*```/i) ||
        fullResponse.match(/SUGGESTIONS:\s*(\[[\s\S]*\])/i) ||
        // Fallback: Look for any JSON array block if no SUGGESTIONS tag
        fullResponse.match(/```json\s*(\[\s*[\s\S]*?\])\s*```/i) ||
        fullResponse.match(/(\[\s*\{[\s\S]*?\}\s*\])/i);

      if (suggestionsMatch) {
        try {
          const jsonStr = suggestionsMatch[1];
          // Fix common issues
          let fixedJson = jsonStr
            .replace(/,\s*}/g, '}')  // Remove trailing commas
            .replace(/,\s*]/g, ']')  // Remove trailing commas in arrays
            .replace(/([^,{])\s*\n\s*"/g, '$1,"')  // Add missing commas between objects
            .replace(/"\s*\n\s*{/g, '",{')  // Fix object separations
            .replace(/"\s*\n\s*}/g, '"}'); // Fix closing braces

          const parsedSuggestions = JSON.parse(fixedJson);

          if (Array.isArray(parsedSuggestions)) {
            parsedSuggestions.forEach((suggestion: any, index: number) => {
              // Handle cases where data is an array (multiple items in one suggestion)
              if (Array.isArray(suggestion.data)) {
                suggestion.data.forEach((item: any, subIndex: number) => {
                  const processedItem = processFieldData(item);
                  suggestions.push({
                    ...suggestion,
                    id: `suggestion-${Date.now()}-${index}-${subIndex}`,
                    data: processedItem,
                    description: `${suggestion.description} (${subIndex + 1})`
                  });
                });
              } else {
                if (!suggestion.data) suggestion.data = {};
                suggestion.data = processFieldData(suggestion.data);
                suggestions.push({
                  ...suggestion,
                  id: `suggestion-${Date.now()}-${index}`,
                });
              }
            });
          }
        } catch (e) {
          console.error('Error parsing suggestions JSON:', e);
          // Try manual extraction as fallback
          suggestions = extractSuggestionsFromText(fullResponse);
        }
      } else {
        // Fallback if no SUGGESTIONS block found
        suggestions = extractSuggestionsFromText(fullResponse);
      }

      // Final update with suggestions
      setMessages(prev => {
        const newMessages = [...prev];
        if (newMessages.length > 0 && newMessages[newMessages.length - 1].role === 'assistant') {
          const lastMsg = newMessages[newMessages.length - 1];
          // Mark suggestions as applied since we used Live Preview
          lastMsg.suggestions = suggestions.map(s => ({ ...s, applied: true }));
        }
        return newMessages;
      });

      // AUTO-FIX LOOP LOGIC
      // Only trigger if we have suggestions and haven't exceeded retry limit
      if (retryCount < 3 && suggestions.length > 0) {
        // Re-apply all suggestions to ensure we validate the exact final state
        // We use workingSchema which should be up to date, but to be safe let's re-derive from the base
        let finalSchema = JSON.parse(JSON.stringify(schemaOverride || state.schema));
        suggestions.forEach(suggestion => {
          finalSchema = applySuggestionToSchema(finalSchema, suggestion, state.currentPage);
        });

        const validationErrors = validateSchemaStructure(finalSchema);
        const criticalErrors = validationErrors.filter(e => e.type === 'error');

        if (criticalErrors.length > 0) {
          const errorMsg = criticalErrors.map(e => `- ${e.message} (in ${e.location})`).join('\n');

          // Add a system message to inform the user (and the AI in next turn)
          // We add it to the messages state so the user sees it
          addMessage('system', `⚠️ Auto-Fix: Detected ${criticalErrors.length} issues in the generated form:\n${errorMsg}\n\nApplying fixes...`);

          // Recursive call with error context and the BROKEN schema as the base
          // The AI needs to know the current broken state to fix it
          await processWithOllama(
            `The previous changes resulted in the following errors:\n${errorMsg}\n\nPlease fix these errors and output the corrected schema structure.`,
            undefined,
            undefined,
            retryCount + 1,
            finalSchema // Pass the broken schema so AI sees what it built
          );
          return; // Exit current execution
        }
      }

    } catch (error) {
      console.error('Ollama API error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      let friendlyMessage = '❌ Sorry, I encountered an error. ';
      if (errorMessage.includes('fetch')) {
        friendlyMessage += 'Unable to connect to the AI service. Please check your internet connection and try again.';
      } else {
        friendlyMessage += 'Please try again or contact support if the problem persists.';
      }

      addMessage('assistant', friendlyMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() && selectedImages.length === 0 && !extractedText) return;

    const messageText = inputText.trim();
    let content = messageText;

    if (selectedImages.length > 0) {
      content += `\n\n[${selectedImages.length} Image(s) Uploaded]`;
    }
    if (extractedText) {
      content += `\n\n[Document Text Attached]`;
    }

    const currentImages = [...selectedImages];
    const currentText = extractedText;

    addMessage('user', content);
    logUsage('ai-form-builder', 'send_message', {
      hasImages: currentImages.length > 0,
      hasExtractedText: !!currentText,
      model: selectedModel.id
    });

    setInputText('');
    setSelectedImages([]);
    setExtractedText('');

    // Append text to the prompt sent to AI
    let promptText = messageText;
    if (currentText) {
      // Increase context window to 100k characters
      promptText += `\n\nDocument Content:\n${currentText.substring(0, 100000)}`;
    }

    await processWithOllama(promptText, undefined, currentImages.length > 0 ? currentImages : undefined);
  };

  // Helper to apply a single suggestion to a schema clone
  // Valid field types supported by the system
  const VALID_FIELD_TYPES = [
    'text', 'textarea', 'select', 'multiselect', 'radio', 'checkbox',
    'file', 'image', 'date', 'datetime', 'number', 'email', 'phone',
    'url', 'password', 'signature', 'divider', 'spacer', 'label',
    'logic', 'calculation', 'fragment', 'datagrid', 'barcode', 'switch'
  ];

  // Process AI field data to match our expected format
  const processFieldData = (data: any) => {
    const processed = { ...data };

    // Normalize type vs fieldType
    if (!processed.fieldType && processed.type) {
      processed.fieldType = processed.type;
    }

    // Validate and sanitize fieldType
    if (processed.fieldType) {
      const originalType = processed.fieldType.toLowerCase().trim();

      // Common AI hallucinations mapping
      const typeMapping: Record<string, string> = {
        'string': 'text',
        'input': 'text',
        'textfield': 'text',
        'longtext': 'textarea',
        'address': 'textarea', // Map address to textarea
        'int': 'number',
        'integer': 'number',
        'decimal': 'number',
        'currency': 'number', // Currency is a dataType of number
        'float': 'number',
        'boolean': 'switch',
        'bool': 'switch',
        'toggle': 'switch',
        'check': 'checkbox',
        'option': 'radio',
        'options': 'radio',
        'datetime-local': 'datetime',
        'picture': 'image',
        'upload': 'file',
        'attachment': 'file',
        'conditional': 'text'
      };

      if (typeMapping[originalType]) {
        console.log(`AI: Mapped field type '${originalType}' to '${typeMapping[originalType]}'`);
        processed.fieldType = typeMapping[originalType];

        // Special handling for currency/percentage which are dataTypes
        if (originalType === 'currency' || originalType === 'percentage') {
          processed.dataType = originalType;
        }
      } else if (!VALID_FIELD_TYPES.includes(originalType)) {
        console.warn(`AI: Invalid field type '${originalType}' generated. Defaulting to 'text'.`);
        toast({
          title: "AI Suggestion Adjusted",
          description: `Changed unsupported field type "${originalType}" to "text".`,
          variant: "default" // Info warning
        });
        processed.fieldType = 'text';
      } else {
        processed.fieldType = originalType;
      }
    }

    // Convert options array to proper format for radio/checkbox fields
    if (processed.options && Array.isArray(processed.options)) {
      // Check if it's already in the right format (objects with label/value)
      if (processed.options.length > 0 && typeof processed.options[0] === 'object' && processed.options[0].label) {
        // Already in correct format
      } else {
        // Convert simple array to object format
        processed.options = processed.options.map((option: string, idx: number) => ({
          label: option,
          value: option.toLowerCase().replace(/\s+/g, '_')
        }));
      }
    }

    return processed;
  };

  const applySuggestionToSchema = (schema: any, suggestion: AISuggestion, currentPageIndex: number): any => {
    const newSchema = JSON.parse(JSON.stringify(schema)); // Deep clone

    // Helper to find page
    const findPage = (idOrName?: string) => {
      if (!idOrName) return newSchema.pages[currentPageIndex] || newSchema.pages[0];
      return newSchema.pages.find((p: any) => p.id === idOrName) ||
        newSchema.pages.find((p: any) => p.name.toLowerCase() === idOrName.toLowerCase()) ||
        newSchema.pages[currentPageIndex] ||
        newSchema.pages[0];
    };

    // Helper to find section
    const findSection = (page: any, idOrName?: string) => {
      if (!page) return null;
      if (!page.sections || page.sections.length === 0) {
        // Create default section if none exists
        const sectionNow = new Date().toISOString();
        const newSection = {
          id: `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: 'Main Section',
          description: '',
          layout: 'single' as SectionLayout,
          columns: [{
            id: `column-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            title: '',
            width: '1fr',
            rowId: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            fields: [],
            order: 0,
            createdAt: sectionNow,
            updatedAt: sectionNow
          }],
          showTitle: false,
          createdAt: sectionNow,
          updatedAt: sectionNow
        };
        page.sections = [newSection];
        return newSection;
      }

      if (!idOrName) return page.sections[0];
      return page.sections.find((s: any) => s.id === idOrName) ||
        page.sections.find((s: any) => s.name.toLowerCase() === idOrName.toLowerCase()) ||
        page.sections[0];
    };

    // Helper to find column
    const findColumn = (section: any, idOrName?: string) => {
      if (!section) return null;
      if (!section.columns || section.columns.length === 0) {
        // Create default column if none exists
        const columnNow = new Date().toISOString();
        const newColumn = {
          id: `column-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          title: '',
          width: '1fr',
          rowId: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          fields: [],
          order: 0,
          createdAt: columnNow,
          updatedAt: columnNow
        };
        section.columns = [newColumn];
        return newColumn;
      }

      if (!idOrName) return section.columns[0];
      return section.columns.find((c: any) => c.id === idOrName) ||
        section.columns.find((c: any) => c.title.toLowerCase() === idOrName.toLowerCase()) ||
        section.columns[0];
    };

    try {
      switch (suggestion.type) {
        case 'add_page': {
          const pageNow = new Date().toISOString();
          const newPage = {
            id: suggestion.data?.id || `page-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: suggestion.data?.name || 'New Page',
            description: suggestion.data?.description || '',
            order: newSchema.pages.length,
            sections: [{
              id: `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              name: 'Main Section',
              description: '',
              layout: 'single' as SectionLayout,
              columns: [{
                id: `column-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                title: '',
                width: '1fr',
                rowId: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                fields: [],
                order: 0,
                createdAt: pageNow,
                updatedAt: pageNow
              }],
              showTitle: true,
              createdAt: pageNow,
              updatedAt: pageNow
            }],
            createdAt: pageNow,
            updatedAt: pageNow
          };
          newSchema.pages.push(newPage);
          break;
        }

        case 'modify_page': {
          const page = findPage(suggestion.data.pageId);
          if (page) {
            if (suggestion.data.name !== undefined) page.name = suggestion.data.name;
            if (suggestion.data.description !== undefined) page.description = suggestion.data.description;
            page.updatedAt = new Date().toISOString();
          }
          break;
        }

        case 'add_section': {
          const page = findPage(suggestion.data.pageId);
          if (page) {
            const sectionNow = new Date().toISOString();
            const newSection = {
              id: suggestion.data?.id || `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              name: suggestion.data.name || 'New Section',
              description: suggestion.data.description || '',
              layout: (suggestion.data.columns === 2 ? 'two_col' : suggestion.data.columns === 3 ? 'three_col' : 'single') as SectionLayout,
              columns: (() => {
                const rowId = `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                return Array.from({ length: suggestion.data.columns || 1 }, (_, index) => ({
                  id: `column-${Date.now()}-${Math.random().toString(36).substr(2, 9)}-${index}`,
                  title: '',
                  width: '1fr',
                  rowId: rowId,
                  fields: [],
                  order: index,
                  createdAt: sectionNow,
                  updatedAt: sectionNow
                }));
              })(),
              showTitle: true,
              createdAt: sectionNow,
              updatedAt: sectionNow
            };
            page.sections.push(newSection);
          }
          break;
        }

        case 'modify_section': {
          const page = findPage(suggestion.data.pageId);
          const section = findSection(page, suggestion.data.sectionId);
          if (section) {
            if (suggestion.data.name !== undefined) section.name = suggestion.data.name;
            if (suggestion.data.description !== undefined) section.description = suggestion.data.description;
            section.updatedAt = new Date().toISOString();
          }
          break;
        }

        case 'add_column': {
          const page = findPage(suggestion.data.pageId);
          const section = findSection(page, suggestion.data.sectionId);
          if (section) {
            const columnNow = new Date().toISOString();
            const newColumn = {
              id: suggestion.data?.id || `column-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              title: suggestion.data.title || '',
              width: '1fr',
              rowId: `row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              fields: suggestion.data.fields && Array.isArray(suggestion.data.fields)
                ? suggestion.data.fields.map((f: any, idx: number) => {
                  const processed = processFieldData(f);
                  const uniqueSuffix = Math.random().toString(36).substr(2, 7);
                  return {
                    id: processed.id || `field-${Date.now()}-${idx}-${uniqueSuffix}`,
                    name: processed.name || processed.label?.toLowerCase().replace(/[^a-z0-9]/g, '_') || `field_${Date.now()}_${idx}_${uniqueSuffix}`,
                    label: processed.label || 'New Field',
                    type: processed.fieldType || 'text',
                    dataType: processed.dataType || 'string',
                    required: processed.required || false,
                    order: idx,
                    properties: processed.properties || {},
                    validation: processed.validation || {},
                    showLabel: true,
                    labelPosition: 'above'
                  };
                })
                : [],
              order: section.columns.length,
              createdAt: columnNow,
              updatedAt: columnNow
            };
            section.columns.push(newColumn);
          }
          break;
        }

        case 'modify_column': {
          const page = findPage(suggestion.data.pageId);
          const section = findSection(page, suggestion.data.sectionId);
          const column = findColumn(section, suggestion.data.columnId);
          if (column) {
            if (suggestion.data.title !== undefined) column.title = suggestion.data.title;
            column.updatedAt = new Date().toISOString();
          }
          break;
        }

        case 'add_field': {
          const page = findPage(suggestion.data.pageId);
          const section = findSection(page, suggestion.data.sectionId);
          const column = findColumn(section, suggestion.data.columnId);

          if (column) {
            const processed = processFieldData(suggestion.data);
            const existingNames = variableValidationService.getAllVariableNames(newSchema);
            const uniqueName = variableValidationService.generateUniqueVariableName(
              processed.name || processed.label || 'field',
              existingNames
            );

            const newField = {
              id: `field-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              name: uniqueName,
              label: processed.label || 'New Field',
              type: processed.fieldType || 'text',
              dataType: processed.dataType || 'string',
              required: processed.required || false,
              order: (column.fields?.length || 0) + 1,
              properties: {
                ...(processed.properties || {}),
                ...(processed.options ? { options: processed.options } : {})
              },
              validation: processed.validation || {},
              showLabel: true,
              labelPosition: 'above' as const
            };
            if (!column.fields) column.fields = [];
            column.fields.push(newField);
          }
          break;
        }

        case 'modify_field': {
          // Logic to find field - simplified for schema traversal
          let targetField = null;

          // Try direct path first
          if (suggestion.data.pageId && suggestion.data.sectionId && suggestion.data.columnId && suggestion.data.fieldId) {
            const p = newSchema.pages.find((p: any) => p.id === suggestion.data.pageId);
            const s = p?.sections.find((s: any) => s.id === suggestion.data.sectionId);
            const c = s?.columns.find((c: any) => c.id === suggestion.data.columnId);
            targetField = c?.fields.find((f: any) => f.id === suggestion.data.fieldId);
          }

          // Search if not found
          if (!targetField) {
            for (let pIdx = 0; pIdx < newSchema.pages.length; pIdx++) {
              const p = newSchema.pages[pIdx];
              for (let sIdx = 0; sIdx < p.sections.length; sIdx++) {
                const s = p.sections[sIdx];
                for (let cIdx = 0; cIdx < s.columns.length; cIdx++) {
                  const c = s.columns[cIdx];
                  const f = c.fields?.find((f: any) =>
                    (suggestion.data.fieldId && f.id === suggestion.data.fieldId) ||
                    (suggestion.data.name && f.name === suggestion.data.name) ||
                    (suggestion.data.label && f.label === suggestion.data.label)
                  );
                  if (f) {
                    targetField = f;
                    break;
                  }
                }
                if (targetField) break;
              }
              if (targetField) break;
            }
          }

          if (targetField) {
            Object.assign(targetField, suggestion.data.updates || {});
          }
          break;
        }

        case 'set_settings': {
          if (!newSchema.settings) newSchema.settings = {};
          Object.assign(newSchema.settings, suggestion.data);
          break;
        }
      }
    } catch (error) {
      console.error('Error applying suggestion to schema:', error);
    }

    return newSchema;
  };

  const handlePreviewChanges = (suggestions: AISuggestion[]) => {
    // Always start from the CURRENT schema state in the context
    // If we are in preview mode, state.schema IS the preview schema
    // If we are not, state.schema IS the original schema
    // This allows accumulation of changes
    let currentSchema = state.schema;

    suggestions.forEach(suggestion => {
      currentSchema = applySuggestionToSchema(currentSchema, suggestion, state.currentPage);
    });

    dispatch({
      type: 'START_AI_PREVIEW',
      payload: currentSchema
    });

    // Update local message state to mark as applied
    setMessages(prev => prev.map(msg => ({
      ...msg,
      suggestions: msg.suggestions?.map(s =>
        suggestions.find(applied => applied.id === s.id)
          ? { ...s, applied: true }
          : s
      )
    })));

    toast({
      title: "Preview Mode",
      description: `Applied ${suggestions.length} change(s) to preview.`,
    });
  };

  const applySuggestion = (suggestion: AISuggestion) => {
    handlePreviewChanges([suggestion]);
  };


  const rejectSuggestion = (suggestionId: string) => {
    setMessages(prev => prev.map(msg => ({
      ...msg,
      suggestions: msg.suggestions?.filter(s => s.id !== suggestionId)
    })));
  };



  // Extract suggestions from malformed JSON/text
  const extractSuggestionsFromText = (text: string): AISuggestion[] => {
    const suggestions: AISuggestion[] = [];

    try {
      // Try to find JSON-like structures in the text
      const jsonMatches = text.match(/{\s*"suggestions"\s*:\s*\[[\s\S]*?\]\s*}/);

      if (jsonMatches) {
        // Try to parse the JSON structure
        const jsonText = jsonMatches[0];
        // Fix common issues
        let fixedJson = jsonText
          .replace(/,\s*}/g, '}')  // Remove trailing commas
          .replace(/,\s*]/g, ']')  // Remove trailing commas in arrays
          .replace(/([^,{])\s*\n\s*"/g, '$1,"')  // Add missing commas between objects
          .replace(/"\s*\n\s*{/g, '",{')  // Fix object separations
          .replace(/"\s*\n\s*}/g, '"}'); // Fix closing braces

        const parsed = JSON.parse(fixedJson);
        if (parsed.suggestions) {
          return parsed.suggestions.map((s: any, index: number) => ({
            ...s,
            id: `manual-${Date.now()}-${index}`,
            data: s.data || {}
          }));
        }
      }

      // Fallback: Try to extract individual suggestions using regex
      const suggestionRegex = /{\s*"type"\s*:\s*"([^"]+)"\s*,\s*"description"\s*:\s*"([^"]+)"(?:\s*,\s*"data"\s*:\s*({[^}]*}))?\s*}/g;
      let match;

      while ((match = suggestionRegex.exec(text)) !== null) {
        const [, type, description, dataStr] = match;
        let data = {};

        if (dataStr) {
          try {
            data = JSON.parse(dataStr);
          } catch (e) {
            // If data parsing fails, create basic data
            data = { name: description.split(' ').slice(-1)[0] || 'Item' };
          }
        }

        suggestions.push({
          type: type as any,
          description,
          data,
          id: `regex-${Date.now()}-${suggestions.length}`
        });
      }

    } catch (error) {
      console.error('Manual extraction error:', error);
    }

    return suggestions;
  };

  const getSuggestionIcon = (type: AISuggestion['type']) => {
    switch (type) {
      case 'add_page':
      case 'modify_page':
        return <FilePlus className="h-4 w-4 text-blue-600" />;
      case 'add_section':
      case 'modify_section':
        return <Layout className="h-4 w-4 text-green-600" />;
      case 'add_column':
      case 'modify_column':
        return <Columns className="h-4 w-4 text-purple-600" />;
      case 'add_field':
      case 'modify_field':
        return <Edit className="h-4 w-4 text-orange-600" />;
      case 'set_settings':
        return <Settings className="h-4 w-4 text-gray-600" />;
      case 'add_workflow':
        return <Sparkles className="h-4 w-4 text-indigo-600" />;
      default:
        return <Sparkles className="h-4 w-4 text-blue-600" />;
    }
  };

  const getSuggestionTypeColor = (type: AISuggestion['type']) => {
    switch (type) {
      case 'add_page':
      case 'modify_page':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'add_section':
      case 'modify_section':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'add_column':
      case 'modify_column':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'add_field':
      case 'modify_field':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'set_settings':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'add_workflow':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  const handleManualAddField = (type: string, label: string) => {
    const currentPage = state.schema.pages[state.currentPage || 0];
    if (!currentPage) {
      toast({ title: "Error", description: "No page selected", variant: "destructive" });
      return;
    }

    // Find best section/column (use selected element if possible)
    let targetSectionId = currentPage.sections[0]?.id;
    let targetColumnId = currentPage.sections[0]?.columns[0]?.id;

    // If there's a selected element, try to place near it
    // For now, just appending to first column of first section is fine for MVP

    if (!targetSectionId || !targetColumnId) {
      toast({ title: "Error", description: "Page has no sections/columns", variant: "destructive" });
      return;
    }

    const newField = {
      id: `field-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: label.toLowerCase().replace(/[^a-z0-9]/g, '_').substring(0, 50),
      label: label,
      type: type as FieldType,
      dataType: 'string' as const,
      required: false,
      order: 999, // Will be fixed by reducer
      properties: {},
      validation: {},
      showLabel: true,
      labelPosition: 'above' as const
    };

    dispatch({
      type: 'ADD_FIELD',
      payload: {
        pageId: currentPage.id,
        sectionId: targetSectionId,
        columnId: targetColumnId,
        field: newField
      }
    });

    toast({
      title: "Field Added",
      description: `Added "${label}" to the form.`
    });
  };

  return (
    <div className={`h-full flex flex-col bg-white ${!isInBubble ? 'border-l border-gray-200' : ''}`}>
      {/* Header - hide in bubble mode since bubble has its own */}
      {!isInBubble && (
        <div className="px-4 py-3 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="p-1.5 bg-blue-100 rounded-lg">
                <Bot className="h-4 w-4 text-blue-600" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900">AI Form Assistant</h3>
                <p className="text-xs text-gray-500">Powered by DeepSeek R1</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Model Selector */}
      <div className="px-4 py-2 border-b border-gray-100 bg-gray-50/50">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-gray-600">AI Model:</span>
          <div className="relative model-selector">
            <button
              onClick={() => setShowModelSelector(!showModelSelector)}
              className="flex items-center space-x-2 px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors"
            >
              <span className="text-xs">{selectedModel.icon}</span>
              <span className="text-xs font-medium">{selectedModel.name.split(' ')[0]}</span>
              {showModelSelector ? (
                <ChevronUp className="h-3 w-3 text-gray-500" />
              ) : (
                <ChevronDown className="h-3 w-3 text-gray-500" />
              )}
            </button>

            {showModelSelector && (
              <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-gray-200 rounded-md shadow-lg z-50">
                <div className="py-1">
                  {availableModels.map((model) => (
                    <button
                      key={model.id}
                      onClick={() => {
                        setSelectedModel(model);
                        setShowModelSelector(false);
                      }}
                      className={`w-full px-3 py-2 text-left hover:bg-gray-50 transition-colors ${selectedModel.id === model.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                        }`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className="text-sm">{model.icon}</span>
                        <div>
                          <div className="text-sm font-medium">{model.name}</div>
                          <div className="text-xs text-gray-500">{model.description}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>


      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 block">
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-lg px-3 py-2 ${message.role === 'user'
              ? 'bg-blue-600 text-white'
              : message.role === 'assistant'
                ? 'bg-gray-100 text-gray-900'
                : 'bg-yellow-100 text-yellow-800'
              }`}>
              {message.thinking && (
                <div className="mb-2 p-2 bg-white/50 rounded text-xs text-gray-500 italic border-l-2 border-blue-300">
                  <div className="font-semibold not-italic mb-1 flex items-center gap-1">
                    <Brain className="h-3 w-3" />
                    Thinking Process:
                  </div>
                  {message.thinking}
                </div>
              )}
              <p className="text-sm whitespace-pre-wrap">{message.content}</p>

              {/* AI Suggestions */}
              {message.suggestions && message.suggestions.length > 0 && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-1 text-xs font-medium text-gray-600">
                      <Sparkles className="h-3 w-3" />
                      <span>Suggestions:</span>
                    </div>
                    <button
                      onClick={() => handlePreviewChanges(message.suggestions || [])}
                      className="text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700 transition-colors flex items-center space-x-1"
                    >
                      <Play className="h-3 w-3" />
                      <span>Preview All</span>
                    </button>
                  </div>
                  {message.suggestions.map((suggestion) => (
                    <div key={`${suggestion.id}-${suggestion.applied ? 'applied' : 'pending'}`} className={`bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border p-3 space-y-3 ${getSuggestionTypeColor(suggestion.type).split(' ')[2]}`}>
                      <div className="flex items-start space-x-2">
                        <div className="p-1 bg-white rounded">
                          {getSuggestionIcon(suggestion.type)}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm text-gray-800 font-medium">{suggestion.description}</p>
                          <div className="mt-2 flex items-center space-x-2">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getSuggestionTypeColor(suggestion.type)}`}>
                              {suggestion.type.replace('_', ' ').toUpperCase()}
                            </span>
                            {suggestion.data.fieldType && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                {suggestion.data.fieldType}
                              </span>
                            )}
                            {suggestion.data.required && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                Required
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex space-x-2">
                        <button
                          onClick={() => applySuggestion(suggestion)}
                          disabled={suggestion.applied}
                          className={`flex items-center space-x-1 px-3 py-2 text-sm rounded-lg font-medium transition-all ${suggestion.applied
                            ? 'bg-green-100 text-green-700 cursor-not-allowed shadow-sm'
                            : 'bg-green-600 text-white hover:bg-green-700 hover:shadow-md'
                            }`}
                        >
                          {suggestion.applied ? (
                            <>
                              <Check className="h-4 w-4" />
                              <span>✓ Applied</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-4 w-4" />
                              <span>Apply to Form</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => rejectSuggestion(suggestion.id)}
                          className="flex items-center space-x-1 px-3 py-2 text-sm bg-gray-600 text-white hover:bg-gray-700 rounded-lg font-medium transition-all hover:shadow-md"
                        >
                          <X className="h-4 w-4" />
                          <span>Skip</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs opacity-70 mt-1">
                {message.timestamp.toLocaleTimeString()}
              </p>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-lg px-3 py-2 max-w-[85%]">
              <div className="flex items-center space-x-2">
                <Loader2 className="h-4 w-4 animate-spin text-gray-600" />
                <span className="text-sm text-gray-600">Analyzing with AI...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-200 p-4 space-y-3">
        {/* File Uploads */}
        <div className="flex items-center space-x-2">
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/*,.pdf"
            onChange={handleFileSelect}
          />
          <button
            onClick={handleImportClick}
            className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg border border-gray-300 hover:border-gray-400"
            title="Import PDF/Doc to Builder"
          >
            <Upload className="h-4 w-4" />
            <span>Import Document</span>
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className={`flex items-center space-x-2 px-3 py-2 text-sm rounded-lg border transition-colors ${selectedImages.length > 0
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'text-gray-600 hover:bg-gray-100 border-gray-300 hover:border-gray-400'
              }`}
            title="Analyze Image/PDF with LLaVA"
          >
            <Image className="h-4 w-4" />
            <span>{selectedImages.length > 0 ? `${selectedImages.length} Selected` : 'Analyze Image/PDF'}</span>
          </button>
        </div>

        {/* Image Preview */}
        {(selectedImages.length > 0 || extractedText) && (
          <div className="flex gap-2 overflow-x-auto py-2 items-center">
            {selectedImages.map((img, idx) => (
              <div key={idx} className="relative inline-block shrink-0">
                <img src={img} alt={`Page ${idx + 1}`} className="h-20 w-auto rounded-lg border border-gray-200" />
                <button
                  onClick={() => setSelectedImages(prev => prev.filter((_, i) => i !== idx))}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 hover:bg-red-600 shadow-sm"
                >
                  <X className="h-3 w-3" />
                </button>
                <span className="absolute bottom-0 right-0 bg-black/50 text-white text-[10px] px-1 rounded-tl">
                  {idx + 1}
                </span>
              </div>
            ))}
            {extractedText && (
              <div className="relative inline-flex items-center justify-center h-20 w-20 bg-gray-100 rounded-lg border border-gray-200 shrink-0">
                <div className="text-center p-1">
                  <FileText className="h-6 w-6 mx-auto text-gray-500 mb-1" />
                  <span className="text-[10px] text-gray-600 block leading-tight">Text<br />Extracted</span>
                </div>
                <button
                  onClick={() => setExtractedText('')}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 hover:bg-red-600 shadow-sm"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Text Input */}
        <div className="flex space-x-2">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Describe your form needs, or click an example above..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            rows={3}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
          />
          <button
            onClick={handleSendMessage}
            disabled={(!inputText.trim() && selectedImages.length === 0 && !extractedText) || isLoading}
            className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>Press Enter to send, Shift+Enter for new line</span>
          <div className="flex items-center space-x-1">
            <Brain className="h-3 w-3" />
            <span>Ollama AI</span>
          </div>
        </div>
      </div>
    </div>
  );
}
