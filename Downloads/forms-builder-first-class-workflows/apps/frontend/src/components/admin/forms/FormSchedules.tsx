import { useState, useEffect } from 'react';
import { formsApi, FormSchedule, CreateScheduleRequest } from '@/lib/forms-service';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Edit2, Clock, Calendar, Play } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { format } from '@/utils/date';

interface FormSchedulesProps {
  formId: string;
}

export function FormSchedules({ formId }: FormSchedulesProps) {
  const [schedules, setSchedules] = useState<FormSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<FormSchedule | null>(null);
  const [jsonInput, setJsonInput] = useState('{}');
  const { toast } = useToast();

  // Form State
  const [formData, setFormData] = useState<CreateScheduleRequest>({
    name: '',
    frequency: 'daily',
    time: '09:00',
    cronExpression: '',
    dayOfWeek: 1,
    dayOfMonth: 1,
    isEnabled: true,
    data: {}
  });

  const loadSchedules = async () => {
    try {
      setLoading(true);
      const data = await formsApi.getFormSchedules(formId);
      setSchedules(data);
    } catch (error) {
      console.error('Failed to load schedules:', error);
      toast({
        title: 'Error',
        description: 'Failed to load schedules',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedules();
  }, [formId]);

  const handleOpenDialog = (schedule?: FormSchedule) => {
    if (schedule) {
      setEditingSchedule(schedule);
      const data = schedule.data || {};
      setFormData({
        name: schedule.name || '',
        frequency: schedule.frequency,
        time: schedule.time || '09:00',
        cronExpression: schedule.cronExpression || '',
        dayOfWeek: schedule.dayOfWeek || 1,
        dayOfMonth: schedule.dayOfMonth || 1,
        isEnabled: schedule.isEnabled,
        data: data
      });
      setJsonInput(JSON.stringify(data, null, 2));
    } else {
      setEditingSchedule(null);
      setFormData({
        name: '',
        frequency: 'daily',
        time: '09:00',
        cronExpression: '',
        dayOfWeek: 1,
        dayOfMonth: 1,
        isEnabled: true,
        data: {}
      });
      setJsonInput('{\n  \n}');
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    try {
      let parsedData = {};
      try {
        parsedData = JSON.parse(jsonInput);
      } catch (e) {
        toast({
          title: 'Invalid JSON',
          description: 'Please fix the JSON data format in Default Submission Data.',
          variant: 'destructive',
        });
        return;
      }

      const dataToSave = { ...formData, data: parsedData };

      if (editingSchedule) {
        await formsApi.updateFormSchedule(editingSchedule.id, dataToSave);
        toast({ title: 'Success', description: 'Schedule updated successfully' });
      } else {
        await formsApi.createFormSchedule(formId, dataToSave);
        toast({ title: 'Success', description: 'Schedule created successfully' });
      }
      setIsDialogOpen(false);
      loadSchedules();
    } catch (error) {
      console.error('Failed to save schedule:', error);
      toast({
        title: 'Error',
        description: 'Failed to save schedule',
        variant: 'destructive',
      });
    }
  };

  const isValidJson = (str: string) => {
    try {
      JSON.parse(str);
      return true;
    } catch (e) {
      return false;
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this schedule?')) return;
    try {
      await formsApi.deleteFormSchedule(id);
      toast({ title: 'Success', description: 'Schedule deleted successfully' });
      loadSchedules();
    } catch (error) {
      console.error('Failed to delete schedule:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete schedule',
        variant: 'destructive',
      });
    }
  };

  const toggleEnabled = async (schedule: FormSchedule, enabled: boolean) => {
    try {
      await formsApi.updateFormSchedule(schedule.id, { isEnabled: enabled });
      // Optimistic update
      setSchedules(schedules.map(s => s.id === schedule.id ? { ...s, isEnabled: enabled } : s));
      toast({ title: 'Success', description: `Schedule ${enabled ? 'enabled' : 'disabled'}` });
    } catch (error) {
      console.error('Failed to toggle schedule:', error);
      toast({
        title: 'Error',
        description: 'Failed to update schedule',
        variant: 'destructive',
      });
      loadSchedules(); // Revert
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-lg font-medium text-gray-900">Form Schedules</h2>
          <p className="text-sm text-gray-500">Automatically submit this form on a recurring schedule.</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="w-4 h-4 mr-2" />
          Add Schedule
        </Button>
      </div>

      <div className="bg-white shadow-sm border rounded-md overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Next Run</TableHead>
              <TableHead>Last Run</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedules.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                  No schedules found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              schedules.map((schedule) => (
                <TableRow key={schedule.id}>
                  <TableCell className="font-medium">
                    {schedule.name || 'Untitled Schedule'}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-gray-400" />
                      <span className="capitalize">{schedule.frequency}</span>
                      <span className="text-gray-500 text-sm">
                        {schedule.frequency === 'daily' && `at ${schedule.time}`}
                        {schedule.frequency === 'weekly' && `on ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][schedule.dayOfWeek || 0]} at ${schedule.time}`}
                        {schedule.frequency === 'monthly' && `on day ${schedule.dayOfMonth} at ${schedule.time}`}
                        {schedule.frequency === 'cron' && `(${schedule.cronExpression})`}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {schedule.nextRun ? format(new Date(schedule.nextRun), 'PP p') : 'Never'}
                  </TableCell>
                  <TableCell>
                    {schedule.lastRun ? format(new Date(schedule.lastRun), 'PP p') : 'Never'}
                  </TableCell>
                  <TableCell>
                    <Switch 
                      checked={schedule.isEnabled} 
                      onCheckedChange={(checked) => toggleEnabled(schedule, checked)} 
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(schedule)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(schedule.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Sheet open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <SheetContent side="right" className="w-[550px] max-w-[95vw] sm:max-w-[550px] p-6">
          <SheetHeader>
            <SheetTitle>{editingSchedule ? 'Edit Schedule' : 'Create Schedule'}</SheetTitle>
            <SheetDescription>
              Configure when this form should be automatically submitted.
            </SheetDescription>
          </SheetHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Schedule Name</Label>
              <Input 
                id="name" 
                value={formData.name} 
                onChange={(e) => setFormData({...formData, name: e.target.value})} 
                placeholder="e.g. Daily Report"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="frequency">Frequency</Label>
              <Select 
                value={formData.frequency} 
                onValueChange={(val) => setFormData({...formData, frequency: val})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="cron">Custom (Cron)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.frequency === 'cron' ? (
               <div className="grid gap-2">
                 <Label htmlFor="cron">Cron Expression</Label>
                 <div className="flex gap-2">
                   <Input 
                     id="cron" 
                     value={formData.cronExpression} 
                     onChange={(e) => setFormData({...formData, cronExpression: e.target.value})} 
                     placeholder="* * * * *"
                     className="font-mono"
                   />
                   <Select
                     onValueChange={(val) => setFormData({...formData, cronExpression: val})}
                   >
                     <SelectTrigger className="w-[180px]">
                       <SelectValue placeholder="Common Patterns" />
                     </SelectTrigger>
                     <SelectContent>
                       <SelectItem value="* * * * *">Every Minute</SelectItem>
                       <SelectItem value="*/5 * * * *">Every 5 Minutes</SelectItem>
                       <SelectItem value="*/15 * * * *">Every 15 Minutes</SelectItem>
                       <SelectItem value="*/30 * * * *">Every 30 Minutes</SelectItem>
                       <SelectItem value="0 * * * *">Hourly</SelectItem>
                       <SelectItem value="0 */6 * * *">Every 6 Hours</SelectItem>
                       <SelectItem value="0 */12 * * *">Every 12 Hours</SelectItem>
                     </SelectContent>
                   </Select>
                 </div>
                 <p className="text-xs text-gray-500">Format: minute hour day-of-month month day-of-week</p>
               </div>
            ) : (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="time">Time</Label>
                  <Input 
                    id="time" 
                    type="time" 
                    value={formData.time} 
                    onChange={(e) => setFormData({...formData, time: e.target.value})} 
                  />
                </div>

                {formData.frequency === 'weekly' && (
                  <div className="grid gap-2">
                    <Label htmlFor="dayOfWeek">Day of Week</Label>
                    <Select 
                      value={formData.dayOfWeek?.toString()} 
                      onValueChange={(val) => setFormData({...formData, dayOfWeek: parseInt(val)})}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Sunday</SelectItem>
                        <SelectItem value="1">Monday</SelectItem>
                        <SelectItem value="2">Tuesday</SelectItem>
                        <SelectItem value="3">Wednesday</SelectItem>
                        <SelectItem value="4">Thursday</SelectItem>
                        <SelectItem value="5">Friday</SelectItem>
                        <SelectItem value="6">Saturday</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {formData.frequency === 'monthly' && (
                  <div className="grid gap-2">
                    <Label htmlFor="dayOfMonth">Day of Month</Label>
                    <Select 
                      value={formData.dayOfMonth?.toString()} 
                      onValueChange={(val) => setFormData({...formData, dayOfMonth: parseInt(val)})}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                          <SelectItem key={day} value={day.toString()}>{day}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </>
            )}

            <div className="grid gap-2">
                 <div className="flex justify-between">
                     <Label htmlFor="data">Default Submission Data (JSON)</Label>
                     <span className={`text-xs ${isValidJson(jsonInput) ? 'text-green-600' : 'text-red-500'}`}>
                         {isValidJson(jsonInput) ? 'Valid JSON' : 'Invalid JSON'}
                     </span>
                 </div>
                 <Textarea 
                   id="data" 
                   value={jsonInput} 
                   onChange={(e) => setJsonInput(e.target.value)} 
                   placeholder={`{\n  "field": "value"\n}`}
                   className="font-mono text-xs h-32"
                 />
                 <p className="text-xs text-gray-500">Enter JSON data to pre-fill the submission. This data will be sent with every scheduled submission.</p>
            </div>
          </div>

          <SheetFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit}>Save Schedule</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
