import React from 'react';
import { render, screen } from '@testing-library/react';
import { LabelField } from './LabelField';
import { FormField } from '@/types/form-builder';

// Mock dompurify
jest.mock('dompurify', () => ({
  sanitize: (content: string) => content,
}));

describe('LabelField', () => {
  const mockField: FormField = {
    id: 'test-field',
    type: 'label',
    label: 'Test Label',
    properties: {
      text: '<p>Test <strong>Bold</strong> Content</p>',
    },
  };

  const mockProps = {
    field: mockField,
    commonProps: {
        id: 'test-field',
        name: 'test-field',
        className: 'test-class'
    }
  };

  it('renders rich text content correctly', () => {
    const { container } = render(<LabelField {...mockProps} />);
    
    // Check if the HTML content is rendered
    expect(container.innerHTML).toContain('Test <strong>Bold</strong> Content');
    
    // Check if prose class is applied
    const divElement = container.querySelector('div');
    expect(divElement).toHaveClass('prose');
    expect(divElement).toHaveClass('prose-sm');
  });

  it('falls back to label if text property is missing', () => {
    const fieldWithoutText = {
      ...mockField,
      properties: {},
      label: 'Fallback Label',
    };
    
    render(<LabelField {...mockProps} field={fieldWithoutText} />);
    
    expect(screen.getByText('Fallback Label')).toBeInTheDocument();
  });
});
