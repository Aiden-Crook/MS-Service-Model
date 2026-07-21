import React from 'react';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { cn } from '@/lib/utils';

// This component renders the avatars
export function CollaborativeSession() {
  const { users, isConnected } = useCollaborativeContext();

  return (
    <div className="flex items-center gap-3 px-3 py-1 bg-white rounded-full border shadow-sm">
      <div className="flex -space-x-2">
        {users.map((user) => (
            <div 
                key={user.id}
                className={cn(
                  "relative w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-xs font-bold text-white transition-transform hover:z-10 hover:scale-110 cursor-help",
                )}
                style={{ backgroundColor: user.color }}
                title={user.name}
            >
                {user.name.charAt(0)}
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-white rounded-full"></span>
            </div>
        ))}
        {users.length === 0 && (
            <div className="w-8 h-8 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center text-xs text-gray-500">
                +
            </div>
        )}
      </div>
      <div className="flex flex-col">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            {isConnected ? 'Live' : 'Connecting...'}
        </span>
        <span className="text-xs font-medium text-gray-900">
            {users.length} Editor{users.length !== 1 ? 's' : ''}
        </span>
      </div>
    </div>
  );
}
