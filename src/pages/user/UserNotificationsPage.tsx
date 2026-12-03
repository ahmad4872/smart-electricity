import React, { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import {
  listUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../../services/firestoreService';
import { NotificationItem } from '../../types';

export const UserNotificationsPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const load = () => {
    if (!firebaseUser) return;
    setLoading(true);
    listUserNotifications(firebaseUser.uid)
      .then((data) => setNotifs(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser]);

  const handleMarkRead = async (item: NotificationItem) => {
    if (!firebaseUser || item.isRead) return;
    await markNotificationAsRead(firebaseUser.uid, item);
    setNotifs((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAllRead = async () => {
    if (!firebaseUser) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsAsRead(firebaseUser.uid, notifs);
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = notifs.filter((n) => !n.isRead).length;

  return (
    <DashboardLayout mode="user" title="Notifications">
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Consumer Inbox</h2>
            <p className="text-xs text-slate-500">
              {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0 self-start"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{markingAll ? 'Updating...' : 'Mark All Read'}</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : notifs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Bell className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">No notifications yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Tariff announcements and account notices from administrators appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifs.map((n) => (
              <div
                key={n.id}
                className={`bg-white border rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  n.isRead ? 'border-slate-200 opacity-80' : 'border-emerald-400'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium mb-1">
                    <span className={n.isRead ? 'text-slate-500' : 'text-emerald-700 font-semibold'}>
                      {n.isRead ? 'Read' : 'Unread'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize text-slate-500">{n.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500">
                      {n.targetUserId === 'ALL' ? 'Broadcast' : 'Direct Notice'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{n.title}</h3>
                  <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                </div>

                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg whitespace-nowrap shrink-0 self-start"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark as Read</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
