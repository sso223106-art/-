import React from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = React.useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  React.useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="shrink-0 px-3 sm:px-5 py-1.5 bg-[#3a2a14] border-b border-[#ffbf47]/40 text-[#ffd98a] text-xs flex items-center justify-center gap-2"
      dir="rtl"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>وضع بدون إنترنت — المونتاج والتصدير يعملان بشكل طبيعي، والكابشن التلقائي فقط يحتاج اتصالاً.</span>
    </div>
  );
}
