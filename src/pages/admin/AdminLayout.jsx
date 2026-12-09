import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../../components/Navbar.jsx';
import { SkipToContentLink } from '../../components/Icons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAgentConfig } from '../../context/AgentConfigContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { getInitials } from '../../utils/formatters.js';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/admin/plans', label: 'All Plans', icon: 'layers' },
  { to: '/admin/users', label: 'Users', icon: 'groups' },
  { to: '/admin/templates', label: 'Event Templates', icon: 'description' },
  { to: '/admin/agents', label: 'Agent Settings', icon: 'tune' },
  { to: '/admin/analytics', label: 'Issue Analytics', icon: 'analytics' },
];

export default function AdminLayout() {
  const { user, profile, logout } = useAuth();
  const { agentConfig } = useAgentConfig();
  const navigate = useNavigate();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName = profile?.displayName || user?.displayName || user?.email || 'Admin';

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out.');
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="p-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between">
          <Link to="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-gutter-sm">
            <BrandLogo dark />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close admin menu"
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
          </button>
        </div>

        <p className="font-label text-label-md text-sidebar-muted -mt-4">Admin Operations Console</p>

        <nav className="flex flex-col gap-gutter-xs" aria-label="Admin navigation">
          {ADMIN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded transition-colors duration-state-change ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'text-sidebar-muted hover:bg-sidebar-surface hover:text-on-sidebar'
                }`
              }
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {item.icon}
              </span>
              <span className="font-label text-label-lg">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Runtime Policy Telemetry Box */}
        <div className="bg-sidebar-surface rounded-md p-gutter-md flex flex-col gap-1.5 border border-white/5">
          <p className="font-label text-label-sm text-sidebar-muted uppercase tracking-wider">
            Runtime Policy
          </p>
          <p className="font-mono text-[12px] text-on-sidebar truncate">Gemini Flash</p>
          <p className="font-mono text-[12px] text-sidebar-muted">
            Strictness: <span className="text-on-sidebar capitalize">{agentConfig?.strictness || 'balanced'}</span> ·{' '}
            {agentConfig?.maxRounds || 3}R
          </p>
        </div>
      </div>

      <div className="p-gutter-lg border-t border-sidebar-surface flex flex-col gap-gutter-sm">
        <Link
          to="/plans"
          className="flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs rounded text-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-surface font-label text-label-md"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_back</span>
          <span>Back to User App</span>
        </Link>

        <div className="flex items-center justify-between gap-gutter-sm pt-2">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center font-label text-label-md text-on-primary shrink-0">
              {getInitials(displayName)}
            </div>
            <div className="min-w-0">
              <p className="font-label text-label-md text-on-sidebar truncate">{displayName}</p>
              <p className="font-label text-label-sm text-sidebar-muted truncate">Admin</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log out"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
      <SkipToContentLink />
      <header className="lg:hidden bg-sidebar text-on-sidebar px-gutter-md py-gutter-sm flex items-center justify-between border-b border-sidebar-surface sticky top-0 z-30">
        <Link to="/admin">
          <BrandLogo dark />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open admin navigation"
          className="inline-flex items-center justify-center w-9 h-9 rounded text-on-sidebar hover:bg-sidebar-surface"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">menu</span>
        </button>
      </header>

      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-sidebar/60 z-40 lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-on-sidebar shrink-0 border-r border-sidebar-surface transform transition-transform duration-surface-enter lg:static lg:translate-x-0 lg:min-h-screen ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg focus:outline-none">
        <Outlet />
      </main>
    </div>
  );
}
