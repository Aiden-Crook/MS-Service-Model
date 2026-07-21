import React from 'react';
import { useI18n } from '@/lib/i18n-context';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { arrayMove } from '@dnd-kit/sortable';
import { GripVertical } from 'lucide-react';
import { FormField, FieldOption } from '@/types/form-builder';

// Sortable Option Component
function SortableOption({
  option,
  index,
  onUpdate,
  onDelete,
  field
}: {
  option: FieldOption;
  index: number;
  onUpdate: (index: number, option: FieldOption) => void;
  onDelete: (index: number) => void;
  field: FormField;
}) {
  const { t } = useI18n();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `option-${index}` });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center space-x-2 p-2 border border-gray-200 rounded ${
        isDragging ? 'opacity-50 shadow-lg' : ''
      }`}
    >
      <div
        {...attributes}
        {...listeners}
        className="cursor-move text-gray-400 hover:text-gray-600"
      >
        <GripVertical className="h-4 w-4" />
      </div>
      <div className="flex-1 space-y-2">
        <input
          type="text"
          value={option.label}
          onChange={(e) => onUpdate(index, { ...option, label: e.target.value })}
          placeholder={t('label')}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <input
          type="text"
          value={option.value}
          onChange={(e) => onUpdate(index, { ...option, value: e.target.value })}
          placeholder={t('value')}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>
      <button
        onClick={() => onDelete(index)}
        className="text-red-600 hover:text-red-800 p-1"
        title={t('remove_option')}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

// Choice Field Options Component with Drag & Drop
export function ChoiceFieldOptions({ field, onUpdate }: { field: FormField; onUpdate: (updates: Partial<FormField>) => void }) {
  const { t } = useI18n();
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = parseInt(active.id.toString().replace('option-', ''));
    const newIndex = parseInt(over.id.toString().replace('option-', ''));

    if (oldIndex !== newIndex) {
      const currentOptions = field.properties.options || [];
      const reorderedOptions = arrayMove(currentOptions, oldIndex, newIndex);

      onUpdate({
        properties: { ...field.properties, options: reorderedOptions }
      });
    }
  };

  const updateOption = (index: number, updatedOption: FieldOption) => {
    const currentOptions = [...(field.properties.options || [])];
    currentOptions[index] = updatedOption;
    onUpdate({
      properties: { ...field.properties, options: currentOptions }
    });
  };

  const deleteOption = (index: number) => {
    const currentOptions = (field.properties.options || []).filter((_, i) => i !== index);
    onUpdate({
      properties: { ...field.properties, options: currentOptions }
    });
  };

  const addOption = () => {
    const currentOptions = field.properties.options || [];
    const newOption = {
      label: `Option ${currentOptions.length + 1}`,
      value: `option${currentOptions.length + 1}`
    };
    onUpdate({
      properties: {
        ...field.properties,
        options: [...currentOptions, newOption]
      }
    });
  };

  return (
    <div>
      {['radio', 'checkbox'].includes(field.type) && (
        <div className="mb-4 pb-4 border-b border-gray-200">
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('layout_direction')}</label>
          <div className="flex space-x-2">
            <button
              onClick={() => onUpdate({ properties: { ...field.properties, layout: 'vertical' } })}
              className={`flex-1 flex items-center justify-center px-3 py-2 text-sm border rounded-md transition-colors ${
                (!field.properties?.layout || field.properties?.layout === 'vertical')
                  ? 'bg-blue-50 border-blue-500 text-blue-700'
                  : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <div className="flex flex-col space-y-1 mr-2">
                <div className="w-4 h-1 bg-current rounded-full"></div>
                <div className="w-4 h-1 bg-current rounded-full"></div>
                <div className="w-4 h-1 bg-current rounded-full"></div>
              </div>
              {t('vertical')}
            </button>
            <button
              onClick={() => onUpdate({ properties: { ...field.properties, layout: 'horizontal' } })}
              className={`flex-1 flex items-center justify-center px-3 py-2 text-sm border rounded-md transition-colors ${
                field.properties?.layout === 'horizontal'
                  ? 'bg-blue-50 border-blue-500 text-blue-700'
                  : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <div className="flex flex-row space-x-1 mr-2">
                <div className="w-1 h-4 bg-current rounded-full"></div>
                <div className="w-1 h-4 bg-current rounded-full"></div>
                <div className="w-1 h-4 bg-current rounded-full"></div>
              </div>
              {t('horizontal')}
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-2">
        <label className="block text-sm font-medium text-gray-700">{t('options')}</label>
        <button
          onClick={addOption}
          className="text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700"
        >
          {t('add_option')}
        </button>
      </div>

      <div className="max-h-64 overflow-y-auto">
        {(field.properties.options || []).length > 0 ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={(field.properties.options || []).map((_, index) => `option-${index}`)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {(field.properties.options || []).map((option: FieldOption, index: number) => (
                  <SortableOption
                    key={`option-${index}`}
                    option={option}
                    index={index}
                    onUpdate={updateOption}
                    onDelete={deleteOption}
                    field={field}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <div className="text-center py-8 text-gray-500 text-sm border-2 border-dashed border-gray-200 rounded">
            {t('no_options_yet')}<br />
            {t('click_add_option_hint')}
          </div>
        )}
      </div>
    </div>
  );
}
