import { formValidationService } from '../form-validation.service';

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

describe('FormValidationService', () => {
  it('accepts a valid schema', () => {
    expect(() => formValidationService.validateFormSchema(validSchema)).not.toThrow();
  });

  it('rejects an invalid header alignment', () => {
    const invalidHeaderSchema = JSON.parse(JSON.stringify(validSchema));
    invalidHeaderSchema.settings.header.alignment = 'invalid';

    expect(() => formValidationService.validateFormSchema(invalidHeaderSchema))
      .toThrow('Header alignment must be left, center, or right');
  });

  it('rejects duplicate variable names', () => {
    const duplicateNameSchema = JSON.parse(JSON.stringify(validSchema));
    duplicateNameSchema.pages[0].sections[0].columns[0].fields.push({ name: 'field1', type: 'text' });

    expect(() => formValidationService.validateFormSchema(duplicateNameSchema))
      .toThrow(/Duplicate variable name found/);
  });

  it('rejects a schema with no pages array', () => {
    const missingPagesSchema = { settings: {} };

    expect(() => formValidationService.validateFormSchema(missingPagesSchema as any))
      .toThrow('Form schema must contain pages array');
  });
});
