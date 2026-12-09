import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { SkipToContentLink } from './Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getInitials } from '../utils/formatters.js';
import { useToast } from './Toast.jsx';

export function BrandLogo({ dark = false }) {
  return (
    <span className="flex items-center gap-gutter-sm">
      <span
        className={`w-9 h-9 rounded-md ${dark ? 'bg-sidebar-surface' : 'bg-sidebar'} flex items-center justify-center gap-gutter-xs px-gutter-xs shrink-0`}
        aria-hidden="true"
      >
        <span className="w-2 h-2 rounded-full bg-agent-mastermind" />
        <span className="w-2 h-2 rounded-full bg-agent-workhorse" />
        <span className="w-2 h-2 rounded-full bg-agent-advocate" />
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-headline text-title-md ${dark ? 'text-on-sidebar' : 'text-on-surface'}`}>
          Agent Trio
        </span>
        <span className={`font-mono text-[10px] tracking-wide ${dark ? 'text-sidebar-muted' : 'text-outline'}`}>
          EVENT OPS
        </span>
      </span>
    </span>
  );
}

export default function Navbar({ rightSlot = null }) {
  const { user, profile, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuContainerRef = useRef(null);

  useEffect(() => {
    if (!menuOpen && !mobileNavOpen) return undefined;
    const handlePointerDown = (e) => {
      if (menuOpen && menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, mobileNavOpen]);

  const displayName = profile?.displayName || user?.displayName || user?.email || 'Organizer';
  const initials = getInitials(displayName);

  const handleLogout = async () => {
    try {
      await logout();
      toast.info('Signed out of Agent Trio.');
      navigate('/');
    } catch (err) {
      toast.error(err?.message || 'Could not sign out.');
    }
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded font-label text-label-lg transition-colors duration-state-change ${
      isActive
        ? 'bg-primary-container text-on-primary-container'
        : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
    }`;

  return (
    <header className="bg-surface-container-lowest/95 backdrop-blur-sm border-b border-outline-variant sticky top-0 z-30 no-print">
      <SkipToContentLink />
      <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-sm flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-lg">
          <Link to={isAuthenticated ? '/plans' : '/'} className="focus-visible:outline-primary rounded-md">
            <BrandLogo />
          </Link>

          {isAuthenticated ? (
            <nav className="hidden md:flex items-center gap-gutter-xs" aria-label="Main navigation">
              <NavLink to="/plan" className={navLinkClass}>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">add_circle</span>
                Plan Event
              </NavLink>
              <NavLink to="/plans" className={navLinkClass}>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">layers</span>
                My Plans
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">admin_panel_settings</span>
                  Admin Console
                </NavLink>
              )}
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-gutter-lg" aria-label="Marketing navigation">
              <a
                href="#agents"
                className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
              >
                The Trio
              </a>
              <a
                href="#how-it-works"
                className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
              >
                How it works
              </a>
              <a
                href="#problems"
                className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
              >
                Risk checks
              </a>
            </nav>
          )}
        </div>

        <div className="flex items-center gap-gutter-sm">
          {rightSlot}
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-expanded={mobileNavOpen}
                aria-label="Toggle navigation menu"
                className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant text-on-surface hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {mobileNavOpen ? 'close' : 'menu'}
                </span>
              </button>

              <div ref={menuContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-gutter-sm px-gutter-xs py-gutter-xs rounded-full hover:bg-surface-container-low transition-colors duration-state-change"
                >
                  <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-md shrink-0">
                    {initials}
                  </span>
                  <span className="hidden sm:inline font-label text-label-lg text-on-surface max-w-[140px] truncate">
                    {displayName}
                  </span>
                  <span className="material-symbols-outlined text-on-surface-variant text-title-md" aria-hidden="true">
                    expand_more
                  </span>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg py-1.5 z-50"
                  >
                    <div className="px-gutter-md py-gutter-sm border-b border-outline-variant">
                      <p className="font-label text-label-md text-on-surface truncate">{displayName}</p>
                      <p className="font-body text-xs text-on-surface-variant truncate">{user?.email}</p>
                      <span className="inline-block mt-1 font-mono text-[11px] px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant">
                        Role: {isAdmin ? 'Admin' : 'Organizer'}
                      </span>
                    </div>
                    <Link
                      to="/plan"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-on-surface hover:bg-surface-container-low font-body text-body-md"
                    >
                      <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">add_circle</span>
                      Plan Event
                    </Link>
                    <Link
                      to="/plans"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-on-surface hover:bg-surface-container-low font-body text-body-md"
                    >
                      <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">layers</span>
                      My Plans
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-on-surface hover:bg-surface-container-low font-body text-body-md"
                      >
                        <span className="material-symbols-outlined text-title-md text-agent-advocate" aria-hidden="true">tune</span>
                        Admin Console
                      </Link>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-error hover:bg-error-container/40 font-body text-body-md text-left border-t border-outline-variant mt-1 pt-2"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">logout</span>
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-gutter-sm">
              <Link
                to="/login"
                className="px-gutter-md py-gutter-sm rounded text-on-surface-variant hover:text-on-surface font-label text-label-lg transition-colors duration-state-change"
              >
                Log in
              </Link>
              <Link
                to="/plan"
                className="px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg shadow-sm hover:opacity-95 transition-opacity duration-state-change"
              >
                Plan my event
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isAuthenticated && mobileNavOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm flex flex-col gap-1"
        >
          <NavLink to="/plan" onClick={() => setMobileNavOpen(false)} className={navLinkClass}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">add_circle</span>
            Plan Event
          </NavLink>
          <NavLink to="/plans" onClick={() => setMobileNavOpen(false)} className={navLinkClass}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">layers</span>
            My Plans
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" onClick={() => setMobileNavOpen(false)} className={navLinkClass}>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">admin_panel_settings</span>
              Admin Console
            </NavLink>
          )}
        </nav>
      )}
    </header>
  );
}
