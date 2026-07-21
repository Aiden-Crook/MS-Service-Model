import { describe, it, expect } from 'vitest';
import { SmartIQConverter } from './smartiq-converter';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

describe('SmartIQConverter', () => {
  it('should convert eWCF - Workload Concern (3).ixpkg correctly', async () => {
    const filePath = 'c:/Users/crookAiden/Downloads/test-grok/SmartIQ/ixpkg/eWCF - Workload Concern (3).ixpkg';
    
    if (!fs.existsSync(filePath)) {
      console.warn('Test file not found, skipping test:', filePath);
      return;
    }

    const fileBuffer = fs.readFileSync(filePath);
    
    // Mock File object for JSZip
    const file = {
      name: 'eWCF - Workload Concern (3).ixpkg',
      arrayBuffer: async () => fileBuffer.buffer,
    } as unknown as File;

    // We also need to patch JSZip.loadAsync if it relies on FileReader in browser, 
    // but JSZip usually handles generic inputs. 
    // However, the converter passes 'file' directly to zip.loadAsync(file).
    // In browser, this works. In Node, we might need to pass the buffer directly if the class allows it.
    // The class definition: convert(file: File) ... zip.loadAsync(file)
    // JSZip.loadAsync supports many types.
    
    const converter = new SmartIQConverter();
    
    // We might need to bypass the type check or modify the converter to accept Blob/Buffer for testing flexibility.
    // But for this test, let's see if we can trick it.
    
    // Actually, JSZip.loadAsync(file) where file is a simple object might fail if it expects specific Blob methods.
    // Better to modify the converter to accept (File | Blob | ArrayBuffer | Uint8Array).
    // Or just cast the buffer as File and hope JSZip detects it as nodebuffer or similar? 
    // No, JSZip checks types.
    
    // Let's modify the class slightly to be more robust or just pass the buffer casted as any.
    // JSZip loadAsync(data) - if data is a nodejs Buffer, it works.
    
    const result = await converter.convert(fileBuffer as unknown as File);
    
    console.log('Conversion Result Project:', result.projectInfo);
    console.log('Pages:', result.form.pages.length);
    console.log('Sections in Page 1:', result.form.pages[0]?.sections?.length);
    console.log('Fields in Page 1, Section 1:', result.form.pages[0]?.sections[0]?.columns[0]?.fields?.length);
    
    // Log some fields to check mapping
    if (result.form.pages[0]?.sections[0]?.columns[0]?.fields) {
        console.log('First 5 fields:', JSON.stringify(result.form.pages[0].sections[0].columns[0].fields.slice(0, 5), null, 2));
    }

    const hiddenField = result.form.pages[0].sections[0].columns[0].fields.find((f: any) => f.type === 'hidden');
    expect(hiddenField).toBeDefined();
    expect(hiddenField?.type).toBe('hidden');

    const labelField = result.form.pages[0].sections[0].columns[0].fields.find((f: any) => f.type === 'label');
          expect(labelField).toBeDefined();

          // Check for new types if present in this version
          const fileField = result.form.pages.flatMap((p: any) => p.sections.flatMap((s: any) => s.columns.flatMap((c: any) => c.fields))).find((f: any) => f.type === 'file');
          if (fileField) {
             console.log('Found File Field:', fileField.label);
             expect(fileField.type).toBe('file');
          }

          const logicField = result.form.pages.flatMap((p: any) => p.sections.flatMap((s: any) => s.columns.flatMap((c: any) => c.fields))).find((f: any) => f.label === 'Has Themes');
          if (logicField) {
             console.log('Found Logic Field (Has Themes):', logicField.type);
             // It should be text or hidden text
             expect(['text', 'hidden']).toContain(logicField.type);
          }

          expect(result.projectInfo.name).toBeDefined();
    expect(result.form.pages.length).toBeGreaterThan(0);
    // Verify Warnings for Unknown Types
    const unknownTypeWarning = result.warnings.find(w => w.includes('Unknown SmartIQ Type ID'));
    if (unknownTypeWarning) {
        console.log('Found Warning:', unknownTypeWarning);
    }
  });

  test('should handle unknown field types gracefully', async () => {
    // Mock XML with unknown type
    const mockXml = `
      <Intelledox_TemplateFile version="1.0">
        <HeaderInfo TemplateGuid="test-guid" Name="Test Form" />
        <WizardInfo>
          <BookmarkGroup Guid="bg-1" Name="Page 1">
            <Question Guid="q-999" TypeId="999" Text="Unknown Field" />
          </BookmarkGroup>
        </WizardInfo>
      </Intelledox_TemplateFile>
    `;

    const zip = new JSZip();
    zip.file("definition.xml", mockXml);
    const blob = await zip.generateAsync({ type: "blob" });
    const file = new File([blob], "test.ixpkg");

    const converter = new SmartIQConverter();
    const result = await converter.convert(file);

    const field = result.form.pages[0].sections[0].columns[0].fields[0];
    expect(field.type).toBe('text');
    expect(field.label).toBe('Unknown Field');
    expect(result.warnings[0]).toContain('Unknown SmartIQ Type ID: 999');
  });

  test('should handle complex nested workflows and data sources', async () => {
    // Mock XML with nested states and transitions
    const mockXml = `
      <Intelledox_TemplateFile version="1.0">
        <HeaderInfo TemplateGuid="test-guid" Name="Test Form" />
        <DataObjects>
            <DataObject Guid="ds-1" Name="User Lookup" Type="API" />
        </DataObjects>
        <DataConnections>
            <DataConnection Guid="dc-1" Name="DB Connection" ConnectionString="Server=..." />
        </DataConnections>
        <Workflow>
            <States>
                <State Guid="state-1" Name="Draft">
                    <Transitions>
                        <Transition Guid="t-1" Name="Submit to Approval" ToStateId="state-2" />
                    </Transitions>
                </State>
                <State Guid="state-2" Name="Approval">
                    <Transitions>
                        <Transition Guid="t-2" Name="Approve" ToStateId="state-3" />
                        <Transition Guid="t-3" Name="Reject" ToStateId="state-1" />
                    </Transitions>
                </State>
            </States>
        </Workflow>
        <WizardInfo>
          <BookmarkGroup Guid="bg-1" Name="Page 1">
            <Question Guid="q-1" TypeId="7" Text="Field 1" />
          </BookmarkGroup>
          <BookmarkGroup Guid="bg-2" Name="Page 2">
             <Group Guid="g-1" Name="Section A">
                <Question Guid="q-2" TypeId="7" Text="Field 2" />
             </Group>
          </BookmarkGroup>
        </WizardInfo>
      </Intelledox_TemplateFile>
    `;

    const zip = new JSZip();
    zip.file("definition.xml", mockXml);
    const blob = await zip.generateAsync({ type: "blob" });
    const file = new File([blob], "complex.ixpkg");

    const converter = new SmartIQConverter();
    const result = await converter.convert(file);

    // Verify Data Sources
    expect(result.dataSources.length).toBe(2);
    expect(result.dataSources.find(ds => ds.name === 'User Lookup')).toBeDefined();
    expect(result.dataSources.find(ds => ds.name === 'DB Connection')).toBeDefined();

    // Verify Workflows
    expect(result.form.workflows.length).toBe(3); 
    expect(result.form.workflows.find((w: any) => w.name === 'Submit to Approval')).toBeDefined();

    // Verify Pages
    expect(result.form.pages.length).toBe(2);
    expect(result.form.pages[1].title).toBe('Page 2');
  });

  test('should correctly map standard SmartIQ field types', async () => {
    // Mock XML with various types
    const mockXml = `
      <Intelledox_TemplateFile version="1.0">
        <HeaderInfo TemplateGuid="test-guid" Name="Test Form" />
        <WizardInfo>
          <BookmarkGroup Guid="bg-1" Name="Page 1">
            <Question Guid="q-1" TypeId="1" Text="Type 1 Label/Text" />
            <Question Guid="q-3" TypeId="3" Text="Type 3 Text Box" />
            <Question Guid="q-4" TypeId="4" Text="Type 4 Checkbox" />
            <Question Guid="q-5" TypeId="5" Text="Type 5 Radio" />
            <Question Guid="q-6" TypeId="6" Text="Type 6 Dropdown" />
            <Question Guid="q-7" TypeId="7" Text="Type 7 Text" />
          </BookmarkGroup>
        </WizardInfo>
      </Intelledox_TemplateFile>
    `;

    const zip = new JSZip();
    zip.file("definition.xml", mockXml);
    const blob = await zip.generateAsync({ type: "blob" });
    const file = new File([blob], "types.ixpkg");

    const converter = new SmartIQConverter();
    const result = await converter.convert(file);

    const fields = result.form.pages[0].sections[0].columns[0].fields;
    const typeMap = new Map(fields.map((f: any) => [f.meta.smartIqType, f.type]));

    expect(typeMap.get('1')).toBe('text');
    expect(typeMap.get('3')).toBe('text');
    expect(typeMap.get('4')).toBe('checkbox');
    expect(typeMap.get('5')).toBe('radio');
    expect(typeMap.get('6')).toBe('select');
    expect(typeMap.get('7')).toBe('text');
  });
});
