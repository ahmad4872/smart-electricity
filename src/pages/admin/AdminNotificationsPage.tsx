import React, { useEffect, useState } from 'react';
import { Bell, Send, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import {
  createNotification,
  deleteNotificationAdmin,
  listAllNotificationsAdmin,
  listAllUsers,
} from '../../services/firestoreService';
import { NotificationItem, UserProfile } from '../../types';

export const AdminNotificationsPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [targetUserId, setTargetUserId] = useState('ALL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<'info' | 'warning' | 'alert' | 'success'>('info');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<NotificationItem | null>(null);

  const load = () => {
    Promise.all([listAllNotificationsAdmin(), listAllUsers()]).then(([n, u]) => {
      setNotifs(n);
      setUsers(u);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firebaseUser || !profile) return;
    if (title.trim().length < 2) return setError('Notification title is required.');
    if (message.trim().length < 2) return setError('Notification message is required.');

    setSending(true);
    try {
      await createNotification(
        { targetUserId, title, message, type },
        firebaseUser.uid,
        profile.email
      );
      setTitle('');
      setMessage('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send notification.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !firebaseUser || !profile) return;
    await deleteNotificationAdmin(confirmDelete.id, firebaseUser.uid, profile.email);
    setConfirmDelete(null);
    load();
  };

  return (
    <DashboardLayout mode="admin" title="Notifications Management">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Dispatch Notification</h2>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={handleSend} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Recipient
              </label>
              <select
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              >
                <option value="ALL">All Consumers (Broadcast)</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Alert Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'info' | 'warning' | 'alert' | 'success')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              >
                <option value="info">Information</option>
                <option value="success">Confirmation / Update</option>
                <option value="warning">Tariff Warning</option>
                <option value="alert">Urgent Feeder Alert</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Updated PKR Tariff Guidelines"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Message *
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write notification message for consumers..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Sending...' : 'Send Notification'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Sent Notifications</h2>
          {notifs.length === 0 ? (
            <div className="py-12 text-center">
              <Bell className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No notifications sent yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {notifs.map((n) => (
                <div
                  key={n.id}
                  className="p-4 border border-slate-200 rounded-xl flex items-start justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                      <span className="font-semibold text-slate-800 uppercase">{n.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Target: {n.targetUserId === 'ALL' ? 'All Consumers' : n.targetUserId}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(n)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-md shrink-0"
                    title="Delete notification"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Notification?</h3>
            <p className="text-sm text-slate-600 mb-5">
              Remove <strong>{confirmDelete.title}</strong>?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
