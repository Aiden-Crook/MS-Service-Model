'use client';

import { LogIn, Edit, UserX, UserCheck, Trash2 } from 'lucide-react';
import { User } from '@/lib/users-api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface UsersTableProps {
  users: User[];
  currentUser: { id: string } | null;
  onEdit: (user: User) => void;
  onImpersonate: (userId: string) => void;
  onToggleActive: (user: User) => void;
  onDelete: (user: User) => void;
}

export function UsersTable({ users, currentUser, onEdit, onImpersonate, onToggleActive, onDelete }: UsersTableProps) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Organization</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                No users found.
              </TableCell>
            </TableRow>
          ) : (
            users.map((user) => (
              <TableRow key={user.id} className={!user.isActive ? 'opacity-60' : undefined}>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  <span className="capitalize">
                    {user.role === 'org_admin' ? 'Org Admin' : user.role === 'org_owner' ? 'Org Owner' : user.role.replace('_', ' ')}
                  </span>
                </TableCell>
                <TableCell>{user.organizationName || '-'}</TableCell>
                <TableCell>
                  <Badge variant={user.isActive ? 'default' : 'secondary'}>
                    {user.isActive ? 'Active' : 'Deactivated'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => onEdit(user)}>
                      <Edit className="h-4 w-4 mr-1" /> Edit
                    </Button>
                    {currentUser?.id !== user.id && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onImpersonate(user.id)}
                          title="Login As"
                        >
                          <LogIn className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onToggleActive(user)}
                          title={user.isActive ? 'Deactivate user' : 'Activate user'}
                          className={user.isActive ? 'text-red-600 hover:text-red-700 hover:bg-red-50' : 'text-green-600 hover:text-green-700 hover:bg-green-50'}
                        >
                          {user.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(user)}
                          title="Delete user"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
