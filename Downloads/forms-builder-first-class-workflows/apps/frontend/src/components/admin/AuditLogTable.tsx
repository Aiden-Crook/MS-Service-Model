'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n-context';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { OrganizationCombobox } from '@/components/admin/OrganizationCombobox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format } from '@/utils/date';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';

interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: string;
  ipAddress?: string;
  createdAt: string;
  user?: {
    name: string;
    email: string;
  };
  organization?: {
    name: string;
  };
}

interface AuditLogTableProps {
  organizationId?: string; // If provided, scoped to this org
  showOrgFilter?: boolean; // If true, allows filtering by org (for system admins)
}

export function AuditLogTable({ organizationId, showOrgFilter = false }: AuditLogTableProps) {
  const { t } = useI18n();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [filterTrigger, setFilterTrigger] = useState(0);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params: any = {
        limit,
        offset: (page - 1) * limit,
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
      };

      if (organizationId) {
        // Org Owner View
        const res = await api.get(`/organizations/${organizationId}/audit-logs`, { params });
        setLogs(res.data.data.logs);
        setTotal(res.data.data.total);
      } else {
        // System Admin View
        if (selectedOrgId) params.organizationId = selectedOrgId;
        const res = await api.get('/audit-logs', { params });
        setLogs(res.data.data.logs);
        setTotal(res.data.data.total);
      }
    } catch (error) {
      console.error('Failed to fetch audit logs', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, organizationId, filterTrigger]); // Re-fetch on page, org, or filter trigger

  const handleFilter = () => {
    setPage(1);
    setFilterTrigger(prev => prev + 1);
  };


  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-end">
        {showOrgFilter && (
          <div className="w-full sm:w-64">
            <label className="text-sm font-medium mb-1 block">{t('organization')}</label>
            <OrganizationCombobox
              value={selectedOrgId}
              onChange={setSelectedOrgId}
            />
          </div>
        )}
        <div className="w-full sm:w-auto">
          <label className="text-sm font-medium mb-1 block">{t('start_date') || 'Start Date'}</label>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-auto">
          <label className="text-sm font-medium mb-1 block">{t('end_date') || 'End Date'}</label>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <Button onClick={handleFilter}>
          {t('filter') || 'Filter'}
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('date') || 'Date'}</TableHead>
              <TableHead>{t('user') || 'User'}</TableHead>
              <TableHead>{t('action') || 'Action'}</TableHead>
              <TableHead>{t('entity') || 'Entity'}</TableHead>
              {showOrgFilter && <TableHead>{t('organization') || 'Organization'}</TableHead>}
              <TableHead>{t('details') || 'Details'}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={showOrgFilter ? 6 : 5} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={showOrgFilter ? 6 : 5} className="text-center py-8">
                  {t('no_logs_found') || 'No audit logs found.'}
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap">
                    {format(new Date(log.createdAt), 'yyyy-MM-dd HH:mm:ss')}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{log.user?.name || 'System'}</span>
                      <span className="text-xs text-gray-500">{log.user?.email}</span>
                      {log.ipAddress && <span className="text-xs text-gray-400">{log.ipAddress}</span>}
                    </div>
                  </TableCell>
                  <TableCell>{log.action}</TableCell>
                  <TableCell>
                    {log.entity}
                    {log.entityId && <span className="text-xs text-gray-500 block">{log.entityId}</span>}
                  </TableCell>
                  {showOrgFilter && (
                    <TableCell>{log.organization?.name || '-'}</TableCell>
                  )}
                  <TableCell className="max-w-xs truncate" title={log.details}>
                    {log.details || '-'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">
          Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} entries
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || loading}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
