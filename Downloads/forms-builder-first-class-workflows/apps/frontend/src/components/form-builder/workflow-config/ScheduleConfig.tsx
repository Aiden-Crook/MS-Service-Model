import React, { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Clock, Calendar } from 'lucide-react';

interface ScheduleConfigProps {
  value: { cron: string; timezone: string };
  onChange: (value: { cron: string; timezone: string }) => void;
}

export function ScheduleConfig({ value, onChange }: ScheduleConfigProps) {
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('daily');
  const [time, setTime] = useState('09:00');
  const [dayOfWeek, setDayOfWeek] = useState('1'); // 1 = Monday
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [customCron, setCustomCron] = useState(value?.cron || '0 9 * * *');
  const [timezone, setTimezone] = useState(value?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone);

  // Initialize state from prop value if present
  useEffect(() => {
    if (value?.cron) {
      // Simple heuristic to detect frequency
      const parts = value.cron.split(' ');
      if (parts.length >= 5) {
        if (parts[0] === '0' && parts[1] && parts[2] === '*' && parts[3] === '*' && parts[4] === '*') {
          setFrequency('daily');
          setTime(`${parts[1].padStart(2, '0')}:${parts[0].padStart(2, '0')}`); // Assuming cron is minute hour ...
        } else if (parts[2] === '*' && parts[3] === '*' && parts[4] !== '*') {
          setFrequency('weekly');
          // parts[1] is hour, parts[0] is minute
           // setTime...
        }
        // ... more parsing logic could go here, but keep it simple for now
        // If complex, default to custom
      }
    }
  }, []); // Run once on mount

  // Update cron when UI controls change
  useEffect(() => {
    if (frequency === 'custom') return;

    const [hour, minute] = time.split(':');
    let newCron = '';

    switch (frequency) {
      case 'daily':
        newCron = `${minute || '0'} ${hour || '9'} * * *`;
        break;
      case 'weekly':
        newCron = `${minute || '0'} ${hour || '9'} * * ${dayOfWeek}`;
        break;
      case 'monthly':
        newCron = `${minute || '0'} ${hour || '9'} ${dayOfMonth} * *`;
        break;
    }

    if (newCron && newCron !== value?.cron) {
      onChange({ cron: newCron, timezone });
    }
  }, [frequency, time, dayOfWeek, dayOfMonth, timezone]);

  const handleCustomCronChange = (cron: string) => {
    setCustomCron(cron);
    onChange({ cron, timezone });
  };

  const handleTimezoneChange = (tz: string) => {
    setTimezone(tz);
    onChange({ cron: frequency === 'custom' ? customCron : value.cron, timezone: tz });
  };

  return (
    <div className="space-y-4 p-4 border rounded-md bg-white">
      <div className="grid gap-2">
        <Label>Frequency</Label>
        <Select value={frequency} onValueChange={(val: any) => setFrequency(val)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
            <SelectItem value="custom">Custom (CRON)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {frequency !== 'custom' && (
        <div className="grid gap-2">
          <Label>Time</Label>
          <div className="relative">
            <Clock className="absolute left-2 top-2.5 h-4 w-4 text-gray-500" />
            <Input 
              type="time" 
              value={time} 
              onChange={(e) => setTime(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
      )}

      {frequency === 'weekly' && (
        <div className="grid gap-2">
          <Label>Day of Week</Label>
          <Select value={dayOfWeek} onValueChange={setDayOfWeek}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Monday</SelectItem>
              <SelectItem value="2">Tuesday</SelectItem>
              <SelectItem value="3">Wednesday</SelectItem>
              <SelectItem value="4">Thursday</SelectItem>
              <SelectItem value="5">Friday</SelectItem>
              <SelectItem value="6">Saturday</SelectItem>
              <SelectItem value="0">Sunday</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {frequency === 'monthly' && (
        <div className="grid gap-2">
          <Label>Day of Month</Label>
          <div className="relative">
            <Calendar className="absolute left-2 top-2.5 h-4 w-4 text-gray-500" />
            <Input 
              type="number" 
              min="1" 
              max="31" 
              value={dayOfMonth} 
              onChange={(e) => setDayOfMonth(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
      )}

      {frequency === 'custom' && (
        <div className="grid gap-2">
          <Label>Cron Expression</Label>
          <Input 
            value={customCron} 
            onChange={(e) => handleCustomCronChange(e.target.value)} 
            placeholder="* * * * *"
            className="font-mono"
          />
          <p className="text-xs text-gray-500">
            Format: minute hour day(month) month day(week)
          </p>
        </div>
      )}

      <div className="grid gap-2">
        <Label>Timezone</Label>
        <Select value={timezone} onValueChange={handleTimezoneChange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="UTC">UTC</SelectItem>
            <SelectItem value="America/New_York">Eastern Time (US & Canada)</SelectItem>
            <SelectItem value="America/Los_Angeles">Pacific Time (US & Canada)</SelectItem>
            <SelectItem value="Europe/London">London</SelectItem>
            <SelectItem value="Australia/Sydney">Sydney</SelectItem>
             {/* Add more common timezones as needed or use a full list */}
          </SelectContent>
        </Select>
      </div>
      
      {frequency !== 'custom' && (
         <div className="text-xs text-gray-400 font-mono mt-2">
            Generated Cron: {value.cron}
         </div>
      )}
    </div>
  );
}
