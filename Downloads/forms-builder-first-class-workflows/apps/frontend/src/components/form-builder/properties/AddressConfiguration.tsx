import React from 'react';
import { useI18n } from '@/lib/i18n-context';
import { Switch } from '@/components/ui/switch';
import { FormField } from '@/types/form-builder';
import { Key } from 'lucide-react';

interface AddressConfigurationProps {
  field: FormField;
  onUpdate: (updates: Partial<FormField>) => void;
}

export function AddressConfiguration({ field, onUpdate }: AddressConfigurationProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      {/* Enable Google Lookup */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <label className="text-sm font-medium text-gray-700">{t('enable_google_lookup') || 'Google Address Lookup'}</label>
          <p className="text-xs text-gray-500">{t('enable_google_lookup_desc') || 'Use Google Places for address autocomplete'}</p>
        </div>
        <Switch
          checked={field.properties?.enableGoogleLookup || false}
          onCheckedChange={(checked) => onUpdate({
            properties: { ...field.properties, enableGoogleLookup: checked }
          })}
        />
      </div>

      {/* Google Maps API Key */}
      {field.properties?.enableGoogleLookup && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('google_maps_api_key') || 'Google Maps API Key'}</label>
          <div className="relative">
            <Key className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="password"
              value={field.properties?.googleMapsApiKey || ''}
              onChange={(e) => onUpdate({
                properties: { ...field.properties, googleMapsApiKey: e.target.value }
              })}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              placeholder="AIza..."
            />
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {t('google_maps_api_key_help') || 'Required for Autocomplete. Leave blank if configured globally.'}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between">
        <label htmlFor="showMap" className="text-sm font-medium text-gray-700">
          {t('show_map') || 'Show Map Preview'}
        </label>
        <Switch
          id="showMap"
          checked={field.properties?.showMap !== false}
          onCheckedChange={(checked) => onUpdate({
            properties: { ...field.properties, showMap: checked }
          })}
        />
      </div>

      <div className="flex items-center justify-between">
        <label htmlFor="enableGeolocation" className="text-sm font-medium text-gray-700">
          {t('enable_geolocation') || 'Enable Geolocation'}
        </label>
        <Switch
          id="enableGeolocation"
          checked={field.properties?.enableGeolocation || false}
          onCheckedChange={(checked) => onUpdate({
            properties: { ...field.properties, enableGeolocation: checked }
          })}
        />
      </div>
      
      <div className="flex items-center justify-between">
        <label htmlFor="collectCoordinates" className="text-sm font-medium text-gray-700">
          {t('collect_coordinates') || 'Collect Coordinates'}
        </label>
        <Switch
          id="collectCoordinates"
          checked={field.properties?.collectCoordinates || false}
          onCheckedChange={(checked) => onUpdate({
            properties: { ...field.properties, collectCoordinates: checked }
          })}
        />
      </div>

      <div className="pt-4 border-t">
        <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          {t('display_fields') || 'Fields to Display'}
        </h4>
        
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="hideAddress2" className="text-sm text-gray-600">
              {t('hide_address_2') || 'Hide Address Line 2'}
            </label>
            <Switch
              id="hideAddress2"
              checked={field.properties?.hideAddress2 || false}
              onCheckedChange={(checked) => onUpdate({
                properties: { ...field.properties, hideAddress2: checked }
              })}
            />
          </div>

          <div className="flex items-center justify-between">
            <label htmlFor="hideCity" className="text-sm text-gray-600">
              {t('hide_city') || 'Hide City'}
            </label>
            <Switch
              id="hideCity"
              checked={field.properties?.hideCity || false}
              onCheckedChange={(checked) => onUpdate({
                properties: { ...field.properties, hideCity: checked }
              })}
            />
          </div>

          <div className="flex items-center justify-between">
            <label htmlFor="hideState" className="text-sm text-gray-600">
              {t('hide_state') || 'Hide State/Province'}
            </label>
            <Switch
              id="hideState"
              checked={field.properties?.hideState || false}
              onCheckedChange={(checked) => onUpdate({
                properties: { ...field.properties, hideState: checked }
              })}
            />
          </div>

          <div className="flex items-center justify-between">
            <label htmlFor="hideZip" className="text-sm text-gray-600">
              {t('hide_zip') || 'Hide Zip/Post Code'}
            </label>
            <Switch
              id="hideZip"
              checked={field.properties?.hideZip || false}
              onCheckedChange={(checked) => onUpdate({
                properties: { ...field.properties, hideZip: checked }
              })}
            />
          </div>

          <div className="flex items-center justify-between">
            <label htmlFor="hideCountry" className="text-sm text-gray-600">
              {t('hide_country') || 'Hide Country'}
            </label>
            <Switch
              id="hideCountry"
              checked={field.properties?.hideCountry || false}
              onCheckedChange={(checked) => onUpdate({
                properties: { ...field.properties, hideCountry: checked }
              })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
