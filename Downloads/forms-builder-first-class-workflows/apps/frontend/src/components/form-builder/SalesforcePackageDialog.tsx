'use client';

import { useState, useEffect } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, Cloud, Download, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useI18n } from '@/lib/i18n-context';
import { useToast } from '@/components/ui/use-toast';
import { generateSalesforcePackage } from '@/utils/salesforce-package';
import { integrationService } from '@/services/integration.service';
import { api } from '@/lib/api';

interface SalesforcePackageDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SalesforcePackageDialog({ isOpen, onClose }: SalesforcePackageDialogProps) {
  const { state } = useFormBuilder();
  const { t } = useI18n();
  const { toast } = useToast();
  
  const [step, setStep] = useState<'info' | 'auth' | 'install' | 'success'>('info');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [componentName, setComponentName] = useState('');
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [selectedIntegrationId, setSelectedIntegrationId] = useState<string>('');
  const [isLoadingIntegrations, setIsLoadingIntegrations] = useState(false);

  useEffect(() => {
    if (isOpen && !componentName) {
      const name = (state.schema.name || 'MyForm').replace(/[^a-zA-Z0-9]/g, '') || 'MyForm';
      setComponentName(name);
    }
  }, [isOpen, state.schema.name]);

  useEffect(() => {
    if (isOpen) {
      loadIntegrations();
    }
  }, [isOpen]);

  const loadIntegrations = async () => {
    setIsLoadingIntegrations(true);
    try {
      const data = await integrationService.getAll();
      const sfIntegrations = data.filter((i: any) => i.type === 'salesforce');
      setIntegrations(sfIntegrations);
      if (sfIntegrations.length > 0) {
        setSelectedIntegrationId(sfIntegrations[0].id);
        setStep('install');
      }
    } catch (error) {
      console.error('Failed to load integrations:', error);
    } finally {
      setIsLoadingIntegrations(false);
    }
  };

  const handleDownloadPackage = async () => {
    setIsGenerating(true);
    try {
      const baseUrl = window.location.origin;
      const blob = await generateSalesforcePackage(state.schema, {
        componentName,
        baseUrl,
        formId: state.formId || state.schema.id
      });
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${componentName}_SF_Package.zip`;
      link.click();
      window.URL.revokeObjectURL(url);
      
      toast({
        title: t('salesforce_package_generated'),
        description: "Your Salesforce package has been downloaded.",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Could not generate the Salesforce package.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInstall = async () => {
    setIsInstalling(true);
    try {
      const baseUrl = window.location.origin;
      const response = await api.post(`/forms/${state.formId || state.schema.id}/salesforce/install`, {
        integrationId: selectedIntegrationId,
        componentName,
        baseUrl
      });

      if (response.data.success) {
        setStep('success');
        toast({
          title: "Installation Started",
          description: "The LWC is being deployed to your Salesforce org.",
        });
      }
    } catch (error: any) {
      toast({
        title: "Installation Failed",
        description: error.response?.data?.error || "Could not install to Salesforce.",
        variant: "destructive",
      });
    } finally {
      setIsInstalling(false);
    }
  };

  const handleConnectSalesforce = () => {
    // Redirect to integrations page or open the integration dialog
    window.open('/admin/integrations', '_blank');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-blue-600" />
            {t('install_in_salesforce')}
          </DialogTitle>
          <DialogDescription>
            Deploy this form as a Lightning Web Component (LWC) to your Salesforce organization.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {step === 'info' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                This will allow you to use this form directly within Salesforce Experience Cloud, 
                Lightning Pages, or the Salesforce Console.
              </p>
              
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-md">
                <div className="flex gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-amber-900">Important Note</p>
                    <p className="text-xs text-amber-800 mt-1">
                      To install directly, you need to connect your Salesforce organization first.
                    </p>
                  </div>
                </div>
              </div>

              {isLoadingIntegrations ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : (
                <Button 
                  className="w-full" 
                  onClick={() => setStep('auth')}
                >
                  Continue to Installation
                </Button>
              )}
            </div>
          )}

          {step === 'auth' && (
            <div className="space-y-4 text-center py-4">
              <p className="text-sm text-gray-600 mb-4">
                No Salesforce connection found. Please connect your Salesforce org to continue.
              </p>
              <Button onClick={handleConnectSalesforce} className="gap-2">
                <ExternalLink className="h-4 w-4" />
                Connect Salesforce
              </Button>
              <div className="pt-4 border-t">
                <p className="text-xs text-gray-500 mb-2">Or download the package to install manually:</p>
                <Button variant="outline" onClick={handleDownloadPackage} disabled={isGenerating}>
                  {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                  Download Zip Package
                </Button>
              </div>
            </div>
          )}

          {step === 'install' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="componentName">Component Name (API Name)</Label>
                <Input 
                  id="componentName" 
                  value={componentName} 
                  onChange={(e) => setComponentName(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
                  placeholder="MyFormComponent"
                />
                <p className="text-[10px] text-gray-500">Only alphanumeric characters allowed.</p>
              </div>

              <div className="space-y-2">
                <Label>Target Org</Label>
                <div className="p-3 border rounded-md bg-gray-50 flex justify-between items-center">
                  <span className="text-sm font-medium">
                    {integrations.find(i => i.id === selectedIntegrationId)?.name || 'Salesforce Org'}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                </div>
              </div>

              <Alert variant="default" className="bg-blue-50 border-blue-200">
                <AlertTitle className="text-blue-900 text-xs font-bold">What will be installed?</AlertTitle>
                <AlertDescription className="text-blue-800 text-[11px] mt-1">
                  <ul className="list-disc pl-4 space-y-1">
                    <li>A Lightning Web Component named <strong>{componentName}</strong></li>
                    <li>A Remote Site Setting to allow connection to this platform</li>
                  </ul>
                </AlertDescription>
              </Alert>

              <div className="text-[10px] text-gray-500 bg-gray-50 p-2 rounded border">
                By clicking Install, you approve the deployment of these metadata components to your Salesforce organization. This action will be logged for audit purposes.
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="text-center py-6 space-y-4">
              <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold">Installation Started!</h3>
              <p className="text-sm text-gray-600">
                The component is being deployed to Salesforce. It may take a minute to appear in your org.
              </p>
              <Button className="w-full" onClick={onClose}>Done</Button>
            </div>
          )}
        </div>

        <DialogFooter>
          {step === 'install' && (
            <>
              <Button variant="ghost" onClick={() => setStep('info')}>Back</Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleDownloadPackage} disabled={isGenerating}>
                  {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                </Button>
                <Button onClick={handleInstall} disabled={isInstalling}>
                  {isInstalling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Install Now"}
                </Button>
              </div>
            </>
          )}
          {step === 'info' && (
             <Button variant="ghost" onClick={onClose}>Cancel</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
