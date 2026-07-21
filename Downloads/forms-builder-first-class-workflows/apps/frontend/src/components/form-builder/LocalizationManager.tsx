import React, { useState } from 'react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { FormSchema, FormField } from '@/types/form-builder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Plus, Trash2, Globe } from 'lucide-react';

const LANGUAGES = [
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'it', name: 'Italian' },
  { code: 'ru', name: 'Russian' },
  { code: 'ar', name: 'Arabic' },
  { code: 'hi', name: 'Hindi' },
];

export function LocalizationManager() {
  const { state, dispatch } = useFormBuilder();
  const [selectedLang, setSelectedLang] = useState<string | null>(null);

  const translations = state.schema.translations || {};
  const activeLanguages = Object.keys(translations);

  const handleAddLanguage = (langCode: string) => {
    if (!translations[langCode]) {
      dispatch({
        type: 'UPDATE_SCHEMA',
        payload: {
          translations: {
            ...translations,
            [langCode]: {}
          }
        }
      });
    }
    setSelectedLang(langCode);
  };

  const handleRemoveLanguage = (langCode: string) => {
    if (!confirm(`Are you sure you want to remove ${langCode} translations?`)) return;
    
    const newTranslations = { ...translations };
    delete newTranslations[langCode];
    dispatch({
        type: 'UPDATE_SCHEMA',
        payload: { translations: newTranslations }
    });
    if (selectedLang === langCode) {
      setSelectedLang(null);
    }
  };

  const updateTranslation = (fieldId: string, key: 'label' | 'placeholder' | 'helpText', value: string) => {
    if (!selectedLang) return;
    
    const langTrans = translations[selectedLang] || {};
    const fieldTrans = langTrans[fieldId] || {};
    
    dispatch({
        type: 'UPDATE_SCHEMA',
        payload: {
            translations: {
                ...translations,
                [selectedLang]: {
                    ...langTrans,
                    [fieldId]: {
                        ...fieldTrans,
                        [key]: value
                    }
                }
            }
        }
    });
  };

  // Flatten fields for easy iteration
  const getAllFields = () => {
    const fields: FormField[] = [];
    state.schema.pages.forEach(page => {
        page.sections.forEach(section => {
            section.columns.forEach(column => {
                fields.push(...column.fields);
            });
        });
    });
    return fields;
  };

  const fields = getAllFields();

  return (
    <div className="flex flex-col h-full bg-white border-l border-gray-200 w-full">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
            <h2 className="text-lg font-semibold flex items-center gap-2">
                <Globe className="h-5 w-5 text-blue-600" />
                Localization Manager
            </h2>
        </div>

        <div className="flex flex-1 overflow-hidden">
            {/* Sidebar: Language List */}
            <div className="w-48 border-r border-gray-200 bg-gray-50 p-2 flex flex-col gap-2">
                <div className="mb-2">
                     <Select onValueChange={handleAddLanguage}>
                        <SelectTrigger>
                            <SelectValue placeholder="Add Language" />
                        </SelectTrigger>
                        <SelectContent>
                            {LANGUAGES.filter(l => !activeLanguages.includes(l.code)).map(l => (
                                <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                
                <ScrollArea className="flex-1">
                    <div className="space-y-1">
                        {activeLanguages.map(lang => (
                            <div 
                                key={lang}
                                className={`flex items-center justify-between p-2 rounded cursor-pointer ${selectedLang === lang ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-200'}`}
                                onClick={() => setSelectedLang(lang)}
                            >
                                <span className="font-medium uppercase">{LANGUAGES.find(l => l.code === lang)?.name || lang}</span>
                                <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-100"
                                    onClick={(e) => { e.stopPropagation(); handleRemoveLanguage(lang); }}
                                >
                                    <Trash2 className="h-3 w-3" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </div>

            {/* Main Content: Fields Translation */}
            <div className="flex-1 flex flex-col bg-white">
                {selectedLang ? (
                    <ScrollArea className="flex-1 p-4">
                        <div className="space-y-6">
                            <div className="bg-blue-50 p-3 rounded border border-blue-100 text-sm text-blue-800 mb-4 flex justify-between items-center">
                                <span>Translating to: <strong>{LANGUAGES.find(l => l.code === selectedLang)?.name || selectedLang}</strong></span>
                                <span className="text-xs opacity-70">Code: {selectedLang}</span>
                            </div>
                            
                            {fields.map(field => (
                                <div key={field.id} className="border rounded-lg p-4 space-y-3">
                                    <div className="font-medium text-gray-900 border-b pb-2 mb-2 flex items-center gap-2">
                                        <span className="bg-gray-100 text-gray-600 text-xs px-1.5 py-0.5 rounded uppercase">{field.type}</span>
                                        {field.label || field.name || 'Untitled Field'}
                                    </div>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-xs font-medium text-gray-500 mb-1 block">Label (Original: {field.label})</label>
                                            <Input 
                                                value={translations[selectedLang]?.[field.id]?.label || ''}
                                                onChange={(e) => updateTranslation(field.id, 'label', e.target.value)}
                                                placeholder="Translated Label"
                                            />
                                        </div>
                                        
                                        {field.placeholder && (
                                            <div>
                                                <label className="text-xs font-medium text-gray-500 mb-1 block">Placeholder (Original: {field.placeholder})</label>
                                                <Input 
                                                    value={translations[selectedLang]?.[field.id]?.placeholder || ''}
                                                    onChange={(e) => updateTranslation(field.id, 'placeholder', e.target.value)}
                                                    placeholder="Translated Placeholder"
                                                />
                                            </div>
                                        )}

                                        {field.helpText && (
                                            <div className="col-span-full">
                                                <label className="text-xs font-medium text-gray-500 mb-1 block">Help Text (Original: {field.helpText})</label>
                                                <Input 
                                                    value={translations[selectedLang]?.[field.id]?.helpText || ''}
                                                    onChange={(e) => updateTranslation(field.id, 'helpText', e.target.value)}
                                                    placeholder="Translated Help Text"
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                ) : (
                    <div className="flex-1 flex items-center justify-center text-gray-500 flex-col gap-2">
                        <Globe className="h-10 w-10 text-gray-300" />
                        <p>Select or add a language to start translating</p>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
}
