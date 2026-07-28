'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getUsers, getUser, updateUser, createUser, deleteUser, getOrgTenants, getOrganizations, User, Tenant, Organization } from '@/lib/users-api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { UserDialog } from '@/components/admin/users/user-dialog';
import { UsersTable } from '@/components/admin/users/users-table';
import { UserFormValues } from '@/components/admin/users/user-schema';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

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
  const [userToDeactivate, setUserToDeactivate] = useState<User | null>(null);
  const [togglingActive, setTogglingActive] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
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
    } catch (error: any) {
      const fallback = selectedUser ? 'Failed to update user' : 'Failed to create user';
      toast({
        title: 'Error',
        description: error?.message || fallback,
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

  const handleToggleActive = async (user: User) => {
    if (user.isActive) {
      // Deactivating locks the user out immediately - confirm first.
      setUserToDeactivate(user);
      return;
    }

    setTogglingActive(true);
    try {
      await updateUser(user.id, { isActive: true });
      toast({ title: 'Success', description: `${user.name || user.email} has been reactivated` });
      fetchUsers();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error?.message || 'Failed to reactivate user',
        variant: 'destructive',
      });
    } finally {
      setTogglingActive(false);
    }
  };

  const confirmDeactivate = async () => {
    if (!userToDeactivate) return;

    setTogglingActive(true);
    try {
      await updateUser(userToDeactivate.id, { isActive: false });
      toast({ title: 'Success', description: `${userToDeactivate.name || userToDeactivate.email} has been deactivated` });
      setUserToDeactivate(null);
      fetchUsers();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error?.message || 'Failed to deactivate user',
        variant: 'destructive',
      });
    } finally {
      setTogglingActive(false);
    }
  };

  const handleDeleteUser = (user: User) => {
    setUserToDelete(user);
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;

    setDeletingUser(true);
    try {
      await deleteUser(userToDelete.id);
      toast({ title: 'Success', description: `${userToDelete.name || userToDelete.email} has been deleted` });
      setUserToDelete(null);
      fetchUsers();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error?.message || 'Failed to delete user',
        variant: 'destructive',
      });
    } finally {
      setDeletingUser(false);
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
        onToggleActive={handleToggleActive}
        onDelete={handleDeleteUser}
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

      <AlertDialog open={!!userToDeactivate} onOpenChange={(isOpen) => !isOpen && setUserToDeactivate(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate user</AlertDialogTitle>
            <AlertDialogDescription>
              {userToDeactivate?.name || userToDeactivate?.email} will be signed out and unable to log back in until reactivated. Their forms and data are kept as-is.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={togglingActive}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeactivate}
              disabled={togglingActive}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              {togglingActive ? 'Deactivating...' : 'Deactivate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!userToDelete} onOpenChange={(isOpen) => !isOpen && setUserToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user</AlertDialogTitle>
            <AlertDialogDescription>
              {userToDelete?.name || userToDelete?.email}'s name, email and password will be permanently cleared and their account deactivated.
              This cannot be undone. Forms, submissions and other records they created are kept (not deleted), just no longer linked to their personal details.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingUser}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deletingUser}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              {deletingUser ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
