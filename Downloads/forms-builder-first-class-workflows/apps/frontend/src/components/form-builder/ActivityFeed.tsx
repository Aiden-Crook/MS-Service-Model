'use client';

import { useState, useEffect, useMemo } from 'react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { formatDistanceToNow } from '@/utils/date';
import { 
  Activity, 
  Plus, 
  Trash2, 
  Edit, 
  Copy, 
  Move,
  User,
  Clock,
  Filter
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';

interface ActivityEvent {
  id: string;
  type: 'add' | 'delete' | 'update' | 'duplicate' | 'move';
  elementType: 'page' | 'section' | 'column' | 'field';
  elementName: string;
  userId: number | null;
  userName: string;
  userColor?: string;
  timestamp: Date;
  details?: string;
}

export function ActivityFeed() {
  const { state } = useFormBuilder();
  const { users, myId } = useCollaborativeContext();
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [filter, setFilter] = useState<'all' | 'me' | 'others'>('all');
  const [isExpanded, setIsExpanded] = useState(false);

  // Track schema changes and generate activity events
  useEffect(() => {
    // This is a simplified version - in production, you'd track actual changes
    // through the reducer or a middleware
    const schemaString = JSON.stringify(state.schema);
    
    // For demo purposes, we'll just track when schema changes
    // In a real implementation, you'd parse the actual changes
    
  }, [state.schema]);

  // Generate mock activities for demonstration
  // In production, these would come from actual change tracking
  const mockActivities = useMemo((): ActivityEvent[] => {
    const events: ActivityEvent[] = [];
    const now = new Date();

    // Add some sample activities based on current schema
    state.schema.pages.forEach((page, pageIndex) => {
      page.sections.forEach((section, sectionIndex) => {
        section.columns.forEach((column, columnIndex) => {
          column.fields.forEach((field, fieldIndex) => {
            const user = users[fieldIndex % users.length] || { id: myId, name: 'You', color: '#3b82f6' };
            
            events.push({
              id: `${field.id}-created`,
              type: 'add',
              elementType: 'field',
              elementName: field.label || field.name,
              userId: user.id,
              userName: user.name,
              userColor: user.color,
              timestamp: new Date(now.getTime() - (fieldIndex * 60000)), // Stagger times
              details: `Added to ${section.title || section.name}`,
            });
          });
        });
      });
    });

    return events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 50);
  }, [state.schema, users, myId]);

  const filteredActivities = useMemo(() => {
    if (filter === 'all') return mockActivities;
    if (filter === 'me') return mockActivities.filter(a => a.userId === myId);
    return mockActivities.filter(a => a.userId !== myId);
  }, [mockActivities, filter, myId]);

  const getActivityIcon = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'add':
        return <Plus className="h-4 w-4" />;
      case 'delete':
        return <Trash2 className="h-4 w-4" />;
      case 'update':
        return <Edit className="h-4 w-4" />;
      case 'duplicate':
        return <Copy className="h-4 w-4" />;
      case 'move':
        return <Move className="h-4 w-4" />;
    }
  };

  const getActivityColor = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'add':
        return 'bg-green-100 text-green-700';
      case 'delete':
        return 'bg-red-100 text-red-700';
      case 'update':
        return 'bg-blue-100 text-blue-700';
      case 'duplicate':
        return 'bg-purple-100 text-purple-700';
      case 'move':
        return 'bg-yellow-100 text-yellow-700';
    }
  };

  const getActivityText = (activity: ActivityEvent) => {
    const action = {
      add: 'added',
      delete: 'deleted',
      update: 'updated',
      duplicate: 'duplicated',
      move: 'moved',
    }[activity.type];

    return `${action} ${activity.elementType} "${activity.elementName}"`;
  };

  if (!isExpanded) {
    return (
      <button
        onClick={() => setIsExpanded(true)}
        className="fixed top-20 right-4 bg-white border-2 border-gray-300 rounded-lg shadow-lg px-4 py-2 hover:shadow-xl transition-all z-40 flex items-center space-x-2"
      >
        <Activity className="h-4 w-4 text-blue-600" />
        <span className="text-sm font-medium">Activity</span>
        {filteredActivities.length > 0 && (
          <span className="bg-blue-600 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
            {filteredActivities.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed top-16 right-4 w-80 bg-white border-2 border-gray-300 rounded-lg shadow-xl z-40 flex flex-col max-h-[600px]">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Activity className="h-5 w-5 text-blue-600" />
          <h3 className="font-semibold text-gray-900">Activity Feed</h3>
        </div>
        <button
          onClick={() => setIsExpanded(false)}
          className="text-gray-400 hover:text-gray-600"
        >
          ×
        </button>
      </div>

      {/* Filter */}
      <div className="p-3 border-b border-gray-200 flex items-center space-x-2">
        <Filter className="h-4 w-4 text-gray-500" />
        <div className="flex space-x-1">
          <Button
            size="sm"
            variant={filter === 'all' ? 'default' : 'ghost'}
            onClick={() => setFilter('all')}
            className="h-7 text-xs"
          >
            All
          </Button>
          <Button
            size="sm"
            variant={filter === 'me' ? 'default' : 'ghost'}
            onClick={() => setFilter('me')}
            className="h-7 text-xs"
          >
            Me
          </Button>
          <Button
            size="sm"
            variant={filter === 'others' ? 'default' : 'ghost'}
            onClick={() => setFilter('others')}
            className="h-7 text-xs"
          >
            Others
          </Button>
        </div>
      </div>

      {/* Activity List */}
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-3">
          {filteredActivities.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Activity className="h-12 w-12 mx-auto mb-2 text-gray-300" />
              <p className="text-sm">No activity yet</p>
            </div>
          ) : (
            filteredActivities.map((activity) => (
              <div
                key={activity.id}
                className="flex space-x-3 p-2 rounded-lg hover:bg-gray-50 transition-colors"
              >
                {/* Icon */}
                <div className={cn('p-2 rounded-lg flex-shrink-0', getActivityColor(activity.type))}>
                  {getActivityIcon(activity.type)}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-2 min-w-0">
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: activity.userColor || '#3b82f6' }}
                      />
                      <span className="text-sm font-medium text-gray-900 truncate">
                        {activity.userName}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1 text-xs text-gray-500 flex-shrink-0 ml-2">
                      <Clock className="h-3 w-3" />
                      <span>{formatDistanceToNow(activity.timestamp, { addSuffix: true })}</span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    {getActivityText(activity)}
                  </p>
                  {activity.details && (
                    <p className="text-xs text-gray-500 mt-1">{activity.details}</p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="p-3 border-t border-gray-200 text-center">
        <p className="text-xs text-gray-500">
          Showing {filteredActivities.length} recent {filteredActivities.length === 1 ? 'activity' : 'activities'}
        </p>
      </div>
    </div>
  );
}
