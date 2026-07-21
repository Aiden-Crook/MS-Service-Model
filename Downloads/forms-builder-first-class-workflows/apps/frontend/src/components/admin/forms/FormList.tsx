import { FormSummary } from "@/lib/forms-service";
import { useI18n } from "@/lib/i18n-context";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { FormActions } from "./FormActions";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { FileText, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface FormListProps {
  forms: FormSummary[];
  onTogglePublish: (formId: string, currentStatus: boolean) => void;
  onDelete: (formId: string) => void;
  onExport: (formId: string) => void;
  basePath?: string;
}

export function FormList({ forms, onTogglePublish, onDelete, onExport, basePath = '/admin' }: FormListProps) {
  const { t, language } = useI18n();

  if (forms.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center border rounded-lg bg-gray-50/50 border-dashed">
        <div className="bg-gray-100 p-3 rounded-full mb-4">
            <FileText className="h-6 w-6 text-gray-400" />
        </div>
        <h3 className="text-lg font-medium text-gray-900">{t("no_forms_found")}</h3>
        <p className="text-sm text-gray-500 mt-1 max-w-sm">
          {t("no_forms_description")}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-md border bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[30px]"></TableHead>
              <TableHead className="w-[400px]">{t("form_name")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("submissions")}</TableHead>
              <TableHead>{t("last_updated")}</TableHead>
              <TableHead className="text-right">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {forms.map((form) => (
              <DraggableFormRow
                key={form.id}
                form={form}
                language={language}
                onTogglePublish={onTogglePublish}
                onDelete={onDelete}
                onExport={onExport}
                basePath={basePath}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

interface DraggableFormRowProps {
  form: FormSummary;
  language: string;
  onTogglePublish: (formId: string, currentStatus: boolean) => void;
  onDelete: (formId: string) => void;
  onExport: (formId: string) => void;
  basePath: string;
}

function DraggableFormRow({ form, language, onTogglePublish, onDelete, onExport, basePath }: DraggableFormRowProps) {
  const router = useRouter();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: form.id,
    data: { type: 'form', form }
  });

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  return (
    <TableRow
      ref={setNodeRef}
      style={style}
      className={cn(
        "group cursor-pointer hover:bg-gray-50",
        isDragging && "opacity-50 bg-gray-100"
      )}
      onClick={() => router.push(`${basePath}/forms/${form.id}`)}
    >
      <TableCell className="py-2">
        <button
          {...listeners}
          {...attributes}
          className="cursor-grab active:cursor-grabbing p-1 hover:bg-gray-200 rounded text-gray-400 hover:text-gray-600"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </TableCell>
      <TableCell className="font-medium">
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-gray-900">{form.title}</span>
          {form.description && (
            <span className="text-xs text-gray-500 truncate max-w-[300px]">
              {form.description}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell>
        <Badge
          variant={form.isPublished ? "default" : "secondary"}
          className={cn(
            "font-normal",
            form.isPublished ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-gray-100 text-gray-800 hover:bg-gray-200"
          )}
        >
          {form.isPublished ? "Published" : "Draft"}
        </Badge>
      </TableCell>
      <TableCell>
        <div className="text-sm text-gray-600">
            {form.submissionsCount || 0}
        </div>
      </TableCell>
      <TableCell>
        <span className="text-sm text-gray-500">
          {new Date(form.updatedAt).toLocaleDateString(language)}
        </span>
      </TableCell>
      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
        <FormActions
          form={form}
          onTogglePublish={onTogglePublish}
          onDelete={onDelete}
          onExport={onExport}
          basePath={basePath}
        />
      </TableCell>
    </TableRow>
  );
}
