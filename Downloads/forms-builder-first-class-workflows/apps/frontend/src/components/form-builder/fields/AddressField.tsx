'use client';

import React, { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { MapPin, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface AddressValue {
  street?: string;
  address2?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  lat?: number;
  lng?: number;
}

interface AddressFieldProps {
  value?: AddressValue;
  onChange: (value: AddressValue) => void;
  disabled?: boolean;
  className?: string;
  required?: boolean;
  showMap?: boolean;
  enableGeolocation?: boolean;
  collectCoordinates?: boolean;
  enableGoogleLookup?: boolean;
  apiKey?: string;
  hideAddress2?: boolean;
  hideCity?: boolean;
  hideState?: boolean;
  hideZip?: boolean;
  hideCountry?: boolean;
  errors?: string[] | Record<string, string>;
}

declare global {
  interface Window {
    google: any;
    initMap?: () => void;
  }
}

export function AddressField({ 
  value = {}, 
  onChange, 
  disabled, 
  className, 
  required,
  showMap = false,
  enableGeolocation = false,
  collectCoordinates = false,
  enableGoogleLookup = false,
  apiKey,
  hideAddress2 = false,
  hideCity = false,
  hideState = false,
  hideZip = false,
  hideCountry = false,
  errors: validationErrors
}: AddressFieldProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const streetInputRef = React.useRef<HTMLInputElement>(null);
  const autocompleteRef = React.useRef<any>(null);

  const errors = React.useMemo(() => {
    if (Array.isArray(validationErrors)) return {};
    return validationErrors || {};
  }, [validationErrors]);

  React.useEffect(() => {
    if (!enableGoogleLookup || !apiKey || !streetInputRef.current || window.google?.maps?.places) {
        if (window.google?.maps?.places && streetInputRef.current && !autocompleteRef.current) {
            initAutocomplete();
        }
        return;
    }

    const scriptId = 'google-maps-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = () => initAutocomplete();
      document.head.appendChild(script);
    } else {
        if (window.google?.maps?.places) {
            initAutocomplete();
        }
    }
  }, [enableGoogleLookup, apiKey]);

  const initAutocomplete = () => {
    if (!streetInputRef.current || !window.google) return;

    autocompleteRef.current = new window.google.maps.places.Autocomplete(streetInputRef.current, {
      types: ['address'],
    });

    autocompleteRef.current.addListener('place_changed', handlePlaceSelect);
  };

  const handlePlaceSelect = () => {
    const place = autocompleteRef.current.getPlace();
    if (!place.address_components) return;

    const newAddress: AddressValue = { ...value };
    
    // Reset fields
    newAddress.street = '';
    newAddress.city = '';
    newAddress.state = '';
    newAddress.zip = '';
    newAddress.country = '';

    let streetNumber = '';
    let route = '';

    for (const component of place.address_components) {
      const type = component.types[0];
      switch (type) {
        case 'street_number':
          streetNumber = component.long_name;
          break;
        case 'route':
          route = component.long_name;
          break;
        case 'locality':
          newAddress.city = component.long_name;
          break;
        case 'administrative_area_level_1':
          newAddress.state = component.short_name;
          break;
        case 'postal_code':
          newAddress.zip = component.long_name;
          break;
        case 'country':
          newAddress.country = component.short_name;
          break;
      }
    }

    newAddress.street = `${streetNumber} ${route}`.trim();

    if (collectCoordinates && place.geometry?.location) {
        newAddress.lat = place.geometry.location.lat();
        newAddress.lng = place.geometry.location.lng();
    }

    onChange(newAddress);
  };

  const handleChange = (key: keyof AddressValue, val: string | number) => {
    onChange({
      ...value,
      [key]: val
    });
  };

  const handleGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser');
      return;
    }

    setIsLoading(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        const updates: Partial<AddressValue> = {};
        
        if (collectCoordinates) {
          updates.lat = latitude;
          updates.lng = longitude;
        }

        // Reverse geocoding would go here if we had an API key
        // For now, we'll just update coordinates if enabled
        
        onChange({
          ...value,
          ...updates
        });
        
        setIsLoading(false);
      },
      (error) => {
        console.error('Geolocation error:', error);
        setGeoError(error.message);
        setIsLoading(false);
      }
    );
  };

  return (
    <div className={cn("space-y-4", className)}>
      {enableGeolocation && (
        <div className="flex flex-col space-y-2">
          <Button 
            type="button" 
            variant="outline" 
            size="sm" 
            onClick={handleGeolocation}
            disabled={disabled || isLoading}
            className="w-full sm:w-auto self-start"
          >
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MapPin className="mr-2 h-4 w-4" />}
            {isLoading ? 'Locating...' : 'Use Current Location'}
          </Button>
          {geoError && <p className="text-xs text-red-500">{geoError}</p>}
        </div>
      )}

      <div className="space-y-3">
        <div className="space-y-1">
          <Label className={cn("text-xs text-muted-foreground", errors.street && "text-destructive")}>Street Address {required && '*'}</Label>
          <Input
            ref={streetInputRef}
            value={value.street || ''}
            onChange={(e) => handleChange('street', e.target.value)}
            disabled={disabled}
            placeholder="123 Main St"
            className={cn(errors.street && "border-destructive")}
          />
          {errors.street && <p className="text-[10px] text-destructive">{errors.street}</p>}
        </div>
        
        {!hideAddress2 && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Address Line 2</Label>
            <Input
              value={value.address2 || ''}
              onChange={(e) => handleChange('address2', e.target.value)}
              disabled={disabled}
              placeholder="Apt 4B"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!hideCity && (
            <div className="space-y-1">
              <Label className={cn("text-xs text-muted-foreground", errors.city && "text-destructive")}>City {required && '*'}</Label>
              <Input
                value={value.city || ''}
                onChange={(e) => handleChange('city', e.target.value)}
                disabled={disabled}
                placeholder="City"
                className={cn(errors.city && "border-destructive")}
              />
              {errors.city && <p className="text-[10px] text-destructive">{errors.city}</p>}
            </div>
          )}
          {!hideState && (
            <div className="space-y-1">
              <Label className={cn("text-xs text-muted-foreground", errors.state && "text-destructive")}>State / Province {required && '*'}</Label>
              <Input
                value={value.state || ''}
                onChange={(e) => handleChange('state', e.target.value)}
                disabled={disabled}
                placeholder="State"
                className={cn(errors.state && "border-destructive")}
              />
              {errors.state && <p className="text-[10px] text-destructive">{errors.state}</p>}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!hideZip && (
            <div className="space-y-1">
              <Label className={cn("text-xs text-muted-foreground", errors.zip && "text-destructive")}>Zip / Postal Code {required && '*'}</Label>
              <Input
                value={value.zip || ''}
                onChange={(e) => handleChange('zip', e.target.value)}
                disabled={disabled}
                placeholder="Zip Code"
                className={cn(errors.zip && "border-destructive")}
              />
              {errors.zip && <p className="text-[10px] text-destructive">{errors.zip}</p>}
            </div>
          )}
          {!hideCountry && (
            <div className="space-y-1">
              <Label className={cn("text-xs text-muted-foreground", errors.country && "text-destructive")}>Country {required && '*'}</Label>
              <Select
                value={value.country || 'US'}
                onValueChange={(val) => handleChange('country', val)}
                disabled={disabled}
              >
                <SelectTrigger className={cn(errors.country && "border-destructive")}>
                  <SelectValue placeholder="Select Country" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="US">United States</SelectItem>
                  <SelectItem value="CA">Canada</SelectItem>
                  <SelectItem value="UK">United Kingdom</SelectItem>
                  <SelectItem value="AU">Australia</SelectItem>
                  <SelectItem value="DE">Germany</SelectItem>
                  <SelectItem value="FR">France</SelectItem>
                  {/* Add more countries as needed */}
                </SelectContent>
              </Select>
              {errors.country && <p className="text-[10px] text-destructive">{errors.country}</p>}
            </div>
          )}
        </div>
      </div>

      {collectCoordinates && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Latitude</Label>
            <Input
              value={value.lat || ''}
              readOnly
              className="bg-muted"
              placeholder="0.000000"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Longitude</Label>
            <Input
              value={value.lng || ''}
              readOnly
              className="bg-muted"
              placeholder="0.000000"
            />
          </div>
        </div>
      )}

      {showMap && (value.lat || (value.street && value.city)) && (
        <div className="mt-4 h-48 w-full bg-muted rounded-md flex items-center justify-center border">
          <div className="text-center p-4">
             <MapPin className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
             <p className="text-sm text-muted-foreground">Map Preview</p>
             <p className="text-xs text-muted-foreground mt-1">
               {value.lat && value.lng 
                 ? `Location: ${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}`
                 : `${value.street || ''}, ${value.city || ''}`
               }
             </p>
          </div>
        </div>
      )}
    </div>
  );
}
