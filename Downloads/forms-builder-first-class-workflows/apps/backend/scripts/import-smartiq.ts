
import fs from 'fs';
import path from 'path';
import { XMLParser } from 'fast-xml-parser';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_"
});

// Mapping for IDs to Slugs
const idMap = new Map<string, string>(); // SmartIQ ID -> New Slug

async function main() {
    const smartIqDir = 'c:/Users/crookAiden/Downloads/test-grok/SmartIQ/ixpkg';
    
    // 1. Import DataSources
    await importDataSources(smartIqDir);

    // 2. Import Projects (Forms)
    const dirs = fs.readdirSync(smartIqDir);
    for (const dir of dirs) {
        // Filter for specific form
        if (dir !== 'eWCF - Workload Concern') continue;

        const fullPath = path.join(smartIqDir, dir);
        if (fs.statSync(fullPath).isDirectory()) {
            await importProject(fullPath, dir);
        }
    }
}

async function importDataSources(rootDir: string) {
    console.log('Scanning for datasources.xml...');
    const dirs = fs.readdirSync(rootDir);
    
    // Get "Default" tenant
    const defaultTenant = await prisma.tenant.findUnique({ where: { slug: 'default' } });
    if (!defaultTenant) {
        console.error('Default tenant not found. Please seed DB.');
        return;
    }

    for (const dir of dirs) {
        const dsPath = path.join(rootDir, dir, 'datasources.xml');
        if (fs.existsSync(dsPath)) {
            console.log(`Found datasources in ${dir}`);
            const xmlContent = fs.readFileSync(dsPath, 'utf-8');
            const data = parser.parse(xmlContent);
            
            if (data.DataSources && data.DataSources.DataSource) {
                const dataSources = Array.isArray(data.DataSources.DataSource) 
                    ? data.DataSources.DataSource 
                    : [data.DataSources.DataSource];

                for (const ds of dataSources) {
                    await processDataSource(ds, defaultTenant.id);
                }
            }
        }
    }
}

async function processDataSource(ds: any, tenantId: string) {
    const name = ds['@_Name'];
    const guid = ds['@_Guid'];
    
    console.log(`Processing DataSource: ${name}`);

    const entities = ds.DataObject 
        ? (Array.isArray(ds.DataObject) ? ds.DataObject : [ds.DataObject])
        : [];
    
    // Normalize entities for storage
    const normalizedEntities = entities.map((e: any) => ({
        id: e['@_Guid'],
        name: e['@_Name'],
        displayName: e['@_DisplayName'],
        fields: e.DataKey ? (Array.isArray(e.DataKey) ? e.DataKey : [e.DataKey]).map((k: any) => ({
            name: k['@_FieldName'],
            required: k['@_Required'] === 'true',
            type: 'input'
        })) : [],
        columns: e.DisplayField ? (Array.isArray(e.DisplayField) ? e.DisplayField : [e.DisplayField]).map((c: any) => ({
            name: c['@_FieldName'],
            displayName: c['@_DisplayName'],
            type: 'output'
        })) : []
    }));

    // Check if exists
    const existing = await prisma.dataSource.findFirst({
        where: { name: name, tenantId: tenantId }
    });

    if (existing) {
        console.log(`Updating DataSource ${name}...`);
        await prisma.dataSource.update({
            where: { id: existing.id },
            data: {
                entities: normalizedEntities as any
            }
        });
    } else {
        console.log(`Creating DataSource ${name}...`);
        await prisma.dataSource.create({
            data: {
                name: name,
                tenantId: tenantId,
                config: {
                    provider: ds['@_ProviderName'],
                    guid: guid
                },
                entities: normalizedEntities as any
            }
        });
    }
}

async function importProject(dirPath: string, dirName: string) {
    console.log(`Processing Project: ${dirName}`);
    
    const projectsXmlPath = path.join(dirPath, 'projects.xml');
    if (!fs.existsSync(projectsXmlPath)) {
        console.log(`No projects.xml found in ${dirName}, skipping.`);
        return;
    }

    const projectsContent = fs.readFileSync(projectsXmlPath, 'utf-8');
    const projectsData = parser.parse(projectsContent);
    
    let projects = [];
    if (projectsData.Projects && projectsData.Projects.Project) {
         projects = Array.isArray(projectsData.Projects.Project) 
            ? projectsData.Projects.Project 
            : [projectsData.Projects.Project];
    }

    // Find main project (Type=1)
    const mainProject = projects.find((p: any) => p['@_Type'] === '1');
    if (!mainProject) {
        console.log(`No Type=1 project found in ${dirName}, skipping.`);
        return;
    }

    const mainGuid = mainProject['@_Guid'];
    const projectFile = path.join(dirPath, `${mainGuid}.xml`);
    
    if (!fs.existsSync(projectFile)) {
        console.log(`Project file ${mainGuid}.xml not found.`);
        return;
    }

    // Pass 1: Map IDs
    const projectContent = fs.readFileSync(projectFile, 'utf-8');
    const projectData = parser.parse(projectContent);
    
    // Reset ID map for this form
    idMap.clear();
    
    if (projectData.Intelledox_TemplateFile && projectData.Intelledox_TemplateFile.WizardInfo && projectData.Intelledox_TemplateFile.WizardInfo.BookmarkGroup) {
        // Recursive ID mapping
        mapIds(projectData.Intelledox_TemplateFile.WizardInfo.BookmarkGroup);

        // Pass 2: Build Schema
        const schema = buildSchema(projectData.Intelledox_TemplateFile.WizardInfo.BookmarkGroup);

        // Create/Update Form
        const defaultTenant = await prisma.tenant.findUnique({ where: { slug: 'default' } });
        if (!defaultTenant) return;

        // Handle slug uniqueness by appending random string if needed
        let slug = dirName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
        
        try {
            const existing = await prisma.form.findFirst({ where: { slug } });
            if (existing) {
                // Check if title matches, then update. Else create new.
                if (existing.title === dirName) {
                     console.log(`Updating existing form: ${dirName}`);
                     await prisma.form.update({
                        where: { id: existing.id },
                        data: { schema: schema as any }
                     });
                     return;
                }
                slug = `${slug}-${Date.now()}`;
            }

            await prisma.form.create({
                data: {
                    title: dirName,
                    slug: slug,
                    schema: schema as any,
                    tenantId: defaultTenant.id,
                    userId: (await prisma.user.findFirst())?.id || '', // Fallback to first user
                    isPublished: true
                }
            });
            console.log(`Successfully imported form: ${dirName}`);
        } catch (e) {
            console.error(`Failed to import ${dirName}:`, e);
        }
    } else {
        console.log(`No BookmarkGroups found in ${dirName}, skipping.`);
    }
}

function mapIds(groups: any) {
    const groupArray = Array.isArray(groups) ? groups : [groups];
    
    groupArray.forEach((group: any) => {
        if (group.Question) {
            const questions = Array.isArray(group.Question) ? group.Question : [group.Question];
            questions.forEach((q: any) => {
                const qId = q['@_ID'];
                const qGuid = q['@_Guid'];
                // We use the question text as a base for the slug, or just the ID if text is missing
                const slug = q['@_Text'] 
                    ? q['@_Text'].toLowerCase().replace(/[^a-z0-9]+/g, '_') 
                    : `q_${qId}`;
                
                idMap.set(qId, slug);
                idMap.set(qGuid, slug);

                // Map Answers too
                if (q.Answer) {
                    const answers = Array.isArray(q.Answer) ? q.Answer : [q.Answer];
                    answers.forEach((a: any) => {
                        idMap.set(a['@_ID'], `${slug}_${a['@_ID']}`);
                        idMap.set(a['@_Guid'], `${slug}_${a['@_ID']}`);
                    });
                }
            });
        }
    });
}

function buildSchema(groups: any) {
    const groupArray = Array.isArray(groups) ? groups : [groups];
    const pages = [];

    for (const group of groupArray) {
        // Create a default section and column for the page
        const fields = [];
        
        if (group.Question) {
            const questions = Array.isArray(group.Question) ? group.Question : [group.Question];
            for (const q of questions) {
                const field = buildField(q);
                if (field) fields.push(field);
            }
        }

        const page = {
            id: `p_${group['@_ID']}`,
            title: group['@_Name'],
            hidden: group['@_Name']?.toLowerCase() === 'hidden',
            sections: [{
                id: `s_${group['@_ID']}`,
                title: '',
                order: 0,
                layout: 'one_col',
                columns: [{
                    id: `c_${group['@_ID']}`,
                    width: '100%',
                    order: 0,
                    fields: fields
                }]
            }]
        };
        
        pages.push(page);
    }

    return {
        pages,
        settings: {
            theme: 'default'
        }
    };
}

function buildField(q: any) {
    const typeId = q['@_TypeId'];
    const label = q['@_Text'];
    const slug = idMap.get(q['@_ID']) || `field_${q['@_ID']}`;
    
    let field: any = {
        id: slug,
        type: 'text', // Default
        label: label,
        required: false, // SmartIQ doesn't seem to have a simple 'required' flag on Question, it's often in Validation
        hidden: q['@_Visibility'] === 'False',
    };

    // 1. Map Types
    console.log(`[DEBUG] Processing Field: ${field.id}, Label: '${field.label}', TypeID: ${typeId}`);

    if (field.label === 'Creator Profile') {
        console.log(`[DEBUG] Creator Profile - TypeID: ${typeId}, FieldType: ${field.type}`);
    }

    switch (typeId) {
        case '1': // Label / Text
            field.type = 'text';
            break;
        case '3': // Text Box
            field.type = 'text';
            break;
        case '4': // Checkbox
            field.type = 'checkbox';
            break;
        case '5': // Radio
            field.type = 'radio';
            break;
        case '6': // Dropdown
            field.type = 'select';
            break;
        case '7': // Often Text or Number
            field.type = 'text';
            break;
        case '8': // Group/Section
            field.type = 'group'; 
            break;
        case '15': // Static Content / Label
            field.type = 'html'; // or 'label'
            field.properties = { ...field.properties, htmlContent: q['@_QuestionText'] || field.label };
            break;
        case '14': // Data Source
            field.type = 'datasource';
            field.dataSource = {
                serviceGuid: q['@_DataServiceGuid'],
                objectGuid: q['@_DataObjectGuid'],
                filters: parseFilters(q.Filters)
            };
            break;
        case '25': // Continue Button - Ignore or handle as page break marker?
            // Usually handled by page structure. Mark as hidden or ignore.
            field.type = 'hidden'; 
            break;
        case '22': // ReCaptcha
            field.type = 'hidden'; // Skip for now
            break;
        case '26': // Review
            field.type = 'hidden'; // Skip for now
            break;
        default:
            field.type = 'text';
    }
    
    if (field.type === 'group') {
        console.log(`Building Group Field: ${field.id}, Label: ${field.label}`);
    }

    // 2. Options (for Radio/Select) OR Children (for Groups)
    if (q.Answer) {
        const answers = Array.isArray(q.Answer) ? q.Answer : [q.Answer];
        
        if (field.type === 'group') {
             // For groups, answers are children fields
             field.children = answers.map((a: any) => {
                const childSlug = idMap.get(a['@_ID']) || `field_${a['@_ID']}`;
                const hasFormula = !!a['@_Formula'];
                
                return {
                    id: childSlug,
                    type: hasFormula ? 'calculation' : 'text',
                    label: a['@_Name'],
                    name: a['@_Name'],
                    required: false,
                    hidden: false, // Or inherit?
                    formula: a['@_Formula'],
                    defaultValue: a['@_Value'], // Initial value
                    order: 0,
                    properties: {},
                    validation: {}
                };
             });
             
             // Check if all children are calculations -> convert group to calculation?
             // Usually if it's a group of calculations, the group itself might be just a container.
             // But if the group itself has a formula? 
             // Logic in original code: if formulas.length > 0 -> field.formula = formulas[0].formula
             
             const formulas = answers.filter((a: any) => a['@_Formula']);
             if (formulas.length > 0) {
                 // If the group is acting as a calculation container
                 if (formulas.length === answers.length) {
                     // All are calculations. Keep as group or convert to calculation?
                     // If we convert to 'calculation', we might lose the individual child fields if the renderer doesn't support children on calculation.
                     // Let's keep it as 'group' but with children of type 'calculation'.
                     // Unless the original logic wanted to flatten it.
                 }
             }

        } else {
            // Standard options for select/radio
            if (!field.properties) field.properties = {};
            field.properties.options = answers.map((a: any) => ({
                label: a['@_Name'],
                value: a['@_Name'] // Value is usually the name unless explicit
            }));
            
            // Check for Formulas in options (sometimes options have formulas for values)
            const formulas = answers.filter((a: any) => a['@_Formula']);
            if (formulas.length > 0) {
                field.formula = formulas[0]['@_Formula']; 
                // If it was supposed to be a calculation field but came in as something else?
                // The original logic converted 'group' to 'calculation'. 
                // But now we handle 'group' separately above.
            }
        }
    }

    // 3. Conditions
    if (q.Conditions) {
        field.conditions = parseConditions(q.Conditions);
    }

    if (field.label === 'Assignees') {
        console.log(`[DEBUG] Assignees Field Type: ${field.type}, TypeID: ${typeId}`);
        console.log(`[DEBUG] Assignees Field Structure:`, JSON.stringify(field, null, 2));
    }

    return field;
}

function parseConditions(condData: any) {
    // Basic parser for single conditions
    // TODO: Handle nested And/Or
    const conditions = [];
    
    // Check if it's a list of conditions directly or wrapped
    const condList = Array.isArray(condData.Cond) ? condData.Cond : (condData.Cond ? [condData.Cond] : []);
    
    for (const c of condList) {
        // Resolve QID/AID to slugs
        const targetField = idMap.get(c['@_QID']);
        // AID might be specific option
        
        if (targetField) {
            conditions.push({
                field: targetField,
                operator: mapOperator(c['@_Compare']),
                value: c['@_Value']
            });
        }
    }
    
    return conditions.length > 0 ? conditions : undefined;
}

function parseFilters(filterData: any) {
    if (!filterData || !filterData.Filter) return [];
    
    const filters = Array.isArray(filterData.Filter) ? filterData.Filter : [filterData.Filter];
    return filters.map((f: any) => ({
        field: f['@_ChildField'],
        value: f['@_ConstantValue'] || `ref:${idMap.get(f['@_ParentQuestionGuid']) || ''}`,
        type: f['@_ParentType'] === 'Constant' ? 'static' : 'dynamic'
    }));
}

function mapOperator(op: string) {
    switch(op) {
        case 'IsEqual': return 'equals';
        case 'IsNotEqual': return 'not_equals';
        case 'GreaterThan': return 'gt';
        case 'LessThan': return 'lt';
        default: return 'equals';
    }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
