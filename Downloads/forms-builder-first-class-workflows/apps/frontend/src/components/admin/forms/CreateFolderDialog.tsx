import { useState } from "react";
import { useI18n } from "@/lib/i18n-context";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";

interface CreateFolderDialogProps {
  onCreateFolder: (name: string) => Promise<void>;
}

/**
 * Dialog component for creating new folders in the form builder.
 * Provides a simple form with folder name input and i18n support.
 * @param onCreateFolder - Callback to handle folder creation with the provided name
 */
export function CreateFolderDialog({ onCreateFolder }: CreateFolderDialogProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;

    try {
      setLoading(true);
      await onCreateFolder(folderName);
      setFolderName("");
      setOpen(false);
    } catch (error) {
      console.error("Failed to create folder:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => setOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        {t("new_folder")}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-[450px] max-w-[95vw] sm:max-w-[450px] p-6">
          <form onSubmit={handleSubmit}>
            <SheetHeader>
              <SheetTitle>{t("create_folder")}</SheetTitle>
              <SheetDescription>
                {t("create_folder_description")}
              </SheetDescription>
            </SheetHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">{t("folder_name")}</Label>
              <Input
                id="name"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder={t("folder_name_placeholder")}
                autoFocus
              />
            </div>
          </div>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={loading || !folderName.trim()}>
              {loading ? t("creating") : t("create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
    </>
  );
}
