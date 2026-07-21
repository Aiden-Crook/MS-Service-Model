import React, { useEffect, useState, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line
} from 'recharts';
import { formsApi } from '@/lib/forms-service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, TrendingUp, Users, CheckCircle, Clock, Calendar } from 'lucide-react';
import { format, subDays, isSameDay, parseISO, startOfDay, endOfDay } from '@/utils/date';
import { useFeatures } from '@/hooks/useFeatures';
import { Lock } from 'lucide-react';

interface FormAnalyticsProps {
  formId: string;
}

export function FormAnalytics({ formId }: FormAnalyticsProps) {
  const { isEnabled, logUsage } = useFeatures();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isEnabled('advanced-analytics')) {
      logUsage('advanced-analytics', 'view_dashboard', { formId });
    }
  }, [isEnabled, formId]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // Fetch up to 10,000 submissions for analytics to ensure accurate stats
        const response = await formsApi.getFormSubmissions(formId, { limit: 10000 });
        const data = Array.isArray(response.data) ? response.data : [];
        setSubmissions(data);
      } catch (error) {
        console.error('Failed to fetch submissions:', error);
      } finally {
        setLoading(false);
      }
    };

    if (formId) {
      fetchData();
    }
  }, [formId]);

  // --- Analytics Computations ---
  const safeSubmissions = useMemo(() => Array.isArray(submissions) ? submissions : [], [submissions]);

  const summaryStats = useMemo(() => {
    const total = safeSubmissions.length;
    const approved = safeSubmissions.filter(s => s.status === 'APPROVED').length;
    const rejected = safeSubmissions.filter(s => s.status === 'REJECTED').length;
    const pending = safeSubmissions.filter(s => s.status === 'PENDING_APPROVAL' || s.status === 'SUBMITTED').length;
    
    // Calculate completion rate (mocked since we don't track views yet)
    // Assuming 10% drop off for demonstration if we don't have view data
    const completionRate = total > 0 ? 100 : 0; 

    return { total, approved, rejected, pending, completionRate };
  }, [safeSubmissions]);

  const timelineData = useMemo(() => {
    // Last 7 days
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const date = subDays(new Date(), i);
      const count = safeSubmissions.filter(s => isSameDay(parseISO(s.submittedAt), date)).length;
      data.push({
        date: format(date, 'MMM dd'),
        submissions: count
      });
    }
    return data;
  }, [safeSubmissions]);

  const statusData = useMemo(() => {
    return [
      { name: 'Approved', value: summaryStats.approved, color: '#22c55e' }, // green-500
      { name: 'Rejected', value: summaryStats.rejected, color: '#ef4444' }, // red-500
      { name: 'Pending', value: summaryStats.pending, color: '#f59e0b' },   // amber-500
    ].filter(d => d.value > 0);
  }, [summaryStats]);

  // Mock hourly distribution (real data would parse timestamps)
  const hourlyData = useMemo(() => {
    const hours = new Array(24).fill(0);
    safeSubmissions.forEach(s => {
      const hour = parseISO(s.submittedAt).getHours();
      hours[hour]++;
    });
    return hours.map((count, i) => ({
      hour: `${i}:00`,
      count
    }));
  }, [safeSubmissions]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!isEnabled('advanced-analytics')) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
        <div className="bg-white p-4 rounded-full shadow-sm mb-4">
          <Lock className="h-8 w-8 text-gray-400" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900">Advanced Analytics Restricted</h3>
        <p className="text-sm text-gray-500 mt-2 max-w-xs mx-auto">
          Detailed insights, trends, and distribution charts are only available on professional plans.
        </p>
      </div>
    );
  }

  if (safeSubmissions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
        <TrendingUp className="h-12 w-12 text-gray-300 mb-4" />
        <h3 className="text-lg font-medium text-gray-900">No Analytics Available</h3>
        <p className="text-sm text-gray-500 mt-2">
          Once you receive submissions, charts and insights will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Key Metrics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Submissions</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summaryStats.total}</div>
            <p className="text-xs text-muted-foreground">Lifetime total</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summaryStats.approved}</div>
            <p className="text-xs text-muted-foreground">
              {((summaryStats.approved / summaryStats.total) * 100).toFixed(1)}% rate
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Action</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summaryStats.pending}</div>
            <p className="text-xs text-muted-foreground">Require attention</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Peak Activity</CardTitle>
            <Calendar className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {timelineData.reduce((max, curr) => curr.submissions > max.submissions ? curr : max, timelineData[0]).date}
            </div>
            <p className="text-xs text-muted-foreground">Busiest day (last 7 days)</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Area */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Submission Volume</CardTitle>
            <CardDescription>Daily submissions over the last 7 days</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={timelineData}>
                <XAxis 
                  dataKey="date" 
                  stroke="#888888" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false} 
                />
                <YAxis 
                  stroke="#888888" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false} 
                  tickFormatter={(value) => `${value}`} 
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                />
                <Bar dataKey="submissions" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Status Distribution</CardTitle>
            <CardDescription>Current status of all submissions</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={350}>
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
      
      <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Hourly Activity</CardTitle>
            <CardDescription>When are users submitting forms?</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={hourlyData}>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis 
                  dataKey="hour" 
                  stroke="#888888" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false}
                  interval={3} 
                />
                <YAxis 
                  stroke="#888888" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false} 
                />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#8b5cf6" strokeWidth={2} dot={false} activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
    </div>
  );
}
