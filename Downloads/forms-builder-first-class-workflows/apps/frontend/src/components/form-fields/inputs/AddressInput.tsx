import React from 'react';
import { AddressField as BaseAddressField } from '@/components/form-builder/fields/AddressField';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import DOMPurify from 'dompurify';

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export const AddressInput: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, isReadOnly, commonProps, validationErrors } = useFieldProps(props);

  return (
    <BaseAddressField
      value={value || {}}
      onChange={onChange || (() => {})}
      className={cn(field.customCss, commonProps.className)}
      disabled={isReadOnly}
      required={field.required}
      showMap={field.properties?.showMap !== false}
      enableGeolocation={field.properties?.enableGeolocation}
      collectCoordinates={field.properties?.collectCoordinates}
      enableGoogleLookup={field.properties?.enableGoogleLookup}
      apiKey={field.properties?.googleMapsApiKey}
      hideAddress2={field.properties?.hideAddress2}
      hideCity={field.properties?.hideCity}
      hideState={field.properties?.hideState}
      hideZip={field.properties?.hideZip}
      hideCountry={field.properties?.hideCountry}
      errors={validationErrors}
    />
  );
};
