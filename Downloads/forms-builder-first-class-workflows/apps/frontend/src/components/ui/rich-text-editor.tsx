'use client';

import React from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { cn } from '@/lib/utils';
import { Bold, Italic, Strikethrough, Underline as UnderlineIcon, List, ListOrdered, Link as LinkIcon, Undo, Redo } from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  showToolbar?: boolean;
  minHeight?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  className,
  disabled,
  showToolbar = true,
  minHeight = '150px'
}: RichTextEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      // StarterKit v3 already bundles Link and Underline - adding them again as
      // separate extensions throws a duplicate-extension-name error at editor
      // init (caught by the field's ErrorBoundary as an opaque "cannot render"
      // fallback). Configure them through StarterKit's own options instead.
      StarterKit.configure({
        link: { openOnClick: false },
      }),
    ],
    content: value,
    editable: !disabled,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: `prose prose-sm sm:prose-base focus:outline-none px-3 py-2`,
        style: `min-height: ${minHeight}`
      },
    },
  });

  // Update content if value changes externally (and isn't focused to avoid cursor jumps)
  // This is a simplified approach; for production, might need more robust handling
  React.useEffect(() => {
    if (editor && value !== editor.getHTML()) {
       // Only update if content is significantly different to avoid cursor jumping
       // Or if the editor is empty, or if value is updated and not matching current content
       if (value !== editor.getHTML()) {
         editor.commands.setContent(value);
       }
    }
  }, [value, editor]);

  const ToolbarButton = ({ onClick, active, icon: Icon, title }: any) => (
    <button
      onClick={(e) => { e.preventDefault(); onClick(); }}
      className={cn(
        "p-2.5 rounded-md transition-colors hover:bg-muted",
        active ? "bg-muted text-foreground" : "text-muted-foreground"
      )}
      title={title}
      disabled={disabled}
      type="button"
    >
      <Icon className="h-4 w-4" />
    </button>
  );

  return (
    <div className={cn("border rounded-md bg-background", className)}>
      {showToolbar && (
        <div className="flex flex-wrap items-center gap-1 p-1 border-b bg-muted/30">
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().toggleBold().run()}
            active={editor && editor.isActive('bold')}
            icon={Bold}
            title="Bold"
          />
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().toggleItalic().run()}
            active={editor && editor.isActive('italic')}
            icon={Italic}
            title="Italic"
          />
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().toggleUnderline().run()}
            active={editor && editor.isActive('underline')}
            icon={UnderlineIcon}
            title="Underline"
          />
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().toggleStrike().run()}
            active={editor && editor.isActive('strike')}
            icon={Strikethrough}
            title="Strike"
          />
          <div className="w-px h-4 bg-border mx-1" />
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().toggleBulletList().run()}
            active={editor && editor.isActive('bulletList')}
            icon={List}
            title="Bullet List"
          />
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().toggleOrderedList().run()}
            active={editor && editor.isActive('orderedList')}
            icon={ListOrdered}
            title="Ordered List"
          />
          <div className="w-px h-4 bg-border mx-1" />
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().undo().run()}
            active={false}
            icon={Undo}
            title="Undo"
          />
          <ToolbarButton
            onClick={() => editor && editor.chain().focus().redo().run()}
            active={false}
            icon={Redo}
            title="Redo"
          />
        </div>
      )}
      <EditorContent editor={editor} className="min-h-[100px]" />
    </div>
  );
}
