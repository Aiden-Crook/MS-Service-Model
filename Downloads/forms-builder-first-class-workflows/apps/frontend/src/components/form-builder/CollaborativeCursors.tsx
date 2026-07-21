import React from 'react';
import { useCollaborativeContext } from '@/lib/collaborative-context';

export function CollaborativeCursors() {
  const { users, isConnected, myId } = useCollaborativeContext();

  if (!isConnected) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {users
        .filter(user => user.id !== myId)
        .map((user) => {
        if (!user.cursor) return null;
        
        return (
          <div
            key={user.id}
            className="absolute transition-all duration-100 ease-linear"
            style={{
              left: user.cursor.x,
              top: user.cursor.y,
            }}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="currentColor"
              style={{ color: user.color }}
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M3 3L10.07 19.97L12.58 12.58L19.97 10.07L3 3Z"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div
              className="ml-3 mt-1 px-2 py-0.5 text-xs text-white rounded-md shadow-md whitespace-nowrap font-medium"
              style={{ backgroundColor: user.color }}
            >
              {user.name}
            </div>
          </div>
        );
      })}
    </div>
  );
}
