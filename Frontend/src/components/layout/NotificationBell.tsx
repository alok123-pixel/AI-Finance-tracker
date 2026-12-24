import { Bell, Megaphone, TriangleAlert, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fetchBudgetAlerts } from '../../api/budgets.api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import type { BudgetAlertLogItem } from '../../types/api.types';
import { formatCurrency, formatShortDate } from '../../utils/formatters';

export function NotificationBell() {
  const { user } = useAuth();
  const {
    realtimeAlerts,
    allAnnouncements,
    dashboardRefresh,
    dismissAlert,
  } = useSocket();

  const [open, setOpen] = useState(false);
  const [historyAlerts, setHistoryAlerts] = useState<BudgetAlertLogItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const prevRealtimeLenRef = useRef(0);

  const currency = user?.currency || 'USD';

  useEffect(() => {
    let active = true;
    fetchBudgetAlerts({ limit: 10 })
      .then((res) => {
        if (active) setHistoryAlerts(res.data.alerts);
      })
      .catch(() => {
        // Ignore silent background fetch failures
      });
    return () => {
      active = false;
    };
  }, [dashboardRefresh.count]);

  useEffect(() => {
    const totalLive = realtimeAlerts.length + allAnnouncements.length;
    if (totalLive > prevRealtimeLenRef.current) {
      setUnreadCount((c) => c + (totalLive - prevRealtimeLenRef.current));
    }
    prevRealtimeLenRef.current = totalLive;
  }, [realtimeAlerts.length, allAnnouncements.length]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) setUnreadCount(0);
      return next;
    });
  };

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
        )}
      </button>

      {open && (
        <div className="fintara-card absolute right-0 z-50 mt-2 w-80 overflow-hidden shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
              Alerts &amp; Announcements
            </h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-zinc-400 hover:text-zinc-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-80 divide-y divide-zinc-100 overflow-y-auto">
            {allAnnouncements.map((ann) => (
              <div key={ann.eventId} className="bg-emerald-50/40 px-4 py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                    <Megaphone className="h-3.5 w-3.5 text-emerald-600" />
                    {ann.title}
                  </span>
                  <span className="text-[10px] text-zinc-400">
                    {formatShortDate(ann.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-zinc-600">{ann.message}</p>
              </div>
            ))}

            {realtimeAlerts.map((item) => (
              <div key={item.eventId} className="bg-amber-50/50 px-4 py-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                    <TriangleAlert className="h-3.5 w-3.5 text-amber-600" />
                    {item.alert.budgetLabel} ({item.alert.threshold}%)
                  </span>
                  <button
                    type="button"
                    onClick={() => dismissAlert(item.eventId)}
                    className="text-[11px] text-zinc-400 hover:text-zinc-700"
                  >
                    Dismiss
                  </button>
                </div>
                <p className="mt-1 text-zinc-600">
                  Spent {formatCurrency(item.alert.spentAmount, currency)} of{' '}
                  {formatCurrency(item.alert.limitAmount, currency)} (
                  {item.alert.percentageUsed.toFixed(1)}%)
                </p>
              </div>
            ))}

            {historyAlerts.length === 0 &&
            realtimeAlerts.length === 0 &&
            allAnnouncements.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-zinc-500">
                No budget threshold alerts yet. You&apos;re on track!
              </div>
            ) : (
              historyAlerts.map((log) => (
                <div key={log._id} className="px-4 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-800">
                      {log.categoryId?.name || 'Overall Monthly Budget'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        log.percentageUsed >= 100
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {log.threshold}% Alert
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-500">
                    {formatCurrency(log.spentAmount, currency)} /{' '}
                    {formatCurrency(log.limitAmount, currency)} (
                    {log.percentageUsed.toFixed(1)}%)
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
