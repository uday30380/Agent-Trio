import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from './Navbar.jsx';
import { SkipToContentLink } from './Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import { AGENT_META } from '../utils/constants.js';
import { getInitials } from '../utils/formatters.js';

const USER_NAV = [
  { to: '/plan', label: 'Plan Event', icon: 'add_circle' },
  { to: '/plans', label: 'My Plans', icon: 'layers' },
];

export default function AppShell({
  children,
  agentStatus = null,
  rightSlot = null,
  breadcrumb = null,
}) {
  const { user, profile, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName = profile?.displayName || user?.displayName || user?.email || 'Organizer';

  const handleLogout = async () => {
    try {
      await logout();
      toast.info('Signed out of Agent Trio.');
      navigate('/');
    } catch (err) {
      toast.error(err?.message || 'Could not sign out.');
    }
  };

  const renderSidebarBody = () => (
    <div className="flex flex-col justify-between h-full">
      <div className="p-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between">
          <Link to="/plans" onClick={() => setMobileOpen(false)}>
            <BrandLogo dark />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
          </button>
        </div>

        <nav className="flex flex-col gap-gutter-xs" aria-label="Workspace navigation">
          {USER_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded transition-colors duration-state-change ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-sm'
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

          {isAdmin && (
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded transition-colors duration-state-change ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-sidebar-muted hover:bg-sidebar-surface hover:text-on-sidebar'
                }`
              }
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                admin_panel_settings
              </span>
              <span className="font-label text-label-lg">Admin Console</span>
            </NavLink>
          )}
        </nav>

        {/* Active Trio Roster matching Stitch 00 */}
        <div className="bg-sidebar-surface rounded-md p-gutter-md flex flex-col gap-gutter-sm border border-white/5">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-sidebar-muted">Active Trio</p>
            <span className="font-mono text-[10px] text-sidebar-muted">Gemini Flash</span>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            {['mastermind', 'workhorse', 'devilsAdvocate'].map((key) => {
              const meta = AGENT_META[key];
              const state = agentStatus?.[key];
              const isWorking = state === 'working';
              return (
                <div key={key} className="flex items-center justify-between gap-gutter-sm">
                  <span className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full ${meta.bgClass} flex items-center justify-center text-on-primary shrink-0 ${
                        isWorking ? 'animate-pulse' : ''
                      }`}
                    >
                      <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                        {meta.icon}
                      </span>
                    </span>
                    <span className="font-body text-body-md text-on-sidebar truncate">{meta.name}</span>
                  </span>
                  <span
                    className={`font-label text-label-sm ${
                      isWorking
                        ? 'text-approved'
                        : state === 'flagged'
                        ? 'text-warning'
                        : 'text-sidebar-muted'
                    }`}
                  >
                    {isWorking ? 'Active' : state === 'done' ? 'Done' : meta.role}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* User Footer */}
      <div className="p-gutter-lg border-t border-sidebar-surface flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center font-label text-label-lg text-on-primary shrink-0">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0">
            <p className="font-label text-label-lg text-on-sidebar truncate">{displayName}</p>
            <p className="font-label text-label-md text-sidebar-muted truncate">
              {isAdmin ? 'Admin · Organizer' : 'Event Organizer'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
          className="inline-flex items-center justify-center w-8 h-8 rounded text-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-surface shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
      <SkipToContentLink />
      {/* Mobile Top Bar */}
      <header className="lg:hidden bg-sidebar text-on-sidebar px-gutter-md py-gutter-sm flex items-center justify-between border-b border-sidebar-surface sticky top-0 z-30 no-print">
        <Link to="/plans">
          <BrandLogo dark />
        </Link>
        <div className="flex items-center gap-2">
          {rightSlot}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex items-center justify-center w-9 h-9 rounded text-on-sidebar hover:bg-sidebar-surface"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">menu</span>
          </button>
        </div>
      </header>

      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-sidebar/60 z-40 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Persistent 256px Dark Sidebar */}
      <aside
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-on-sidebar shrink-0 border-r border-sidebar-surface transform transition-transform duration-surface-enter lg:static lg:translate-x-0 lg:min-h-screen no-print ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderSidebarBody()}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {(breadcrumb || rightSlot) && (
          <div className="hidden lg:flex items-center justify-between gap-gutter-md px-gutter-xl py-gutter-sm bg-surface-container-lowest border-b border-outline-variant no-print">
            <div className="font-mono text-mono-md text-on-surface-variant">{breadcrumb || 'Workspace'}</div>
            <div className="flex items-center gap-gutter-sm">{rightSlot}</div>
          </div>
        )}
        <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}
