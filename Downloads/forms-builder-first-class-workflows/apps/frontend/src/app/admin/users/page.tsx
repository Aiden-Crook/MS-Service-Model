'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getUsers, getUser, updateUser, createUser, getOrgTenants, getOrganizations, User, Tenant, Organization } from '@/lib/users-api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { UserDialog } from '@/components/admin/users/user-dialog';
import { UsersTable } from '@/components/admin/users/users-table';
import { UserFormValues } from '@/components/admin/users/user-schema';

export default function UsersPage() {
  const { user: currentUser, impersonate } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [availableTenants, setAvailableTenants] = useState<Tenant[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'superadmin') {
        fetchOrgs();
    }
  }, [currentUser?.role]);

  const fetchOrgs = async () => {
    try {
        const orgs = await getOrganizations();
        setOrganizations(orgs);
    } catch (e) {
        console.error("Failed to fetch organizations", e);
    }
  };

  const fetchUsers = async () => {
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch users',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (user: User) => {
    setSelectedUser(user);
    setIsDialogOpen(true);
    setAvailableTenants([]);

    try {
      // Fetch full details
      const fullUser = await getUser(user.id);
      
      // Update selected user with full details (including memberships)
      setSelectedUser(fullUser);
      
      // Fetch tenants
      // If superadmin, we need to know which org to fetch tenants for. 
      // For now, use the user's organizationId.
      const orgId = currentUser?.role === 'superadmin' ? fullUser.organizationId : currentUser?.organizationId;
      
      if (orgId) {
        try {
            const tenants = await getOrgTenants(orgId);
            setAvailableTenants(tenants);
        } catch (e) {
            console.error("Failed to fetch tenants", e);
        }
      }
    } catch (error) {
      console.error(error);
      toast({
        title: 'Error',
        description: 'Failed to fetch user details',
        variant: 'destructive',
      });
    }
  };

  const handleAdd = () => {
    setSelectedUser(null);
    setIsDialogOpen(true);
    setAvailableTenants([]);
    
    // If org admin, they can see tenants of their own org immediately
    if (currentUser?.role !== 'superadmin' && currentUser?.organizationId) {
        getOrgTenants(currentUser.organizationId).then(setAvailableTenants).catch(console.error);
    }
  };

  const handleSave = async (data: UserFormValues) => {
    setSaving(true);
    try {
      if (selectedUser) {
        await updateUser(selectedUser.id, {
          ...data,
          tenantMemberships: data.tenantMemberships as any 
        });
        toast({
          title: 'Success',
          description: 'User updated successfully',
        });
      } else {
        await createUser({
          ...data,
          tenantMemberships: data.tenantMemberships as any
        });
        toast({
          title: 'Success',
          description: 'User created successfully',
        });
      }
      setIsDialogOpen(false);
      fetchUsers();
    } catch (error) {
      toast({
        title: 'Error',
        description: selectedUser ? 'Failed to update user' : 'Failed to create user',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleImpersonate = async (userId: string) => {
    try {
      await impersonate(userId);
      toast({
        title: 'Success',
        description: 'Logged in as user',
      });
      router.push('/admin');
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to impersonate user',
        variant: 'destructive',
      });
    }
  };

  if (loading) return <div className="p-10">Loading...</div>;

  return (
    <div className="container mx-auto py-10">
      <div className="flex justify-between items-center mb-5">
        <h1 className="text-2xl font-bold">User Management</h1>
        <Button onClick={handleAdd}>
          <Plus className="mr-2 h-4 w-4" /> Add User
        </Button>
      </div>
      
      <UsersTable 
        users={users} 
        currentUser={currentUser} 
        onEdit={handleEdit} 
        onImpersonate={handleImpersonate} 
      />

      <UserDialog 
        open={isDialogOpen} 
        onOpenChange={setIsDialogOpen}
        user={selectedUser}
        currentUser={currentUser}
        organizations={organizations}
        availableTenants={availableTenants}
        onSave={handleSave}
        isLoading={saving}
      />
    </div>
  );
}
