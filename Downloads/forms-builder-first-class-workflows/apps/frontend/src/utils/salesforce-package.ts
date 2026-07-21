import JSZip from 'jszip';
import { FormSchema } from '@/types/form-builder';

/**
 * Generates a Salesforce LWC package as a ZIP blob.
 * 
 * @param schema The form schema to generate the LWC for
 * @param options Configuration options for the package
 * @returns A promise that resolves to a Blob containing the ZIP file
 */
export async function generateSalesforcePackage(
  schema: FormSchema,
  options: {
    componentName?: string;
    baseUrl: string;
    namespace?: string;
    formId?: string;
  }
): Promise<Blob> {
  const zip = new JSZip();
  const formId = options.formId || schema.id;
  const componentName = options.componentName || (schema.name || 'MyForm').replace(/[^a-zA-Z0-9]/g, '');
  const lwcName = componentName.charAt(0).toLowerCase() + componentName.slice(1);
  const folderPath = `force-app/main/default/lwc/${lwcName}`;

  // 1. Generate componentName.html
  const htmlContent = `<template>
    <div class="slds-card">
        <div class="slds-card__body slds-card__body_inner">
            <iframe 
                src={formUrl} 
                width="100%" 
                height="800px" 
                frameborder="0"
                allow="geolocation; microphone; camera; midi; encrypted-media;"
            ></iframe>
        </div>
    </div>
</template>`;

  // 2. Generate componentName.js
  const jsContent = `import { LightningElement, api } from 'lwc';

export default class ${componentName} extends LightningElement {
    @api formId = '${formId}';
    @api baseUrl = '${options.baseUrl}';

    get formUrl() {
        // Construct the URL with embedded flag and any other necessary params
        return \`\${this.baseUrl}/forms/\${this.formId}?embedded=true\`;
    }
}`;

  // 3. Generate componentName.js-meta.xml
  const metaContent = `<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>58.0</apiVersion>
    <isExposed>true</isExposed>
    <masterLabel>${schema.name || componentName}</masterLabel>
    <description>${schema.description || 'Generated form component'}</description>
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
            <property name="baseUrl" type="String" label="Base URL" default="${options.baseUrl}"/>
        </targetConfig>
    </targetConfigs>
</LightningComponentBundle>`;

  // 4. Generate Remote Site Setting metadata
  const remoteSiteName = `${componentName}RemoteSite`;
  const remoteSiteContent = `<?xml version="1.0" encoding="UTF-8"?>
<RemoteSiteSetting xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>${remoteSiteName}</fullName>
    <disableProtocolSecurity>false</disableProtocolSecurity>
    <isActive>true</isActive>
    <url>${options.baseUrl}</url>
</RemoteSiteSetting>`;

  // 5. Generate package.xml
  const packageXmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<Package xmlns="http://soap.sforce.com/2006/04/metadata">
    <types>
        <members>${lwcName}</members>
        <name>LightningComponentBundle</name>
    </types>
    <types>
        <members>${remoteSiteName}</members>
        <name>RemoteSiteSetting</name>
    </types>
    <version>58.0</version>
</Package>`;

  // Add files to zip
  zip.file(`${folderPath}/${lwcName}.html`, htmlContent);
  zip.file(`${folderPath}/${lwcName}.js`, jsContent);
  zip.file(`${folderPath}/${lwcName}.js-meta.xml`, metaContent);
  zip.file(`force-app/main/default/remoteSiteSettings/${remoteSiteName}.remoteSite-meta.xml`, remoteSiteContent);
  zip.file('manifest/package.xml', packageXmlContent);

  return await zip.generateAsync({ type: 'blob' });
}
