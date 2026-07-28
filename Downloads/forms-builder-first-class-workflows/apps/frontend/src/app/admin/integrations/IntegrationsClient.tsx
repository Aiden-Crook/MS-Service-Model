'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Edit, Database, Server, Globe, CreditCard, MessageSquare, Users, FileText, LayoutGrid, List, ArrowUpDown, Search, Filter, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { integrationService, Integration } from '@/services/integration.service';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { IntegrationDialog } from '@/components/admin/IntegrationDialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

interface IntegrationsClientProps {
  initialIntegrations?: Integration[];
}

export default function IntegrationsClient({ initialIntegrations = [] }: IntegrationsClientProps) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, tenantRole } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [integrations, setIntegrations] = useState<Integration[]>(initialIntegrations);
  const [isLoading, setIsLoading] = useState(initialIntegrations.length === 0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingIntegration, setEditingIntegration] = useState<Integration | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [sortBy, setSortBy] = useState<'name' | 'type' | 'created'>('created');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  // Redirect if not admin
  useEffect(() => {
    if (!authLoading && isAuthenticated && user) {
      const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner' || tenantRole === 'admin';
      if (!isAdmin) {
        router.push('/admin/submissions');
      }
    }
  }, [user, isAuthenticated, authLoading, tenantRole, router]);

  useEffect(() => {
    if (isAuthenticated && initialIntegrations.length === 0) {
      fetchIntegrations();
    } else {
      setIsLoading(false);
    }
  }, [isAuthenticated, initialIntegrations.length]);

  const fetchIntegrations = async () => {
    try {
      setIsLoading(true);
      const data = await integrationService.getIntegrations(true); // Force refresh
      setIntegrations(data);
    } catch (error) {
      toast({
        title: t('error'),
        description: t('fetch_integrations_error'),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredAndSortedIntegrations = useMemo(() => {
    let result = [...integrations];

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(i => 
        i.name.toLowerCase().includes(query) || 
        i.type.toLowerCase().includes(query)
      );
    }

    // Filter by type
    if (filterType !== 'all') {
      result = result.filter(i => i.type === filterType);
    }

    // Sort
    return result.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'type') {
        comparison = a.type.localeCompare(b.type);
      } else if (sortBy === 'created') {
        const dateA = (a as any).createdAt ? new Date((a as any).createdAt).getTime() : 0;
        const dateB = (b as any).createdAt ? new Date((b as any).createdAt).getTime() : 0;
        comparison = dateA - dateB;
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [integrations, sortBy, sortOrder, searchQuery, filterType]);

  const handleOpenDialog = (integration?: Integration) => {
    if (integration) {
      setEditingIntegration(integration);
    } else {
      setEditingIntegration(null);
    }
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('delete_integration_confirm'))) return;
    try {
      await integrationService.deleteIntegration(id);
      setIntegrations(integrations.filter(i => i.id !== id));
      toast({
        title: t('success'),
        description: t('integration_deleted'),
      });
    } catch (error) {
      toast({
        title: t('error'),
        description: t('delete_integration_error'),
        variant: "destructive",
      });
    }
  };

  const getBadgeColor = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'salesforce':
      case 'hubspot':
      case 'dynamics':
        return 'bg-blue-100 text-blue-800';
      case 'postgres':
      case 'mysql':
      case 'mssql':
        return 'bg-green-100 text-green-800';
      case 'rest_api':
      case 'graphql':
        return 'bg-orange-100 text-orange-800';
      case 'stripe':
        return 'bg-indigo-100 text-indigo-800';
      case 'slack':
      case 'twilio':
        return 'bg-purple-100 text-purple-800';
      case 'supabase':
        return 'bg-emerald-100 text-emerald-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getIcon = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'salesforce':
      case 'hubspot':
        return <Users className="h-5 w-5 text-blue-600" />;
      case 'postgres':
      case 'mysql':
      case 'mssql':
        return <Database className="h-5 w-5 text-green-600" />;
      case 'rest_api':
      case 'graphql':
        return <Globe className="h-5 w-5 text-orange-600" />;
      case 'stripe':
        return <CreditCard className="h-5 w-5 text-indigo-600" />;
      case 'slack':
        return <MessageSquare className="h-5 w-5 text-purple-600" />;
      case 'google_sheets':
        return <FileText className="h-5 w-5 text-emerald-600" />;
      case 'supabase':
        return <Database className="h-5 w-5 text-emerald-600" />;
      default:
        return <Server className="h-5 w-5 text-gray-600" />;
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('integrations')}</h1>
          <p className="text-gray-500">{t('manage_integrations_desc')}</p>
        </div>
        <div className="flex items-center space-x-3 w-full md:w-auto">
          <div className="flex bg-gray-100 p-1 rounded-lg shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
              aria-label="Grid View"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-md transition-colors ${viewMode === 'list' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
              aria-label="List View"
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            {t('add_integration')}
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-end md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder={t('search_integrations') || "Search integrations..."}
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
              <SelectItem value="salesforce">Salesforce</SelectItem>
              <SelectItem value="postgres">PostgreSQL</SelectItem>
              <SelectItem value="rest_api">REST API</SelectItem>
              <SelectItem value="google_sheets">Google Sheets</SelectItem>
              <SelectItem value="slack">Slack</SelectItem>
              <SelectItem value="stripe">Stripe</SelectItem>
              <SelectItem value="supabase">Supabase</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 gap-1 w-full md:w-auto">
              <ArrowUpDown className="h-4 w-4" />
              <span>Sort</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => { setSortBy('created'); setSortOrder('desc'); }}>
              Newest First
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setSortBy('created'); setSortOrder('asc'); }}>
              Oldest First
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setSortBy('name'); setSortOrder('asc'); }}>
              Name (A-Z)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setSortBy('name'); setSortOrder('desc'); }}>
              Name (Z-A)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setSortBy('type'); setSortOrder('asc'); }}>
              Type (A-Z)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : filteredAndSortedIntegrations.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300">
          <div className="mx-auto h-12 w-12 text-gray-400 flex items-center justify-center bg-gray-100 rounded-full">
            <Database className="h-6 w-6" />
          </div>
          <h3 className="mt-2 text-sm font-medium text-gray-900">{t('no_integrations_found') || "No Integrations Found"}</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchQuery || filterType !== 'all' 
              ? "Try adjusting your search or filters" 
              : t('create_first_integration')}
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
                {t('add_integration')}
              </Button>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAndSortedIntegrations.map((integration) => (
            <div key={integration.id} className="flex flex-col p-4 border bg-white shadow-sm space-y-4 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="bg-gray-50 p-2 rounded">
                    {getIcon(integration.type)}
                  </div>
                  <div>
                    <p className="font-medium">{integration.name}</p>
                    <p className="text-xs text-gray-500 capitalize">{integration.type.replace('_', ' ')}</p>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-end space-x-2 pt-2 border-t">
                <Button variant="ghost" size="sm" onClick={() => handleOpenDialog(integration)}>
                  <Edit className="h-4 w-4 mr-1" /> {t('edit')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(integration.id)} className="text-red-500 hover:text-red-600">
                  <Trash2 className="h-4 w-4 mr-1" /> {t('delete')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[300px]">Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedIntegrations.map((integration) => (
                <TableRow key={integration.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center space-x-3">
                      <div className="bg-gray-50 p-2 rounded">
                        {getIcon(integration.type)}
                      </div>
                      <span>{integration.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={getBadgeColor(integration.type)} variant="secondary">
                      {integration.type.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-gray-500">
                      {integration.createdAt && new Date(integration.createdAt).toLocaleDateString()}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end space-x-1">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenDialog(integration)}>
                        <Edit className="h-4 w-4" />
                        <span className="sr-only">Edit</span>
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleDelete(integration.id)} 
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

      <IntegrationDialog 
        open={isDialogOpen} 
        onOpenChange={setIsDialogOpen} 
        initialData={editingIntegration}
        onSuccess={fetchIntegrations}
      />
    </div>
  );
}