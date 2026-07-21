import React from 'react';
import { MapPin } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { AddressInput } from '../inputs/AddressInput';
import { AddressConfiguration } from '@/components/form-builder/properties/AddressConfiguration';

export const AddressFieldDefinition: FieldDefinition = {
  type: 'address',
  label: 'Address',
  category: 'basic',
  icon: MapPin,
  component: AddressInput,
  configComponent: AddressConfiguration,
  defaultProperties: {
    showMap: true,
    enableGeolocation: false,
    collectCoordinates: false,
    enableGoogleLookup: false
  }
};
