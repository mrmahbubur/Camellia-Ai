import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="z-20 px-4 py-2 bg-rose-500/12 border-b border-rose-500/30 text-rose-700 dark:text-rose-200 text-xs flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 text-rose-500 shrink-0" />
      <span>You are currently offline. Saved conversations remain readable; connect to the internet to chat.</span>
    </div>
  );
};
