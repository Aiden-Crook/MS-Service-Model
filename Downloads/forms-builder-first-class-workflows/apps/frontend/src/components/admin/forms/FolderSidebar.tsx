import { FolderSummary } from "@/lib/folders-api";
import { FormSummary } from "@/lib/forms-service";
import { cn } from "@/lib/utils";
import {
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Edit3,
  Trash2,
  MoreHorizontal,
} from "lucide-react";
import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { useI18n } from "@/lib/i18n-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateFolderDialog } from "./CreateFolderDialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";

export interface FormFolder extends FolderSummary {
  expanded?: boolean;
  forms: FormSummary[]; // Augmented in the parent
  children: FormFolder[]; // Recursive
}

interface FolderSidebarProps {
  folders: FormFolder[];
  selectedFolder: string | null;
  onSelectFolder: (folderId: string | null) => void;
  onToggleFolder: (folderId: string) => void;
  onCreateFolder: (name: string) => Promise<void>;
  onUpdateFolder: (folderId: string, name: string) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
  className?: string;
}

export function FolderSidebar({
  folders,
  selectedFolder,
  onSelectFolder,
  onToggleFolder,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  className
}: FolderSidebarProps) {
  const { t } = useI18n();

  return (
    <div className={cn("w-64 border-r bg-gray-50/40 flex flex-col h-[calc(100vh-4rem)]", className)}>
      <div className="p-4 border-b bg-white">
        <h2 className="font-semibold mb-2">{t("folders")}</h2>
        <CreateFolderDialog onCreateFolder={onCreateFolder} />
      </div>
      <ScrollArea className="flex-1 py-2">
        <div className="px-2 space-y-1">
          <button
            onClick={() => onSelectFolder(null)}
            className={cn(
              "w-full flex items-center px-2 py-1.5 text-sm font-medium rounded-md transition-colors",
              selectedFolder === null
                ? "bg-primary/10 text-primary"
                : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <Folder className="mr-2 h-4 w-4" />
            {t("all_forms")}
          </button>
          
          {folders.map((folder) => {
             if (folder.id === 'root') {
                 // Render children of root
                 return folder.children.map(child => (
                     <FolderItem
                        key={child.id}
                        folder={child}
                        level={0}
                        selectedFolder={selectedFolder}
                        onSelectFolder={onSelectFolder}
                        onToggleFolder={onToggleFolder}
                        onUpdateFolder={onUpdateFolder}
                        onDeleteFolder={onDeleteFolder}
                     />
                 ));
             }
             return (
                <FolderItem
                    key={folder.id}
                    folder={folder}
                    level={0}
                    selectedFolder={selectedFolder}
                    onSelectFolder={onSelectFolder}
                    onToggleFolder={onToggleFolder}
                    onUpdateFolder={onUpdateFolder}
                    onDeleteFolder={onDeleteFolder}
                />
             )
          })}
          <button
            onClick={() => onSelectFolder('trash')}
            className={cn(
              "w-full flex items-center px-2 py-1.5 text-sm font-medium rounded-md transition-colors",
              selectedFolder === 'trash'
                ? "bg-primary/10 text-primary"
                : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {t("recycling_bin") || "Recycling Bin"}
          </button>
        </div>
      </ScrollArea>
    </div>
  );
}

interface FolderItemProps {
  folder: FormFolder;
  level: number;
  selectedFolder: string | null;
  onSelectFolder: (folderId: string) => void;
  onToggleFolder: (folderId: string) => void;
  onUpdateFolder: (folderId: string, name: string) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
}

function FolderItem({
  folder,
  level,
  selectedFolder,
  onSelectFolder,
  onToggleFolder,
  onUpdateFolder,
  onDeleteFolder,
}: FolderItemProps) {
  const { t } = useI18n();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(folder.name);
  const { setNodeRef, isOver } = useDroppable({
    id: folder.id,
  });

  const handleUpdate = async () => {
    if (editName.trim() && editName !== folder.name) {
      await onUpdateFolder(folder.id, editName);
    }
    setIsEditing(false);
  };

  return (
    <div ref={setNodeRef}>
      <div
        className={cn(
          "group flex items-center justify-between px-2 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer mb-0.5",
          selectedFolder === folder.id
            ? "bg-primary/10 text-primary"
            : "text-gray-600 hover:bg-gray-100",
          isOver && "bg-primary/20 border-2 border-dashed border-primary/50"
        )}
        style={{ paddingLeft: `${level * 12 + 8}px` }}
        onClick={() => {
            onSelectFolder(folder.id);
            // If it has children, toggle expansion too? Optional.
            // onToggleFolder(folder.id); 
        }}
      >
        <div className="flex items-center flex-1 min-w-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleFolder(folder.id);
            }}
            className="mr-1 p-0.5 hover:bg-gray-200 rounded"
          >
            {folder.children.length > 0 || folder.forms.length > 0 ? (
              folder.expanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
              )
            ) : (
              <div className="w-3.5 mr-1" />
            )}
          </button>

          {folder.expanded ? (
            <FolderOpen className="mr-2 h-4 w-4 text-primary/80" />
          ) : (
            <Folder className="mr-2 h-4 w-4 text-primary/80" />
          )}

          {isEditing ? (
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleUpdate}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleUpdate();
                if (e.key === "Escape") {
                    setEditName(folder.name);
                    setIsEditing(false);
                }
              }}
              className="h-6 py-0 px-1 text-sm"
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className="truncate">{folder.name}</span>
          )}
        </div>

        <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button className="p-1 hover:bg-gray-200 rounded-md" onClick={e => e.stopPropagation()}>
                        <MoreHorizontal className="h-3 w-3 text-gray-500" />
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => {
                        e.stopPropagation();
                        setIsEditing(true);
                    }}>
                        <Edit3 className="mr-2 h-3 w-3" />
                        {t("rename")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => {
                         e.stopPropagation();
                         onDeleteFolder(folder.id);
                    }} className="text-red-600">
                        <Trash2 className="mr-2 h-3 w-3" />
                        {t("delete")}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
      </div>

      {folder.expanded && (
        <div>
          {folder.children.map((child) => (
            <FolderItem
              key={child.id}
              folder={child}
              level={level + 1}
              selectedFolder={selectedFolder}
              onSelectFolder={onSelectFolder}
              onToggleFolder={onToggleFolder}
              onUpdateFolder={onUpdateFolder}
              onDeleteFolder={onDeleteFolder}
            />
          ))}
        </div>
      )}
    </div>
  );
}
