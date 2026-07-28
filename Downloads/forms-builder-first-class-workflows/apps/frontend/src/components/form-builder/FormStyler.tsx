'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { CollaborativeCursors } from '@/components/form-builder/CollaborativeCursors';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Palette, Layout, Type, AlignLeft, AlignCenter, AlignRight, 
  Upload, FileCode, Box, Plus, Trash2, MousePointer2, 
  Monitor, Smartphone, Eye, Undo, Redo, Image as ImageIcon,
  Settings, Code, GripVertical, FileText, Terminal,
  Video, Minus, Maximize, Link, Square, Columns,
  AlertCircle, Lock
} from 'lucide-react';
import { FormField } from '@/components/form-builder/FormField';
import { FormSchema, FormColumn, LayoutBlock } from '@/types/form-builder';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { cn, generateId } from '@/lib/utils';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { useI18n } from '@/lib/i18n-context';
import { useFeatures } from '@/hooks/useFeatures';
import { sanitizeFormHtml } from '@/lib/sanitize-html';
import { useToast } from '@/components/ui/use-toast';
import { formStylePresetApi, FormStylePreset } from '@/lib/form-style-preset-service';

// --- Constants ---
const GOOGLE_FONTS = [
  'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 
  'Playfair Display', 'Merriweather', 'Nunito', 'Raleway',
  'Poppins', 'Oswald', 'Source Sans Pro'
];

const PATTERNS: Record<string, { name: string; value: string; size?: string }> = {
  none: { name: 'None', value: 'none' },
  dots: { 
    name: 'Dots', 
    value: 'radial-gradient(currentColor 1px, transparent 1px)', 
    size: '20px 20px' 
  },
  grid: { 
    name: 'Grid', 
    value: 'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)', 
    size: '20px 20px' 
  },
  diagonal: { 
    name: 'Diagonal', 
    value: 'repeating-linear-gradient(45deg, currentColor 0, currentColor 1px, transparent 0, transparent 50%)', 
    size: '10px 10px' 
  }
};

// --- Helper Components ---

const SortableBlock = ({ 
  block, 
  isSelected, 
  onSelect, 
  onDelete,
  children,
  lockedBy
}: { 
  block: LayoutBlock; 
  isSelected: boolean; 
  onSelect: () => void; 
  onDelete?: () => void;
  children: React.ReactNode; 
  lockedBy?: { name: string; color: string; };
}) => {
  const { t } = useI18n();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: block.id, disabled: !!lockedBy });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    position: 'relative' as const,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="mb-4 group relative pl-6">
      {/* Drag Handle */}
      {!lockedBy && (
      <div 
        {...attributes} 
        {...listeners} 
        className={cn(
          "absolute left-0 top-1/2 -translate-y-1/2 p-1 cursor-grab text-gray-400 hover:text-gray-600 transition-opacity",
          // Always visible on touch devices (simplified assumption: if not hovering, it's visible, but we can't detect touch easily in CSS without media query. 
          // A safer bet for mobile is to make it always visible or use a dedicated edit mode. 
          // Here we make it visible on mobile via media query if we had tailwind config for it, but for now let's just make it always visible on small screens using opacity-100)
          "opacity-100 md:opacity-0 md:group-hover:opacity-100", 
          isSelected && "opacity-100 text-blue-500"
        )}
        title={t('drag_to_reorder')}
      >
        <GripVertical className="w-4 h-4" />
      </div>
      )}

      <div 
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !lockedBy) {
            e.preventDefault();
            onSelect();
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!lockedBy) {
             onSelect();
          }
        }}
        className={cn(
          "relative transition-all duration-200 cursor-pointer border-2 rounded-lg bg-white",
          isSelected 
            ? "border-blue-500 ring-4 ring-blue-500/10 z-10" 
            : lockedBy
            ? "border-2" 
            : "border-transparent hover:border-blue-300 hover:bg-blue-50/5",
          lockedBy && "cursor-not-allowed opacity-90"
        )}
        style={lockedBy ? { borderColor: lockedBy.color, boxShadow: `0 0 0 2px ${lockedBy.color}40` } : undefined}
      >
        {isSelected && !lockedBy && block.type && (
          <div className="absolute -top-3 left-2 bg-blue-500 text-white text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wider shadow-sm z-20 flex items-center gap-2">
            {block.type.replace('_', ' ')}
          </div>
        )}
        
        {lockedBy && (
           <div 
              className="absolute -top-3 right-2 px-2 py-0.5 rounded-full text-[10px] text-white font-bold z-10 shadow-sm truncate max-w-[120px] flex items-center gap-1"
              style={{ backgroundColor: lockedBy.color }}
           >
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              LOCKED BY {lockedBy.name.toUpperCase()}
           </div>
        )}
        
        {isSelected && onDelete && !lockedBy && (
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="absolute -top-3 right-2 bg-red-500 text-white p-1 rounded-full shadow-sm hover:bg-red-600 transition-colors z-20"
            title={t('remove_element')}
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}

        {children}
      </div>
    </div>
  );
};

// --- Logic ---

const groupColumnsByRow = (columns: FormColumn[]) => {
  const groups: Record<string, FormColumn[]> = {};
  columns.forEach(col => {
    const rId = col.rowId || 'row-default';
    if (!groups[rId]) groups[rId] = [];
    groups[rId].push(col);
  });
  return Object.keys(groups).map(rowId => ({
    id: rowId,
    columns: groups[rowId].sort((a, b) => a.order - b.order)
  }));
};

const getColumnStyle = (width: string | undefined) => {
  if (!width || width === '1fr' || width === 'auto') return { flex: '1 1 0%', minWidth: '150px' };
  if (width.endsWith('%')) return { flex: `0 0 ${width}`, maxWidth: width };
  if (width.endsWith('px')) return { flex: `0 0 ${width}` };
  return { flex: '1 1 0%' };
};

const FormContentPreview = ({ schema }: { schema: FormSchema }) => {
  const { t } = useI18n();
  if (!schema || !schema.pages || !Array.isArray(schema.pages)) {
    return <div className="p-4 text-gray-500">{t('no_content_preview')}</div>;
  }
  
  const pages = schema.pages;
  const isDark = schema.settings?.theme === 'dark';
  
  return (
    <ErrorBoundary
      fallback={
        <div className="p-4 bg-red-50 text-red-700 text-sm rounded">
          {t('error_preview')}
        </div>
      }
    >
      <div className="flex flex-col gap-8 opacity-80 pointer-events-none select-none grayscale-[0.2] min-h-[100px]">
        {pages.map((page) => {
          if (!page || !page.id) return null;
          return (
            <div key={page.id} className="space-y-6">
              {pages.length > 1 && <h2 className={`text-2xl font-bold pb-4 border-b ${isDark ? 'text-white border-gray-700' : 'text-gray-800 border-gray-200'}`}>{page.title}</h2>}
              {page.sections.map((section) => (
                <div key={section.id} className="space-y-4">
                  {section.showTitle && (
                    <h3 className={`text-xl font-semibold text-${section.titleAlignment || 'left'} ${isDark ? 'text-gray-200' : 'text-gray-700'}`}>{section.title}</h3>
                  )}
                  <div className="flex flex-col gap-4">
                    {groupColumnsByRow(section.columns).map((row) => (
                      <div key={row.id} className="flex flex-wrap gap-4">
                        {row.columns.map((column) => (
                          <div key={column.id} style={getColumnStyle(column.width)}>
                            <div className="space-y-4 h-full">
                              {(column.fields || []).filter(f => f && f.id).map((field) => (
                                <FormField key={field.id} field={field} isSelected={false} isPreview={true} />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </ErrorBoundary>
  );
};

const setNestedValue = (obj: any, path: string[], value: any): any => {
  if (path.length === 0) return value;
  const [head, ...tail] = path;
  
  // Handle array if needed, though settings is mostly objects. 
  // Simple object spread is safer for now unless we know we are hitting arrays.
  // Given the usage, it's mostly object paths.
  
  return {
    ...obj,
    [head]: setNestedValue(obj[head] || {}, tail, value)
  };
};

export function FormStyler() {
  const { state, dispatch } = useFormBuilder();
  const { isEnabled, logUsage } = useFeatures();
  const { toast } = useToast();
  const { users, isConnected, updateMyPresence, myId } = useCollaborativeContext();
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>('page');

  // Sync selection
  useEffect(() => {
    if (isConnected && updateMyPresence) {
      updateMyPresence({ selection: selectedBlockId || undefined });
    }
  }, [selectedBlockId, isConnected, updateMyPresence]);
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const [mobileSize, setMobileSize] = useState('375px');
  const [stylePresets, setStylePresets] = useState<FormStylePreset[]>([]);
  const [savingPreset, setSavingPreset] = useState(false);

  useEffect(() => {
    formStylePresetApi.list().then(setStylePresets).catch(() => {
      // Non-critical - the preset picker just shows empty if this fails.
    });
  }, []);
  
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  
  const settings = state.schema.settings || {
    theme: 'light',
    submitButton: { text: 'Submit', style: '', position: 'center' },
    accessControl: { level: 'public' }
  };
  const style = settings.style || {};

  // Initialize layout blocks if not present
  useEffect(() => {
    if (!settings.layoutBlocks) {
      const blocks: LayoutBlock[] = [];
      
      if (settings.header?.enabled) {
        blocks.push({ id: 'header', type: 'header', content: settings.header.content, config: { alignment: settings.header.alignment } });
      }
      
      blocks.push({ id: 'form', type: 'form' });
      
      if (settings.footer?.enabled) {
        blocks.push({ id: 'footer', type: 'footer', content: settings.footer.content, config: { alignment: settings.footer.alignment } });
      }
      
      // If no blocks (e.g. empty new form), at least add form
      if (blocks.length === 0) {
        blocks.push({ id: 'form', type: 'form' });
      }

      updateSettings(['layoutBlocks'], blocks);
    }
  }, []);

  const layoutBlocks = settings.layoutBlocks || [];

  // --- Actions ---

  const updateSettings = (path: string[], value: any) => {
    // Immutable update using helper
    const newSettings = setNestedValue(settings, path, value);

    dispatch({
      type: 'UPDATE_SCHEMA',
      payload: { settings: newSettings }
    });
  };

  const updateStyle = (key: string, value: any) => {
    if (!isEnabled('custom-theming')) {
      toast({
        title: 'Premium Feature',
        description: 'Custom theming is only available on higher plans.',
        variant: 'destructive',
      });
      return;
    }
    logUsage('custom-theming', 'update_style', { key, value });
    updateSettings(['style', key], value);
  };

  // A preset's `style` field holds { style, header?, footer? } - not just the flat
  // visual style object - so an "advanced" theme can also carry a branded header/footer.
  const applyStylePreset = (preset: FormStylePreset) => {
    if (!isEnabled('custom-theming')) {
      toast({
        title: 'Premium Feature',
        description: 'Custom theming is only available on higher plans.',
        variant: 'destructive',
      });
      return;
    }
    logUsage('custom-theming', 'apply_style_preset', { presetId: preset.id, presetName: preset.name });

    const presetConfig = preset.style || {};
    const presetStyle = presetConfig.style || presetConfig; // tolerate old flat-shape presets
    const presetHeader = presetConfig.header;
    const presetFooter = presetConfig.footer;

    // Header/footer only actually render via the layoutBlocks array (see FormLayout),
    // so rebuild it: drop any existing header/footer blocks, then re-insert fresh ones
    // (header first, footer last) if this preset defines them.
    let newBlocks = layoutBlocks.filter(b => b.type !== 'header' && b.type !== 'footer');
    if (presetHeader?.enabled) {
      newBlocks = [
        { id: generateId(), type: 'header', content: presetHeader.content, config: { alignment: presetHeader.alignment || 'center' } },
        ...newBlocks,
      ];
    }
    if (presetFooter?.enabled) {
      newBlocks = [
        ...newBlocks,
        { id: generateId(), type: 'footer', content: presetFooter.content, config: { alignment: presetFooter.alignment || 'center' } },
      ];
    }

    const newSettings = {
      ...settings,
      style: presetStyle,
      header: presetHeader ? { ...settings.header, ...presetHeader } : { ...settings.header, enabled: false },
      footer: presetFooter ? { ...settings.footer, ...presetFooter } : { ...settings.footer, enabled: false },
      layoutBlocks: newBlocks,
    };

    // Single dispatch so this is one history/undo step and applies atomically.
    dispatch({ type: 'UPDATE_SCHEMA', payload: { settings: newSettings } });
    toast({ title: 'Theme applied', description: `"${preset.name}" has been applied to this form.` });
  };

  const saveCurrentAsPreset = async () => {
    const name = window.prompt('Name this style preset:');
    if (!name) return;
    setSavingPreset(true);
    try {
      const created = await formStylePresetApi.create({
        name,
        style: { style, header: settings.header, footer: settings.footer },
      });
      setStylePresets(prev => [...prev, created]);
      toast({ title: 'Preset saved', description: `"${name}" is now available to apply to any form.` });
    } catch (error) {
      toast({ title: 'Failed to save preset', variant: 'destructive' });
    } finally {
      setSavingPreset(false);
    }
  };

  const updateBlock = (id: string, updates: Partial<LayoutBlock>) => {
    const newBlocks = layoutBlocks.map(b => b.id === id ? { ...b, ...updates } : b);
    
    // Create a single new settings object with all updates
    let newSettings = { ...settings, layoutBlocks: newBlocks };
    
    // Sync legacy header/footer settings for backward compatibility
    const block = newBlocks.find(b => b.id === id);
    if (block?.type === 'header') {
      newSettings = {
        ...newSettings,
        header: {
            ...newSettings.header,
            enabled: true,
            content: block.content,
            alignment: block.config?.alignment
        }
      };
    }
    if (block?.type === 'footer') {
      newSettings = {
        ...newSettings,
        footer: {
            ...newSettings.footer,
            enabled: true,
            content: block.content,
            alignment: block.config?.alignment
        }
      };
    }

    dispatch({
      type: 'UPDATE_SCHEMA',
      payload: { settings: newSettings }
    });
  };

  const addBlock = (type: LayoutBlock['type']) => {
    if (['code', 'script', 'html'].includes(type) && !isEnabled('custom-theming')) {
      toast({
        title: 'Premium Feature',
        description: 'Advanced layout blocks are only available on professional plans.',
        variant: 'destructive',
      });
      return;
    }
    
    logUsage('custom-theming', 'add_block', { type });
    let content = '';
    let config: any = { alignment: 'left' };

    switch (type) {
      case 'html':
        content = '<p>New HTML Block</p>';
        break;
      case 'code':
        content = '// Code block';
        break;
      case 'script':
        content = '// console.log("Hello");';
        break;
      case 'image':
        content = 'https://via.placeholder.com/800x400';
        config = { ...config, width: '100%', height: 'auto', alt: 'Placeholder Image' };
        break;
      case 'video':
        content = 'https://www.youtube.com/embed/LXb3EKWsInQ';
        config = { ...config, width: '100%', height: '400px' };
        break;
      case 'divider':
        config = { ...config, style: 'solid', color: '#e5e7eb', height: '1px', margin: '20px' };
        break;
      case 'spacer':
        config = { ...config, height: '40px' };
        break;
      case 'button':
        content = 'Click Me';
        config = { ...config, url: '#', style: 'primary', size: 'medium' };
        break;
      case 'columns':
        config = { 
            ...config, 
            columns: [
                { content: '<p>Column 1</p>' }, 
                { content: '<p>Column 2</p>' }
            ],
            gap: '20px',
            stackOnMobile: true
        };
        break;
    }

    const newBlock: LayoutBlock = {
      id: generateId(),
      type,
      content,
      config
    };
    
    // Insert before footer if exists, otherwise at end
    const footerIndex = layoutBlocks.findIndex(b => b.type === 'footer');
    const newBlocks = [...layoutBlocks];
    if (footerIndex !== -1) {
      newBlocks.splice(footerIndex, 0, newBlock);
    } else {
      newBlocks.push(newBlock);
    }
    
    updateSettings(['layoutBlocks'], newBlocks);
    setSelectedBlockId(newBlock.id);
  };

  const deleteBlock = (id: string) => {
    const block = layoutBlocks.find(b => b.id === id);
    const newBlocks = layoutBlocks.filter(b => b.id !== id);
    
    let newSettings = { ...settings, layoutBlocks: newBlocks };
    
    if (block?.type === 'header') {
      newSettings = { ...newSettings, header: { ...newSettings.header, enabled: false } };
    }
    if (block?.type === 'footer') {
      newSettings = { ...newSettings, footer: { ...newSettings.footer, enabled: false } };
    }

    dispatch({
      type: 'UPDATE_SCHEMA',
      payload: { settings: newSettings }
    });
    
    setSelectedBlockId('page');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
      const oldIndex = layoutBlocks.findIndex((item) => item.id === active.id);
      const newIndex = layoutBlocks.findIndex((item) => item.id === over?.id);
      updateSettings(['layoutBlocks'], arrayMove(layoutBlocks, oldIndex, newIndex));
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        updateSettings(['customCss'], event.target?.result as string);
      };
      reader.onerror = () => {
        toast({
          title: "Error",
          description: "Failed to read file",
          variant: "destructive"
        });
      };
      reader.readAsText(file);
    }
  };

  // --- Dynamic CSS ---
  const dynamicStyles = useMemo(() => {
    const isDark = settings.theme === 'dark';
    // Default colors based on theme (Zinc palette)
    const defaultTextColor = isDark ? '#ffffff' : '#09090b';
    const defaultBgColor = isDark ? '#09090b' : '#ffffff';
    const defaultInputBg = isDark ? '#27272a' : '#ffffff';
    const defaultBorderColor = isDark ? '#3f3f46' : '#e5e7eb';
    const defaultMutedText = isDark ? '#a1a1aa' : '#71717a';

    // Font Import
    const fontImport = style.fontFamily && GOOGLE_FONTS.includes(style.fontFamily) 
      ? `@import url('https://fonts.googleapis.com/css2?family=${style.fontFamily.replace(/ /g, '+')}:wght@400;500;600;700&display=swap');`
      : '';

    // Pattern Logic
    const pattern = PATTERNS[style.backgroundPattern || 'none'];
    const patternCss = pattern && pattern.value !== 'none'
      ? `
        background-image: ${pattern.value};
        background-size: ${pattern.size};
        background-attachment: fixed;
        /* Use a very transparent version of the text color for the pattern */
        color: ${style.textColor || defaultTextColor}10; 
      `
      : '';

    return `
    ${fontImport}

    .public-form-wrapper {
      font-family: ${style.fontFamily ? `"${style.fontFamily}", sans-serif` : 'Inter, sans-serif'};
      font-size: ${style.fontSize ? `${style.fontSize}px` : '16px'};
      color: ${style.textColor || defaultTextColor};
      background-color: ${style.backgroundColor || defaultBgColor};
      padding: ${style.padding ? `${style.padding}px` : '24px'};
      box-shadow: ${
        style.boxShadow === 'sm' ? '0 1px 2px 0 rgb(0 0 0 / 0.05)' : 
        style.boxShadow === 'md' ? '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' :
        style.boxShadow === 'lg' ? '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)' :
        style.boxShadow === 'xl' ? '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)' :
        style.boxShadow === '2xl' ? '0 25px 50px -12px rgb(0 0 0 / 0.25)' : 'none'
      };
      position: relative;
    }

    /* Pattern Overlay */
    .public-form-wrapper::before {
      content: "";
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      ${patternCss}
      opacity: 0.5;
    }

    /* Ensure content sits above pattern */
    .public-form-wrapper > * {
      position: relative;
      z-index: 1;
    }
    
    /* Scale headings relative to base size and heading scale */
    .public-form-wrapper h1 { font-size: calc(2.5em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h2 { font-size: calc(2em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h3 { font-size: calc(1.75em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h4 { font-size: calc(1.5em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h5 { font-size: calc(1.25em * ${style.headingScale || 1}) !important; }
    .public-form-wrapper h6 { font-size: calc(1em * ${style.headingScale || 1}) !important; }

    /* Force text color inheritance for key elements */
    .public-form-wrapper label,
    .public-form-wrapper p,
    .public-form-wrapper h1,
    .public-form-wrapper h2,
    .public-form-wrapper h3,
    .public-form-wrapper h4,
    .public-form-wrapper h5,
    .public-form-wrapper h6,
    .public-form-wrapper span:not(.badge) {
      color: ${style.textColor || defaultTextColor} !important;
    }

    /* Handle muted text specifically if needed, or let it inherit main color with opacity */
    .public-form-wrapper .text-muted-foreground {
      color: ${style.textColor ? style.textColor : defaultMutedText} !important;
      opacity: ${style.textColor ? 0.7 : 1};
    }

    .public-form-wrapper button.bg-primary, 
    .public-form-wrapper .bg-primary {
      background-color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper .text-primary {
      color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper .border-primary {
      border-color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper .ring-primary {
      --tw-ring-color: ${style.primaryColor || '#3b82f6'} !important;
    }
    .public-form-wrapper input:focus, 
    .public-form-wrapper textarea:focus, 
    .public-form-wrapper select:focus {
      --tw-ring-color: ${style.primaryColor || '#3b82f6'} !important;
      border-color: ${style.primaryColor || '#3b82f6'} !important;
      outline: none;
      box-shadow: 0 0 0 2px var(--tw-ring-color);
    }
    .public-form-wrapper input, 
    .public-form-wrapper textarea, 
    .public-form-wrapper select {
      border-radius: ${style.borderRadius || '6'}px;
      border-width: ${style.borderWidth || '1'}px;
      background-color: ${style.inputBackground || defaultInputBg} !important;
      border-color: ${style.borderColor || defaultBorderColor} !important;
      color: ${style.textColor || defaultTextColor} !important;
    }
    
    /* Ensure checkboxes and radios respect theme */
    .public-form-wrapper input[type="checkbox"],
    .public-form-wrapper input[type="radio"] {
      background-color: transparent !important;
      border-color: ${style.borderColor || defaultBorderColor} !important;
      color: ${style.primaryColor || '#3b82f6'} !important;
    }
    
    ${settings.customCss || ''}
  `}, [style, settings.customCss, settings.theme]);

  // --- Renderers ---

  const renderBlockContent = (block: LayoutBlock) => {
    if (!block || !block.type) {
      return <div className="p-4 text-red-600">Invalid block</div>;
    }
    
    try {
      switch (block.type) {
      case 'header':
      case 'footer':
      case 'html':
        return (
          <div 
            className={`p-4 min-h-[60px] text-${block.config?.alignment || 'left'}`}
            dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(block.content || `<span class="text-gray-400 italic">Empty ${block.type}...</span>`) }}
          />
        );
      case 'code':
        return (
          <div className="p-4 bg-gray-900 text-gray-100 font-mono text-sm rounded overflow-x-auto">
            <pre>{block.content || '// Code block'}</pre>
          </div>
        );
      case 'script':
        return (
          <div className="p-4 bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs font-mono rounded flex items-center">
            <Terminal className="w-4 h-4 mr-2" />
            <span>Script (Invisible in preview)</span>
          </div>
        );
      case 'image':
        return (
            <div className={`p-4 flex justify-${block.config?.alignment === 'center' ? 'center' : block.config?.alignment === 'right' ? 'end' : 'start'}`}>
                <img 
                    src={block.content} 
                    alt={block.config?.alt || 'Image'} 
                    style={{ width: block.config?.width || '100%', height: block.config?.height || 'auto' }}
                    className="rounded-md object-cover"
                    onError={(e) => {
                      e.currentTarget.src = 'https://via.placeholder.com/800x400?text=Image+Not+Found';
                    }}
                />
            </div>
        );
      case 'video':
        return (
            <div className={`p-4 flex justify-${block.config?.alignment === 'center' ? 'center' : block.config?.alignment === 'right' ? 'end' : 'start'}`}>
                 <div className="relative w-full" style={{ maxWidth: block.config?.width || '100%' }}>
                     <iframe 
                        src={block.content} 
                        style={{ width: '100%', height: block.config?.height || '400px' }}
                        className="rounded-md border-0"
                        allowFullScreen
                     />
                 </div>
            </div>
        );
      case 'divider':
         return (
             <div className="px-4" style={{ paddingBottom: block.config?.margin || '20px', paddingTop: block.config?.margin || '20px' }}>
                 <hr style={{ 
                     borderTopStyle: block.config?.style || 'solid', 
                     borderTopColor: block.config?.color || '#e5e7eb',
                     borderTopWidth: block.config?.height || '1px'
                 }} />
             </div>
         );
      case 'spacer':
         return <div style={{ height: block.config?.height || '40px' }} />;
      case 'button':
         return (
             <div className={`p-4 flex justify-${block.config?.alignment === 'center' ? 'center' : block.config?.alignment === 'right' ? 'end' : 'start'}`}>
                 <a 
                    href={block.config?.url || '#'} 
                    className={cn(
                        "px-6 py-2 rounded transition-opacity hover:opacity-90 inline-block",
                        block.config?.style === 'outline' ? "border-2 border-primary text-primary bg-transparent" :
                        block.config?.style === 'secondary' ? "bg-gray-200 text-gray-800" :
                        "bg-primary text-white"
                    )}
                    onClick={(e) => e.preventDefault()}
                 >
                     {block.content || 'Button'}
                 </a>
             </div>
         );
      case 'columns':
         const cols = block.config?.columns?.length || 2;
         const gridClass = cols === 3 ? 'md:grid-cols-3' : cols === 4 ? 'md:grid-cols-4' : 'md:grid-cols-2';
         const fixedClass = cols === 3 ? 'grid-cols-3' : cols === 4 ? 'grid-cols-4' : 'grid-cols-2';
         
         return (
             <div className="p-4">
                 <div 
                    className={cn(
                        "grid",
                        block.config?.stackOnMobile !== false ? `grid-cols-1 ${gridClass}` : fixedClass
                    )}
                    style={{ gap: block.config?.gap || '20px' }}
                 >
                     {(block.config?.columns || []).map((col: any, columnIndex: number) => (
                         <div 
                            key={columnIndex} 
                            dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(col.content || '<p>Empty column</p>') }}
                         />
                     ))}
                 </div>
             </div>
         );
      case 'form':
        return (
          <div className="p-6">
            <FormContentPreview schema={state.schema} />
            
            {/* Submit Button */}
            <div className={cn(
                "flex pt-8 mt-8 border-t border-gray-200/50 pointer-events-auto relative",
                settings.submitButton?.position === 'left' ? 'justify-start' :
                settings.submitButton?.position === 'right' ? 'justify-end' : 'justify-center'
            )}>
                <div
                   onClick={(e) => {
                     e.stopPropagation();
                     setSelectedBlockId('submit');
                   }}
                   className={cn(
                     "cursor-pointer transition-all ring-offset-2 rounded",
                     selectedBlockId === 'submit' ? "ring-2 ring-blue-500" : "hover:ring-2 hover:ring-blue-300"
                   )}
                >
                    <button 
                        className="bg-primary text-white px-6 py-2 rounded shadow-sm hover:opacity-90 transition-opacity pointer-events-none"
                    >
                        {settings.submitButton?.text || 'Submit'}
                    </button>
                </div>
            </div>
          </div>
        );
      default:
        return <div className="p-4 text-gray-500">Unknown block type: {block.type}</div>;
      }
    } catch (error) {
      console.error('Error rendering block:', error, block);
      return (
        <div className="p-4 bg-red-50 text-red-700 text-sm">
          Error rendering {block.type} block
        </div>
      );
    }
  };

  const renderProperties = () => {
    if (!selectedBlockId) {
       return (
         <div className="flex flex-col items-center justify-center h-full text-center p-6 space-y-4 text-gray-500">
            <MousePointer2 className="w-12 h-12 text-gray-300" />
            <p>Select an element on the canvas to edit its properties.</p>
            <Button variant="outline" size="sm" onClick={() => setSelectedBlockId('page')}>
               Edit Page Settings
            </Button>
         </div>
       );
    }
    
    // Exclude myself from locking
    const lockedBy = users.find(u => u.selection === selectedBlockId && u.id !== myId && myId !== null);
    
    if (lockedBy) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center p-6 space-y-4">
          <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center border-4" style={{ borderColor: `${lockedBy.color}40` }}>
             <div className="w-8 h-8 rounded-full shadow-sm animate-pulse" style={{ backgroundColor: lockedBy.color }} />
          </div>
          <div className="space-y-1">
             <h3 className="font-semibold text-gray-900">Locked by {lockedBy.name}</h3>
             <p className="text-sm text-gray-500">
               This element is currently being edited.
             </p>
          </div>
        </div>
      );
    }

    if (selectedBlockId === 'page') {
      return (
        <div className="space-y-6 animate-in slide-in-from-left-4 duration-200">
          <div>
            <h3 className="font-medium mb-4 flex items-center justify-between text-gray-900">
              <span className="flex items-center"><Palette className="w-4 h-4 mr-2 text-blue-500"/> Theme Presets</span>
            </h3>
            <div className={cn("space-y-3", !isEnabled('custom-theming') && "opacity-50 pointer-events-none")}>
              <div className="space-y-2">
                <Label>Apply a saved theme</Label>
                <Select value="" onValueChange={(val) => {
                  const preset = stylePresets.find(p => p.id === val);
                  if (preset) applyStylePreset(preset);
                }}>
                  <SelectTrigger><SelectValue placeholder={stylePresets.length ? "Choose a theme..." : "No themes saved yet"} /></SelectTrigger>
                  <SelectContent>
                    {stylePresets.map(preset => (
                      <SelectItem key={preset.id} value={preset.id}>
                        {preset.name}{preset.organizationId === null ? ' (Official)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={savingPreset}
                onClick={saveCurrentAsPreset}
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Save current style as new theme
              </Button>
            </div>
          </div>

          <div>
            <h3 className="font-medium mb-4 flex items-center justify-between text-gray-900">
              <span className="flex items-center"><Layout className="w-4 h-4 mr-2 text-blue-500"/> Page Layout</span>
              {!isEnabled('custom-theming') && <Lock className="w-4 h-4 text-gray-400" />}
            </h3>
            <div className={cn("space-y-4", !isEnabled('custom-theming') && "opacity-50 pointer-events-none")}>
               <div className="space-y-2">
                  <Label>Container Width</Label>
                  <Select value={style.width || ''} onValueChange={(val) => updateStyle('width', val)}>
                      <SelectTrigger><SelectValue placeholder="Select width" /></SelectTrigger>
                      <SelectContent>
                          <SelectItem value="centered">Centered (Standard)</SelectItem>
                          <SelectItem value="narrow">Narrow (Reading)</SelectItem>
                          <SelectItem value="full">Full Width</SelectItem>
                          <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                  </Select>
               </div>
               {style.width === 'custom' && (
                  <div className="space-y-2">
                      <Label>Max Width (px)</Label>
                      <div className="flex items-center gap-4">
                          <input 
                            type="range" 
                            min="400" 
                            max="1600" 
                            step="50"
                            value={parseInt(style.maxWidth || '800')} 
                            onChange={(e) => updateStyle('maxWidth', e.target.value)}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="w-10 text-right text-sm font-mono">{style.maxWidth || '800'}</span>
                      </div>
                  </div>
               )}
               
               <div className="space-y-2">
                  <Label>Background Color</Label>
                  <div className="flex gap-2">
                      <div className="relative overflow-hidden w-10 h-10 rounded border border-gray-300 cursor-pointer hover:ring-2 hover:ring-blue-200">
                          <input 
                              type="color" 
                              className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer p-0 m-0"
                              value={style.backgroundColor || '#ffffff'} 
                              onChange={(e) => updateStyle('backgroundColor', e.target.value)} 
                          />
                      </div>
                      <Input 
                          value={style.backgroundColor || '#ffffff'} 
                          onChange={(e) => updateStyle('backgroundColor', e.target.value)} 
                          className="font-mono uppercase"
                      />
                  </div>
              </div>
               <div className="space-y-2">
                      <Label>Font Family</Label>
                      <Select value={style.fontFamily || ''} onValueChange={(val) => updateStyle('fontFamily', val)}>
                      <SelectTrigger><SelectValue placeholder="Select font" /></SelectTrigger>
                          <SelectContent>
                              <SelectItem value="Inter">Inter (Default)</SelectItem>
                              {GOOGLE_FONTS.map(font => (
                                <SelectItem key={font} value={font} style={{ fontFamily: font }}>
                                  {font}
                                </SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                  </div>

                  <div className="space-y-2">
                      <Label>Font Size (px)</Label>
                      <div className="flex items-center gap-4">
                          <input 
                            type="range" 
                            min="12" 
                            max="24" 
                            value={parseInt(style.fontSize || '16')} 
                            onChange={(e) => updateStyle('fontSize', e.target.value)}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="w-8 text-right text-sm font-mono">{style.fontSize || '16'}</span>
                      </div>
                  </div>

                  <div className="space-y-2">
                      <Label>Heading Scale</Label>
                      <div className="flex items-center gap-4">
                          <input 
                            type="range" 
                            min="0.5" 
                            max="2.0" 
                            step="0.1"
                            value={Number(style.headingScale || 1)} 
                            onChange={(e) => updateStyle('headingScale', e.target.value)}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="w-8 text-right text-sm font-mono">{style.headingScale || '1.0'}</span>
                      </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div className="space-y-2">
                        <Label>Primary Color</Label>
                        <div className="flex gap-2">
                            <div className="relative overflow-hidden w-10 h-10 rounded border border-gray-300 cursor-pointer hover:ring-2 hover:ring-blue-200 flex-shrink-0">
                                <input 
                                    type="color" 
                                    className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer p-0 m-0"
                                    value={style.primaryColor || '#3b82f6'} 
                                    onChange={(e) => updateStyle('primaryColor', e.target.value)} 
                                />
                            </div>
                            <Input 
                                value={style.primaryColor || '#3b82f6'} 
                                onChange={(e) => updateStyle('primaryColor', e.target.value)} 
                                className="font-mono uppercase text-xs h-10"
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label>Text Color</Label>
                        <div className="flex gap-2">
                            <div className="relative overflow-hidden w-10 h-10 rounded border border-gray-300 cursor-pointer hover:ring-2 hover:ring-blue-200 flex-shrink-0">
                                <input 
                                    type="color" 
                                    className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer p-0 m-0"
                                    value={style.textColor || (settings.theme === 'dark' ? '#ffffff' : '#09090b')} 
                                    onChange={(e) => updateStyle('textColor', e.target.value)} 
                                />
                            </div>
                            <Input 
                                value={style.textColor || (settings.theme === 'dark' ? '#ffffff' : '#09090b')} 
                                onChange={(e) => updateStyle('textColor', e.target.value)} 
                                className="font-mono uppercase text-xs h-10"
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label>Border Color</Label>
                        <div className="flex gap-2">
                            <div className="relative overflow-hidden w-10 h-10 rounded border border-gray-300 cursor-pointer hover:ring-2 hover:ring-blue-200 flex-shrink-0">
                                <input 
                                    type="color" 
                                    className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer p-0 m-0"
                                    value={style.borderColor || (settings.theme === 'dark' ? '#3f3f46' : '#e5e7eb')} 
                                    onChange={(e) => updateStyle('borderColor', e.target.value)} 
                                />
                            </div>
                            <Input 
                                value={style.borderColor || (settings.theme === 'dark' ? '#3f3f46' : '#e5e7eb')} 
                                onChange={(e) => updateStyle('borderColor', e.target.value)} 
                                className="font-mono uppercase text-xs h-10"
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label>Input Bg</Label>
                        <div className="flex gap-2">
                            <div className="relative overflow-hidden w-10 h-10 rounded border border-gray-300 cursor-pointer hover:ring-2 hover:ring-blue-200 flex-shrink-0">
                                <input 
                                    type="color" 
                                    className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer p-0 m-0"
                                    value={style.inputBackground || (settings.theme === 'dark' ? '#27272a' : '#ffffff')} 
                                    onChange={(e) => updateStyle('inputBackground', e.target.value)} 
                                />
                            </div>
                            <Input 
                                value={style.inputBackground || (settings.theme === 'dark' ? '#27272a' : '#ffffff')} 
                                onChange={(e) => updateStyle('inputBackground', e.target.value)} 
                                className="font-mono uppercase text-xs h-10"
                            />
                        </div>
                    </div>
                    
                    <div className="space-y-2 col-span-2">
                        <Label>Background Pattern</Label>
                        <Select value={style.backgroundPattern} onValueChange={(val) => updateStyle('backgroundPattern', val)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {Object.entries(PATTERNS).map(([key, config]) => (
                                    <SelectItem key={key} value={key}>{config.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                      <Label>Border Radius (px)</Label>
                      <div className="flex items-center gap-4">
                          <input 
                            type="range" 
                            min="0" 
                            max="20" 
                            value={parseInt(style.borderRadius || '6')} 
                            onChange={(e) => updateStyle('borderRadius', e.target.value)}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="w-8 text-right text-sm font-mono">{style.borderRadius || '6'}</span>
                      </div>
                  </div>

                  <div className="space-y-2">
                      <Label>Border Width (px)</Label>
                      <div className="flex items-center gap-4">
                          <input 
                            type="range" 
                            min="0" 
                            max="5" 
                            value={parseInt(style.borderWidth || '1')} 
                            onChange={(e) => updateStyle('borderWidth', e.target.value)}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="w-8 text-right text-sm font-mono">{style.borderWidth || '1'}</span>
                      </div>
                  </div>

                  <div className="space-y-2">
                      <Label>Padding (px)</Label>
                      <div className="flex items-center gap-4">
                          <input 
                            type="range" 
                            min="0" 
                            max="64" 
                            step="4"
                            value={parseInt(style.padding || '24')} 
                            onChange={(e) => updateStyle('padding', e.target.value)}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                          />
                          <span className="w-8 text-right text-sm font-mono">{style.padding || '24'}</span>
                      </div>
                  </div>

                  <div className="space-y-2">
                      <Label>Shadow</Label>
                      <Select value={style.boxShadow} onValueChange={(val) => updateStyle('boxShadow', val)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              <SelectItem value="sm">Small</SelectItem>
                              <SelectItem value="md">Medium</SelectItem>
                              <SelectItem value="lg">Large</SelectItem>
                              <SelectItem value="xl">Extra Large</SelectItem>
                              <SelectItem value="2xl">2X Large</SelectItem>
                          </SelectContent>
                      </Select>
                  </div>
                </div>
              </div>
          
          <div className="h-px bg-gray-200" />
          
          {/* Submit Button Settings */}
          <div className="space-y-4">
             <h3 className="font-medium text-gray-900">Submit Button</h3>
             <div className="space-y-4">
                <div className="space-y-2">
                    <Label>Button Text</Label>
                    <Input 
                        value={settings.submitButtonText || settings.submitButton?.text || 'Submit'} 
                        onChange={(e) => {
                            updateSettings(['submitButtonText'], e.target.value);
                            updateSettings(['submitButton'], { 
                                ...settings.submitButton, 
                                text: e.target.value 
                            });
                        }} 
                    />
                </div>
                <div className="space-y-2">
                    <Label>Alignment</Label>
                    <div className="flex border rounded-md overflow-hidden">
                        {['left', 'center', 'right'].map((align) => (
                          <button 
                              key={align}
                              className={`flex-1 p-2 flex justify-center transition-colors ${
                                  (settings.submitButton?.position || 'center') === align 
                                  ? 'bg-blue-50 text-blue-600' 
                                  : 'bg-white hover:bg-gray-50'
                              }`}
                              onClick={() => updateSettings(['submitButton'], { 
                                  ...settings.submitButton, 
                                  position: align 
                              })}
                          >
                              {align === 'left' && <AlignLeft className="w-4 h-4" />}
                              {align === 'center' && <AlignCenter className="w-4 h-4" />}
                              {align === 'right' && <AlignRight className="w-4 h-4" />}
                          </button>
                        ))}
                    </div>
                </div>
             </div>
          </div>

          <div className="h-px bg-gray-200" />
          
          <div>
            <h3 className="font-medium mb-4 flex items-center text-gray-900"><Plus className="w-4 h-4 mr-2 text-blue-500"/> Add Layout Blocks</h3>
            <div className="grid grid-cols-2 gap-2">
              {!layoutBlocks.some(b => b.type === 'header') && (
                <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('header')}>
                  <Type className="w-3 h-3 mr-2" /> Header
                </Button>
              )}
              {!layoutBlocks.some(b => b.type === 'footer') && (
                <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('footer')}>
                  <Type className="w-3 h-3 mr-2" /> Footer
                </Button>
              )}
              <Button variant="outline" className="justify-start text-xs relative group" onClick={() => addBlock('html')}>
                <FileCode className="w-3 h-3 mr-2" /> HTML
                {!isEnabled('custom-theming') && <Lock className="w-3 h-3 absolute right-2 text-gray-400" />}
              </Button>
              <Button variant="outline" className="justify-start text-xs relative group" onClick={() => addBlock('code')}>
                <Code className="w-3 h-3 mr-2" /> Code
                {!isEnabled('custom-theming') && <Lock className="w-3 h-3 absolute right-2 text-gray-400" />}
              </Button>
              <Button variant="outline" className="justify-start text-xs relative group" onClick={() => addBlock('script')}>
                <Terminal className="w-3 h-3 mr-2" /> Script
                {!isEnabled('custom-theming') && <Lock className="w-3 h-3 absolute right-2 text-gray-400" />}
              </Button>
              <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('image')}>
                <ImageIcon className="w-3 h-3 mr-2" /> Image
              </Button>
              <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('video')}>
                <Video className="w-3 h-3 mr-2" /> Video
              </Button>
              <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('divider')}>
                <Minus className="w-3 h-3 mr-2" /> Divider
              </Button>
              <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('spacer')}>
                <Maximize className="w-3 h-3 mr-2" /> Spacer
              </Button>
              <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('button')}>
                <Square className="w-3 h-3 mr-2" /> Button
              </Button>
              <Button variant="outline" className="justify-start text-xs" onClick={() => addBlock('columns')}>
                <Columns className="w-3 h-3 mr-2" /> Columns
              </Button>
            </div>
          </div>

          <div className="h-px bg-gray-200" />

          <div>
            <h3 className="font-medium mb-4 flex items-center justify-between text-gray-900">
              <span className="flex items-center"><FileCode className="w-4 h-4 mr-2 text-blue-500"/> Advanced</span>
              {!isEnabled('custom-theming') && <Lock className="w-4 h-4 text-gray-400" />}
            </h3>
            <div className={cn("space-y-4", !isEnabled('custom-theming') && "opacity-50 pointer-events-none")}>
              <div className="flex items-center justify-between">
                  <Label>Custom CSS</Label>
                  <div className="relative">
                      <input type="file" accept=".css" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                      <Button variant="ghost" size="sm" className="h-6 text-xs"><Upload className="w-3 h-3 mr-1" /> Upload</Button>
                  </div>
              </div>
              <Textarea 
                  value={settings.customCss || ''}
                  onChange={(e) => updateSettings(['customCss'], e.target.value)}
                  placeholder=".my-class { color: red; }"
                  className="min-h-[100px] font-mono text-xs"
              />
            </div>
          </div>
        </div>
      );
    }

    if (selectedBlockId === 'submit') {
      return (
        <div className="space-y-6 animate-in slide-in-from-left-4 duration-200">
           <div>
              <h3 className="font-medium mb-4 flex items-center text-gray-900"><MousePointer2 className="w-4 h-4 mr-2 text-blue-500"/> Submit Button</h3>
              <div className="space-y-4">
                  <div className="space-y-2">
                      <Label>Button Text</Label>
                      <Input 
                          value={settings.submitButton?.text || 'Submit'} 
                          onChange={(e) => {
                              updateSettings(['submitButton', 'text'], e.target.value);
                              updateSettings(['submitButtonText'], e.target.value);
                          }} 
                      />
                  </div>
                  <div className="space-y-2">
                      <Label>Position</Label>
                       <div className="flex border rounded-md overflow-hidden">
                          {['left', 'center', 'right'].map((pos) => (
                            <button 
                                key={pos}
                                className={`flex-1 p-2 flex justify-center transition-colors ${settings.submitButton?.position === pos ? 'bg-blue-50 text-blue-600' : 'bg-white hover:bg-gray-50'}`}
                                onClick={() => updateSettings(['submitButton', 'position'], pos)}
                            >
                                {pos === 'left' && <AlignLeft className="w-4 h-4" />}
                                {pos === 'center' && <AlignCenter className="w-4 h-4" />}
                                {pos === 'right' && <AlignRight className="w-4 h-4" />}
                            </button>
                          ))}
                      </div>
                  </div>
                  <div className="space-y-2">
                      <Label>Success Message</Label>
                      <Input 
                          value={settings.submitButton?.successMessage || 'Form submitted successfully!'} 
                          onChange={(e) => updateSettings(['submitButton', 'successMessage'], e.target.value)} 
                      />
                  </div>
                  <div className="space-y-2">
                      <Label>Error Message</Label>
                      <Input 
                          value={settings.submitButton?.errorMessage || 'Please correct the errors above.'} 
                          onChange={(e) => updateSettings(['submitButton', 'errorMessage'], e.target.value)} 
                      />
                  </div>
                  <div className="space-y-2">
                      <Label>Redirect URL (Optional)</Label>
                      <Input 
                          value={settings.submitButton?.redirectUrl || ''} 
                          onChange={(e) => updateSettings(['submitButton', 'redirectUrl'], e.target.value)} 
                          placeholder="https://..."
                      />
                  </div>
              </div>
           </div>
        </div>
      );
    }

    // Block Settings
    const block = layoutBlocks.find(b => b.id === selectedBlockId);
    if (!block) return null;

    return (
      <div className="space-y-6 animate-in slide-in-from-left-4 duration-200">
         <div className="flex items-center justify-between">
            <h3 className="font-medium flex items-center text-gray-900 capitalize">
              {block.type === 'html' ? <FileCode className="w-4 h-4 mr-2 text-blue-500"/> : 
               block.type === 'code' ? <Code className="w-4 h-4 mr-2 text-blue-500"/> :
               block.type === 'script' ? <Terminal className="w-4 h-4 mr-2 text-blue-500"/> :
               block.type === 'form' ? <Box className="w-4 h-4 mr-2 text-blue-500"/> :
               <Type className="w-4 h-4 mr-2 text-blue-500"/>}
              {block.type} Settings
              {['code', 'script', 'html'].includes(block.type) && !isEnabled('custom-theming') && (
                <Lock className="w-3 h-3 ml-2 text-gray-400" />
              )}
            </h3>
            {block.type !== 'form' && (
              <Button variant="destructive" size="sm" onClick={() => deleteBlock(block.id)}>
                 Remove
              </Button>
            )}
         </div>
         
         {block.type === 'form' && (
           <div className="space-y-4">
              <div className="space-y-2">
                  <Label>Input Bg</Label>
                  <div className="flex gap-2">
                       <div className="relative overflow-hidden w-8 h-8 rounded border border-gray-300 flex-shrink-0">
                          <input type="color" className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer" value={style.inputBackground || '#ffffff'} onChange={(e) => updateStyle('inputBackground', e.target.value)} />
                      </div>
                      <Input value={style.inputBackground || '#ffffff'} onChange={(e) => updateStyle('inputBackground', e.target.value)} className="h-8 text-xs font-mono" />
                  </div>
              </div>
           </div>
         )}

         {(block.type === 'header' || block.type === 'footer' || block.type === 'html') && (
           <div className={cn("space-y-4", block.type === 'html' && !isEnabled('custom-theming') && "opacity-50 pointer-events-none")}>
              <div className="space-y-2">
                  <Label>Content (HTML allowed)</Label>
                  <Textarea 
                      value={block.content || ''}
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                      placeholder="Enter text or HTML..."
                      className="min-h-[200px] font-mono text-sm"
                  />
              </div>
              <div className="space-y-2">
                  <Label>Alignment</Label>
                  <div className="flex border rounded-md overflow-hidden">
                      {['left', 'center', 'right'].map((align) => (
                        <button 
                            key={align}
                            className={`flex-1 p-2 flex justify-center transition-colors ${block.config?.alignment === align ? 'bg-blue-50 text-blue-600' : 'bg-white hover:bg-gray-50'}`}
                            onClick={() => updateBlock(block.id, { config: { ...block.config, alignment: align } })}
                        >
                            {align === 'left' && <AlignLeft className="w-4 h-4" />}
                            {align === 'center' && <AlignCenter className="w-4 h-4" />}
                            {align === 'right' && <AlignRight className="w-4 h-4" />}
                        </button>
                      ))}
                  </div>
              </div>
           </div>
         )}

         {block.type === 'code' && (
           <div className={cn("space-y-4", !isEnabled('custom-theming') && "opacity-50 pointer-events-none")}>
              <div className="space-y-2">
                  <Label>Code Snippet</Label>
                  <Textarea 
                      value={block.content || ''}
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                      placeholder="// Enter code..."
                      className="min-h-[200px] font-mono text-sm bg-gray-900 text-gray-100"
                  />
              </div>
           </div>
         )}

         {block.type === 'script' && (
           <div className={cn("space-y-4", !isEnabled('custom-theming') && "opacity-50 pointer-events-none")}>
              <div className="space-y-2">
                  <Label>JavaScript Code</Label>
                  <Textarea 
                      value={block.content || ''}
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                      placeholder="console.log('Script executed');"
                      className="min-h-[200px] font-mono text-sm"
                  />
                  <p className="text-xs text-gray-500">This script will be injected into the form page.</p>
              </div>
           </div>
         )}

         {block.type === 'image' && (
           <div className="space-y-4">
              <div className="space-y-2">
                  <Label>Image URL</Label>
                  <Input 
                      value={block.content || ''} 
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })} 
                  />
              </div>
              <div className="space-y-2">
                  <Label>Alt Text</Label>
                  <Input 
                      value={block.config?.alt || ''} 
                      onChange={(e) => updateBlock(block.id, { config: { ...block.config, alt: e.target.value } })} 
                  />
              </div>
              <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                      <Label>Width</Label>
                      <Input 
                          value={block.config?.width || '100%'} 
                          onChange={(e) => updateBlock(block.id, { config: { ...block.config, width: e.target.value } })} 
                      />
                  </div>
                  <div className="space-y-2">
                      <Label>Height</Label>
                      <Input 
                          value={block.config?.height || 'auto'} 
                          onChange={(e) => updateBlock(block.id, { config: { ...block.config, height: e.target.value } })} 
                      />
                  </div>
              </div>
              <div className="space-y-2">
                  <Label>Alignment</Label>
                  <div className="flex border rounded-md overflow-hidden">
                      {['left', 'center', 'right'].map((align) => (
                        <button 
                            key={align}
                            className={`flex-1 p-2 flex justify-center transition-colors ${block.config?.alignment === align ? 'bg-blue-50 text-blue-600' : 'bg-white hover:bg-gray-50'}`}
                            onClick={() => updateBlock(block.id, { config: { ...block.config, alignment: align } })}
                        >
                            {align === 'left' && <AlignLeft className="w-4 h-4" />}
                            {align === 'center' && <AlignCenter className="w-4 h-4" />}
                            {align === 'right' && <AlignRight className="w-4 h-4" />}
                        </button>
                      ))}
                  </div>
              </div>
           </div>
         )}

         {block.type === 'video' && (
           <div className="space-y-4">
              <div className="space-y-2">
                  <Label>Video Embed URL</Label>
                  <Input 
                      value={block.content || ''} 
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })} 
                      placeholder="https://www.youtube.com/embed/..."
                  />
              </div>
              <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                      <Label>Width</Label>
                      <Input 
                          value={block.config?.width || '100%'} 
                          onChange={(e) => updateBlock(block.id, { config: { ...block.config, width: e.target.value } })} 
                      />
                  </div>
                  <div className="space-y-2">
                      <Label>Height</Label>
                      <Input 
                          value={block.config?.height || '400px'} 
                          onChange={(e) => updateBlock(block.id, { config: { ...block.config, height: e.target.value } })} 
                      />
                  </div>
              </div>
              <div className="space-y-2">
                  <Label>Alignment</Label>
                  <div className="flex border rounded-md overflow-hidden">
                      {['left', 'center', 'right'].map((align) => (
                        <button 
                            key={align}
                            className={`flex-1 p-2 flex justify-center transition-colors ${block.config?.alignment === align ? 'bg-blue-50 text-blue-600' : 'bg-white hover:bg-gray-50'}`}
                            onClick={() => updateBlock(block.id, { config: { ...block.config, alignment: align } })}
                        >
                            {align === 'left' && <AlignLeft className="w-4 h-4" />}
                            {align === 'center' && <AlignCenter className="w-4 h-4" />}
                            {align === 'right' && <AlignRight className="w-4 h-4" />}
                        </button>
                      ))}
                  </div>
              </div>
           </div>
         )}

         {block.type === 'divider' && (
           <div className="space-y-4">
              <div className="space-y-2">
                  <Label>Style</Label>
                  <Select value={block.config?.style || 'solid'} onValueChange={(val) => updateBlock(block.id, { config: { ...block.config, style: val } })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                          <SelectItem value="solid">Solid</SelectItem>
                          <SelectItem value="dashed">Dashed</SelectItem>
                          <SelectItem value="dotted">Dotted</SelectItem>
                      </SelectContent>
                  </Select>
              </div>
              <div className="space-y-2">
                  <Label>Color</Label>
                  <div className="flex gap-2">
                       <div className="relative overflow-hidden w-8 h-8 rounded border border-gray-300 flex-shrink-0">
                          <input type="color" className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer" value={block.config?.color || '#e5e7eb'} onChange={(e) => updateBlock(block.id, { config: { ...block.config, color: e.target.value } })} />
                      </div>
                      <Input value={block.config?.color || '#e5e7eb'} onChange={(e) => updateBlock(block.id, { config: { ...block.config, color: e.target.value } })} className="h-8 text-xs font-mono" />
                  </div>
              </div>
              <div className="space-y-2">
                  <Label>Height (px)</Label>
                  <Input 
                      value={block.config?.height || '1px'} 
                      onChange={(e) => updateBlock(block.id, { config: { ...block.config, height: e.target.value } })} 
                  />
              </div>
              <div className="space-y-2">
                  <Label>Margin (px)</Label>
                  <Input 
                      value={block.config?.margin || '20px'} 
                      onChange={(e) => updateBlock(block.id, { config: { ...block.config, margin: e.target.value } })} 
                  />
              </div>
           </div>
         )}

         {block.type === 'spacer' && (
           <div className="space-y-4">
              <div className="space-y-2">
                  <Label>Height (px)</Label>
                  <Input 
                      value={block.config?.height || '40px'} 
                      onChange={(e) => updateBlock(block.id, { config: { ...block.config, height: e.target.value } })} 
                  />
              </div>
           </div>
         )}

         {block.type === 'button' && (
           <div className="space-y-4">
              <div className="space-y-2">
                  <Label>Button Text</Label>
                  <Input 
                      value={block.content || ''} 
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })} 
                  />
              </div>
              <div className="space-y-2">
                  <Label>Link URL</Label>
                  <Input 
                      value={block.config?.url || '#'} 
                      onChange={(e) => updateBlock(block.id, { config: { ...block.config, url: e.target.value } })} 
                  />
              </div>
              <div className="space-y-2">
                  <Label>Style</Label>
                  <Select value={block.config?.style || 'primary'} onValueChange={(val) => updateBlock(block.id, { config: { ...block.config, style: val } })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                          <SelectItem value="primary">Primary</SelectItem>
                          <SelectItem value="secondary">Secondary</SelectItem>
                          <SelectItem value="outline">Outline</SelectItem>
                      </SelectContent>
                  </Select>
              </div>
              <div className="space-y-2">
                  <Label>Alignment</Label>
                  <div className="flex border rounded-md overflow-hidden">
                      {['left', 'center', 'right'].map((align) => (
                        <button 
                            key={align}
                            className={`flex-1 p-2 flex justify-center transition-colors ${block.config?.alignment === align ? 'bg-blue-50 text-blue-600' : 'bg-white hover:bg-gray-50'}`}
                            onClick={() => updateBlock(block.id, { config: { ...block.config, alignment: align } })}
                        >
                            {align === 'left' && <AlignLeft className="w-4 h-4" />}
                            {align === 'center' && <AlignCenter className="w-4 h-4" />}
                            {align === 'right' && <AlignRight className="w-4 h-4" />}
                        </button>
                      ))}
                  </div>
              </div>
           </div>
         )}

         {block.type === 'columns' && (
           <div className="space-y-4">
              <div className="space-y-2">
                  <Label>Layout</Label>
                  <div className="grid grid-cols-3 gap-2">
                      {[2, 3, 4].map((count) => (
                        <Button 
                            key={count}
                            variant={block.config?.columns?.length === count ? 'default' : 'outline'}
                            className="h-8 text-xs"
                            onClick={() => {
                                const currentCols = block.config?.columns || [];
                                let newCols = [...currentCols];
                                if (newCols.length < count) {
                                    // Add columns
                                    for (let newColIndex = newCols.length; newColIndex < count; newColIndex++) {
                                        newCols.push({ content: `<p>Column ${newColIndex + 1}</p>` });
                                    }
                                } else if (newCols.length > count) {
                                    // Remove columns
                                    newCols = newCols.slice(0, count);
                                }
                                updateBlock(block.id, { config: { ...block.config, columns: newCols } });
                            }}
                        >
                            {count} Cols
                        </Button>
                      ))}
                  </div>
              </div>
              
              <div className="space-y-2">
                  <Label>Gap</Label>
                  <Select value={block.config?.gap || '20px'} onValueChange={(val) => updateBlock(block.id, { config: { ...block.config, gap: val } })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                          <SelectItem value="0px">None</SelectItem>
                          <SelectItem value="10px">Small (10px)</SelectItem>
                          <SelectItem value="20px">Medium (20px)</SelectItem>
                          <SelectItem value="40px">Large (40px)</SelectItem>
                          <SelectItem value="60px">Extra Large (60px)</SelectItem>
                      </SelectContent>
                  </Select>
              </div>

              <div className="flex items-center justify-between">
                  <Label htmlFor="stack-mobile">Stack on Mobile</Label>
                  <Switch 
                      id="stack-mobile"
                      checked={block.config?.stackOnMobile !== false}
                      onCheckedChange={(checked) => updateBlock(block.id, { config: { ...block.config, stackOnMobile: checked } })}
                  />
              </div>

              <div className="h-px bg-gray-200 my-2" />

              <div className="space-y-4">
                  <Label>Column Content</Label>
                  <Tabs defaultValue="col-0" className="w-full">
                      <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${block.config?.columns?.length || 2}, 1fr)` }}>
                          {(block.config?.columns || []).map((_: any, colIndex: number) => (
                              <TabsTrigger key={colIndex} value={`col-${colIndex}`} className="text-xs px-1">Col {colIndex + 1}</TabsTrigger>
                          ))}
                      </TabsList>
                      {(block.config?.columns || []).map((col: any, colIndex: number) => (
                          <TabsContent key={colIndex} value={`col-${colIndex}`} className="mt-2">
                              <Textarea 
                                  value={col.content || ''}
                                  onChange={(e) => {
                                      const newCols = [...(block.config?.columns || [])];
                                      newCols[colIndex] = { ...newCols[colIndex], content: e.target.value };
                                      updateBlock(block.id, { config: { ...block.config, columns: newCols } });
                                  }}
                                  placeholder={`Content for Column ${colIndex + 1} (HTML allowed)`}
                                  className="min-h-[150px] font-mono text-sm"
                              />
                          </TabsContent>
                      ))}
                  </Tabs>
              </div>
           </div>
         )}
      </div>
    );
  };

  return (
    <ErrorBoundary
      fallback={
        <div className="flex items-center justify-center h-full bg-gray-50">
          <div className="text-center p-8">
            <h2 className="text-xl font-semibold text-red-900 mb-2">Style Editor Error</h2>
            <p className="text-red-700 mb-4">The style editor encountered an error.</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Reload Page
            </button>
          </div>
        </div>
      }
    >
      <div className="flex h-full bg-gray-100 relative">
        {isConnected && (
          <div className="absolute inset-0 z-50 pointer-events-none">
            <CollaborativeCursors />
          </div>
        )}
        <style>{dynamicStyles}</style>
        
        {/* Left Sidebar - Controls */}
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col z-20 shadow-sm">
         <div className="p-4 border-b border-gray-100 bg-gray-50/50">
           <h2 className="font-semibold text-lg text-gray-800 flex items-center gap-2">
              <Settings className="w-5 h-5 text-gray-500" />
              {selectedBlockId === 'page' ? 'Page Settings' : 
               selectedBlockId === 'submit' ? 'Button Settings' : 'Block Settings'}
           </h2>
           <p className="text-xs text-gray-500 mt-1">
              {selectedBlockId === 'page' ? 'Configure layout and style.' : 
               <button onClick={() => setSelectedBlockId('page')} className="text-blue-600 hover:underline">← Back to Page Settings</button>}
           </p>
         </div>

         <div className="flex-1 overflow-y-auto p-6">
            {renderProperties()}
         </div>
      </div>

      {/* Right - Visual Editor Area */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden">
          {/* Toolbar */}
          <div className="h-12 bg-white border-b border-gray-200 flex items-center justify-between px-4 shrink-0 z-10">
              <div className="flex items-center space-x-2">
                  <Button 
                    variant={deviceMode === 'desktop' ? 'secondary' : 'ghost'} 
                    size="sm" 
                    onClick={() => setDeviceMode('desktop')}
                    className="h-8 w-8 p-0"
                  >
                    <Monitor className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant={deviceMode === 'mobile' ? 'secondary' : 'ghost'} 
                    size="sm" 
                    onClick={() => setDeviceMode('mobile')}
                    className="h-8 w-8 p-0"
                  >
                    <Smartphone className="w-4 h-4" />
                  </Button>
                  
                  {deviceMode === 'mobile' && (
                    <Select value={mobileSize} onValueChange={setMobileSize}>
                        <SelectTrigger className="h-8 w-[100px] text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="375px">iPhone SE</SelectItem>
                            <SelectItem value="390px">iPhone 12/13</SelectItem>
                            <SelectItem value="430px">iPhone Pro Max</SelectItem>
                            <SelectItem value="768px">iPad Mini</SelectItem>
                        </SelectContent>
                    </Select>
                  )}
              </div>
              <div className="flex items-center text-xs text-gray-500 gap-4">
                  <span className="flex items-center"><MousePointer2 className="w-3 h-3 mr-1"/> Select to Edit</span>
                  <span className="flex items-center"><Eye className="w-3 h-3 mr-1"/> Drag to Reorder</span>
              </div>
          </div>

          {/* Canvas Background */}
          <div 
            className="flex-1 overflow-y-auto p-8 flex justify-center transition-colors duration-300"
            style={{ backgroundColor: style.backgroundColor || '#f9fafb' }}
            onClick={() => setSelectedBlockId('page')}
          >
              {/* Device Frame */}
              <div 
                className={cn(
                  "public-form-wrapper transition-all duration-500 ease-in-out flex flex-col min-h-[min(100%,800px)] shadow-2xl",
                  deviceMode === 'mobile' ? "w-[375px] my-4 rounded-[40px] border-8 border-gray-800 bg-white overflow-hidden" : "w-full"
                )}
                style={{
                    width: deviceMode === 'desktop' 
                      ? (style.width === 'full' ? '100%' : style.width === 'narrow' ? '600px' : style.width === 'custom' ? (style.maxWidth || '800px') : '800px')
                      : undefined,
                    maxWidth: deviceMode === 'desktop' ? '100%' : undefined,
                    backgroundColor: deviceMode === 'mobile' ? (style.backgroundColor || '#ffffff') : 'transparent',
                }}
              >
                <DndContext 
                  sensors={sensors} 
                  collisionDetection={closestCenter} 
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext items={layoutBlocks.map(b => b.id)} strategy={verticalListSortingStrategy}>
                    <div className="flex flex-col h-full">
                      {layoutBlocks.map((block) => (
                        <ErrorBoundary
                          key={block.id}
                          fallback={
                            <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-4 m-2">
                              <h3 className="text-yellow-900 font-semibold mb-2">⚠️ Block Error: {block.type}</h3>
                              <p className="text-yellow-700 text-sm mb-3">This layout block has an error and cannot be displayed.</p>
                              {block.type !== 'form' && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => {
                                      // Convert to simple HTML block
                                      const simpleBlock = {
                                        ...block,
                                        type: 'html' as const,
                                        content: `<div class="p-4 bg-gray-100 rounded"><p class="text-gray-700">Converted from broken ${block.type} block</p></div>`,
                                        config: { alignment: 'left' }
                                      };
                                      updateBlock(block.id, simpleBlock);
                                    }}
                                    className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
                                  >
                                    Convert to HTML
                                  </button>
                                  <button
                                    onClick={() => deleteBlock(block.id)}
                                    className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700"
                                  >
                                    Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          }
                        >
                          <SortableBlock
                            block={block}
                            isSelected={selectedBlockId === block.id}
                            onSelect={() => setSelectedBlockId(block.id)}
                            onDelete={block.type !== 'form' ? () => deleteBlock(block.id) : undefined}
                            lockedBy={users.find(u => u.selection === block.id && u.id !== myId && myId !== null)}
                          >
                            {renderBlockContent(block)}
                          </SortableBlock>
                        </ErrorBoundary>
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            </div>
          </div>
        </div>
      </ErrorBoundary>
  );
}
