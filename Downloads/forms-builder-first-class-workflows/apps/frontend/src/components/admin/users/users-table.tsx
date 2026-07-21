'use client';

import { LogIn, Edit } from 'lucide-react';
import { User } from '@/lib/users-api';
import { Button } from '@/components/ui/button';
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
}

export function UsersTable({ users, currentUser, onEdit, onImpersonate }: UsersTableProps) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Organization</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                No users found.
              </TableCell>
            </TableRow>
          ) : (
            users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  <span className="capitalize">
                    {user.role === 'org_admin' ? 'Org Owner' : user.role.replace('_', ' ')}
                  </span>
                </TableCell>
                <TableCell>{user.organizationName || '-'}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => onEdit(user)}>
                      <Edit className="h-4 w-4 mr-1" /> Edit
                    </Button>
                    {currentUser?.id !== user.id && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onImpersonate(user.id)}
                        title="Login As"
                      >
                        <LogIn className="h-4 w-4" />
                      </Button>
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
