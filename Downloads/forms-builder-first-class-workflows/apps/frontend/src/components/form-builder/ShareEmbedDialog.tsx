import React, { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { APP_URL } from '@/lib/api';
import { Check, Copy, Code, Globe } from 'lucide-react';
import { useToast } from "@/components/ui/use-toast";

interface ShareEmbedDialogProps {
  isOpen: boolean;
  onClose: () => void;
  formId: string;
  slug?: string;
}

/**
 * Dialog component for sharing and embedding forms via direct link or embed code.
 * @param isOpen - Controls dialog visibility
 * @param onClose - Callback when dialog is closed
 * @param formId - Unique identifier for the form
 * @param slug - Optional URL-friendly slug for the form
 */
export function ShareEmbedDialog({ isOpen, onClose, formId, slug }: ShareEmbedDialogProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const origin = APP_URL;
    
  const shareUrl = `${origin}/forms/${slug || formId}`;
  const embedId = slug || formId;
  
  const embedCode = `<!-- Add this where you want the form to appear -->
<div id="form-container-${formId}"></div>

<!-- Add this script at the end of your body -->
<script src="${origin}/embed.js"></script>
<script>
  if (window.FormEmbed) {
    FormEmbed.init({
      formId: '${embedId}',
      container: '#form-container-${formId}'
    });
  }
</script>`;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast({
      title: "Copied to clipboard",
      description: "You can now paste the code into your website.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-[600px] max-w-[95vw] sm:max-w-[600px]">
        <SheetHeader>
          <SheetTitle>Share & Embed Form</SheetTitle>
          <SheetDescription>
            Share your form directly or embed it into your existing website.
          </SheetDescription>
        </SheetHeader>

        <Tabs defaultValue="link" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="link" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Share Link
            </TabsTrigger>
            <TabsTrigger value="embed" className="flex items-center gap-2">
              <Code className="h-4 w-4" />
              Embed Code
            </TabsTrigger>
          </TabsList>

          <TabsContent value="link" className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Direct Link</Label>
              <div className="flex space-x-2">
                <Input value={shareUrl} readOnly className="bg-gray-50" />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => handleCopy(shareUrl)}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-sm text-gray-500">
                Share this link directly with your users.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="embed" className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Embed Script</Label>
              <div className="relative">
                <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-xs overflow-x-auto whitespace-pre-wrap font-mono">
                  {embedCode}
                </pre>
                <Button
                  size="sm"
                  variant="secondary"
                  className="absolute top-2 right-2 h-8"
                  onClick={() => handleCopy(embedCode)}
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 mr-1" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 mr-1" /> Copy Code
                    </>
                  )}
                </Button>
              </div>
              <div className="text-sm text-gray-500 space-y-2">
                <p><strong>Instructions:</strong></p>
                <ol className="list-decimal ml-4 space-y-1">
                  <li>Copy the code above.</li>
                  <li>Paste it into the HTML of your website where you want the form to appear.</li>
                  <li>The form will automatically resize to fit its content.</li>
                </ol>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
