import axios from 'axios';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';
import { integrationService } from './integration.service';
import { AuditService } from './audit.service';

export class SalesforceDeploymentService {
  /**
   * Deploys an LWC to a Salesforce org using the Tooling API.
   */
  async deployLWC(
    userId: string,
    organizationId: string,
    integrationId: string,
    componentName: string,
    baseUrl: string,
    formId: string
  ): Promise<boolean> {
    const integration = await integrationService.getIntegration(integrationId, userId);
    if (!integration || integration.type !== 'salesforce') {
      throw new AppError('Salesforce integration not found', 404);
    }

    const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
    const accessToken = await integrationService.getSalesforceAccessToken(config);
    const instanceUrl = config.instanceUrl;
    const cleanUrl = instanceUrl.endsWith('/') ? instanceUrl.slice(0, -1) : instanceUrl;
    const toolingApiUrl = `${cleanUrl}/services/data/v58.0/tooling`;

    try {
      // 1. Create LightningComponentBundle
      const bundleResponse = await axios.post(
        `${toolingApiUrl}/sobjects/LightningComponentBundle`,
        {
          FullName: componentName,
          Metadata: {
            apiVersion: 58.0,
            isExposed: true,
            masterLabel: componentName,
            targets: {
              target: [
                'lightning__AppPage',
                'lightning__RecordPage',
                'lightning__HomePage',
                'lightningCommunity__Page',
                'lightningCommunity__Default'
              ]
            }
          }
        },
        {
          headers: { Authorization: `Bearer ${accessToken}` }
        }
      );

      const bundleId = bundleResponse.data.id;
      logger.info(`Created LightningComponentBundle: ${bundleId}`);

      // 2. Create Resources (.js, .html, .js-meta.xml are handled by the Metadata field in bundle creation usually, 
      // but Tooling API sobjects require individual resource records if not using the Metadata field correctly)
      
      // Actually, if we use the Metadata field in the POST to LightningComponentBundle, it might work in one go.
      // But let's be safe and use the individual resources if needed, or refine the Metadata field.
      
      // Let's try the individual resources for better control
      const lwcName = componentName.charAt(0).toLowerCase() + componentName.slice(1);
      
      const resources = [
        {
          FilePath: `lwc/${lwcName}/${lwcName}.js`,
          Format: 'js',
          Source: `import { LightningElement, api } from 'lwc';

export default class ${componentName} extends LightningElement {
    @api formId = '${formId}';
    @api baseUrl = '${baseUrl}';
    @api recordId;
    @api objectApiName;
    
    get formUrl() {
        return \`\${this.baseUrl}/forms/\${this.formId}?embedded=true&recordId=\${this.recordId || ''}&objectApiName=\${this.objectApiName || ''}\`;
    }
}`
        },
        {
          FilePath: `lwc/${lwcName}/${lwcName}.html`,
          Format: 'html',
          Source: `<template>
    <div class="slds-card">
        <div class="slds-card__body slds-card__body_inner" style="height: 800px; padding: 0;">
            <iframe 
                src={formUrl}
                width="100%" 
                height="100%" 
                style="border: none;"
                allow="geolocation; microphone; camera; midi; encrypted-media;"
            ></iframe>
        </div>
    </div>
</template>`
        },
        {
          FilePath: `lwc/${lwcName}/${lwcName}.js-meta.xml`,
          Format: 'xml',
          Source: `<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>58.0</apiVersion>
    <isExposed>true</isExposed>
    <masterLabel>${componentName}</masterLabel>
    <targets>
        <target>lightning__AppPage</target>
        <target>lightning__RecordPage</target>
        <target>lightning__HomePage</target>
        <target>lightningCommunity__Page</target>
        <target>lightningCommunity__Default</target>
    </targets>
    <targetConfigs>
        <targetConfig targets="lightning__AppPage,lightning__RecordPage,lightning__HomePage,lightningCommunity__Default">
            <property name="formId" type="String" label="Form ID" default="${formId}"/>
            <property name="baseUrl" type="String" label="Base URL" default="${baseUrl}"/>
        </targetConfig>
    </targetConfigs>
</LightningComponentBundle>`
        }
      ];

      for (const res of resources) {
        await axios.post(
          `${toolingApiUrl}/sobjects/LightningComponentResource`,
          {
            LightningComponentBundleId: bundleId,
            FilePath: res.FilePath,
            Format: res.Format,
            Source: res.Source
          },
          {
            headers: { Authorization: `Bearer ${accessToken}` }
          }
        );
      }

      // 3. Try to create Remote Site Setting (Metadata API via REST if possible)
      try {
        await axios.post(
          `${cleanUrl}/services/data/v58.0/sobjects/RemoteProxy`,
          {
            FullName: `FormBuilder_${componentName}`,
            Metadata: {
              disableProtocolSecurity: false,
              isActive: true,
              url: baseUrl,
              siteName: `FormBuilder_${componentName}`,
              masterLabel: `FormBuilder ${componentName}`
            }
          },
          {
            headers: { Authorization: `Bearer ${accessToken}` }
          }
        );
      } catch (rsError: any) {
        logger.warn('Could not create Remote Site Setting automatically. User may need to add it manually.', rsError.response?.data);
      }

      // 4. Log approval
      await AuditService.log({
        userId,
        organizationId,
        action: 'SALESFORCE_LWC_INSTALL',
        entity: 'Form',
        entityId: formId,
        details: {
          componentName,
          integrationId,
          instanceUrl,
          approvedAt: new Date().toISOString()
        }
      });

      return true;
    } catch (error: any) {
      logger.error('Salesforce deployment failed:', error.response?.data || error.message);
      throw new AppError(
        `Salesforce deployment failed: ${JSON.stringify(error.response?.data || error.message)}`,
        500
      );
    }
  }
}

export const salesforceDeploymentService = new SalesforceDeploymentService();
