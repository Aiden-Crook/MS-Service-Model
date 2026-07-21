import React from 'react';
import { SignaturePad } from '@/components/ui/signature-pad';
import { PenTool } from 'lucide-react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';

export const SignatureField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, isReadOnly, isPreview, commonProps, validationErrors } = useFieldProps(props);

  if (isPreview) {
     return (
        <div className={cn("border-2 border-dashed border-gray-300 rounded-md p-4 h-32 flex items-center justify-center bg-gray-50", commonProps.className)}>
            <PenTool className="h-6 w-6 text-gray-400 mr-2" />
            <span className="text-gray-400">Signature Pad</span>
        </div>
     );
  }

  return (
     <div style={{ width: field.properties?.width || '100%' }}>
        <SignaturePad 
            field={field}
            value={value} 
            onChange={onChange || (() => {})}
            disabled={isReadOnly}
            className={cn(field.customCss, commonProps.className)}
            required={field.required}
            errors={validationErrors}
        />
    </div>
  );
};
