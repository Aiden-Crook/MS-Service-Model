'use client';

import * as React from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n-context';

interface Organization {
  id: string;
  name: string;
  slug: string;
}

interface OrganizationComboboxProps {
  value?: string;
  onChange: (value: string) => void;
}

export function OrganizationCombobox({ value, onChange }: OrganizationComboboxProps) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [organizations, setOrganizations] = React.useState<Organization[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const fetchOrganizations = async () => {
      setLoading(true);
      try {
        const response = await api.get('/organizations');
        // Adjust based on actual API response structure found in GlobalOrgManager
        // response.data.data.organizations
        if (response.data?.data?.organizations) {
          setOrganizations(response.data.data.organizations);
        }
      } catch (error) {
        console.error('Failed to fetch organizations', error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrganizations();
  }, []);

  const selectedOrg = organizations.find((org) => org.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          {selectedOrg ? selectedOrg.name : (t('select_organization') || 'Select organization...')}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[250px] p-0">
        <Command>
          <CommandInput placeholder={t('search_organization') || 'Search organization...'} />
          <CommandList>
            <CommandEmpty>{loading ? 'Loading...' : (t('no_organization_found') || 'No organization found.')}</CommandEmpty>
            <CommandGroup>
              {organizations.map((org) => (
                <CommandItem
                  key={org.id}
                  value={org.name} // Search by name
                  onSelect={() => {
                    onChange(org.id === value ? '' : org.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === org.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {org.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
