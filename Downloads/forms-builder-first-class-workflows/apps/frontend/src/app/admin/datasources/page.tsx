'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Edit, Database, Server, Search, Filter, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { DataSourceDialog } from '@/components/admin/DataSourceDialog';
import { dataSourceService, DataSource } from '@/services/data-source.service';

import { RequireFeature } from '@/components/RequireFeature';

export default function DataSourcesPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, tenantRole } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDataSource, setEditingDataSource] = useState<DataSource | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    if (!authLoading && isAuthenticated && user) {
      const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner' || tenantRole === 'admin';
      if (!isAdmin) {
        router.push('/admin/submissions');
      }
    }
  }, [user, isAuthenticated, authLoading, tenantRole, router]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchDataSources();
    }
  }, [isAuthenticated]);

  const fetchDataSources = async () => {
    try {
      const data = await dataSourceService.getAll();
      setDataSources(data);
    } catch (error) {
      console.error(error);
      toast({
        title: t('error'),
        description: "Failed to fetch form data sources",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredDataSources = dataSources.filter(ds => {
    const matchesSearch =
      ds.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ds.description && ds.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesType = filterType === 'all' || ds.config?.type === filterType;

    return matchesSearch && matchesType;
  });

  const handleOpenDialog = (dataSource?: DataSource) => {
    if (dataSource) {
      setEditingDataSource(dataSource);
    } else {
      setEditingDataSource(null);
    }
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this data source?")) return;
    try {
      await dataSourceService.delete(id);
      setDataSources(dataSources.filter(i => i.id !== id));
      toast({
        title: t('success'),
        description: "Form data source deleted",
      });
    } catch (error) {
      toast({
        title: t('error'),
        description: "Failed to delete form data source",
        variant: "destructive",
      });
    }
  };

  const getBadgeColor = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'database': return 'bg-blue-100 text-blue-800';
      case 'api': return 'bg-green-100 text-green-800';
      case 'supabase': return 'bg-emerald-100 text-emerald-800';
      case 'file': return 'bg-amber-100 text-amber-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <RequireFeature feature="data-sources">
      <div className="p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Form Data Sources</h1>
            <p className="text-gray-500">Manage your database and API connections</p>
          </div>
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add Form Data Source
          </Button>
        </div>

        <div className="flex flex-col md:flex-row gap-4 items-end md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search data sources..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="w-full md:w-48">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger>
                <div className="flex items-center">
                  <Filter className="h-4 w-4 mr-2 text-gray-400" />
                  <SelectValue placeholder="Filter by type" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="database">Database</SelectItem>
                <SelectItem value="api">API</SelectItem>
                <SelectItem value="supabase">Supabase</SelectItem>
                <SelectItem value="file">File</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : filteredDataSources.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300">
            <div className="mx-auto h-12 w-12 text-gray-400 flex items-center justify-center bg-gray-100 rounded-full">
              <Database className="h-6 w-6" />
            </div>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No Data Sources Found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchQuery || filterType !== 'all'
                ? "Try adjusting your search or filters"
                : "Create your first data source connector"}
            </p>
            {(searchQuery || filterType !== 'all') && (
              <Button
                variant="link"
                onClick={() => { setSearchQuery(''); setFilterType('all'); }}
                className="mt-2"
              >
                Clear all filters
              </Button>
            )}
            {!searchQuery && filterType === 'all' && (
              <div className="mt-6">
                <Button onClick={() => handleOpenDialog()} variant="outline">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Data Source
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[300px]">Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Connector</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDataSources.map((ds) => (
                  <TableRow key={ds.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center space-x-3">
                        <div className="bg-blue-50 p-2 rounded">
                          <Database className="h-4 w-4 text-blue-500" />
                        </div>
                        <span>{ds.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getBadgeColor(ds.config?.type)} variant="secondary">
                        {ds.config?.type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-gray-600">{ds.config?.subType}</span>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm text-gray-500 line-clamp-1 max-w-[300px]">
                        {ds.description || '-'}
                      </p>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => handleOpenDialog(ds)}>
                          <Edit className="h-4 w-4" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(ds.id)}
                          className="text-red-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <DataSourceDialog
          key={editingDataSource?.id || 'new'}
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          initialData={editingDataSource}
          onSuccess={fetchDataSources}
        />
      </div>
    </RequireFeature>
  );
}
