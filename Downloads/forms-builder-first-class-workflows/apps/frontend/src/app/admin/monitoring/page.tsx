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
  Layers,
  TrendingUp,
  AlertTriangle,
  HardDrive,
  Mail,
  Image as ImageIcon,
  FileText,
  Users,
  Building,
  Globe,
  BarChart3,
  Gauge,
  ArrowUp,
  ArrowDown,
  Cpu
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';

interface HealthCheck {
  status: 'healthy' | 'degraded' | 'critical';
  latency?: number;
  connected?: boolean;
  error?: string;
}

interface SystemHealth {
  overallStatus: 'healthy' | 'degraded' | 'critical';
  checks: {
    database: HealthCheck;
    redis: HealthCheck;
    queues: HealthCheck & { waiting?: number; failed?: number; processing?: number };
    storage: HealthCheck & { path?: string; accessible?: boolean };
  };
  timestamp: string;
}

interface PerformanceMetrics {
  http: {
    avgResponseTime: number;
    p95ResponseTime: number;
    p99ResponseTime: number;
    requestRate: number;
    errorRate: number;
  };
  queues: {
    emails: { waiting?: number; active?: number; completed?: number; failed?: number; delayed?: number } | null;
    imageProcessing: { waiting?: number; active?: number; completed?: number; failed?: number; delayed?: number } | null;
    workflowExecution: { waiting?: number; active?: number; completed?: number; failed?: number; delayed?: number } | null;
    dataExport: { waiting?: number; active?: number; completed?: number; failed?: number; delayed?: number } | null;
  };
  timestamp: string;
}

interface DetailedMetrics {
  entities: {
    organizations: { total: number; recent: any[] };
    tenants: { total: number; recent: any[] };
    users: { total: number; recent: any[] };
    forms: { total: number; recent: any[] };
    submissions: { total: number; recent: any[] };
    workflows: { total: number; recent: any[] };
    documents: { total: number; recent: any[] };
    images: { total: number; recent: any[] };
  };
  queues: any;
  http: {
    requestCount: number;
    averageResponseTime: number;
    slowRequests: number;
    errorCount: number;
  };
  timestamp: string;
}

export default function MonitoringDashboard() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [performance, setPerformance] = useState<PerformanceMetrics | null>(null);
  const [metrics, setMetrics] = useState<DetailedMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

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
      const [healthRes, perfRes, metricsRes] = await Promise.all([
        api.get('/system/health'),
        api.get('/system/performance'),
        api.get('/system/metrics')
      ]);

      if (healthRes.data?.data) {
        setHealth(healthRes.data.data);
      }
      if (perfRes.data?.data) {
        setPerformance(perfRes.data.data);
      }
      if (metricsRes.data?.data) {
        setMetrics(metricsRes.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch monitoring data:', error);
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'text-green-600';
      case 'degraded': return 'text-yellow-600';
      case 'critical': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'healthy': return 'bg-green-100';
      case 'degraded': return 'bg-yellow-100';
      case 'critical': return 'bg-red-100';
      default: return 'bg-gray-100';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-gray-900">Monitoring Dashboard</h2>
          <p className="text-muted-foreground mt-2">
            Real-time system health and performance metrics.
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={refreshing}>
          <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="health">Health Checks</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="entities">Entities</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {health && (
            <Card className={getStatusBg(health.overallStatus)}>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Activity className="mr-2 h-5 w-5" />
                  System Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center space-x-4">
                  <div className={`text-4xl font-bold ${getStatusColor(health.overallStatus)}`}>
                    {health.overallStatus.toUpperCase()}
                  </div>
                  <div className="text-sm text-gray-600">
                    Last updated: {new Date(health.timestamp).toLocaleString()}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">HTTP Requests</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.http.requestCount || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {metrics?.http.averageResponseTime.toFixed(2)}ms avg response
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Error Rate</CardTitle>
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${((performance?.http.errorRate || 0) * 100) > 5 ? 'text-red-600' : 'text-green-600'}`}>
                  {((performance?.http.errorRate || 0) * 100).toFixed(2)}%
                </div>
                <p className="text-xs text-muted-foreground">
                  {metrics?.http.errorCount || 0} errors
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Request Rate</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{(performance?.http.requestRate || 0).toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">
                  requests/second
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">P95 Latency</CardTitle>
                <Gauge className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${(performance?.http.p95ResponseTime || 0) > 500 ? 'text-yellow-600' : 'text-green-600'}`}>
                  {performance?.http.p95ResponseTime?.toFixed(0) || 0}ms
                </div>
                <p className="text-xs text-muted-foreground">
                  P95 response time
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {health && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>Service Health</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Database className="mr-2 h-4 w-4" />
                        <span>Database</span>
                      </div>
                      <Badge className={getStatusBg(health.checks.database.status)}>
                        {health.checks.database.connected ? (
                          <>
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            {health.checks.database.status}
                          </>
                        ) : (
                          <>
                            <AlertCircle className="mr-1 h-3 w-3" />
                            {health.checks.database.status}
                          </>
                        )}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Zap className="mr-2 h-4 w-4" />
                        <span>Redis</span>
                      </div>
                      <Badge className={getStatusBg(health.checks.redis.status)}>
                        {health.checks.redis.connected ? (
                          <>
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            {health.checks.redis.status}
                          </>
                        ) : (
                          <>
                            <AlertCircle className="mr-1 h-3 w-3" />
                            {health.checks.redis.status}
                          </>
                        )}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Layers className="mr-2 h-4 w-4" />
                        <span>Queues</span>
                      </div>
                      <Badge className={getStatusBg(health.checks.queues.status)}>
                        {health.checks.queues.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <HardDrive className="mr-2 h-4 w-4" />
                        <span>Storage</span>
                      </div>
                      <Badge className={getStatusBg(health.checks.storage.status)}>
                        {health.checks.storage.accessible ? (
                          <>
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            {health.checks.storage.status}
                          </>
                        ) : (
                          <>
                            <AlertCircle className="mr-1 h-3 w-3" />
                            {health.checks.storage.status}
                          </>
                        )}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Queue Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center">
                          <Mail className="mr-2 h-4 w-4 text-blue-500" />
                          <span className="text-sm">Email Queue</span>
                        </div>
                        <span className="text-sm font-medium">
                          {performance?.queues.emails?.waiting || 0} waiting
                        </span>
                      </div>
                      <Progress value={(performance?.queues.emails?.waiting || 0) / 100} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center">
                          <ImageIcon className="mr-2 h-4 w-4 text-purple-500" />
                          <span className="text-sm">Image Processing</span>
                        </div>
                        <span className="text-sm font-medium">
                          {performance?.queues.imageProcessing?.waiting || 0} waiting
                        </span>
                      </div>
                      <Progress value={(performance?.queues.imageProcessing?.waiting || 0) / 100} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center">
                          <Activity className="mr-2 h-4 w-4 text-green-500" />
                          <span className="text-sm">Workflow Execution</span>
                        </div>
                        <span className="text-sm font-medium">
                          {performance?.queues.workflowExecution?.waiting || 0} waiting
                        </span>
                      </div>
                      <Progress value={(performance?.queues.workflowExecution?.waiting || 0) / 100} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center">
                          <FileText className="mr-2 h-4 w-4 text-orange-500" />
                          <span className="text-sm">Data Export</span>
                        </div>
                        <span className="text-sm font-medium">
                          {performance?.queues.dataExport?.waiting || 0} waiting
                        </span>
                      </div>
                      <Progress value={(performance?.queues.dataExport?.waiting || 0) / 100} />
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="health" className="space-y-6">
          {health && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Database Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span>Status</span>
                      <Badge className={getStatusBg(health.checks.database.status)}>
                        {health.checks.database.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Connected</span>
                      <span>{health.checks.database.connected ? 'Yes' : 'No'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Latency</span>
                      <span>{health.checks.database.latency}ms</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Redis Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span>Status</span>
                      <Badge className={getStatusBg(health.checks.redis.status)}>
                        {health.checks.redis.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Connected</span>
                      <span>{health.checks.redis.connected ? 'Yes' : 'No'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Latency</span>
                      <span>{health.checks.redis.latency}ms</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Queue Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span>Status</span>
                      <Badge className={getStatusBg(health.checks.queues.status)}>
                        {health.checks.queues.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Waiting Jobs</span>
                      <span>{health.checks.queues.waiting}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Failed Jobs</span>
                      <span>{health.checks.queues.failed}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Processing</span>
                      <span>{health.checks.queues.processing}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Storage Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span>Status</span>
                      <Badge className={getStatusBg(health.checks.storage.status)}>
                        {health.checks.storage.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Accessible</span>
                      <span>{health.checks.storage.accessible ? 'Yes' : 'No'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Path</span>
                      <span className="text-sm font-mono">{health.checks.storage.path}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          {performance && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>HTTP Performance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-4 rounded-lg">
                      <div className="text-sm text-gray-500 mb-1">Avg Response Time</div>
                      <div className="text-2xl font-bold">{performance.http.avgResponseTime.toFixed(2)}ms</div>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-lg">
                      <div className="text-sm text-gray-500 mb-1">P95 Response Time</div>
                      <div className="text-2xl font-bold">{performance.http.p95ResponseTime.toFixed(2)}ms</div>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-lg">
                      <div className="text-sm text-gray-500 mb-1">P99 Response Time</div>
                      <div className="text-2xl font-bold">{performance.http.p99ResponseTime.toFixed(2)}ms</div>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-lg">
                      <div className="text-sm text-gray-500 mb-1">Request Rate</div>
                      <div className="text-2xl font-bold">{performance.http.requestRate.toFixed(2)}/s</div>
                    </div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-lg">
                    <div className="text-sm text-gray-500 mb-1">Error Rate</div>
                    <div className={`text-2xl font-bold ${performance.http.errorRate > 0.05 ? 'text-red-600' : 'text-green-600'}`}>
                      {(performance.http.errorRate * 100).toFixed(2)}%
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Queue Performance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {performance.queues.emails && (
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <Mail className="mr-2 h-4 w-4 text-blue-500" />
                        Email Queue
                      </h4>
                      <div className="grid grid-cols-4 gap-4">
                        <div className="bg-blue-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Waiting</div>
                          <div className="text-lg font-bold">{performance.queues.emails.waiting}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Active</div>
                          <div className="text-lg font-bold">{performance.queues.emails.active}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Completed</div>
                          <div className="text-lg font-bold">{performance.queues.emails.completed}</div>
                        </div>
                        <div className="bg-red-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Failed</div>
                          <div className="text-lg font-bold text-red-600">{performance.queues.emails.failed}</div>
                        </div>
                      </div>
                    </div>
                  )}
                  {performance.queues.imageProcessing && (
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <ImageIcon className="mr-2 h-4 w-4 text-purple-500" />
                        Image Processing Queue
                      </h4>
                      <div className="grid grid-cols-4 gap-4">
                        <div className="bg-purple-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Waiting</div>
                          <div className="text-lg font-bold">{performance.queues.imageProcessing.waiting}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Active</div>
                          <div className="text-lg font-bold">{performance.queues.imageProcessing.active}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Completed</div>
                          <div className="text-lg font-bold">{performance.queues.imageProcessing.completed}</div>
                        </div>
                        <div className="bg-red-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Failed</div>
                          <div className="text-lg font-bold text-red-600">{performance.queues.imageProcessing.failed}</div>
                        </div>
                      </div>
                    </div>
                  )}
                  {performance.queues.workflowExecution && (
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <Activity className="mr-2 h-4 w-4 text-green-500" />
                        Workflow Execution Queue
                      </h4>
                      <div className="grid grid-cols-4 gap-4">
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Waiting</div>
                          <div className="text-lg font-bold">{performance.queues.workflowExecution.waiting}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Active</div>
                          <div className="text-lg font-bold">{performance.queues.workflowExecution.active}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Completed</div>
                          <div className="text-lg font-bold">{performance.queues.workflowExecution.completed}</div>
                        </div>
                        <div className="bg-red-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Failed</div>
                          <div className="text-lg font-bold text-red-600">{performance.queues.workflowExecution.failed}</div>
                        </div>
                      </div>
                    </div>
                  )}
                  {performance.queues.dataExport && (
                    <div>
                      <h4 className="font-medium mb-3 flex items-center">
                        <FileText className="mr-2 h-4 w-4 text-orange-500" />
                        Data Export Queue
                      </h4>
                      <div className="grid grid-cols-4 gap-4">
                        <div className="bg-orange-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Waiting</div>
                          <div className="text-lg font-bold">{performance.queues.dataExport.waiting}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Active</div>
                          <div className="text-lg font-bold">{performance.queues.dataExport.active}</div>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Completed</div>
                          <div className="text-lg font-bold">{performance.queues.dataExport.completed}</div>
                        </div>
                        <div className="bg-red-50 p-3 rounded-lg text-center">
                          <div className="text-xs text-gray-500 mb-1">Failed</div>
                          <div className="text-lg font-bold text-red-600">{performance.queues.dataExport.failed}</div>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="entities" className="space-y-6">
          {metrics && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Organizations</CardTitle>
                  <Building className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.organizations.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total organizations
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Tenants</CardTitle>
                  <Globe className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.tenants.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total tenants
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Users</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.users.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total users
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Forms</CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.forms.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total forms
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Submissions</CardTitle>
                  <Activity className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.submissions.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total submissions
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Workflows</CardTitle>
                  <Layers className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.workflows.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total workflows
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Documents</CardTitle>
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.documents.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total documents
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Images</CardTitle>
                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics.entities.images.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Total images
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
