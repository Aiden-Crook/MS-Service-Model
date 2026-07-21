import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RatingFieldDefinition } from './RatingFieldDefinition';
import React from 'react';

// Mock i18n
vi.mock('@/lib/i18n-context', () => ({
  useI18n: () => ({
    t: (key: string) => key
  })
}));

describe('RatingFieldDefinition', () => {
  const field = {
    id: '1',
    name: 'rating',
    label: 'Rating',
    type: 'rating',
    properties: {
      maxRating: 5
    }
  };

  it('enforces max rating of 10 in onChange', () => {
    const onUpdate = vi.fn();
    const Config = RatingFieldDefinition.configComponent as React.FC<any>;
    
    render(<Config field={field} onUpdate={onUpdate} />);
    
    const input = screen.getByRole('spinbutton');
    
    // Try setting to 15
    fireEvent.change(input, { target: { value: '15' } });
    
    expect(onUpdate).toHaveBeenCalledWith({
      properties: expect.objectContaining({
        maxRating: 10
      })
    });
  });

  it('enforces min rating of 1 in onChange', () => {
    const onUpdate = vi.fn();
    const Config = RatingFieldDefinition.configComponent as React.FC<any>;
    
    render(<Config field={field} onUpdate={onUpdate} />);
    
    const input = screen.getByRole('spinbutton');
    
    // Try setting to 0
    fireEvent.change(input, { target: { value: '0' } });
    
    expect(onUpdate).toHaveBeenCalledWith({
      properties: expect.objectContaining({
        maxRating: 1
      })
    });
  });
});
