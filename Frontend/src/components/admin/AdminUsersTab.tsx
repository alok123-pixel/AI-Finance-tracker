import {
  CheckCircle2,
  Loader2,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchAdminUsers,
  updateAdminUserStatus,
  type AdminUserItem,
} from '../../api/admin.api';
import { ApiError } from '../../api/client';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { Pagination, UserRole, UserStatus } from '../../types/api.types';
import { formatShortDate } from '../../utils/formatters';
import { FormAlert } from '../common/FormAlert';

function StatusBadge({ status }: { status: UserStatus }) {
  const styles =
    status === 'active'
      ? 'bg-emerald-50 text-emerald-700'
      : status === 'restricted'
        ? 'bg-amber-50 text-amber-700'
        : 'bg-rose-50 text-rose-700';

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${styles}`}
    >
      {status}
    </span>
  );
}

export function AdminUsersTab() {
  const { adminUser: currentAdmin } = useAdminAuth();
  const currentAdminId = currentAdmin?.id || currentAdmin?._id || '';

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 12,
    totalItems: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [verifiedFilter, setVerifiedFilter] = useState<'true' | 'false' | ''>('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Status update modal
  const [targetUser, setTargetUser] = useState<AdminUserItem | null>(null);
  const [nextStatus, setNextStatus] = useState<UserStatus>('active');
  const [reason, setReason] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await fetchAdminUsers({
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(verifiedFilter ? { isEmailVerified: verifiedFilter } : {}),
        page,
        limit: 12,
      });
      setUsers(res.data.users);
      setPagination(res.data.pagination);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to load users.'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, statusFilter, verifiedFilter, page]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openStatusModal = (u: AdminUserItem, status: UserStatus) => {
    setTargetUser(u);
    setNextStatus(status);
    setReason('');
    setErrorMsg('');
  };

  const handleConfirmStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetUser) return;
    setUpdating(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await updateAdminUserStatus(targetUser._id, {
        status: nextStatus,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      setSuccessMsg(
        `${targetUser.name}'s account status updated to "${res.data.user.status}".`
      );
      setTargetUser(null);
      await loadUsers();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Failed to update user status.'
      );
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="fintara-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[210px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name or email..."
            className="w-full rounded-full border border-zinc-200 bg-white py-1.5 pl-9 pr-3.5 text-xs text-zinc-900 outline-none focus:border-emerald-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as UserRole | '');
            setPage(1);
          }}
          className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none"
        >
          <option value="">All Roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as UserStatus | '');
            setPage(1);
          }}
          className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="restricted">Restricted</option>
          <option value="deactivated">Deactivated</option>
        </select>

        <select
          value={verifiedFilter}
          onChange={(e) => {
            setVerifiedFilter(e.target.value as 'true' | 'false' | '');
            setPage(1);
          }}
          className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none"
        >
          <option value="">Verification: All</option>
          <option value="true">Email Verified</option>
          <option value="false">Unverified</option>
        </select>
      </div>

      {errorMsg && <FormAlert type="error" message={errorMsg} />}
      {successMsg && <FormAlert type="success" message={successMsg} />}

      {/* Users Table */}
      <div className="fintara-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-zinc-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
            Loading users...
          </div>
        ) : users.length === 0 ? (
          <p className="py-12 text-center text-xs text-zinc-500">
            No matching accounts found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Verified</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Governance Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((u) => {
                  const isSelf = u._id === currentAdminId;
                  return (
                    <tr key={u._id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-zinc-900">
                          {u.name}{' '}
                          {isSelf && (
                            <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-900">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-zinc-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 capitalize font-medium text-zinc-700">
                        {u.role}
                      </td>
                      <td className="px-4 py-3">
                        {u.isEmailVerified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified
                          </span>
                        ) : (
                          <span className="text-zinc-400">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="px-4 py-3 text-zinc-500">
                        {formatShortDate(u.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {u.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => openStatusModal(u, 'active')}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              <UserCheck className="h-3 w-3" />
                              Activate
                            </button>
                          )}
                          {u.status !== 'restricted' && !isSelf && (
                            <button
                              type="button"
                              onClick={() => openStatusModal(u, 'restricted')}
                              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <ShieldAlert className="h-3 w-3" />
                              Restrict
                            </button>
                          )}
                          {u.status !== 'deactivated' && !isSelf && (
                            <button
                              type="button"
                              onClick={() => openStatusModal(u, 'deactivated')}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <UserX className="h-3 w-3" />
                              Deactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} users)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-full border border-zinc-200 px-3 py-1 font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-full border border-zinc-200 px-3 py-1 font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Status Confirmation Modal */}
      {targetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="text-base font-semibold text-zinc-900 capitalize">
                Set User Status: {nextStatus}
              </h3>
              <button
                type="button"
                onClick={() => setTargetUser(null)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmStatus} className="mt-4 space-y-4">
              <p className="text-xs text-zinc-600">
                Change <strong>{targetUser.name}</strong> ({targetUser.email}) to{' '}
                <strong className="capitalize">{nextStatus}</strong>.
                {nextStatus !== 'active' &&
                  ' Active refresh tokens for this user will be immediately revoked.'}
              </p>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Audit Reason (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={240}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter reason for audit log..."
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTargetUser(null)}
                  className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60"
                >
                  {updating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
