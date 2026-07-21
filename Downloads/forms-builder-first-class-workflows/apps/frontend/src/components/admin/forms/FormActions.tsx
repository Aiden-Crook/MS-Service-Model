import { useI18n } from "@/lib/i18n-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  MoreVertical,
  Edit3,
  Eye,
  FileText,
  Settings,
  Copy,
  Trash2,
  ExternalLink,
  Download
} from "lucide-react";
import { FormSummary } from "@/lib/forms-service";
import { useRouter } from "next/navigation";

interface FormActionsProps {
  form: FormSummary;
  onTogglePublish: (formId: string, currentStatus: boolean) => void;
  onDelete: (formId: string) => void;
  onExport: (formId: string) => void;
  basePath?: string;
}

export function FormActions({ form, onTogglePublish, onDelete, onExport, basePath = '/admin' }: FormActionsProps) {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
          <span className="sr-only">{t("open_menu")}</span>
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => router.push(`${basePath}/forms/builder/${form.id}`)}>
          <Edit3 className="mr-2 h-4 w-4" />
          {t("edit_form")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`${basePath}/forms/${form.id}/submissions`)}>
          <FileText className="mr-2 h-4 w-4" />
          {t("view_submissions")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`${basePath}/forms/${form.id}`)}>
          <Settings className="mr-2 h-4 w-4" />
          {t("settings")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport(form.id)}>
          <Download className="mr-2 h-4 w-4" />
          {t("export")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onTogglePublish(form.id, form.isPublished)}>
          <Eye className="mr-2 h-4 w-4" />
          {form.isPublished ? t("unpublish") : t("publish")}
        </DropdownMenuItem>
        {form.isPublished && (
          <DropdownMenuItem
            onClick={() => window.open(`/forms/${form.id}`, '_blank')}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            {t("view_live")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem disabled>
          <Copy className="mr-2 h-4 w-4" />
          {t("duplicate")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => onDelete(form.id)}
          className="text-red-600 focus:text-red-600 focus:bg-red-50"
        >
          <Trash2 className="mr-2 h-4 w-4" />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
