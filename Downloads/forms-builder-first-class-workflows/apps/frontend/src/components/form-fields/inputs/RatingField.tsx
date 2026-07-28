import React, { useState, useMemo } from 'react';
import { sanitizeFormHtml } from '@/lib/sanitize-html';
import { Star, AlertCircle } from 'lucide-react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';

export const RatingField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, isReadOnly, commonProps, validationErrors } = useFieldProps(props);
  const maxRating = Math.min(10, field.properties?.maxRating || 5);
  const [hoverValue, setHoverValue] = useState<number | null>(null);

  const currentValue = typeof value === 'number' ? value : 0;

  const hasError = useMemo(() => {
    return Array.isArray(validationErrors) && validationErrors.length > 0;
  }, [validationErrors]);

  const handleRatingClick = (rating: number) => {
    if (isReadOnly) return;
    onChange?.(rating);
  };

  return (
    <div className={cn("flex flex-col space-y-2", commonProps.className)}>
      <div className="flex items-center space-x-1">
        {Array.from({ length: maxRating }).map((_, index) => {
          const ratingValue = index + 1;
          const isFilled = (hoverValue !== null ? hoverValue : currentValue) >= ratingValue;

          return (
            <button
              key={index}
              type="button"
              onClick={() => handleRatingClick(ratingValue)}
              onMouseEnter={() => !isReadOnly && setHoverValue(ratingValue)}
              onMouseLeave={() => !isReadOnly && setHoverValue(null)}
              disabled={isReadOnly}
              className={cn(
                "p-1 -m-1 focus:outline-none transition-colors",
                isReadOnly ? "cursor-default" : "cursor-pointer hover:scale-110"
              )}
            >
              <Star
                className={cn(
                  "h-6 w-6",
                  isFilled ? "fill-yellow-400 text-yellow-400" : (hasError ? "text-destructive/50" : "text-gray-300")
                )}
              />
            </button>
          );
        })}
        {hasError && <AlertCircle className="w-4 h-4 text-destructive ml-2" />}
      </div>
      {field.helpText && (
         <p 
          className="text-sm text-muted-foreground"
          dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(field.helpText) }}
         />
      )}
    </div>
  );
};
