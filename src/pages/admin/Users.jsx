import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { TableSkeleton } from '../../components/Skeletons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { getAllPlans, getAllUsers, updateUserRole } from '../../firebase/db.js';
import { formatDate } from '../../utils/formatters.js';

export default function Users() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [confirmRoleChange, setConfirmRoleChange] = useState(null);
  const [updatingUid, setUpdatingUid] = useState(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([getAllUsers(), getAllPlans()])
      .then(([u, p]) => {
        if (!mounted) return;
        setUsers(u);
        setPlans(p);
      })
      .catch((err) => {
        if (mounted) toast.error(err?.message || 'Unable to load users.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [toast]);

  const planCounts = useMemo(() => {
    const counts = new Map();
    plans.forEach((p) => {
      counts.set(p.userId, (counts.get(p.userId) || 0) + 1);
    });
    return counts;
  }, [plans]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        const matchesRole = roleFilter === 'All' || (u.role || 'user') === roleFilter;
        const matchesQ =
          !q ||
          (u.displayName || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q);
        return matchesRole && matchesQ;
      })
      .sort((a, b) => (planCounts.get(b.uid) || 0) - (planCounts.get(a.uid) || 0));
  }, [users, search, roleFilter, planCounts]);

  const adminCount = users.filter((u) => u.role === 'admin').length;

  const requestRoleChange = (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    if (targetUser.uid === currentUser?.uid && nextRole !== 'admin') {
      toast.warning('You cannot demote your own active admin account from here.');
      return;
    }
    setConfirmRoleChange({ user: targetUser, nextRole });
  };

  const handleConfirmRoleChange = async () => {
    if (!confirmRoleChange) return;
    const { user: targetUser, nextRole } = confirmRoleChange;
    setUpdatingUid(targetUser.uid);
    try {
      await updateUserRole(targetUser.uid, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u))
      );
      toast.success(`Updated ${targetUser.displayName || targetUser.email} to ${nextRole}.`);
      setConfirmRoleChange(null);
    } catch (err) {
      toast.error(err?.message || 'Could not update role.');
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Users</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Manage event organisers, view saved plan counts, and assign admin permissions.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm self-start">
          <span className="font-mono text-label-md bg-surface-container-lowest border border-outline-variant px-gutter-sm py-1 rounded-full tabular-nums">
            {users.length} users · {adminCount} admin{adminCount === 1 ? '' : 's'}
          </span>
        </div>
      </header>

      <div className="flex flex-col sm:flex-row gap-gutter-md max-w-2xl">
        <input
          type="search"
          aria-label="Search users by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name or email..."
          className="flex-1 rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
        />
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
        >
          <option value="All">All roles</option>
          <option value="admin">Admins only</option>
          <option value="user">Organizers only</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-lg card-shadow overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="p-gutter-xl text-center text-on-surface-variant font-body text-body-md">
              No users match your filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">Registered users and role permissions</caption>
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Name</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Email</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Role</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Plans</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Last login</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtered.map((u) => {
                  const isAdminRole = u.role === 'admin';
                  return (
                    <tr key={u.uid} className="hover:bg-surface-container-low/50">
                      <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface whitespace-nowrap">
                        {u.displayName || 'Organizer'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span
                          className={`font-label text-label-md px-gutter-sm py-gutter-xs rounded-full ${
                            isAdminRole
                              ? 'bg-primary-container text-on-primary-container'
                              : 'bg-surface-container-low text-on-surface-variant'
                          }`}
                        >
                          {isAdminRole ? 'Admin' : 'User'}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                        {planCounts.get(u.uid) || 0}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface-variant whitespace-nowrap">
                        {formatDate(u.lastLogin || u.createdAt, { includeYear: false })}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={updatingUid === u.uid}
                          onClick={() => requestRoleChange(u)}
                          className={`font-label text-label-md hover:underline disabled:opacity-50 ${
                            isAdminRole ? 'text-error' : 'text-primary'
                          }`}
                        >
                          {isAdminRole ? 'Demote to User' : 'Promote to Admin'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(confirmRoleChange)}
        tone="warning"
        title={confirmRoleChange?.nextRole === 'admin' ? 'Promote user to Admin?' : 'Demote Admin to User?'}
        message={`${
          confirmRoleChange?.user?.displayName || confirmRoleChange?.user?.email
        } will be assigned the "${confirmRoleChange?.nextRole}" role.`}
        confirmLabel={confirmRoleChange?.nextRole === 'admin' ? 'Promote to Admin' : 'Demote to User'}
        loading={Boolean(updatingUid)}
        onCancel={() => setConfirmRoleChange(null)}
        onConfirm={handleConfirmRoleChange}
      />
    </div>
  );
}
