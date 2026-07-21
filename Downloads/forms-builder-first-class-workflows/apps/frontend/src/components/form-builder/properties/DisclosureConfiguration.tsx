import React from 'react';
import { useI18n } from '@/lib/i18n-context';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldConfigComponentProps } from '@/lib/field-registry-system';

export function DisclosureConfiguration({ field, onUpdate }: FieldConfigComponentProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label>{t('default_open') || 'Default Open'}</Label>
          <p className="text-xs text-gray-500">{t('default_open_desc') || 'Start with the section expanded'}</p>
        </div>
        <Switch
          checked={field.properties?.defaultOpen || false}
          onCheckedChange={(checked) => onUpdate({
            properties: { ...field.properties, defaultOpen: checked }
          })}
        />
      </div>

      <div className="space-y-2">
        <Label>{t('content') || 'Content'}</Label>
        <Textarea
          value={field.helpText || ''}
          onChange={(e) => onUpdate({ helpText: e.target.value })}
          placeholder={t('enter_content') || 'Enter content to display when expanded...'}
          className="min-h-[100px]"
        />
        <p className="text-xs text-gray-500">{t('disclosure_content_hint') || 'This content will be shown when the user expands the section.'}</p>
      </div>
    </div>
  );
}
