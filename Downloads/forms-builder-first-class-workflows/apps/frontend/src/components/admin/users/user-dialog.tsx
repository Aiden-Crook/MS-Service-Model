'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronsUpDown } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { User, Organization, Tenant } from '@/lib/users-api';
import { userFormSchema, UserFormValues } from './user-schema';

interface UserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null; // If null, we might be creating a new user (though the page only showed edit)
  currentUser: { role: string } | null;
  organizations: Organization[];
  availableTenants: Tenant[];
  onSave: (data: UserFormValues) => Promise<void>;
  isLoading?: boolean;
}

/**
 * Dialog component for creating or editing users with role-based access control.
 * Supports tenant membership management and organization assignment (superadmin only).
 * @param open - Whether the dialog is currently open
 * @param onOpenChange - Callback to open/close the dialog
 * @param user - User object to edit, or null for create mode
 * @param currentUser - Current authenticated user with role information
 * @param organizations - List of available organizations (for superadmin assignment)
 * @param availableTenants - List of tenants the user can be granted access to
 * @param onSave - Callback to save user changes
 * @param isLoading - Whether save operation is in progress
 */
export function UserDialog({
  open,
  onOpenChange,
  user,
  currentUser,
  organizations,
  availableTenants,
  onSave,
  isLoading,
}: UserDialogProps) {
  const [orgComboboxOpen, setOrgComboboxOpen] = useState(false);

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'user',
      organizationId: '',
      tenantMemberships: [],
    },
  });

  // Reset form when user changes
  useEffect(() => {
    if (user) {
      form.reset({
        name: user.name,
        email: user.email,
        role: user.role as any,
        organizationId: user.organizationId,
        tenantMemberships: (user as any).tenantMemberships?.map((tm: any) => ({
            tenantId: tm.tenantId,
            role: tm.role
        })) || [],
      });
    } else {
      form.reset({
        name: '',
        email: '',
        role: 'user',
        organizationId: '',
        password: '',
        tenantMemberships: [],
      });
    }
  }, [user, form]);

  const onSubmit = async (data: UserFormValues) => {
    await onSave(data);
  };

  const toggleTenantAccess = (tenantId: string, hasAccess: boolean) => {
    const currentMemberships = form.getValues('tenantMemberships') || [];
    const existingIndex = currentMemberships.findIndex(m => m.tenantId === tenantId);
    
    let newMemberships = [...currentMemberships];

    if (hasAccess) {
        if (existingIndex >= 0) {
            // It was there, ensure 'remove' is undefined or false
            const item = newMemberships[existingIndex];
            newMemberships[existingIndex] = { ...item, remove: undefined };
        } else {
            // Add new
            newMemberships.push({ tenantId, role: 'member' });
        }
    } else {
        if (existingIndex >= 0) {
            // Mark as remove
            newMemberships[existingIndex] = { ...newMemberships[existingIndex], remove: true };
        }
    }
    
    form.setValue('tenantMemberships', newMemberships, { shouldDirty: true });
  };

  const updateTenantRole = (tenantId: string, role: string) => {
    const currentMemberships = form.getValues('tenantMemberships') || [];
    const newMemberships = currentMemberships.map(m => 
        m.tenantId === tenantId ? { ...m, role } : m
    );
    form.setValue('tenantMemberships', newMemberships, { shouldDirty: true });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[600px] max-w-[95vw] sm:max-w-[600px] p-6 gap-0 overflow-hidden">
        <div className="flex flex-col h-full -m-6">
          <div className="p-6 border-b">
            <SheetHeader>
              <SheetTitle>{user ? 'Edit User' : 'Create User'}</SheetTitle>
              <SheetDescription>
                Make changes to the user profile and permissions.
              </SheetDescription>
            </SheetHeader>
          </div>

          <ScrollArea className="flex-1 p-6">
            <Form {...form}>
              <form id="user-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                
                {/* Basic Info */}
                <div className="space-y-4">
                  <h3 className="font-medium">Basic Info</h3>
                  
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem className="grid grid-cols-4 items-center gap-4 space-y-0">
                        <FormLabel className="text-right">Name</FormLabel>
                        <FormControl className="col-span-3">
                          <Input {...field} />
                        </FormControl>
                        <FormMessage className="col-start-2 col-span-3" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="grid grid-cols-4 items-center gap-4 space-y-0">
                        <FormLabel className="text-right">Email</FormLabel>
                        <FormControl className="col-span-3">
                          <Input {...field} />
                        </FormControl>
                        <FormMessage className="col-start-2 col-span-3" />
                      </FormItem>
                    )}
                  />

                  {!user && (
                    <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                        <FormItem className="grid grid-cols-4 items-center gap-4 space-y-0">
                            <FormLabel className="text-right">Password</FormLabel>
                            <FormControl className="col-span-3">
                            <Input {...field} type="password" />
                            </FormControl>
                            <FormMessage className="col-start-2 col-span-3" />
                        </FormItem>
                        )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem className="grid grid-cols-4 items-center gap-4 space-y-0">
                        <FormLabel className="text-right">Global Role</FormLabel>
                        <div className="col-span-3">
                            <Select 
                                onValueChange={field.onChange} 
                                defaultValue={field.value}
                                disabled={currentUser?.role !== 'superadmin' && currentUser?.role !== 'org_admin' && currentUser?.role !== 'org_owner'}
                            >
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a role" />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    <SelectItem value="user">User</SelectItem>
                                    <SelectItem value="org_admin">Org Admin</SelectItem>
                                    <SelectItem value="org_owner">Org Owner</SelectItem>
                                    {currentUser?.role === 'superadmin' && (
                                        <SelectItem value="superadmin">Superadmin</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                        </div>
                        <FormMessage className="col-start-2 col-span-3" />
                      </FormItem>
                    )}
                  />

                  {/* Organization - Superadmin only */}
                  {currentUser?.role === 'superadmin' && (
                    <FormField
                      control={form.control}
                      name="organizationId"
                      render={({ field }) => (
                        <FormItem className="grid grid-cols-4 items-center gap-4 space-y-0">
                          <FormLabel className="text-right">Organization</FormLabel>
                          <div className="col-span-3">
                              <Popover open={orgComboboxOpen} onOpenChange={setOrgComboboxOpen}>
                                <PopoverTrigger asChild>
                                  <FormControl>
                                    <Button
                                      variant="outline"
                                      role="combobox"
                                      aria-expanded={orgComboboxOpen}
                                      className={cn(
                                        "w-full justify-between",
                                        !field.value && "text-muted-foreground"
                                      )}
                                    >
                                      {field.value
                                        ? organizations.find((org) => org.id === field.value)?.name || field.value
                                        : "Select organization..."}
                                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                  </FormControl>
                                </PopoverTrigger>
                                <PopoverContent className="w-[400px] p-0">
                                  <Command>
                                    <CommandInput placeholder="Search organization..." />
                                    <CommandList>
                                      <CommandEmpty>No organization found.</CommandEmpty>
                                      <CommandGroup>
                                        {organizations.map((org) => (
                                          <CommandItem
                                            value={org.name}
                                            key={org.id}
                                            onSelect={() => {
                                              form.setValue("organizationId", org.id);
                                              setOrgComboboxOpen(false);
                                            }}
                                          >
                                            <Check
                                              className={cn(
                                                "mr-2 h-4 w-4",
                                                org.id === field.value
                                                  ? "opacity-100"
                                                  : "opacity-0"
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
                          </div>
                          <FormMessage className="col-start-2 col-span-3" />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                {/* Tenant Access Section */}
                {availableTenants.length > 0 && (
                  <div className="space-y-4 border-t pt-4">
                    <h3 className="font-medium">Tenant Access & Permissions</h3>
                    <div className="rounded-md border p-4 space-y-4">
                      {availableTenants.map((tenant) => {
                        const memberships = form.watch('tenantMemberships') || [];
                        const membership = memberships.find((m) => m.tenantId === tenant.id);
                        const hasAccess = !!membership && !membership.remove;

                        return (
                          <div key={tenant.id} className="flex items-center justify-between space-x-4">
                            <div className="flex items-center space-x-4">
                              <Switch
                                checked={hasAccess}
                                onCheckedChange={(checked) => toggleTenantAccess(tenant.id, checked)}
                              />
                              <div>
                                <p className="text-sm font-medium leading-none">{tenant.name}</p>
                                <p className="text-xs text-muted-foreground">{tenant.slug}</p>
                              </div>
                            </div>

                            {hasAccess && (
                              <Select
                                value={membership?.role || 'member'}
                                onValueChange={(value) => updateTenantRole(tenant.id, value)}
                              >
                                <SelectTrigger className="w-[110px] h-8">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="viewer">Viewer</SelectItem>
                                  <SelectItem value="member">Member</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </form>
            </Form>
          </ScrollArea>

          <div className="p-6 border-t bg-gray-50">
            <SheetFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" form="user-form" disabled={isLoading}>
                {isLoading ? 'Saving...' : 'Save changes'}
              </Button>
            </SheetFooter>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
