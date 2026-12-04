import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, Clock, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/utils/apiConfig';
import { cn, getPageNumbers } from '../../lib/utils/utils';
import PageLoader from '../../components/common/PageLoader';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

const PAGE_SIZE = 20;

const NotificationHistory = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [requestedPage, setRequestedPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const historyHeading = useRef(null);
  const snapshot = useRef(null);
  const navigate = useNavigate();
  const { page = 1, total = 0, totalPages = 1 } = pagination || {};
  const pageNumbers = totalPages <= 7
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : getPageNumbers(page, totalPages);
  const pagingDisabled = loading || markingAll;

  useEffect(() => {
    const controller = new AbortController();
    const fetchNotifications = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const { data } = await api.get('/notifications', {
          params: { limit: PAGE_SIZE, page: requestedPage, snapshot: snapshot.current },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!data.success || !data.pagination) {
          setLoadError(true);
          return;
        }
        setNotifications(data.data || []);
        setUnreadCount(data.unreadCount || 0);
        snapshot.current = data.pagination.snapshot;
        setPagination(data.pagination);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Error fetching notification history:', error);
          setLoadError(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    fetchNotifications();
    return () => controller.abort();
  }, [requestedPage, attempt]);

  const changePage = (targetPage) => {
    if (!Number.isSafeInteger(targetPage) || targetPage < 1 || targetPage > totalPages || targetPage === page) return;
    setLoading(true);
    if (targetPage === requestedPage) setAttempt((value) => value + 1);
    else setRequestedPage(targetPage);
    historyHeading.current?.scrollIntoView({ block: 'start' });
  };

  const formatTime = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const markAsRead = async (notification) => {
    if (notification.is_read) return;

    try {
      const response = await api.put(`/notifications/${notification.id}/read`);
      if (response.data.success) {
        setUnreadCount((count) => Math.max(0, count - 1));
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notification.id ? { ...item, is_read: true } : item,
          ),
        );
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const handleNotificationClick = async (notification) => {
    await markAsRead(notification);
    if (notification.url) {
      navigate(notification.url);
    }
  };

  const markAllRead = async () => {
    try {
      setMarkingAll(true);
      const response = await api.put('/notifications/mark-all-read');
      if (response.data.success) {
        setUnreadCount(0);
        setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-blue-600">Notifications</p>
          <h1 ref={historyHeading} className="scroll-mt-24 text-2xl font-bold text-slate-900">Notification History</h1>
          {pagination && (
            <p className="mt-1 text-sm text-slate-600">{total.toLocaleString()} {total === 1 ? 'notification' : 'notifications'} total</p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            disabled={markingAll || loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            {markingAll ? 'Updating...' : 'Mark all read'}
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <PageLoader />
        ) : loadError ? (
          <div className="space-y-3 p-8 text-center">
            <p role="alert" className="text-sm text-slate-700">Could not load notifications.</p>
            <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center text-slate-400">
            <Bell className="mb-3 h-12 w-12 opacity-20" />
            <p className="text-sm font-semibold text-slate-500">No notifications yet</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => handleNotificationClick(notification)}
                className={cn(
                  'group flex w-full gap-4 px-4 py-4 text-left transition-colors hover:bg-slate-50 sm:px-5',
                  !notification.is_read && 'bg-blue-50/40',
                )}
              >
                <span
                  className={cn(
                    'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
                    notification.is_read ? 'bg-slate-200' : 'bg-blue-500',
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <span
                      className={cn(
                        'text-sm font-bold',
                        notification.is_read ? 'text-slate-600' : 'text-slate-900',
                      )}
                    >
                      {notification.title}
                    </span>
                    <span className="shrink-0 text-xs font-medium text-slate-400">
                      {formatTime(notification.created_at)}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-slate-500">
                    {notification.message}
                  </span>
                  {notification.url && (
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-blue-600">
                      View details <ExternalLink className="h-3 w-3" />
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
        {totalPages > 1 && (
          <nav aria-label="Notification pages" className="space-y-3 border-t border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span aria-live="polite" className="text-sm font-medium text-slate-600">Page {page} of {totalPages}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button type="button" size="sm" variant="outline" disabled={pagingDisabled || page === 1} onClick={() => changePage(page - 1)}>
                  Previous
                </Button>
                {pageNumbers.map((number, index) => number === '...' ? (
                  <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-slate-500">…</span>
                ) : (
                  <Button
                    key={number} type="button" size="sm"
                    variant={number === page ? 'default' : 'outline'}
                    aria-label={`Page ${number}`} aria-current={number === page ? 'page' : undefined}
                    disabled={pagingDisabled} onClick={() => changePage(number)}
                  >
                    {number}
                  </Button>
                ))}
                <Button type="button" size="sm" variant="outline" disabled={pagingDisabled || page === totalPages} onClick={() => changePage(page + 1)}>
                  Next
                </Button>
              </div>
            </div>
            {totalPages > 7 && (
              <form className="flex items-center gap-2 sm:justify-end" onSubmit={(event) => {
                event.preventDefault();
                changePage(Number(new FormData(event.currentTarget).get('page')));
              }}>
                <label htmlFor="notification-page-number" className="text-sm text-slate-600">Go to page</label>
                <Input key={page} id="notification-page-number" name="page" type="number" min={1} max={totalPages} step={1} required disabled={pagingDisabled} className="h-9 w-20" />
                <Button type="submit" size="sm" variant="outline" disabled={pagingDisabled}>Go</Button>
              </form>
            )}
          </nav>
        )}
      </div>
    </div>
  );
};

export default NotificationHistory;
