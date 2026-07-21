'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Activity, 
  Server, 
  Database, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  RefreshCw,
  Zap,
  Layers
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
import { formatDistanceToNow } from '@/utils/date';

interface Schedule {
  id: string;
  formId: string;
  formTitle: string;
  tenantName?: string;
  frequency: string;
  time: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  lastRun?: string;
  isEnabled: boolean;
  isInMemory: boolean;
}

interface QueueMetrics {
  counts: {
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    waiting: number;
    paused: number;
  };
  workerCount: number;
  queueName: string;
  isPaused: boolean;
}

export default function SystemHealthPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [queueMetrics, setQueueMetrics] = useState<QueueMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
    if (!isLoading && user && user.role !== 'superadmin') {
      router.push('/admin');
    }
  }, [isAuthenticated, isLoading, router, user]);

  const fetchData = async () => {
    if (!isAuthenticated || user?.role !== 'superadmin') return;
    
    setRefreshing(true);
    try {
      const [schedRes, queueRes] = await Promise.all([
        api.get('/system/scheduler'),
        api.get('/system/queue')
      ]);

      if (schedRes.data?.data) {
        setSchedules(schedRes.data.data);
      }
      if (queueRes.data?.data) {
        setQueueMetrics(queueRes.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch system health data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isAuthenticated, user]);

  if (isLoading || loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== 'superadmin') return null;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-gray-900">System Health</h2>
          <p className="text-muted-foreground mt-2">
            Monitor system status and background jobs.
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={refreshing}>
          <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scheduler Status</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">Active</div>
            <p className="text-xs text-muted-foreground">
              {schedules.filter(s => s.isInMemory).length} active jobs in memory
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Worker Status</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{queueMetrics?.workerCount || 0} Workers</div>
            <p className="text-xs text-muted-foreground">
              {queueMetrics?.counts.active || 0} jobs processing
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Queue Backlog</CardTitle>
            <Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{queueMetrics?.counts.waiting || 0}</div>
            <p className="text-xs text-muted-foreground">
              Jobs waiting to process
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Uptime</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Healthy</div>
            <p className="text-xs text-muted-foreground">
              All services running
            </p>
          </CardContent>
        </Card>
      </div>

      {queueMetrics && (
        <Card>
           <CardHeader>
            <CardTitle>Queue Performance</CardTitle>
            <CardDescription>
              Real-time metrics for the {queueMetrics.queueName} queue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
               <div className="bg-slate-50 p-4 rounded-lg text-center">
                  <div className="text-sm text-gray-500 mb-1">Completed</div>
                  <div className="text-2xl font-bold text-green-600">{queueMetrics.counts.completed}</div>
               </div>
               <div className="bg-slate-50 p-4 rounded-lg text-center">
                  <div className="text-sm text-gray-500 mb-1">Failed</div>
                  <div className="text-2xl font-bold text-red-600">{queueMetrics.counts.failed}</div>
               </div>
               <div className="bg-slate-50 p-4 rounded-lg text-center">
                  <div className="text-sm text-gray-500 mb-1">Delayed</div>
                  <div className="text-2xl font-bold text-yellow-600">{queueMetrics.counts.delayed}</div>
               </div>
               <div className="bg-slate-50 p-4 rounded-lg text-center">
                  <div className="text-sm text-gray-500 mb-1">Paused</div>
                  <div className="text-2xl font-bold text-gray-600">{queueMetrics.counts.paused}</div>
               </div>
               <div className="bg-slate-50 p-4 rounded-lg text-center">
                  <div className="text-sm text-gray-500 mb-1">Status</div>
                  <div className="text-2xl font-bold">
                    {queueMetrics.isPaused ? (
                      <span className="text-yellow-600">Paused</span>
                    ) : (
                      <span className="text-green-600">Running</span>
                    )}
                  </div>
               </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Background Jobs</CardTitle>
          <CardDescription>
            Scheduled tasks currently managed by the system scheduler.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Form / Job Name</TableHead>
                <TableHead>Tenant</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Run</TableHead>
                <TableHead>Memory State</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedules.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No background jobs scheduled.
                  </TableCell>
                </TableRow>
              ) : (
                schedules.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center">
                        <Activity className="mr-2 h-4 w-4 text-gray-500" />
                        {job.formTitle}
                      </div>
                      <span className="text-xs text-gray-400 ml-6">Backup Job</span>
                    </TableCell>
                    <TableCell>{job.tenantName || '-'}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="capitalize">{job.frequency}</span>
                        <span className="text-xs text-gray-500">at {job.time}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {job.isEnabled ? (
                        <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-100">Enabled</Badge>
                      ) : (
                        <Badge variant="secondary">Disabled</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {job.lastRun ? (
                        <span title={new Date(job.lastRun).toLocaleString()}>
                          {formatDistanceToNow(new Date(job.lastRun), { addSuffix: true })}
                        </span>
                      ) : (
                        <span className="text-gray-400">Never</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {job.isInMemory ? (
                        <div className="flex items-center text-green-600">
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          <span className="text-xs font-medium">Running</span>
                        </div>
                      ) : (
                        <div className="flex items-center text-amber-600">
                          <AlertCircle className="h-4 w-4 mr-1" />
                          <span className="text-xs font-medium">Stopped</span>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
