import { FormSummary, formsApi } from "@/lib/forms-api";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n-context";
import { format } from "@/utils/date";

interface DeletedFormsListProps {
  onRestore: () => void;
}

export function DeletedFormsList({ onRestore }: DeletedFormsListProps) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [forms, setForms] = useState<FormSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const loadDeletedForms = async () => {
    try {
      setLoading(true);
      const data = await formsApi.getDeletedForms();
      setForms(data);
    } catch (error) {
      console.error("Failed to load deleted forms:", error);
      toast({
        title: t("error"),
        description: "Failed to load deleted forms",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeletedForms();
  }, []);

  const handleRestore = async () => {
    if (!confirmRestoreId) return;

    try {
      setRestoringId(confirmRestoreId);
      await formsApi.restoreForm(confirmRestoreId);
      toast({
        title: t("success"),
        description: "Form restored successfully",
      });
      
      // Refresh list
      setForms(forms.filter(f => f.id !== confirmRestoreId));
      onRestore(); // Notify parent to refresh counts or other UI
    } catch (error) {
      console.error("Failed to restore form:", error);
      toast({
        title: t("error"),
        description: "Failed to restore form",
        variant: "destructive",
      });
    } finally {
      setRestoringId(null);
      setConfirmRestoreId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (forms.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-gray-500">
        <Trash2 className="h-12 w-12 mb-4 text-gray-300" />
        <p className="text-lg font-medium">No deleted forms</p>
        <p className="text-sm">Forms deleted recently will appear here</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Deleted Forms</h2>
        <span className="text-sm text-gray-500">
          {forms.length} form{forms.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="border rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Deleted At</TableHead>
                <TableHead>Submissions</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {forms.map((form) => (
                <TableRow key={form.id}>
                  <TableCell className="font-medium">
                    {form.title}
                    {form.description && (
                      <p className="text-xs text-gray-500 truncate max-w-[300px]">
                        {form.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    {form.deletedAt ? format(new Date(form.deletedAt), "PP") : "Deleted"}
                  </TableCell>
                  <TableCell>{form.submissionsCount || 0}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmRestoreId(form.id)}
                      disabled={restoringId === form.id}
                    >
                      {restoringId === form.id ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <RotateCcw className="h-4 w-4 mr-2" />
                      )}
                      Restore
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <AlertDialog open={!!confirmRestoreId} onOpenChange={(open) => !open && setConfirmRestoreId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore Form?</AlertDialogTitle>
            <AlertDialogDescription>
              This will restore the form and make it accessible again.
              Submissions and settings will be preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRestore}>Restore Form</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
