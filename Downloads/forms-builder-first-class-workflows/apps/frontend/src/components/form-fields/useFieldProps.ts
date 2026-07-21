import { substituteVariables } from '@/utils/form-utils';
import { FieldComponentProps } from './types';

export const useFieldProps = (props: FieldComponentProps) => {
  const { field, submission, isPreview, isReadOnly, className, style } = props;

  // Resolve dynamic content
  const placeholder = isPreview || !isReadOnly
    ? substituteVariables(field.watermark || field.placeholder || field.properties?.placeholder || '', submission)
    : (field.watermark || field.placeholder || field.properties?.placeholder);
  
  const label = isPreview || !isReadOnly
    ? substituteVariables(field.label, submission)
    : field.label;

  const helpText = isPreview || !isReadOnly
    ? substituteVariables(field.helpText || '', submission)
    : field.helpText;

  // Resolve styles
  const getFieldWidth = () => {
    const customStyles: Record<string, any> = {}; 
    
    // Inline styles parser (simplified)
    if (field.inlineStyles) {
      try {
        field.inlineStyles.split(';').forEach((style: string) => {
          const [key, val] = style.split(':');
          if (key && val) {
            const camelKey = key.trim().replace(/-([a-z])/g, (g: string) => g[1].toUpperCase());
            customStyles[camelKey] = val.trim();
          }
        });
      } catch (e) {}
    }

    if (field.properties?.width) {
       customStyles.width = field.properties.width;
    } else if (!customStyles.width) {
       customStyles.width = '100%';
    }
    
    return { ...customStyles, ...style };
  };

  const commonProps = {
    id: field.id,
    name: field.name,
    required: field.required,
    disabled: isReadOnly,
    className: `${className || ''} ${field.customCss || ''}`.trim(),
    style: getFieldWidth(),
    placeholder,
  };

  return {
    ...props,
    placeholder,
    label,
    helpText,
    commonProps,
  };
};
