
import { strict as assert } from 'assert';
import { formValidationService } from '../form-validation.service';

console.log('Running FormValidationService tests...');

const validSchema = {
  pages: [
    {
      sections: [
        {
          columns: [
            {
              fields: [
                { name: 'field1', type: 'text' },
                { name: 'field2', type: 'number' }
              ]
            }
          ]
        }
      ]
    }
  ],
  settings: {
    header: {
      enabled: true,
      content: 'Header',
      alignment: 'center'
    },
    footer: {
      enabled: false,
      content: 'Footer',
      alignment: 'left'
    }
  }
};

// Test 1: Valid schema
try {
  formValidationService.validateFormSchema(validSchema);
  console.log('✅ Test 1 Passed: Valid schema');
} catch (e) {
  console.error('❌ Test 1 Failed:', e);
}

// Test 2: Invalid header alignment
const invalidHeaderSchema = JSON.parse(JSON.stringify(validSchema));
invalidHeaderSchema.settings.header.alignment = 'invalid';
try {
  formValidationService.validateFormSchema(invalidHeaderSchema);
  console.error('❌ Test 2 Failed: Should have thrown error for invalid header alignment');
} catch (e: any) {
  if (e.message === 'Header alignment must be left, center, or right') {
    console.log('✅ Test 2 Passed: Invalid header alignment caught');
  } else {
    console.error('❌ Test 2 Failed: Wrong error message', e.message);
  }
}

// Test 3: Duplicate variable names
const duplicateNameSchema = JSON.parse(JSON.stringify(validSchema));
duplicateNameSchema.pages[0].sections[0].columns[0].fields.push({ name: 'field1', type: 'text' });
try {
  formValidationService.validateFormSchema(duplicateNameSchema);
  console.error('❌ Test 3 Failed: Should have thrown error for duplicate variable name');
} catch (e: any) {
  if (e.message.includes('Duplicate variable name found')) {
    console.log('✅ Test 3 Passed: Duplicate variable name caught');
  } else {
    console.error('❌ Test 3 Failed: Wrong error message', e.message);
  }
}

// Test 4: Missing pages
const missingPagesSchema = { settings: {} };
try {
  formValidationService.validateFormSchema(missingPagesSchema);
  console.error('❌ Test 4 Failed: Should have thrown error for missing pages');
} catch (e: any) {
  if (e.message === 'Form schema must contain pages array') {
    console.log('✅ Test 4 Passed: Missing pages caught');
  } else {
    console.error('❌ Test 4 Failed: Wrong error message', e.message);
  }
}

console.log('Tests completed.');
