import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RatingField } from './RatingField';
import React from 'react';

// Mock useFieldProps
vi.mock('../useFieldProps', () => ({
  useFieldProps: (props: any) => ({
    field: props.field,
    value: props.value,
    onChange: props.onChange,
    isReadOnly: props.isReadOnly,
    commonProps: {},
    validationErrors: []
  })
}));

describe('RatingField', () => {
  const defaultField = {
    id: '1',
    name: 'rating',
    label: 'Rating',
    type: 'rating',
    properties: {
      maxRating: 5
    }
  };

  it('renders correct number of stars', () => {
    const { container } = render(<RatingField field={defaultField} />);
    const buttons = container.querySelectorAll('button');
    expect(buttons.length).toBe(5);
  });

  it('caps max rating at 10', () => {
    const fieldWithLargeMax = {
      ...defaultField,
      properties: {
        maxRating: 20
      }
    };
    const { container } = render(<RatingField field={fieldWithLargeMax} />);
    const buttons = container.querySelectorAll('button');
    expect(buttons.length).toBe(10);
  });

  it('calls onChange with correct value when star is clicked', () => {
    const onChange = vi.fn();
    const { container } = render(<RatingField field={defaultField} onChange={onChange} />);
    const buttons = container.querySelectorAll('button');
    
    fireEvent.click(buttons[2]); // Click 3rd star
    expect(onChange).toHaveBeenCalledWith(3);
  });
});
