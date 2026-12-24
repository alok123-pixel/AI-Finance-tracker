import { FileClock, Loader2, Mail } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchAuditLogs,
  fetchEmailLogs,
  type AuditLogItem,
  type EmailLogItem,
} from '../../api/admin.api';
import { ApiError } from '../../api/client';
import type { Pagination } from '../../types/api.types';
import { FormAlert } from '../common/FormAlert';

export function AdminLogsTab() {
  const [logMode, setLogMode] = useState<'audit' | 'email'>('audit');

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPagination, setAuditPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    totalItems: 0,
    totalPages: 1,
  });
  const [actorRole, setActorRole] = useState<'user' | 'admin' | 'system' | ''>('');
  const [actionFilter, setActionFilter] = useState('');

  // Email logs state
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [emailPage, setEmailPage] = useState(1);
  const [emailPagination, setEmailPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    totalItems: 0,
    totalPages: 1,
  });
  const [emailStatus, setEmailStatus] = useState<'pending' | 'sent' | 'failed' | ''>('');
  const [emailToFilter, setEmailToFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      if (logMode === 'audit') {
        const res = await fetchAuditLogs({
          ...(actorRole ? { actorRole } : {}),
          ...(actionFilter.trim() ? { action: actionFilter.trim() } : {}),
          page: auditPage,
          limit: 20,
        });
        setAuditLogs(res.data.logs);
        setAuditPagination(res.data.pagination);
      } else {
        const res = await fetchEmailLogs({
          ...(emailStatus ? { status: emailStatus } : {}),
          ...(emailToFilter.trim() ? { to: emailToFilter.trim() } : {}),
          page: emailPage,
          limit: 20,
        });
        setEmailLogs(res.data.logs);
        setEmailPagination(res.data.pagination);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to load logs.'
      );
    } finally {
      setLoading(false);
    }
  }, [
    logMode,
    actorRole,
    actionFilter,
    auditPage,
    emailStatus,
    emailToFilter,
    emailPage,
  ]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="fintara-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 p-1">
          <button
            type="button"
            onClick={() => setLogMode('audit')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
              logMode === 'audit'
                ? 'bg-forest text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <FileClock className="h-3.5 w-3.5" />
            Audit Logs
          </button>
          <button
            type="button"
            onClick={() => setLogMode('email')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
              logMode === 'email'
                ? 'bg-forest text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Email Logs
          </button>
        </div>

        {logMode === 'audit' ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setAuditPage(1);
              }}
              placeholder="Exact action e.g. USER_LOGIN"
              className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs outline-none focus:border-emerald-500"
            />
            <select
              value={actorRole}
              onChange={(e) => {
                setActorRole(e.target.value as 'user' | 'admin' | 'system' | '');
                setAuditPage(1);
              }}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none"
            >
              <option value="">All Roles</option>
              <option value="user">User</option>
              <option value="admin">Admin</option>
              <option value="system">System</option>
            </select>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={emailToFilter}
              onChange={(e) => {
                setEmailToFilter(e.target.value);
                setEmailPage(1);
              }}
              placeholder="Filter recipient email..."
              className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs outline-none focus:border-emerald-500"
            />
            <select
              value={emailStatus}
              onChange={(e) => {
                setEmailStatus(
                  e.target.value as 'pending' | 'sent' | 'failed' | ''
                );
                setEmailPage(1);
              }}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none"
            >
              <option value="">All Statuses</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        )}
      </div>

      {errorMsg && <FormAlert type="error" message={errorMsg} />}

      <div className="fintara-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-zinc-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
            Loading logs...
          </div>
        ) : logMode === 'audit' ? (
          <>
            {auditLogs.length === 0 ? (
              <p className="py-12 text-center text-xs text-zinc-500">
                No audit entries match the current filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {auditLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-zinc-50/70">
                        <td className="px-4 py-3 font-mono font-semibold text-zinc-900">
                          {log.action}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-zinc-800">
                            {log.actorId?.email || log.actorRole}
                          </span>{' '}
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] capitalize text-zinc-600">
                            {log.actorRole}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-zinc-500">
                          {log.targetType || '—'}
                        </td>
                        <td className="px-4 py-3 text-zinc-500">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {auditPagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                <span>
                  Page {auditPagination.page} of {auditPagination.totalPages} (
                  {auditPagination.totalItems} logs)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={auditPagination.page <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="rounded-full border border-zinc-200 px-3 py-1 font-semibold text-zinc-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={auditPagination.page >= auditPagination.totalPages}
                    onClick={() => setAuditPage((p) => p + 1)}
                    className="rounded-full border border-zinc-200 px-3 py-1 font-semibold text-zinc-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {emailLogs.length === 0 ? (
              <p className="py-12 text-center text-xs text-zinc-500">
                No email logs found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      <th className="px-4 py-3">Recipient</th>
                      <th className="px-4 py-3">Template / Subject</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {emailLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-zinc-50/70">
                        <td className="px-4 py-3 font-medium text-zinc-900">
                          {log.to}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-zinc-800">
                            {log.subject}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {log.templateName}
                          </p>
                          {log.errorMessage && (
                            <p className="mt-0.5 text-[11px] text-rose-600">
                              {log.errorMessage}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              log.status === 'sent'
                                ? 'bg-emerald-50 text-emerald-700'
                                : log.status === 'failed'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-zinc-500">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {emailPagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                <span>
                  Page {emailPagination.page} of {emailPagination.totalPages} (
                  {emailPagination.totalItems} emails)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={emailPagination.page <= 1}
                    onClick={() => setEmailPage((p) => Math.max(1, p - 1))}
                    className="rounded-full border border-zinc-200 px-3 py-1 font-semibold text-zinc-700 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={emailPagination.page >= emailPagination.totalPages}
                    onClick={() => setEmailPage((p) => p + 1)}
                    className="rounded-full border border-zinc-200 px-3 py-1 font-semibold text-zinc-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
