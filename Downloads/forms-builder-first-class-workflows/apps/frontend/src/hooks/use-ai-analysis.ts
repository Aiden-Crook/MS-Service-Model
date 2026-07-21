
import { useState } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { api } from '@/lib/api';
import { DEFAULT_VISION_MODEL, DEFAULT_TEXT_MODEL } from '@/lib/ai-models';

export interface AIFieldSuggestion {
  id?: string;
  type: string;
  label: string;
  confidence?: number;
  options?: { label: string; value: string }[];
  required?: boolean;
}

export function useAIAnalysis() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();

  const analyzeDocument = async (text: string, context?: string, images?: string[], modelId?: string): Promise<AIFieldSuggestion[]> => {
    setIsAnalyzing(true);
    try {
      const requestBody: any = {
        model: modelId || (images && images.length > 0 ? DEFAULT_VISION_MODEL : DEFAULT_TEXT_MODEL),
        prompt: `You are an expert form builder AI assistant with vision capabilities.
        
        CRITICAL VISION INSTRUCTIONS:
        1. Your PRIMARY task is to visually analyze the provided form image(s) and extract the form fields structure.
        2. If images are provided, rely on them. The text content is secondary context.
        3. Look for specific visual field cues:
           - Text Labels near input boxes -> "text"
           - Large empty boxes -> "textarea"
           - Lists with square checkboxes -> "checkbox"
           - Lists with round radio buttons -> "radio"
           - "Date" labels or "DD/MM/YYYY" patterns -> "date"
           - "Address" blocks -> "textarea" (or "text")
           - "Email" labels -> "email"
           - "Phone" labels -> "phone"
           - "Number", "Quantity", "Amount" -> "number"
           - "Signature" lines -> "signature"
        4. Pay close attention to "Required" markers (like asterisks *).

        Context: ${context || 'General form'}

        Return ONLY a valid JSON object with this structure:
        {
          "fields": [
            {
              "label": "Field Label",
              "type": "text|textarea|number|email|date|phone|checkbox|radio|select|signature|file",
              "required": boolean,
              "options": ["Option 1", "Option 2"] // Only for select/radio/checkbox
            }
          ]
        }

        IMPORTANT: Output strictly valid JSON. Do not include markdown formatting. Do not include explanations.

        ${text ? `Document Content (OCR/Text):\n${text.substring(0, 50000)}` : ''}
        `,
        stream: false
      };

      if (images && images.length > 0) {
         requestBody.images = images.map(img => img.replace(/^data:image\/[a-z]+;base64,/, ''));
      }

      const response = await api.post('/ai/generate', requestBody);
      const result = response.data;
      const aiResponse = result.response;
      
      // Parse JSON from response (handle potential markdown wrapping and loose formats)
      let cleanJson = aiResponse.trim();
      // Remove markdown code blocks if present
      cleanJson = cleanJson.replace(/```json/g, '').replace(/```/g, '');
      
      // Find the first '{' and last '}' to ensure we have a valid object
      const firstBrace = cleanJson.indexOf('{');
      const lastBrace = cleanJson.lastIndexOf('}');
      
      if (firstBrace !== -1 && lastBrace !== -1) {
        cleanJson = cleanJson.substring(firstBrace, lastBrace + 1);
      }

      let parsed;
      try {
        parsed = JSON.parse(cleanJson);
      } catch (e) {
        console.warn('Initial JSON parse failed, trying relaxed parsing', e);
        // Try to extract just the fields array if full JSON is broken
        const fieldsMatch = cleanJson.match(/"fields"\s*:\s*(\[[\s\S]*?\])/);
        if (fieldsMatch) {
           try {
             const fieldsArray = JSON.parse(fieldsMatch[1]);
             parsed = { fields: fieldsArray };
           } catch (e2) {
             console.error('Secondary JSON extraction failed', e2);
           }
        }
      }
      
      if (parsed && Array.isArray(parsed.fields)) {
        if (parsed.fields.length === 0) {
            console.warn("AI returned valid JSON but 0 fields.");
        }
        return parsed.fields.map((f: any) => ({
          ...f,
          confidence: 0.95, // High confidence for AI Vision
          id: `field-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        }));
      }
      
      console.warn("AI Analysis returned no valid fields structure:", cleanJson);
      return [];

    } catch (error) {
      console.error('AI Analysis failed:', error);
      toast({
        title: "AI Analysis Failed",
        description: "Could not analyze the document with AI. Falling back to pattern matching.",
        variant: "destructive"
      });
      throw error;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return { analyzeDocument, isAnalyzing };
}
