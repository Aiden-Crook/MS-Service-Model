/**
 * Migration script to fix old form schemas that are missing required properties
 * Run with: node apps/backend/scripts/migrate-old-forms.js
 */

const fs = require('fs');
const path = require('path');

function migrateFormSchema(schema) {
  const migrated = { ...schema };
  
  // Ensure name exists (required property)
  if (!migrated.name) {
    migrated.name = migrated.title || 'Untitled Form';
  }
  
  // Ensure workflows is an array
  if (!migrated.workflows || !Array.isArray(migrated.workflows)) {
    migrated.workflows = [];
  }
  
  // Ensure variables is an array
  if (!migrated.variables || !Array.isArray(migrated.variables)) {
    migrated.variables = [];
  }
  
  // Ensure settings exists
  if (!migrated.settings) {
    migrated.settings = {
      theme: 'light',
      layout: 'single',
      submitButtonText: 'Submit',
      showProgressBar: false,
      allowSaveProgress: false,
      style: {}
    };
  }
  
  // Ensure pages is an array
  if (!migrated.pages || !Array.isArray(migrated.pages)) {
    migrated.pages = [];
  }
  
  // Fix pages structure
  migrated.pages = migrated.pages.map(page => {
    const fixedPage = { ...page };
    
    // Ensure sections is an array
    if (!fixedPage.sections || !Array.isArray(fixedPage.sections)) {
      fixedPage.sections = [];
    }
    
    // Fix sections structure
    fixedPage.sections = fixedPage.sections.map(section => {
      const fixedSection = { ...section };
      
      // Ensure columns is an array
      if (!fixedSection.columns || !Array.isArray(fixedSection.columns)) {
        fixedSection.columns = [];
      }
      
      // Fix columns structure
      fixedSection.columns = fixedSection.columns.map((column, index) => {
        const fixedColumn = { ...column };
        
        // Ensure order exists
        if (fixedColumn.order === undefined) {
          fixedColumn.order = index;
        }
        
        // Ensure fields is an array
        if (!fixedColumn.fields || !Array.isArray(fixedColumn.fields)) {
          fixedColumn.fields = [];
        }
        
        // Fix fields structure
        fixedColumn.fields = fixedColumn.fields.map((field, fieldIndex) => {
          const fixedField = { ...field };
          
          // Ensure order exists
          if (fixedField.order === undefined) {
            fixedField.order = fieldIndex;
          }
          
          // Ensure validation exists
          if (!fixedField.validation) {
            fixedField.validation = { required: fixedField.required || false };
          }
          
          // Ensure properties exists
          if (!fixedField.properties) {
            fixedField.properties = {};
          }
          
          return fixedField;
        });
        
        return fixedColumn;
      });
      
      // Ensure layout exists
      if (!fixedSection.layout) {
        fixedSection.layout = {
          type: 'columns',
          gap: 8,
          minColumnWidth: 260
        };
      }
      
      return fixedSection;
    });
    
    return fixedPage;
  });
  
  return migrated;
}

// Main execution
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('Usage: node migrate-old-forms.js <path-to-json-file>');
    console.log('Example: node migrate-old-forms.js ../../qric_retirement_notification_schema.json');
    process.exit(1);
  }
  
  const filePath = args[0];
  
  try {
    console.log(`Reading form from: ${filePath}`);
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const schema = JSON.parse(fileContent);
    
    console.log('Migrating form schema...');
    const migratedSchema = migrateFormSchema(schema);
    
    // Create backup
    const backupPath = filePath.replace('.json', '.backup.json');
    fs.writeFileSync(backupPath, fileContent, 'utf8');
    console.log(`Backup created at: ${backupPath}`);
    
    // Write migrated schema
    fs.writeFileSync(filePath, JSON.stringify(migratedSchema, null, 2), 'utf8');
    console.log(`✓ Form migrated successfully!`);
    console.log(`  - Name: ${migratedSchema.name}`);
    console.log(`  - Pages: ${migratedSchema.pages.length}`);
    console.log(`  - Workflows: ${migratedSchema.workflows.length}`);
    console.log(`  - Variables: ${migratedSchema.variables.length}`);
    
  } catch (error) {
    console.error('Error migrating form:', error.message);
    process.exit(1);
  }
}

module.exports = { migrateFormSchema };
