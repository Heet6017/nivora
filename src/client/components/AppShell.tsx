import {
  Bell,
  CircleHelp,
  CalendarCheck,
  HeartPulse,
  LayoutDashboard,
  Lightbulb,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, ViewTransition } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router';
import { api, ApiError, type Dashboard } from '../lib/api';
import { minutesUntil } from '../lib/time';
import { recordVisit } from '../lib/usage';
import { useSession } from '../lib/session';
import { AqiBadge } from './AqiBadge';
import { Loading } from './Loading';
import { Logo, LogoMark } from './Logo';

const NAV = [
  { to: '/app', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/app/plan', label: 'Plan', icon: CalendarCheck },
  { to: '/app/ask', label: 'Ask', icon: MessageSquareText },
  { to: '/app/tips', label: 'Tips', icon: Lightbulb },
  { to: '/app/health', label: 'Health', icon: HeartPulse },
] as const;

const TITLES: Record<string, string> = {
  '/app': 'Today',
  '/app/plan': 'Daily plan',
  '/app/ask': 'Ask Nivora',
  '/app/tips': 'Tips and hacks',
  '/app/health': 'Health and safety',
  '/app/settings': 'Settings',
  '/app/help': 'Help and support',
};

export interface ShellContext {
  data: Dashboard;
  reload: () => Promise<void>;
  setChecks: (checks: string[]) => void;
}

export const useShell = () => useOutletContext<ShellContext>();

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);
  return ref;
}

function NotificationBell({ data, onRead }: { data: Dashboard; onRead: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickAway(open, close);
  const unread = data.notifications.filter((n) => !n.read).length;
  const [permission, setPermission] = useState(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      await api.markRead().catch(() => undefined);
      onRead();
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="icon-button"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        onClick={toggle}
      >
        <Bell size={22} aria-hidden="true" />
        {unread > 0 && (
          <span className="icon-button__count" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label="Notifications">
          <div className="popover__head">
            <h2>Notifications</h2>
            {permission === 'default' && (
              <button
                type="button"
                className="button button--ghost"
                onClick={async () => setPermission(await Notification.requestPermission())}
              >
                Allow on this device
              </button>
            )}
          </div>
          {data.notifications.length === 0 ? (
            <p className="empty">Nothing yet. Alerts for your city show up here.</p>
          ) : (
            <ul>
              {data.notifications.map((n) => (
                <li key={n.id}>
                  {!n.read && <span className="new">New</span>}
                  <h3 className="visually-hidden">{n.title}</h3>
                  <strong>{n.title}</strong>
                  <p>{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function UserMenu({ name, email }: { name: string; email: string }) {
  const { signOut } = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickAway(open, close);
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="avatar"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        onClick={() => setOpen(!open)}
      >
        {initials || 'N'}
      </button>
      {open && (
        <div className="popover menu" role="menu">
          <div className="menu__who">
            <strong>{name}</strong>
            <small>{email}</small>
          </div>
          <NavLink to="/app/settings" role="menuitem" onClick={close}>
            Settings
          </NavLink>
          <NavLink to="/app/help" role="menuitem" onClick={close}>
            Help and support
          </NavLink>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Shows a device notification when the cleanest window starts, while the app is open. */
function useWindowReminder(data: Dashboard | null) {
  useEffect(() => {
    const w = data?.plan.cleanestWindow;
    if (!data || !w || !data.household.alerts.cleanWindow) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const minutes = minutesUntil(w.start, data.air.timezone);
    if (minutes <= 0 || minutes > 12 * 60) return;
    const timer = setTimeout(
      () =>
        new Notification('Nivora: the cleanest air starts now', {
          body: `Good time for walks and errands in ${data.household.location.name}.`,
          tag: `clean-${w.start}`,
        }),
      minutes * 60_000,
    );
    return () => clearTimeout(timer);
  }, [data]);
}

const RAIL_KEY = 'nivora.rail.open';

/** Remembers whether the sidebar is expanded, per device. */
function useRailPreference(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(RAIL_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const update = useCallback((next: boolean) => {
    setOpen(next);
    try {
      localStorage.setItem(RAIL_KEY, String(next));
    } catch {
      // Storage can be unavailable in private mode; the toggle still works for this visit.
    }
  }, []);
  return [open, update];
}

function RailLink({
  to,
  end,
  label,
  open,
  children,
}: {
  to: string;
  end?: boolean;
  label: string;
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      title={open ? undefined : label}
      aria-label={open ? undefined : label}
    >
      {children}
      <span className="rail__label" aria-hidden={!open}>
        {label}
      </span>
    </NavLink>
  );
}

/** Alt+1 to Alt+7 jump between sections: fast paths for frequent use (Jakob: familiar app keys). */
const SHORTCUT_PATHS = [
  '/app',
  '/app/plan',
  '/app/ask',
  '/app/tips',
  '/app/health',
  '/app/help',
  '/app/settings',
];

function useSectionShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const index = Number(e.key) - 1;
      const path = SHORTCUT_PATHS[index];
      if (path) {
        e.preventDefault();
        navigate(path);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}

/** Doherty threshold: show the page's shape at once instead of a spinner. */
function Skeleton() {
  return (
    <div className="page" role="status" aria-label="Loading your day">
      <div className="skeleton skeleton--hero" />
      <div className="dash">
        <div className="stack">
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--block" />
        </div>
        <div className="stack">
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--block" />
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const { me } = useSession();
  const location = useLocation();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [railOpen, setRailOpen] = useRailPreference();

  const onLoaded = useCallback((next: Dashboard) => {
    setData(next);
    setError('');
  }, []);
  const onFailed = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.setup) setNeedsSetup(true);
    else setError(err instanceof Error ? err.message : 'Could not load your day.');
  }, []);
  const reload = useCallback(() => api.dashboard().then(onLoaded, onFailed), [onLoaded, onFailed]);

  useEffect(() => {
    if (!me?.hasProfile) return;
    let live = true;
    api.dashboard().then(
      (d) => live && onLoaded(d),
      (err: unknown) => live && onFailed(err),
    );
    return () => {
      live = false;
    };
  }, [me, onLoaded, onFailed]);

  useWindowReminder(data);

  // The AI summary can arrive after the rest of the dashboard; fold it in when it does.
  const pending = data?.narrativePending === true;
  useEffect(() => {
    if (!pending) return;
    let live = true;
    api
      .narrative()
      .then(
        ({ narrative }) =>
          live && setData((d) => d && { ...d, narrative, narrativePending: false }),
      )
      .catch(() => live && setData((d) => d && { ...d, narrativePending: false }));
    return () => {
      live = false;
    };
  }, [pending]);
  useSectionShortcuts();

  useEffect(() => {
    recordVisit(location.pathname.replace(/\/$/, '') || '/app');
  }, [location.pathname]);

  if (me === undefined) return <Loading label="Opening Nivora" />;
  if (me === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!me.hasProfile || needsSetup) return <Navigate to="/onboarding" replace />;

  const title = TITLES[location.pathname.replace(/\/$/, '') || '/'] ?? 'Nivora';

  return (
    <div className="shell" data-rail={railOpen ? 'open' : 'closed'}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="rail" aria-label="Main" data-open={railOpen}>
        <div className="rail__top">
          <Link to="/app" className="rail__logo logo--dark" aria-label="Nivora today">
            <LogoMark />
            <span className="rail__word" aria-hidden="true">
              NIVORA
            </span>
          </Link>
          <button
            type="button"
            className="rail__toggle"
            aria-expanded={railOpen}
            aria-label={railOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            title={railOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            onClick={() => setRailOpen(!railOpen)}
          >
            {railOpen ? (
              <PanelLeftClose size={20} aria-hidden="true" />
            ) : (
              <PanelLeftOpen size={20} aria-hidden="true" />
            )}
          </button>
        </div>
        <nav aria-label="Sections">
          {NAV.map(({ to, label, icon: Icon, ...rest }) => (
            <RailLink key={to} to={to} end={'end' in rest} label={label} open={railOpen}>
              <Icon size={21} aria-hidden="true" />
            </RailLink>
          ))}
        </nav>
        <div className="rail__bottom">
          <RailLink to="/app/help" label="Help and support" open={railOpen}>
            <CircleHelp size={21} aria-hidden="true" />
          </RailLink>
          <RailLink to="/app/settings" label="Settings" open={railOpen}>
            <Settings size={21} aria-hidden="true" />
          </RailLink>
        </div>
      </aside>

      <header className="topbar">
        <span className="topbar__mobile-logo">
          <Logo to="/app" wordmark={false} />
        </span>
        <p className="topbar__title">{title}</p>
        <div className="topbar__right">
          {data && (
            <span className="place-chip">
              <span className="place-chip__name">{data.household.location.name}</span>
              <AqiBadge category={data.plan.category} aqi={data.plan.currentAqi} />
            </span>
          )}
          {data && (
            <NotificationBell
              data={data}
              onRead={() =>
                setData(
                  (d) =>
                    d && {
                      ...d,
                      notifications: d.notifications.map((n) => ({ ...n, read: true })),
                    },
                )
              }
            />
          )}
          <UserMenu name={me.user.name} email={me.user.email} />
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        {error && (
          <div className="page">
            <p className="error" role="alert">
              {error}
            </p>
            <button type="button" className="button" onClick={() => void reload()}>
              Try again
            </button>
          </div>
        )}
        {!error && !data && <Skeleton />}
        {data && (
          <ViewTransition key={location.pathname} enter="page-in" exit="page-out">
            <Outlet
              context={
                {
                  data,
                  reload,
                  setChecks: (checks: string[]) => setData((d) => d && { ...d, checks }),
                } satisfies ShellContext
              }
            />
          </ViewTransition>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Sections, mobile">
        {NAV.map(({ to, label, icon: Icon, ...rest }) => (
          <NavLink key={to} to={to} end={'end' in rest}>
            <Icon size={20} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
