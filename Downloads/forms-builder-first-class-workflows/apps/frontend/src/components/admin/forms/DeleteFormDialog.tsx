'use client';

import * as React from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/lib/i18n-context';
import { Loader2 } from 'lucide-react';

interface DeleteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formTitle: string;
  onConfirm: () => void;
  isDeleting?: boolean;
}

/**
 * Dialog component for confirming form deletion with type-to-confirm protection.
 * @param open - Controls dialog visibility
 * @param onOpenChange - Callback when dialog open state changes
 * @param formTitle - Title of the form being deleted (required for confirmation)
 * @param onConfirm - Callback when deletion is confirmed
 * @param isDeleting - Optional flag to show loading state during deletion
 */
export function DeleteFormDialog({
  open,
  onOpenChange,
  formTitle,
  onConfirm,
  isDeleting = false,
}: DeleteFormDialogProps) {
  const { t } = useI18n();
  const [confirmText, setConfirmText] = React.useState('');
  
  // Normalize check to be case-sensitive or insensitive?
  // Usually strict match is better for safety.
  const isValid = confirmText === formTitle;

  React.useEffect(() => {
    if (!open) {
      setConfirmText('');
    }
  }, [open]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    // Only allow typing if the new value is a prefix of the form title
    if (formTitle.startsWith(newValue)) {
      setConfirmText(newValue);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[450px] max-w-[95vw] sm:max-w-[450px] p-6">
        <SheetHeader>
          <SheetTitle className="text-destructive">
            {t('delete_form') || 'Delete Form'}
          </SheetTitle>
          <SheetDescription>
            {t('delete_form_warning') || 'This action cannot be undone. This will permanently delete the form and all its submissions.'}
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="confirm-text" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              {t('type_to_confirm') || 'Please type the form name to confirm:'} 
              <span className="block mt-1 font-bold select-all text-muted-foreground bg-muted p-1 rounded text-xs border">{formTitle}</span>
            </Label>
            <Input
              id="confirm-text"
              value={confirmText}
              onChange={handleChange}
              placeholder={formTitle}
              className="col-span-3"
              autoComplete="off"
              onPaste={(e) => e.preventDefault()}
            />
          </div>
        </div>
        <SheetFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
          >
            {t('cancel')}
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={!isValid || isDeleting}
          >
            {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('delete') || 'Delete'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
