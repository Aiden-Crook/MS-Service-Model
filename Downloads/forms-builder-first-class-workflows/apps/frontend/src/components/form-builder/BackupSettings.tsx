import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from '@/utils/date';
import { formsApi } from '@/lib/forms-api';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n-context';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Loader2, Trash2, Download } from 'lucide-react';

const getScheduleSchema = (t: (key: string) => string) => z.object({
  isEnabled: z.boolean(),
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  dayOfWeek: z.string().optional(), // Converted to number before submit
  dayOfMonth: z.string().optional(), // Converted to number before submit
  time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, t('invalid_time_format')),
});

type ScheduleFormValues = z.infer<ReturnType<typeof getScheduleSchema>>;

interface BackupSettingsProps {
  formId: string;
}

export function BackupSettings({ formId }: BackupSettingsProps) {
  const { toast } = useToast();
  const { t } = useI18n();
  const [backups, setBackups] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const scheduleSchema = React.useMemo(() => getScheduleSchema(t), [t]);

  const form = useForm<ScheduleFormValues>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      isEnabled: true,
      frequency: 'daily',
      time: '00:00',
      dayOfWeek: undefined,
      dayOfMonth: undefined,
    },
  });

  const frequency = form.watch('frequency');

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [backupsData, scheduleData] = await Promise.all([
        formsApi.getBackups(formId),
        formsApi.getBackupSchedule(formId),
      ]);

      setBackups(backupsData);

      if (scheduleData) {
        form.reset({
          isEnabled: scheduleData.isEnabled,
          frequency: scheduleData.frequency,
          time: scheduleData.time,
          dayOfWeek: scheduleData.dayOfWeek?.toString(),
          dayOfMonth: scheduleData.dayOfMonth?.toString(),
        });
      }
    } catch (error) {
      console.error('Failed to load backup data:', error);
      toast({
        title: t('error'),
        description: t('backup_load_error'),
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (formId) {
      loadData();
    }
  }, [formId]);

  const onSubmit = async (values: ScheduleFormValues) => {
    try {
      const scheduleData = {
        ...values,
        dayOfWeek: values.dayOfWeek ? parseInt(values.dayOfWeek) : undefined,
        dayOfMonth: values.dayOfMonth ? parseInt(values.dayOfMonth) : undefined,
      };
      
      await formsApi.updateBackupSchedule(formId, scheduleData);
      
      toast({
        title: t('success'),
        description: t('backup_schedule_updated'),
      });
    } catch (error) {
      toast({
        title: t('error'),
        description: t('backup_schedule_update_error'),
        variant: 'destructive',
      });
    }
  };

  const handleCreateBackup = async () => {
    setIsCreating(true);
    try {
      await formsApi.createBackup(formId);
      toast({
        title: t('success'),
        description: t('backup_created_success'),
      });
      loadData();
    } catch (error) {
      toast({
        title: t('error'),
        description: t('backup_create_error'),
        variant: 'destructive',
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteBackup = async (backupId: string) => {
    if (!confirm(t('delete_backup_confirm'))) return;
    
    try {
      await formsApi.deleteBackup(formId, backupId);
      setBackups(backups.filter(b => b.id !== backupId));
      toast({
        title: t('success'),
        description: t('backup_deleted_success'),
      });
    } catch (error) {
      toast({
        title: t('error'),
        description: t('backup_delete_error'),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4 border rounded-lg p-4">
        <h3 className="text-lg font-medium">{t('backup_schedule_title')}</h3>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="isEnabled"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>{t('enable_automated_backups')}</FormLabel>
                    <FormDescription>
                      {t('automated_backups_desc')}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="frequency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('frequency_label')}</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('frequency_placeholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="daily">{t('freq_daily')}</SelectItem>
                        <SelectItem value="weekly">{t('freq_weekly')}</SelectItem>
                        <SelectItem value="monthly">{t('freq_monthly')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('time_24h')}</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {frequency === 'weekly' && (
              <FormField
                control={form.control}
                name="dayOfWeek"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('day_of_week')}</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('day_placeholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="0">{t('day_sunday')}</SelectItem>
                        <SelectItem value="1">{t('day_monday')}</SelectItem>
                        <SelectItem value="2">{t('day_tuesday')}</SelectItem>
                        <SelectItem value="3">{t('day_wednesday')}</SelectItem>
                        <SelectItem value="4">{t('day_thursday')}</SelectItem>
                        <SelectItem value="5">{t('day_friday')}</SelectItem>
                        <SelectItem value="6">{t('day_saturday')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {frequency === 'monthly' && (
              <FormField
                control={form.control}
                name="dayOfMonth"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('day_of_month')}</FormLabel>
                    <FormControl>
                      <Input type="number" min="1" max="31" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <Button type="submit">{t('save_schedule')}</Button>
          </form>
        </Form>
      </div>

      <div className="space-y-4 border rounded-lg p-4">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-medium">{t('backup_history_title')}</h3>
          <Button onClick={handleCreateBackup} disabled={isCreating}>
            {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('create_backup_now')}
          </Button>
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('table_date')}</TableHead>
                <TableHead>{t('table_size')}</TableHead>
                <TableHead>{t('table_created_by')}</TableHead>
                <TableHead className="text-right">{t('table_actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {backups.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    {t('no_backups_found')}
                  </TableCell>
                </TableRow>
              ) : (
                backups.map((backup) => (
                  <TableRow key={backup.id}>
                    <TableCell>{format(new Date(backup.createdAt), 'PPP p')}</TableCell>
                    <TableCell>{(backup.size / 1024).toFixed(2)} KB</TableCell>
                    <TableCell>{backup.createdBy || t('system_user')}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteBackup(backup.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
